import { describe, expect, it } from "vitest";
import { closeFiscalYear } from "../closing";
import {
  LedgerError,
  createLedger,
  postEntry,
  type FiscalYear,
  type JournalEntryInput,
} from "../ledger";
import { ZERO_XOF, xof } from "../money";

/**
 * Vecteurs de conformité issus de l'oracle de référence :
 * docs/samples/generer_extraits.py (NEGOCE FICTIF SA, exercice 2025).
 *
 * Attendus contractuels (docs/specs/comptabilite-syscohada.md §6) :
 * - Résultat net XI = 2 205 000 XOF
 * - Total actif = Total passif = 13 205 000 XOF
 * - Solde 131 après clôture = 2 205 000 XOF
 * - À-nouveaux équilibrés à 13 505 000 XOF
 */

const ORACLE_ACCOUNTS = [
  "101",
  "131",
  "244",
  "284",
  "31",
  "401",
  "411",
  "521",
  "571",
  "601",
  "6031",
  "622",
  "641",
  "661",
  "681",
  "701",
  "89",
];

const FISCAL_YEAR_2025: FiscalYear = {
  id: "fy-2025",
  startDate: "2025-01-01",
  endDate: "2025-12-31",
  status: "ouvert",
};

function buildOracleEntries(): JournalEntryInput[] {
  const raw: Array<[string, string, string, string, Array<[string, number, number]>]> = [
    ["2025-01-01", "OD", "OD-001", "Constitution du capital social", [["521", 10_000_000, 0], ["101", 0, 10_000_000]]],
    ["2025-01-05", "BAN", "BAN-001", "Achat de matériel de bureau", [["244", 1_500_000, 0], ["521", 0, 1_500_000]]],
    ["2025-01-10", "ACH", "ACH-001", "Achat de marchandises à crédit", [["601", 3_000_000, 0], ["401", 0, 3_000_000]]],
    ["2025-01-15", "VTE", "VTE-001", "Vente de marchandises à crédit", [["411", 5_000_000, 0], ["701", 0, 5_000_000]]],
    ["2025-01-20", "BAN", "BAN-002", "Encaissement client", [["521", 3_000_000, 0], ["411", 0, 3_000_000]]],
    ["2025-01-25", "BAN", "BAN-003", "Règlement fournisseur", [["401", 2_000_000, 0], ["521", 0, 2_000_000]]],
    ["2025-01-31", "BAN", "BAN-004", "Salaires de janvier", [["661", 800_000, 0], ["521", 0, 800_000]]],
    ["2025-02-15", "BAN", "BAN-005", "Loyer du bureau", [["622", 300_000, 0], ["521", 0, 300_000]]],
    ["2025-02-28", "BAN", "BAN-006", "Impôts et taxes", [["641", 150_000, 0], ["521", 0, 150_000]]],
    ["2025-06-30", "VTE", "VTE-002", "Vente de marchandises au comptant", [["521", 4_000_000, 0], ["701", 0, 4_000_000]]],
    ["2025-06-30", "ACH", "ACH-002", "Achat de marchandises au comptant", [["601", 2_500_000, 0], ["521", 0, 2_500_000]]],
    ["2025-12-31", "OD", "OD-002", "Dotation aux amortissements du matériel", [["681", 300_000, 0], ["284", 0, 300_000]]],
    ["2025-12-31", "OD", "OD-003", "Stock final de marchandises (inventaire)", [["31", 1_200_000, 0], ["6031", 0, 1_200_000]]],
    ["2025-12-31", "OD", "OD-004", "Impôt sur le résultat (30%)", [["89", 945_000, 0], ["521", 0, 945_000]]],
  ];

  return raw.map(([date, journalCode, reference, label, lines], index) => ({
    id: `oracle-${index + 1}`,
    idempotencyKey: `oracle-key-${index + 1}`,
    date,
    journalCode,
    reference,
    label,
    lines: lines.map(([accountCode, debit, credit]) => ({
      accountCode,
      debit: xof(debit),
      credit: xof(credit),
    })),
  }));
}

describe("Conformité SYSCOHADA révisé (oracle NEGOCE FICTIF SA 2025)", () => {
  it("reproduit exactement les résultats, le bilan, la clôture et les à-nouveaux de l'oracle", () => {
    let ledger = createLedger(FISCAL_YEAR_2025, ORACLE_ACCOUNTS);
    for (const entry of buildOracleEntries()) {
      ledger = postEntry(ledger, entry);
    }

    const result = closeFiscalYear(ledger, {
      closingDate: "2025-12-31",
      nextYearOpeningDate: "2026-01-01",
      idempotencyPrefix: "fy-2025",
    });

    // Cascade SYSCOHADA
    expect(result.cascade.RB).toBe(-1_200_000); // SF > SI -> RB négatif
    expect(result.cascade.XA).toBe(4_700_000); // Marge commerciale
    expect(result.cascade.XB).toBe(9_000_000); // Chiffre d'affaires
    expect(result.cascade.XC).toBe(4_250_000); // Valeur ajoutée (RI déduit avant VA)
    expect(result.cascade.XD).toBe(3_450_000); // EBE
    expect(result.cascade.XE).toBe(3_150_000); // Résultat d'exploitation
    expect(result.cascade.XG).toBe(3_150_000); // Résultat AO
    expect(result.cascade.XI).toBe(2_205_000); // Résultat net

    // Bilan
    expect(result.balanceSheet.isBalanced).toBe(true);
    expect(result.balanceSheet.totalAssets).toBe(13_205_000);
    expect(result.balanceSheet.totalLiabilitiesAndEquity).toBe(13_205_000);

    // Clôture & compte 131
    expect(result.account131CreditBalance).toBe(2_205_000);
    expect(result.closedLedger.fiscalYear.status).toBe("clos");
    expect(result.closingTrialBalance.isBalanced).toBe(true);

    // À-nouveaux
    expect(result.openingNextYear.isBalanced).toBe(true);
    expect(result.openingNextYear.totalDebit).toBe(13_505_000);
    expect(result.openingNextYear.totalCredit).toBe(13_505_000);

    // Verrouillage post-clôture
    expect(() =>
      postEntry(result.closedLedger, {
        id: "after-close",
        idempotencyKey: "after-close-key",
        date: "2025-12-31",
        journalCode: "OD",
        reference: "OD-999",
        label: "Écriture interdite après clôture",
        lines: [
          { accountCode: "521", debit: xof(1_000), credit: ZERO_XOF },
          { accountCode: "101", debit: ZERO_XOF, credit: xof(1_000) },
        ],
      }),
    ).toThrow(LedgerError);
  });

  it("gère proprement un exercice vide (aucune opération)", () => {
    const emptyLedger = createLedger(FISCAL_YEAR_2025, ORACLE_ACCOUNTS);
    const result = closeFiscalYear(emptyLedger, {
      closingDate: "2025-12-31",
      nextYearOpeningDate: "2026-01-01",
      idempotencyPrefix: "fy-empty",
    });

    expect(result.cascade.XI).toBe(0);
    expect(result.balanceSheet.isBalanced).toBe(true);
    expect(result.balanceSheet.totalAssets).toBe(0);
    expect(result.closingEntries).toHaveLength(0);
    expect(result.openingNextYear.lines).toHaveLength(0);
    expect(result.closedLedger.fiscalYear.status).toBe("clos");
  });
});
