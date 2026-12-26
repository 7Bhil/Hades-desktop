import type { ClosingResult } from "../closing";
import type { Ledger, TrialBalance } from "../ledger";
import { ZERO_XOF, addXof, formatXof, subXof, xof, type Xof } from "../money";
import type { BalanceSheet, IncomeStatementCascade, SigCode } from "../syscohada";

export type DocumentId =
  | "journal-general"
  | "journaux-auxiliaires"
  | "grand-livre"
  | "balance-generale"
  | "compte-resultat"
  | "sig"
  | "bilan"
  | "journal-cloture"
  | "balance-cloture"
  | "a-nouveaux";

export interface GeneratedDocument {
  readonly id: DocumentId;
  readonly title: string;
  readonly fileName: string;
  readonly requiresClosing: boolean;
  readonly headers: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

export interface DocumentContext {
  readonly ledger: Ledger;
  readonly accountLabels: Readonly<Record<string, string>>;
  readonly trialBalance: TrialBalance;
  readonly cascade: IncomeStatementCascade;
  readonly balanceSheet: BalanceSheet;
  readonly closingResult: ClosingResult | null;
}

const SIG_DEFINITIONS: ReadonlyArray<{ code: SigCode; label: string }> = [
  { code: "XA", label: "Marge commerciale" },
  { code: "XB", label: "Chiffre d'affaires" },
  { code: "XC", label: "Valeur ajoutée" },
  { code: "XD", label: "Excédent brut d'exploitation" },
  { code: "XE", label: "Résultat d'exploitation" },
  { code: "XF", label: "Résultat financier" },
  { code: "XG", label: "Résultat des activités ordinaires" },
  { code: "XH", label: "Résultat hors activités ordinaires" },
  { code: "XI", label: "Résultat net de l'exercice" },
];

export function generateAllDocuments(ctx: DocumentContext): readonly GeneratedDocument[] {
  const { ledger, accountLabels, trialBalance, cascade, balanceSheet, closingResult } = ctx;
  const activeCascade = closingResult ? closingResult.cascade : cascade;
  const activeBalance = closingResult ? closingResult.balanceSheet : balanceSheet;
  const labelOf = (code: string) => accountLabels[code] ?? "";

  // 1. Journal général
  const journalRows: string[][] = [];
  for (const entry of ledger.entries) {
    for (const line of entry.lines) {
      journalRows.push([
        entry.date,
        entry.journalCode,
        entry.reference,
        entry.label,
        line.accountCode,
        line.debit > 0 ? formatXof(line.debit) : "",
        line.credit > 0 ? formatXof(line.credit) : "",
      ]);
    }
  }

  // 2. Journaux auxiliaires (triés par code journal puis date)
  const auxRows = [...journalRows].sort((a, b) =>
    a[1] !== b[1] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0]),
  );

  // 3. Grand livre (par compte, solde progressif)
  const accountCodes = Array.from(
    new Set(ledger.entries.flatMap((e) => e.lines.map((l) => l.accountCode))),
  ).sort();
  const grandLivreRows: string[][] = [];
  for (const code of accountCodes) {
    let running: Xof = ZERO_XOF;
    for (const entry of ledger.entries) {
      for (const line of entry.lines) {
        if (line.accountCode === code) {
          running = addXof(running, subXof(line.debit, line.credit));
          grandLivreRows.push([
            code,
            labelOf(code),
            entry.date,
            entry.reference,
            entry.label,
            line.debit > 0 ? formatXof(line.debit) : "",
            line.credit > 0 ? formatXof(line.credit) : "",
            formatXof(running),
          ]);
        }
      }
    }
  }

  // 4. Balance générale
  const balanceRows = trialBalance.rows.map((r) => [
    r.accountCode,
    labelOf(r.accountCode),
    formatXof(r.totalDebit),
    formatXof(r.totalCredit),
    r.debitBalance > 0 ? formatXof(r.debitBalance) : "",
    r.creditBalance > 0 ? formatXof(r.creditBalance) : "",
  ]);

  // 5. Compte de résultat
  const crRows = SIG_DEFINITIONS.map((s) => [s.code, s.label, formatXof(activeCascade[s.code])]);

  // 6. SIG (% du CA)
  const ca = activeCascade.XB;
  const sigRows = SIG_DEFINITIONS.map((s) => {
    const val = activeCascade[s.code];
    const pct = ca !== 0 ? `${((val / ca) * 100).toFixed(1)} %` : "—";
    return [s.code, s.label, formatXof(val), pct];
  });

  // 7. Bilan
  const bilanRows: string[][] = [
    ["ACTIF", "Immobilisations (brut)", formatXof(activeBalance.fixedAssetsGross)],
    ["ACTIF", "Amortissements et dépréciations", formatXof(activeBalance.fixedAssetsDepreciation)],
    ["ACTIF", "Actif immobilisé net", formatXof(activeBalance.fixedAssetsNet)],
    ["ACTIF", "Stocks", formatXof(activeBalance.inventory)],
    ["ACTIF", "Créances", formatXof(activeBalance.receivables)],
    ["ACTIF", "Trésorerie actif", formatXof(activeBalance.cashAssets)],
    ["ACTIF", "TOTAL ACTIF", formatXof(activeBalance.totalAssets)],
    ["PASSIF", "Capitaux propres (résultat inclus)", formatXof(activeBalance.equity)],
    ["PASSIF", "Dont résultat net (XI)", formatXof(activeBalance.netIncome)],
    ["PASSIF", "Dettes financières", formatXof(activeBalance.financialDebt)],
    ["PASSIF", "Passif circulant", formatXof(activeBalance.currentLiabilities)],
    ["PASSIF", "Trésorerie passif", formatXof(activeBalance.cashLiabilities)],
    ["PASSIF", "TOTAL PASSIF", formatXof(activeBalance.totalLiabilitiesAndEquity)],
  ];

  // 8. Journal de clôture
  const closingJournalRows: string[][] = [];
  if (closingResult) {
    for (const entry of closingResult.closingEntries) {
      for (const line of entry.lines) {
        closingJournalRows.push([
          entry.date,
          entry.reference,
          entry.label,
          line.accountCode,
          labelOf(line.accountCode),
          line.debit > 0 ? formatXof(line.debit) : "",
          line.credit > 0 ? formatXof(line.credit) : "",
        ]);
      }
    }
  }

  // 9. Balance de clôture
  const closingBalanceRows = closingResult
    ? closingResult.closingTrialBalance.rows
        .filter((r) => r.debitBalance > 0 || r.creditBalance > 0)
        .map((r) => [
          r.accountCode,
          labelOf(r.accountCode),
          r.debitBalance > 0 ? formatXof(r.debitBalance) : "",
          r.creditBalance > 0 ? formatXof(r.creditBalance) : "",
        ])
    : [];

  // 10. À-nouveaux N+1
  const openingRows = closingResult
    ? closingResult.openingNextYear.lines.map((l) => [
        closingResult.openingNextYear.date,
        closingResult.openingNextYear.reference,
        l.accountCode,
        labelOf(l.accountCode),
        l.debit > 0 ? formatXof(l.debit) : "",
        l.credit > 0 ? formatXof(l.credit) : "",
      ])
    : [];

  return [
    {
      id: "journal-general",
      title: "01. Journal général",
      fileName: "01-journal-general.csv",
      requiresClosing: false,
      headers: ["Date", "Journal", "Pièce", "Libellé", "Compte", "Débit", "Crédit"],
      rows: journalRows,
    },
    {
      id: "journaux-auxiliaires",
      title: "02. Journaux auxiliaires",
      fileName: "02-journaux-auxiliaires.csv",
      requiresClosing: false,
      headers: ["Date", "Journal", "Pièce", "Libellé", "Compte", "Débit", "Crédit"],
      rows: auxRows,
    },
    {
      id: "grand-livre",
      title: "03. Grand livre",
      fileName: "03-grand-livre.csv",
      requiresClosing: false,
      headers: ["Compte", "Intitulé", "Date", "Pièce", "Libellé", "Débit", "Crédit", "Solde"],
      rows: grandLivreRows,
    },
    {
      id: "balance-generale",
      title: "04. Balance générale",
      fileName: "04-balance-generale.csv",
      requiresClosing: false,
      headers: ["Compte", "Intitulé", "Total débit", "Total crédit", "Solde débiteur", "Solde créditeur"],
      rows: balanceRows,
    },
    {
      id: "compte-resultat",
      title: "05. Compte de résultat (SYSCOHADA)",
      fileName: "05-compte-de-resultat.csv",
      requiresClosing: false,
      headers: ["Réf.", "Libellé", "Montant"],
      rows: crRows,
    },
    {
      id: "sig",
      title: "06. Soldes intermédiaires de gestion (SIG)",
      fileName: "06-sig.csv",
      requiresClosing: false,
      headers: ["Réf.", "Solde", "Montant", "% du CA"],
      rows: sigRows,
    },
    {
      id: "bilan",
      title: "07. Bilan (Actif / Passif)",
      fileName: "07-bilan.csv",
      requiresClosing: false,
      headers: ["Section", "Rubrique", "Montant"],
      rows: bilanRows,
    },
    {
      id: "journal-cloture",
      title: "08. Journal de clôture",
      fileName: "08-journal-cloture.csv",
      requiresClosing: true,
      headers: ["Date", "Pièce", "Libellé", "Compte", "Intitulé", "Débit", "Crédit"],
      rows: closingJournalRows,
    },
    {
      id: "balance-cloture",
      title: "09. Balance de clôture",
      fileName: "09-balance-cloture.csv",
      requiresClosing: true,
      headers: ["Compte", "Intitulé", "Solde débiteur", "Solde créditeur"],
      rows: closingBalanceRows,
    },
    {
      id: "a-nouveaux",
      title: "10. À-nouveaux (ouverture N+1)",
      fileName: "10-a-nouveaux.csv",
      requiresClosing: true,
      headers: ["Date", "Pièce", "Compte", "Intitulé", "Débit", "Crédit"],
      rows: openingRows,
    },
  ];
}

export function documentToCsv(doc: GeneratedDocument): string {
  const escape = (cell: string) =>
    cell.includes(";") || cell.includes('"') || cell.includes("\n")
      ? `"${cell.replace(/"/g, '""')}"`
      : cell;

  const lines = [
    doc.headers.map(escape).join(";"),
    ...doc.rows.map((row) => row.map(escape).join(";")),
  ];
  // BOM UTF-8 pour ouverture directe dans Excel francophone
  return `\uFEFF${lines.join("\r\n")}`;
}

export function isNonZeroXof(amount: number): boolean {
  return xof(amount) !== 0;
}
