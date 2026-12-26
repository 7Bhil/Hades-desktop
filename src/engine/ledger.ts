import { ZERO_XOF, addXof, sumXof, xof, type Xof } from "./money";

export type FiscalYearStatus = "ouvert" | "clos";

export interface FiscalYear {
  readonly id: string;
  readonly startDate: string; // YYYY-MM-DD
  readonly endDate: string; // YYYY-MM-DD
  readonly status: FiscalYearStatus;
}

export interface JournalLineInput {
  readonly accountCode: string;
  readonly label?: string;
  readonly debit: Xof;
  readonly credit: Xof;
}

export interface JournalEntryInput {
  readonly id: string;
  readonly idempotencyKey: string;
  readonly date: string; // YYYY-MM-DD
  readonly journalCode: string;
  readonly reference: string;
  readonly label: string;
  readonly lines: readonly JournalLineInput[];
  readonly reversalOfId?: string;
}

export interface JournalEntry extends JournalEntryInput {
  readonly lines: readonly JournalLineInput[];
}

export interface Ledger {
  readonly fiscalYear: FiscalYear;
  readonly chartOfAccounts: ReadonlySet<string>;
  readonly entries: readonly JournalEntry[];
  readonly idempotencyKeys: ReadonlySet<string>;
}

export interface AccountBalance {
  readonly accountCode: string;
  readonly totalDebit: Xof;
  readonly totalCredit: Xof;
  readonly debitBalance: Xof;
  readonly creditBalance: Xof;
}

export interface TrialBalance {
  readonly rows: readonly AccountBalance[];
  readonly totalDebit: Xof;
  readonly totalCredit: Xof;
  readonly isBalanced: boolean;
}

export type LedgerErrorCode =
  | "FISCAL_YEAR_CLOSED"
  | "DUPLICATE_IDEMPOTENCY_KEY"
  | "DATE_OUT_OF_RANGE"
  | "INSUFFICIENT_LINES"
  | "INVALID_LINE_AMOUNTS"
  | "UNKNOWN_ACCOUNT"
  | "UNBALANCED_ENTRY"
  | "ENTRY_NOT_FOUND";

export class LedgerError extends Error {
  readonly code: LedgerErrorCode;

  constructor(code: LedgerErrorCode, message: string) {
    super(message);
    this.name = "LedgerError";
    this.code = code;
  }
}

export function createLedger(
  fiscalYear: FiscalYear,
  accountCodes: Iterable<string>,
): Ledger {
  return {
    fiscalYear: Object.freeze({ ...fiscalYear }),
    chartOfAccounts: new Set(accountCodes),
    entries: Object.freeze([]),
    idempotencyKeys: new Set(),
  };
}

/**
 * Enregistre une écriture comptable en double entrée.
 * Retourne un nouveau Ledger (immutabilité stricte : aucune écriture existante n'est modifiée).
 */
