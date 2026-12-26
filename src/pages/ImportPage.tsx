import { useMemo, useState, type ChangeEvent } from "react";
import { readSheet } from "read-excel-file/browser";
import { AlertCircle, CheckCircle2, FileSpreadsheet, Upload } from "lucide-react";
import { useAccounting } from "../app/AccountingContext";
import {
  detectColumnMapping,
  parseCsvText,
  validateImportedRows,
  type ColumnMapping,
  type ImportField,
  type RawRow,
} from "../engine/import/excelImport";
import { Badge } from "../ui/primitives/Badge";
import { Button } from "../ui/primitives/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/primitives/Card";

const FIELD_LABELS: Record<ImportField, string> = {
  date: "Date",
  journalCode: "Journal",
  reference: "Pièce",
  label: "Libellé",
  accountCode: "Compte",
  debit: "Débit (XOF)",
  credit: "Crédit (XOF)",
};

export function ImportPage() {
  const { ledger, importEntries } = useAccounting();
  const [fileName, setFileName] = useState<string | null>(null);
  const [headers, setHeaders] = useState<RawRow>([]);
  const [dataRows, setDataRows] = useState<RawRow[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  const isClosed = ledger.fiscalYear.status === "clos";

  const handleFile = async (file: File) => {
    setParseError(null);
    setImportedCount(null);
    setFileName(file.name);

    try {
      let rows: RawRow[];
      if (file.name.toLowerCase().endsWith(".csv")) {
        const text = await file.text();
        rows = parseCsvText(text);
      } else {
        rows = await readSheet(file);
      }

      if (rows.length < 2) {
        setParseError("Le fichier doit contenir au moins une ligne d'en-tête et une ligne de données.");
        setHeaders([]);
        setDataRows([]);
        setMapping(null);
        return;
      }

      setHeaders(rows[0]);
      setDataRows(rows.slice(1));
      setMapping(detectColumnMapping(rows[0]));
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : "Impossible de lire le fichier Excel ou CSV.",
      );
    }
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const validation = useMemo(() => {
    if (!mapping || dataRows.length === 0) return null;
    return validateImportedRows(dataRows, mapping, ledger);
  }, [dataRows, mapping, ledger]);

  const handleImport = () => {
    if (!validation || validation.validEntries.length === 0) return;
    importEntries(validation.validEntries);
    setImportedCount(validation.validEntries.length);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-foreground">Import Excel / CSV</h2>
        <p className="text-sm text-muted-foreground">
          Correspondance de colonnes paramétrable, contrôle ligne par ligne et rapport de rejets
        </p>
      </div>

      {isClosed && (
        <Card role="alert">
          <CardContent className="p-4 text-sm text-destructive">
            L'exercice est clos : l'import de nouvelles écritures est bloqué.
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-6">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 p-8 text-center transition-colors hover:bg-muted/50">
            <Upload className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                {fileName ? `Fichier chargé : ${fileName}` : "Sélectionnez un fichier .xlsx ou .csv"}
              </p>
              <p className="text-xs text-muted-foreground">
                Colonnes attendues : Date, Journal, Pièce, Libellé, Compte, Débit, Crédit
              </p>
            </div>
            <input
              type="file"
              accept=".xlsx,.csv"
              disabled={isClosed}
              onChange={onInputChange}
              className="sr-only"
            />
          </label>
        </CardContent>
      </Card>

      {parseError && (
        <Card role="alert">
          <CardContent className="flex items-center gap-2 p-4 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{parseError}</span>
          </CardContent>
        </Card>
      )}

      {importedCount !== null && (
        <Card>
          <CardContent className="flex items-center gap-2 p-4 text-sm text-success">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {importedCount} écriture(s) importée(s) et enregistrée(s) dans le grand livre local.
            </span>
          </CardContent>
        </Card>
      )}

      {mapping && headers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Correspondance des colonnes</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(Object.keys(FIELD_LABELS) as ImportField[]).map((field) => (
              <label key={field} className="space-y-1 text-xs">
                <span className="font-medium text-muted-foreground">{FIELD_LABELS[field]}</span>
                <select
                  value={mapping[field] === null ? "" : String(mapping[field])}
                  onChange={(e) => {
                    const val = e.target.value === "" ? null : Number(e.target.value);
                    setMapping((prev) => (prev ? { ...prev, [field]: val } : prev));
                  }}
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <option value="">— Non associée —</option>
                  {headers.map((h, idx) => (
                    <option key={idx} value={idx}>
                      Col {idx + 1} : {String(h ?? "(vide)")}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </CardContent>
        </Card>
      )}

      {validation && (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <FileSpreadsheet className="h-5 w-5 text-primary" aria-hidden="true" />
                <Badge variant="success">{validation.validEntries.length} écriture(s) valide(s)</Badge>
                <Badge variant={validation.rejections.length > 0 ? "destructive" : "neutral"}>
                  {validation.rejections.length} rejet(s)
                </Badge>
              </div>

              <Button
                disabled={isClosed || validation.validEntries.length === 0}
                onClick={handleImport}
              >
                Importer {validation.validEntries.length} écriture(s) valide(s)
              </Button>
            </CardContent>
          </Card>

          {validation.rejections.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Rapport de rejets ligne par ligne</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                      <th className="px-4 py-2 font-medium">Ligne</th>
                      <th className="px-4 py-2 font-medium">Pièce</th>
                      <th className="px-4 py-2 font-medium">Motif du rejet</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validation.rejections.map((rej, idx) => (
                      <tr key={idx} className="border-b border-border/50">
                        <td className="px-4 py-2 font-mono text-xs">{rej.rowNumber}</td>
                        <td className="px-4 py-2 font-mono text-xs">{rej.reference || "—"}</td>
                        <td className="px-4 py-2 text-destructive">{rej.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
