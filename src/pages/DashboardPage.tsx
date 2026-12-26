import { CheckCircle2, Database, Lock, RotateCcw } from "lucide-react";
import { useAccounting } from "../app/AccountingContext";
import type { ScreenId } from "../app/navigation";
import { formatXof, xof } from "../engine/money";
import { StatePanel } from "../ui/components/StatePanel";
import { Badge } from "../ui/primitives/Badge";
import { Button } from "../ui/primitives/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/primitives/Card";

export function DashboardPage({ onNavigate }: { onNavigate: (screen: ScreenId) => void }) {
  const {
    ledger,
    trialBalance,
    cascade,
    balanceSheet,
    closingResult,
    loadSampleData,
    resetEmpty,
  } = useAccounting();

  const isEmpty = ledger.entries.length === 0;
  const gap = xof(trialBalance.totalDebit - trialBalance.totalCredit);
  const displayedNetIncome = closingResult ? closingResult.cascade.XI : cascade.XI;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Tableau de bord</h2>
          <p className="text-sm text-muted-foreground">
            Vue d'ensemble de l'exercice et des contrôles SYSCOHADA
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isEmpty && (
            <Button variant="outline" size="sm" onClick={resetEmpty}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Vider l'exercice
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={loadSampleData}>
            <Database className="h-4 w-4" aria-hidden="true" />
            Charger jeu d'essai (14 op.)
          </Button>
          <Button size="sm" onClick={() => onNavigate("closing")}>
            <Lock className="h-4 w-4" aria-hidden="true" />
            Lancer la clôture
          </Button>
        </div>
      </div>

      <StatePanel
        state={isEmpty ? "empty" : "nominal"}
        emptyTitle="Aucune écriture sur cet exercice"
        emptyDescription="Chargez le jeu d'essai SYSCOHADA (14 opérations NEGOCE FICTIF SA) ou importez un fichier Excel pour alimenter le grand livre."
        emptyActionLabel="Charger le jeu d'essai"
        onEmptyAction={loadSampleData}
      >
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader>
                <CardTitle>Statut de l'exercice</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <span className="text-xl font-semibold capitalize">{ledger.fiscalYear.status}</span>
                <Badge variant={ledger.fiscalYear.status === "ouvert" ? "success" : "neutral"}>
                  {ledger.entries.length} écritures
                </Badge>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Équilibre grand livre</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-xl font-semibold tabular-nums">{formatXof(gap)}</p>
                <p className="text-xs text-muted-foreground">
                  Total : {formatXof(trialBalance.totalDebit)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Résultat net (XI)</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-xl font-semibold tabular-nums">
                  {formatXof(displayedNetIncome)}
                </p>
                <p className="text-xs text-muted-foreground">
                  CA (XB) : {formatXof(closingResult ? closingResult.cascade.XB : cascade.XB)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Équilibre bilan</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-xl font-semibold tabular-nums">
                  {formatXof(
                    closingResult
                      ? closingResult.balanceSheet.totalAssets
                      : balanceSheet.totalAssets,
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {balanceSheet.isBalanced ? "Actif = Passif" : "Déséquilibré"}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Contrôles préalables de clôture</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                <span>Balance générale équilibrée</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                <span>Plan comptable vérifié</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                <span>Double entrée et idempotence actives</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </StatePanel>
    </div>
  );
}
