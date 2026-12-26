import { describe, expect, it } from "vitest";
import { closeFiscalYear } from "../closing";
import { computeTrialBalance, createLedger, postEntry, type FiscalYear } from "../ledger";
import { ZERO_XOF, xof } from "../money";
import {
  computeAccountNetBalances,
  computeBalanceSheet,
  computeIncomeStatementCascade,
} from "../syscohada";
import { documentToCsv, generateAllDocuments } from "./generators";

const YEAR: FiscalYear = {
  id: "fy-2025",
  startDate: "2025-01-01",
  endDate: "2025-12-31",
  status: "ouvert",
};

describe("documents/generators.ts (10 documents SYSCOHADA)", () => {
  it("génère les 10 documents et produit un CSV valide après clôture", () => {
    let ledger = createLedger(YEAR, ["101", "131", "521", "601", "701"]);
    ledger = postEntry(ledger, {
      id: "e-1",
      idempotencyKey: "k-1",
      date: "2025-01-10",
      journalCode: "VTE",
      reference: "VTE-001",
      label: "Vente",
      lines: [
        { accountCode: "521", debit: xof(1_000_000), credit: ZERO_XOF },
        { accountCode: "701", debit: ZERO_XOF, credit: xof(1_000_000) },
      ],
    });

    const closingResult = closeFiscalYear(ledger, {
      closingDate: "2025-12-31",
      nextYearOpeningDate: "2026-01-01",
      idempotencyPrefix: "fy-2025",
    });

    const netBalances = computeAccountNetBalances(closingResult.closedLedger);
    const docs = generateAllDocuments({
      ledger: closingResult.closedLedger,
      accountLabels: { "131": "Résultat net", "521": "Banques", "701": "Ventes" },
      trialBalance: computeTrialBalance(closingResult.closedLedger),
      cascade: computeIncomeStatementCascade(netBalances),
      balanceSheet: computeBalanceSheet(netBalances, closingResult.cascade.XI),
      closingResult,
    });

    expect(docs).toHaveLength(10);
    expect(docs[0].id).toBe("journal-general");
    expect(docs[9].id).toBe("a-nouveaux");
    expect(docs[9].rows.length).toBeGreaterThan(0);

    const csv = documentToCsv(docs[0]);
    expect(csv.startsWith("\uFEFFDate;Journal;Pièce")).toBe(true);
  });
});
