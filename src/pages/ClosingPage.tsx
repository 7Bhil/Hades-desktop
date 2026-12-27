import { useState } from "react";
import { CheckCircle2, Lock } from "lucide-react";
import { useAccounting } from "../app/AccountingContext";
import { formatXof } from "../engine/money";
import type { SigCode } from "../engine/syscohada";
import { StatePanel } from "../ui/components/StatePanel";
import { Badge } from "../ui/primitives/Badge";
import { Button } from "../ui/primitives/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/primitives/Card";
import { Dialog } from "../ui/primitives/Dialog";

const SIG_ROWS: ReadonlyArray<{ code: SigCode; label: string }> = [
  { code: "XA", label: "Marge commerciale" },
  { code: "XB", label: "Chiffre d'affaires" },
  { code: "XC", label: "Valeur ajoutée" },
  { code: "XD", label: "Excédent brut d'exploitation (EBE)" },
  { code: "XE", label: "Résultat d'exploitation" },
  { code: "XF", label: "Résultat financier" },
  { code: "XG", label: "Résultat des activités ordinaires" },
  { code: "XH", label: "Résultat hors activités ordinaires" },
  { code: "XI", label: "Résultat net de l'exercice" },
];

export function ClosingPage() {
  const {
    ledger,
    trialBalance,
    cascade,
    balanceSheet,
    closingResult,
    executeClosing,
    loadSampleData,
    lastError,
  } = useAccounting();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isClosed = ledger.fiscalYear.status === "clos";
  const displayedCascade = closingResult ? closingResult.cascade : cascade;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Clôture de l'exercice {ledger.fiscalYear.startDate.slice(0, 4)}
          </h2>
          <p className="text-sm text-muted-foreground">
            Cascade SYSCOHADA (XA..XI), solde vers le compte 131, à-nouveaux et verrouillage
          </p>
        </div>

        <Badge variant={isClosed ? "neutral" : "success"}>
          {isClosed ? "Exercice clos et verrouillé" : "Exercice ouvert"}
        </Badge>
      </div>

      {lastError && (
        <Card role="alert">
          <CardContent className="p-4 text-sm text-destructive">{lastError}</CardContent>
        </Card>
      )}

      <StatePanel
        state={ledger.entries.length === 0 ? "empty" : "nominal"}
        emptyTitle="Aucune écriture à clôturer"
        emptyDescription="Chargez le jeu d'essai ou importez des écritures avant de lancer la clôture."
        emptyActionLabel="Charger le jeu d'essai"
        onEmptyAction={loadSampleData}
      >
        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="font-semibold text-foreground">
                Cascade du compte de résultat (SYSCOHADA révisé)
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                    <th className="px-4 py-2.5 font-medium">Réf.</th>
                    <th className="px-4 py-2.5 font-medium">Solde intermédiaire</th>
                    <th className="px-4 py-2.5 text-right font-medium">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {SIG_ROWS.map((row) => {
                    const isFinal = row.code === "XI";
                    return (
                      <tr
                        key={row.code}
                        className={
                          isFinal
                            ? "border-t border-border bg-muted/40 font-semibold"
                            : "border-b border-border/50"
                        }
                      >
                        <td className="px-4 py-2 font-mono text-xs font-semibold text-primary">
                          {row.code}
                        </td>
                        <td className="px-4 py-2">{row.label}</td>
                        <td className="px-4 py-2 text-right font-mono text-xs tabular-nums">
                          {formatXof(displayedCascade[row.code])}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {!isClosed ? (
            <Card>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    Prêt pour la clôture définitive
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Balance équilibrée ({trialBalance.isBalanced ? "OK" : "KO"}) — Bilan équilibré (
                    {balanceSheet.isBalanced ? "OK" : "KO"}). La clôture verrouille l'exercice et
                    génère les à-nouveaux.
                  </p>
                </div>

                <Button
                  disabled={!trialBalance.isBalanced || !balanceSheet.isBalanced}
                  onClick={() => setConfirmOpen(true)}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Clôturer l'exercice
                </Button>
              </CardContent>
            </Card>
          ) : (
            closingResult && (
              <Card>
                <CardContent className="space-y-2 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-success">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Exercice clos avec succès</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Compte 131 (Résultat net) :{" "}
                    <span className="font-mono font-semibold text-foreground">
                      {formatXof(closingResult.account131CreditBalance)}
                    </span>{" "}
                    — À-nouveaux N+1 équilibrés à{" "}
                    <span className="font-mono font-semibold text-foreground">
                      {formatXof(closingResult.openingNextYear.totalDebit)}
                    </span>{" "}
                    ({closingResult.openingNextYear.lines.length} lignes).
                  </p>
                </CardContent>
              </Card>
            )
          )}
        </div>
      </StatePanel>

      <Dialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirmer la clôture définitive"
        description={`Vous êtes sur le point de clôturer l'exercice ${ledger.fiscalYear.startDate.slice(0, 4)} avec un résultat net (XI) de ${formatXof(displayedCascade.XI)}. Cette action verrouille l'exercice et génère les à-nouveaux.`}
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={() => setConfirmOpen(false)}>
            Annuler
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              executeClosing();
              setConfirmOpen(false);
            }}
          >
            Confirmer la clôture
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
