import { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import { useAccounting } from "../app/AccountingContext";
import { formatXof } from "../engine/money";
import { StatePanel } from "../ui/components/StatePanel";
import { Badge } from "../ui/primitives/Badge";
import { Button } from "../ui/primitives/Button";
import { Card, CardContent } from "../ui/primitives/Card";

export function LedgerPage() {
  const { ledger, accountLabels, loadSampleData, reverseJournalEntry, lastError, clearError } =
    useAccounting();
  const [query, setQuery] = useState("");

  const reversedIds = useMemo(
    () => new Set(ledger.entries.map((e) => e.reversalOfId).filter(Boolean)),
    [ledger.entries],
  );

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ledger.entries;
    return ledger.entries.filter(
      (entry) =>
        entry.reference.toLowerCase().includes(q) ||
        entry.label.toLowerCase().includes(q) ||
        entry.journalCode.toLowerCase().includes(q) ||
        entry.lines.some((l) => l.accountCode.toLowerCase().includes(q)),
    );
  }, [ledger.entries, query]);

  const isClosed = ledger.fiscalYear.status === "clos";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Opérations / Grand livre
          </h2>
          <p className="text-sm text-muted-foreground">
            Écritures immuables — correction uniquement par contre-passation
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer pièce, compte, libellé..."
            className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
      </div>

      {lastError && (
        <Card role="alert">
          <CardContent className="flex items-center justify-between p-4 text-sm text-destructive">
            <span>{lastError}</span>
            <Button variant="ghost" size="sm" onClick={clearError}>
              Fermer
            </Button>
          </CardContent>
        </Card>
      )}

      <StatePanel
        state={ledger.entries.length === 0 ? "empty" : "nominal"}
        emptyTitle="Grand livre vide"
        emptyDescription="Aucune écriture n'est encore enregistrée pour cet exercice."
        emptyActionLabel="Charger le jeu d'essai"
        onEmptyAction={loadSampleData}
      >
        <div className="space-y-3">
          {filteredEntries.map((entry) => {
            const isAlreadyReversed = reversedIds.has(entry.id);
            const isReversal = Boolean(entry.reversalOfId);

            return (
              <Card key={entry.id}>
                <CardContent className="p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{entry.date}</span>
                      <Badge variant="neutral">{entry.journalCode}</Badge>
                      <span className="font-mono text-xs font-semibold">{entry.reference}</span>
                      <span className="text-sm font-medium">{entry.label}</span>
                      {isReversal && <Badge variant="warning">Contre-passation</Badge>}
                      {isAlreadyReversed && <Badge variant="neutral">Annulée</Badge>}
                    </div>

                    {!isClosed && !isReversal && !isAlreadyReversed && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => reverseJournalEntry(entry.id, "Annulation manuelle")}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Contre-passer
                      </Button>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-muted-foreground">
                          <th className="py-1 pr-4 font-medium">Compte</th>
                          <th className="py-1 pr-4 font-medium">Intitulé</th>
                          <th className="py-1 pr-4 text-right font-medium">Débit</th>
                          <th className="py-1 text-right font-medium">Crédit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entry.lines.map((line, idx) => (
                          <tr key={`${entry.id}-${idx}`} className="border-t border-border/50">
                            <td className="py-1.5 pr-4 font-mono text-xs">{line.accountCode}</td>
                            <td className="py-1.5 pr-4 text-muted-foreground">
                              {accountLabels[line.accountCode] ?? "—"}
                            </td>
                            <td className="py-1.5 pr-4 text-right font-mono text-xs tabular-nums">
                              {line.debit > 0 ? formatXof(line.debit) : ""}
                            </td>
                            <td className="py-1.5 text-right font-mono text-xs tabular-nums">
                              {line.credit > 0 ? formatXof(line.credit) : ""}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </StatePanel>
    </div>
  );
}
