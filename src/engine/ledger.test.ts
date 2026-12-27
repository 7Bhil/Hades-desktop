import { describe, expect, it } from "vitest";
import {
  LedgerError,
  computeTrialBalance,
  createLedger,
  postEntry,
  reverseEntry,
  type FiscalYear,
} from "./ledger";
import { ZERO_XOF, xof } from "./money";

const OPEN_YEAR: FiscalYear = {
  id: "fy-2026",
  startDate: "2026-01-01",
  endDate: "2026-12-31",
  status: "ouvert",
};

const CLOSED_YEAR: FiscalYear = {
  ...OPEN_YEAR,
  status: "clos",
};

const ACCOUNTS = ["411", "521", "601", "701"];

describe("ledger.ts (double entrée, immutabilité, contre-passation)", () => {
  it("enregistre une écriture équilibrée et calcule la balance générale", () => {
    let ledger = createLedger(OPEN_YEAR, ACCOUNTS);
    ledger = postEntry(ledger, {
      id: "e-1",
      idempotencyKey: "k-1",
      date: "2026-03-15",
      journalCode: "VTE",
      reference: "FAC-001",
      label: "Vente de marchandises",
      lines: [
        { accountCode: "411", debit: xof(500_000), credit: ZERO_XOF },
        { accountCode: "701", debit: ZERO_XOF, credit: xof(500_000) },
      ],
    });

    const balance = computeTrialBalance(ledger);
    expect(balance.isBalanced).toBe(true);
    expect(balance.totalDebit).toBe(500_000);
    expect(balance.totalCredit).toBe(500_000);
    expect(balance.rows).toEqual([
      {
        accountCode: "411",
        totalDebit: 500_000,
        totalCredit: 0,
        debitBalance: 500_000,
        creditBalance: 0,
      },
      {
        accountCode: "701",
        totalDebit: 0,
        totalCredit: 500_000,
        debitBalance: 0,
        creditBalance: 500_000,
      },
    ]);
  });

  it("rejette une écriture déséquilibrée", () => {
    const ledger = createLedger(OPEN_YEAR, ACCOUNTS);
    expect(() =>
      postEntry(ledger, {
        id: "e-bad",
        idempotencyKey: "k-bad",
        date: "2026-03-15",
        journalCode: "VTE",
        reference: "FAC-002",
        label: "Écriture déséquilibrée",
        lines: [
          { accountCode: "411", debit: xof(500_000), credit: ZERO_XOF },
          { accountCode: "701", debit: ZERO_XOF, credit: xof(400_000) },
        ],
      }),
    ).toThrowError(LedgerError);
  });

  it("rejette un compte inconnu du plan comptable", () => {
    const ledger = createLedger(OPEN_YEAR, ACCOUNTS);
    expect(() =>
      postEntry(ledger, {
        id: "e-unk",
        idempotencyKey: "k-unk",
        date: "2026-03-15",
        journalCode: "OD",
        reference: "OD-001",
        label: "Compte inconnu",
        lines: [
          { accountCode: "999", debit: xof(10_000), credit: ZERO_XOF },
          { accountCode: "521", debit: ZERO_XOF, credit: xof(10_000) },
        ],
      }),
    ).toThrow(/Compte inconnu/);
  });

  it("rejette toute écriture sur un exercice clos", () => {
    const ledger = createLedger(CLOSED_YEAR, ACCOUNTS);
    expect(() =>
      postEntry(ledger, {
        id: "e-closed",
        idempotencyKey: "k-closed",
        date: "2026-03-15",
        journalCode: "VTE",
        reference: "FAC-003",
        label: "Tentative sur exercice clos",
        lines: [
          { accountCode: "411", debit: xof(10_000), credit: ZERO_XOF },
          { accountCode: "701", debit: ZERO_XOF, credit: xof(10_000) },
        ],
      }),
    ).toThrow(/exercice clos/);
  });

  it("rejette un doublon sur la clé d'idempotence", () => {
    let ledger = createLedger(OPEN_YEAR, ACCOUNTS);
    const entry = {
      id: "e-1",
      idempotencyKey: "same-key",
      date: "2026-03-15",
      journalCode: "VTE",
      reference: "FAC-001",
      label: "Vente",
      lines: [
        { accountCode: "411", debit: xof(100_000), credit: ZERO_XOF },
        { accountCode: "701", debit: ZERO_XOF, credit: xof(100_000) },
      ],
    };
    ledger = postEntry(ledger, entry);
    expect(() => postEntry(ledger, { ...entry, id: "e-2" })).toThrow(/idempotence/);
  });

  it("annule une écriture uniquement par contre-passation sans modifier l'originale", () => {
    let ledger = createLedger(OPEN_YEAR, ACCOUNTS);
    ledger = postEntry(ledger, {
      id: "e-1",
      idempotencyKey: "k-1",
      date: "2026-03-15",
      journalCode: "VTE",
      reference: "FAC-001",
      label: "Vente erronée",
      lines: [
        { accountCode: "411", debit: xof(250_000), credit: ZERO_XOF },
        { accountCode: "701", debit: ZERO_XOF, credit: xof(250_000) },
      ],
    });

    ledger = reverseEntry(ledger, {
      targetEntryId: "e-1",
      reversalId: "e-1-rev",
      idempotencyKey: "k-1-rev",
      date: "2026-03-16",
      reference: "CP-001",
      reason: "Erreur de montant",
    });

    expect(ledger.entries).toHaveLength(2);
    expect(ledger.entries[1].reversalOfId).toBe("e-1");

    const balance = computeTrialBalance(ledger);
    expect(balance.isBalanced).toBe(true);
    expect(balance.rows.every((r) => r.debitBalance === 0 && r.creditBalance === 0)).toBe(true);
  });
});
