import {
  LedgerError,
  computeTrialBalance,
  postEntry,
  type JournalEntryInput,
  type JournalLineInput,
  type Ledger,
  type TrialBalance,
} from "./ledger";
import { ZERO_XOF, sumXof, xof, type Xof } from "./money";
import {
  computeAccountNetBalances,
  computeBalanceSheet,
  computeIncomeStatementCascade,
  type BalanceSheet,
  type IncomeStatementCascade,
} from "./syscohada";

export interface OpeningEntryDraft {
  readonly date: string;
  readonly journalCode: "AN";
  readonly reference: string;
  readonly label: string;
  readonly lines: readonly JournalLineInput[];
  readonly totalDebit: Xof;
  readonly totalCredit: Xof;
  readonly isBalanced: boolean;
}

export interface ClosingResult {
  readonly closedLedger: Ledger;
  readonly cascade: IncomeStatementCascade;
  readonly balanceSheet: BalanceSheet;
  readonly closingEntries: readonly JournalEntryInput[];
  readonly closingTrialBalance: TrialBalance;
  readonly openingNextYear: OpeningEntryDraft;
  readonly account131CreditBalance: Xof;
}

export interface CloseFiscalYearOptions {
  readonly closingDate: string; // YYYY-MM-DD (généralement endDate)
  readonly nextYearOpeningDate: string; // YYYY-MM-DD (ex. 2026-01-01)
  readonly idempotencyPrefix: string;
}

/**
 * Exécute la clôture complète d'un exercice SYSCOHADA révisé :
 * 1. Contrôles préalables bloquants (exercice ouvert, balance et bilan équilibrés, compte 131 présent)
 * 2. Solde des comptes de gestion (classes 6, 7, 8) vers le compte 131
 * 3. Vérification que solde(131) = XI et que tous les comptes 6/7/8 sont soldés
 * 4. Génération de l'écriture d'à-nouveaux (classes 1..5) pour N+1
 * 5. Verrouillage de l'exercice (status = "clos")
 */
export function closeFiscalYear(
  ledger: Ledger,
  options: CloseFiscalYearOptions,
): ClosingResult {
  if (ledger.fiscalYear.status === "clos") {
    throw new LedgerError("FISCAL_YEAR_CLOSED", "Cet exercice est déjà clos.");
  }

  if (!ledger.chartOfAccounts.has("131")) {
    throw new LedgerError(
      "UNKNOWN_ACCOUNT",
      "Le compte 131 (Résultat net) est absent du plan comptable.",
    );
  }

  const preTrial = computeTrialBalance(ledger);
  if (!preTrial.isBalanced) {
    throw new LedgerError("UNBALANCED_ENTRY", "La balance générale est déséquilibrée.");
  }

  const preBalances = computeAccountNetBalances(ledger);
  const cascade = computeIncomeStatementCascade(preBalances);
  const balanceSheet = computeBalanceSheet(preBalances, cascade.XI);

  if (!balanceSheet.isBalanced) {
    throw new LedgerError(
      "UNBALANCED_ENTRY",
      `Bilan déséquilibré : actif ${balanceSheet.totalAssets} != passif ${balanceSheet.totalLiabilitiesAndEquity}.`,
    );
  }

  const managementAccounts = Array.from(preBalances.entries())
    .filter(([code, balance]) => /^[678]/.test(code) && balance !== 0)
    .sort(([a], [b]) => a.localeCompare(b));

  const products = managementAccounts.filter(([, balance]) => balance < 0);
  const charges = managementAccounts.filter(([, balance]) => balance > 0);

  let workingLedger = ledger;
  const closingEntries: JournalEntryInput[] = [];

  if (products.length > 0) {
    const productLines: JournalLineInput[] = products.map(([code, balance]) => ({
      accountCode: code,
      debit: xof(-balance),
      credit: ZERO_XOF,
    }));
    const totalProducts = sumXof(productLines.map((l) => l.debit));
    productLines.push({
      accountCode: "131",
      debit: ZERO_XOF,
      credit: totalProducts,
    });

    const entry: JournalEntryInput = {
      id: `${options.idempotencyPrefix}-clo-001`,
      idempotencyKey: `${options.idempotencyPrefix}-clo-001`,
      date: options.closingDate,
      journalCode: "CLO",
      reference: "CLO-001",
      label: "Solde des comptes de produits",
      lines: productLines,
    };
    workingLedger = postEntry(workingLedger, entry);
    closingEntries.push(entry);
  }

  if (charges.length > 0) {
    const totalCharges = sumXof(charges.map(([, balance]) => balance));
    const chargeLines: JournalLineInput[] = [
      {
        accountCode: "131",
        debit: totalCharges,
        credit: ZERO_XOF,
      },
      ...charges.map(([code, balance]) => ({
        accountCode: code,
        debit: ZERO_XOF,
        credit: balance,
      })),
    ];

    const entry: JournalEntryInput = {
      id: `${options.idempotencyPrefix}-clo-002`,
      idempotencyKey: `${options.idempotencyPrefix}-clo-002`,
      date: options.closingDate,
      journalCode: "CLO",
      reference: "CLO-002",
      label: "Solde des comptes de charges",
      lines: chargeLines,
    };
    workingLedger = postEntry(workingLedger, entry);
    closingEntries.push(entry);
  }

  const postBalances = computeAccountNetBalances(workingLedger);

  for (const [code, balance] of postBalances.entries()) {
    if (/^[678]/.test(code) && balance !== 0) {
      throw new LedgerError(
        "UNBALANCED_ENTRY",
        `Compte de gestion non soldé après clôture : ${code} (${balance}).`,
      );
    }
  }

  const raw131 = postBalances.get("131") ?? ZERO_XOF;
  const account131CreditBalance = xof(-raw131);
  if (account131CreditBalance !== cascade.XI) {
    throw new LedgerError(
      "UNBALANCED_ENTRY",
      `Incohérence résultat net : compte 131 (${account131CreditBalance}) != XI (${cascade.XI}).`,
    );
  }

  const openingLines: JournalLineInput[] = Array.from(postBalances.entries())
    .filter(([code, balance]) => /^[12345]/.test(code) && balance !== 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, balance]) =>
      balance > 0
        ? { accountCode: code, debit: balance, credit: ZERO_XOF }
        : { accountCode: code, debit: ZERO_XOF, credit: xof(-balance) },
    );

  const openingDebit = sumXof(openingLines.map((l) => l.debit));
  const openingCredit = sumXof(openingLines.map((l) => l.credit));

  if (openingDebit !== openingCredit) {
    throw new LedgerError(
      "UNBALANCED_ENTRY",
      `À-nouveaux déséquilibrés : débit ${openingDebit} != crédit ${openingCredit}.`,
    );
  }

  const closedLedger: Ledger = {
    ...workingLedger,
    fiscalYear: Object.freeze({
      ...workingLedger.fiscalYear,
      status: "clos",
    }),
  };

  return {
    closedLedger,
    cascade,
    balanceSheet,
    closingEntries,
    closingTrialBalance: computeTrialBalance(closedLedger),
    openingNextYear: {
      date: options.nextYearOpeningDate,
      journalCode: "AN",
      reference: "AN-001",
      label: "Report à nouveau des comptes de bilan",
      lines: openingLines,
      totalDebit: openingDebit,
      totalCredit: openingCredit,
      isBalanced: openingDebit === openingCredit,
    },
    account131CreditBalance,
  };
}
