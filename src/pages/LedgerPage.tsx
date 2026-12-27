import { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import { useAccounting } from "../app/AccountingContext";
import { formatXof } from "../engine/money";
import { StatePanel } from "../ui/components/StatePanel";
import { Badge } from "../ui/primitives/Badge";
import { Button } from "../ui/primitives/Button";
import { Card, CardContent } from "../ui/primitives/Card";
import { Dialog } from "../ui/primitives/Dialog";

export function LedgerPage() {
  const { ledger, accountLabels, loadSampleData, reverseJournalEntry, lastError, clearError } =
    useAccounting();
  const [query, setQuery] = useState("");
  const [reversalTarget, setReversalTarget] = useState<{ id: string; reference: string } | null>(
    null,
  );
  const [reversalReason, setReversalReason] = useState("");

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

  const confirmReversal = () => {
    if (!reversalTarget) return;
    reverseJournalEntry(reversalTarget.id, reversalReason);
    setReversalTarget(null);
    setReversalReason("");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Opérations / Grand livre
          </h2>
          <p className="text-sm text-muted-foreground">
            Registre comptable immuable — correction uniquement par contre-passation
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer par pièce, compte, journal, libellé..."
            className="h-9 w-full rounded-md border border-input bg-card pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
      </div>

      {lastError && (
        <Card role="alert">
          <CardContent className="flex items-center justify-between p-3 text-sm text-destructive">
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
        {/* Vrai tableau comptable dense pleine largeur */}
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Jnl</th>
                  <th className="px-3 py-2.5">Pièce</th>
                  <th className="px-3 py-2.5">Compte</th>
                  <th className="px-3 py-2.5">Libellé / Intitulé</th>
                  <th className="px-3 py-2.5 text-right">Débit</th>
                  <th className="px-3 py-2.5 text-right">Crédit</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((entry) => {
                  const isAlreadyReversed = reversedIds.has(entry.id);
                  const isReversal = Boolean(entry.reversalOfId);

                  return entry.lines.map((line, idx) => {
                    const isFirst = idx === 0;
                    return (
                      <tr
                        key={`${entry.id}-${idx}`}
                        className={
                          isFirst
                            ? "border-t border-border hover:bg-muted/30"
                            : "border-t border-border/30 hover:bg-muted/30"
                        }
                      >
                        <td className="px-3 py-2 font-mono text-muted-foreground">
                          {isFirst ? entry.date : ""}
                        </td>
                        <td className="px-3 py-2">
                          {isFirst && <Badge variant="neutral">{entry.journalCode}</Badge>}
                        </td>
                        <td className="px-3 py-2 font-mono font-medium text-foreground">
                          {isFirst ? entry.reference : ""}
                        </td>
                        <td className="px-3 py-2 font-mono font-semibold text-primary">
                          {line.accountCode}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={isFirst ? "font-medium text-foreground" : "text-muted-foreground"}>
                              {isFirst
                                ? entry.label
                                : (accountLabels[line.accountCode] ?? line.accountCode)}
                            </span>
                            {isFirst && isReversal && <Badge variant="warning">Contre-passation</Badge>}
                            {isFirst && isAlreadyReversed && <Badge variant="neutral">Annulée</Badge>}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground">
                          {line.debit > 0 ? formatXof(line.debit) : ""}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground">
                          {line.credit > 0 ? formatXof(line.credit) : ""}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {isFirst && !isClosed && !isReversal && !isAlreadyReversed && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setReversalTarget({ id: entry.id, reference: entry.reference })
                              }
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              Contre-passer
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </StatePanel>

      <Dialog
        open={Boolean(reversalTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setReversalTarget(null);
            setReversalReason("");
          }
        }}
        title={`Contre-passer la pièce ${reversalTarget?.reference ?? ""}`}
        description="L'écriture d'origine reste intacte dans le grand livre. Une écriture d'annulation en miroir sera créée."
      >
        <div className="space-y-4">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-muted-foreground">Motif de la contre-passation</span>
            <input
              type="text"
              value={reversalReason}
              onChange={(e) => setReversalReason(e.target.value)}
              placeholder="Ex. Erreur de montant ou de compte"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setReversalTarget(null)}>
              Annuler
            </Button>
            <Button variant="destructive" size="sm" onClick={confirmReversal}>
              Confirmer la contre-passation
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
