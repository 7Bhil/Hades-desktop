import { describe, expect, it } from "vitest";
import { createLedger, type FiscalYear } from "../ledger";
import { detectColumnMapping, parseCsvText, validateImportedRows } from "./excelImport";

const YEAR: FiscalYear = {
  id: "fy-2025",
  startDate: "2025-01-01",
  endDate: "2025-12-31",
  status: "ouvert",
};

const LEDGER = createLedger(YEAR, ["411", "521", "601", "701"]);

describe("excelImport.ts (mapping, validation, rapport de rejets)", () => {
  it("détecte les colonnes et valide un CSV équilibré", () => {
    const csv = [
      "date;journal;piece;libelle;compte;debit;credit",
      "2025-01-15;VTE;VTE-001;Vente marchandises;411;500000;0",
      "2025-01-15;VTE;VTE-001;;701;0;500000",
    ].join("\n");

    const rows = parseCsvText(csv);
    const mapping = detectColumnMapping(rows[0]);
    const result = validateImportedRows(rows.slice(1), mapping, LEDGER);

    expect(result.rejections).toHaveLength(0);
    expect(result.validEntries).toHaveLength(1);
    expect(result.validEntries[0].reference).toBe("VTE-001");
    expect(result.validEntries[0].lines).toHaveLength(2);
  });

  it("rejette compte inconnu, flottant, date hors exercice et pièce déséquilibrée", () => {
    const csv = [
      "date,journal,piece,libelle,compte,debit,credit",
      "2024-12-31,VTE,OLD-001,Hors exercice,411,1000,0",
      "2025-02-01,VTE,BAD-ACC,Compte inconnu,999,1000,0",
      "2025-02-01,VTE,BAD-FLT,Flottant interdit,411,1000.50,0",
      "2025-02-02,VTE,UNBAL,Déséquilibrée,411,5000,0",
      "2025-02-02,VTE,UNBAL,Déséquilibrée,701,0,4000",
    ].join("\n");

    const rows = parseCsvText(csv);
    const mapping = detectColumnMapping(rows[0]);
    const result = validateImportedRows(rows.slice(1), mapping, LEDGER);

    expect(result.validEntries).toHaveLength(0);
    expect(result.rejections).toHaveLength(4);
    expect(result.rejections[0].reason).toMatch(/hors de l'exercice/);
    expect(result.rejections[1].reason).toMatch(/Compte inconnu/);
    expect(result.rejections[2].reason).toMatch(/entier XOF/);
    expect(result.rejections[3].reason).toMatch(/déséquilibrée/);
  });
});