export function postEntry(ledger: Ledger, input: JournalEntryInput): Ledger {
  if (ledger.fiscalYear.status === "clos") {
    throw new LedgerError(
      "FISCAL_YEAR_CLOSED",
      "Impossible d'enregistrer une écriture sur un exercice clos.",
    );
  }

  if (ledger.idempotencyKeys.has(input.idempotencyKey)) {
    throw new LedgerError(
      "DUPLICATE_IDEMPOTENCY_KEY",
      `Clé d'idempotence déjà utilisée : ${input.idempotencyKey}`,
    );
  }

  if (input.date < ledger.fiscalYear.startDate || input.date > ledger.fiscalYear.endDate) {
    throw new LedgerError(
      "DATE_OUT_OF_RANGE",
      `Date ${input.date} hors de l'exercice [${ledger.fiscalYear.startDate}, ${ledger.fiscalYear.endDate}].`,
    );
  }

  if (input.lines.length < 2) {
    throw new LedgerError(
      "INSUFFICIENT_LINES",
      "Une écriture comptable doit comporter au moins deux lignes.",
    );
  }

  const debits: Xof[] = [];
  const credits: Xof[] = [];

  for (const line of input.lines) {
    if (!ledger.chartOfAccounts.has(line.accountCode)) {
      throw new LedgerError(
        "UNKNOWN_ACCOUNT",
        `Compte inconnu du plan comptable : ${line.accountCode}`,
      );
    }

    if (line.debit < 0 || line.credit < 0) {
      throw new LedgerError(
        "INVALID_LINE_AMOUNTS",
        "Les montants débit et crédit doivent être positifs ou nuls.",
      );
    }

    if (line.debit > 0 && line.credit > 0) {
      throw new LedgerError(
        "INVALID_LINE_AMOUNTS",
        `La ligne du compte ${line.accountCode} ne peut pas avoir à la fois un débit et un crédit.`,
      );
    }

    if (line.debit === 0 && line.credit === 0) {
      throw new LedgerError(
        "INVALID_LINE_AMOUNTS",
        `La ligne du compte ${line.accountCode} a un débit et un crédit nuls.`,
      );
    }

    debits.push(line.debit);
    credits.push(line.credit);
  }

  const totalDebit = sumXof(debits);
  const totalCredit = sumXof(credits);

  if (totalDebit !== totalCredit) {
    throw new LedgerError(
      "UNBALANCED_ENTRY",
      `Écriture déséquilibrée : débit ${totalDebit} != crédit ${totalCredit}.`,
    );
  }

  const frozenEntry: JournalEntry = Object.freeze({
    ...input,
    lines: Object.freeze(input.lines.map((l) => Object.freeze({ ...l }))),
  });

  const nextKeys = new Set(ledger.idempotencyKeys);
  nextKeys.add(input.idempotencyKey);

  return {
    ...ledger,
    entries: Object.freeze([...ledger.entries, frozenEntry]),
    idempotencyKeys: nextKeys,
  };
}

/**
 * Corrige une écriture existante par contre-passation (annulation en miroir).
 * L'écriture d'origine reste intacte dans le grand livre.
 */
export function reverseEntry(
  ledger: Ledger,
  params: {
    readonly targetEntryId: string;
    readonly reversalId: string;
    readonly idempotencyKey: string;
    readonly date: string;
    readonly reference: string;
    readonly reason: string;
  },
): Ledger {
  const original = ledger.entries.find((e) => e.id === params.targetEntryId);
  if (!original) {
    throw new LedgerError(
      "ENTRY_NOT_FOUND",
      `Écriture introuvable pour contre-passation : ${params.targetEntryId}`,
    );
  }

  const reversedLines: JournalLineInput[] = original.lines.map((line) => ({
    accountCode: line.accountCode,
    label: line.label,
    debit: line.credit,
    credit: line.debit,
  }));

  return postEntry(ledger, {
    id: params.reversalId,
    idempotencyKey: params.idempotencyKey,
    date: params.date,
    journalCode: original.journalCode,
    reference: params.reference,
    label: `Contre-passation ${original.reference} : ${params.reason}`,
    lines: reversedLines,
    reversalOfId: original.id,
  });
}

/**
 * Calcule la balance générale (sommes et soldes par compte) triée par numéro de compte.
 */
export function computeTrialBalance(ledger: Ledger): TrialBalance {
  const totals = new Map<string, { debit: Xof; credit: Xof }>();

  for (const entry of ledger.entries) {
    for (const line of entry.lines) {
      const current = totals.get(line.accountCode) ?? { debit: ZERO_XOF, credit: ZERO_XOF };
      totals.set(line.accountCode, {
        debit: addXof(current.debit, line.debit),
        credit: addXof(current.credit, line.credit),
      });
    }
  }

  const sortedCodes = Array.from(totals.keys()).sort();
  const rows: AccountBalance[] = [];
  let grandTotalDebit = ZERO_XOF;
  let grandTotalCredit = ZERO_XOF;

  for (const accountCode of sortedCodes) {
    const { debit, credit } = totals.get(accountCode)!;
    grandTotalDebit = addXof(grandTotalDebit, debit);
    grandTotalCredit = addXof(grandTotalCredit, credit);

    const diff = debit - credit;
    rows.push({
      accountCode,
      totalDebit: debit,
      totalCredit: credit,
      debitBalance: diff > 0 ? xof(diff) : ZERO_XOF,
      creditBalance: diff < 0 ? xof(-diff) : ZERO_XOF,
    });
  }

  return {
    rows,
    totalDebit: grandTotalDebit,
    totalCredit: grandTotalCredit,
    isBalanced: grandTotalDebit === grandTotalCredit,
  };
}
