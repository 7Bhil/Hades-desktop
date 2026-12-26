import { useAccounting } from "../app/AccountingContext";
import { formatXof } from "../engine/money";
import { StatePanel } from "../ui/components/StatePanel";
import { Badge } from "../ui/primitives/Badge";
import { Card, CardContent } from "../ui/primitives/Card";

export function BalancePage() {
  const { trialBalance, accountLabels, loadSampleData } = useAccounting();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Balance générale</h2>
          <p className="text-sm text-muted-foreground">
            Sommes et soldes par compte avec contrôle d'équilibre
          </p>
        </div>
        <Badge variant={trialBalance.isBalanced ? "success" : "destructive"}>
          {trialBalance.isBalanced ? "Balance équilibrée" : "Balance déséquilibrée"}
        </Badge>
      </div>

      <StatePanel
        state={trialBalance.rows.length === 0 ? "empty" : "nominal"}
        emptyTitle="Balance vide"
        emptyDescription="Importez des opérations ou chargez le jeu d'essai pour calculer la balance générale."
        emptyActionLabel="Charger le jeu d'essai"
        onEmptyAction={loadSampleData}
      >
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Compte</th>
                  <th className="px-4 py-3 font-medium">Intitulé</th>
                  <th className="px-4 py-3 text-right font-medium">Total débit</th>
                  <th className="px-4 py-3 text-right font-medium">Total crédit</th>
                  <th className="px-4 py-3 text-right font-medium">Solde débiteur</th>
                  <th className="px-4 py-3 text-right font-medium">Solde créditeur</th>
                </tr>
              </thead>
              <tbody>
                {trialBalance.rows.map((row) => (
                  <tr key={row.accountCode} className="border-b border-border/60">
                    <td className="px-4 py-2.5 font-mono text-xs font-medium">{row.accountCode}</td>
                    <td className="px-4 py-2.5 text-foreground">
                      {accountLabels[row.accountCode] ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                      {formatXof(row.totalDebit)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                      {formatXof(row.totalCredit)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                      {row.debitBalance > 0 ? formatXof(row.debitBalance) : ""}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                      {row.creditBalance > 0 ? formatXof(row.creditBalance) : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-muted/50 font-semibold">
                  <td colSpan={2} className="px-4 py-3 text-xs uppercase tracking-wide">
                    Totaux
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                    {formatXof(trialBalance.totalDebit)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                    {formatXof(trialBalance.totalCredit)}
                  </td>
                  <td colSpan={2} className="px-4 py-3 text-right text-xs text-muted-foreground">
                    {trialBalance.isBalanced ? "Équilibre vérifié" : "Écart détecté"}
                  </td>
                </tr>
              </tfoot>
            </table>
          </CardContent>
        </Card>
      </StatePanel>
    </div>
  );
}
