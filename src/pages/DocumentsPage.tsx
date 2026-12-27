import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { useAccounting } from "../app/AccountingContext";
import {
  documentToCsv,
  generateAllDocuments,
  type DocumentId,
  type GeneratedDocument,
} from "../engine/documents/generators";
import { PageHeader } from "../ui/components/PageHeader";
import { StatePanel } from "../ui/components/StatePanel";
import { Badge } from "../ui/primitives/Badge";
import { Button } from "../ui/primitives/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/primitives/Card";

function downloadCsv(doc: GeneratedDocument) {
  const csv = documentToCsv(doc);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = doc.fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export function DocumentsPage() {
  const { ledger, accountLabels, trialBalance, cascade, balanceSheet, closingResult, loadSampleData } =
    useAccounting();
  const [selectedId, setSelectedId] = useState<DocumentId>("balance-generale");

  const documents = useMemo(
    () =>
      generateAllDocuments({
        ledger,
        accountLabels,
        trialBalance,
        cascade,
        balanceSheet,
        closingResult,
      }),
    [ledger, accountLabels, trialBalance, cascade, balanceSheet, closingResult],
  );

  const selectedDoc = documents.find((d) => d.id === selectedId) ?? documents[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="10 états · SYSCOHADA révisé"
        title="Documents comptables"
        description="Prévisualisation, export Excel (CSV UTF-8) et impression PDF."
        actions={
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Imprimer / PDF
          </Button>
        }
      />

      <StatePanel
        state={ledger.entries.length === 0 ? "empty" : "nominal"}
        emptyTitle="Aucun document disponible"
        emptyDescription="Chargez le jeu d'essai ou importez des écritures pour produire les 10 documents SYSCOHADA."
        emptyActionLabel="Charger le jeu d'essai"
        onEmptyAction={loadSampleData}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Liste des 10 documents */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Liste des documents</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 p-2">
              {documents.map((doc) => {
                const locked = doc.requiresClosing && !closingResult;
                const isSelected = doc.id === selectedDoc.id;

                return (
                  <div
                    key={doc.id}
                    className={`flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm ${
                      isSelected ? "bg-primary/10 text-primary" : "hover:bg-muted"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(doc.id)}
                      className="flex min-w-0 flex-1 items-center text-left text-[13px] font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span className="truncate" title={doc.title}>
                        {doc.title}
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {locked ? (
                        <Badge variant="neutral">Après clôture</Badge>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => downloadCsv(doc)}
                          aria-label={`Exporter ${doc.title} en CSV`}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Aperçu du document sélectionné */}
          <Card className="lg:col-span-3">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{selectedDoc.title}</CardTitle>
              {(!selectedDoc.requiresClosing || closingResult) && (
                <Button variant="outline" size="sm" onClick={() => downloadCsv(selectedDoc)}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Exporter Excel (CSV)
                </Button>
              )}
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              {selectedDoc.requiresClosing && !closingResult ? (
                <p className="p-6 text-sm text-muted-foreground">
                  Ce document sera généré automatiquement une fois l'exercice clôturé dans l'écran
                  Clôture.
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-xs text-muted-foreground">
                      {selectedDoc.headers.map((header) => (
                        <th key={header} className="whitespace-nowrap px-3 py-2 font-medium">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedDoc.rows.map((row, idx) => (
                      <tr key={idx} className="border-b border-border/50">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="whitespace-nowrap px-3 py-2 font-mono text-xs tabular-nums"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      </StatePanel>
    </div>
  );
}
