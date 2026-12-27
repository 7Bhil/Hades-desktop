import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Database,
  FileText,
  Lock,
  RotateCcw,
} from "lucide-react";
import { useAccounting } from "../app/AccountingContext";
import type { ScreenId } from "../app/navigation";
import { formatXof, type Xof } from "../engine/money";
import { StatePanel } from "../ui/components/StatePanel";
import { Badge } from "../ui/primitives/Badge";
import { Button } from "../ui/primitives/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/primitives/Card";

interface VigilanceItem {
  id: string;
  severity: "ok" | "warning" | "error";
  title: string;
  detail: string;
  targetScreen: ScreenId;
  actionLabel: string;
}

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
  const isClosed = ledger.fiscalYear.status === "clos";
  const activeCascade = closingResult ? closingResult.cascade : cascade;
  const activeBalance = closingResult ? closingResult.balanceSheet : balanceSheet;
  const readyDocsCount = isClosed ? 10 : isEmpty ? 0 : 7;

  // Détection de points de vigilance comptables réels
  const hasDepreciation = ledger.entries.some((e) =>
    e.lines.some((l) => l.accountCode.startsWith("681")),
  );
  const hasInventory = ledger.entries.some((e) =>
    e.lines.some((l) => l.accountCode.startsWith("31") || l.accountCode.startsWith("603")),
  );
  const hasSuspense471 = trialBalance.rows.some(
    (r) => r.accountCode.startsWith("471") && (r.debitBalance > 0 || r.creditBalance > 0),
  );

  const vigilanceItems: VigilanceItem[] = [
    {
      id: "balance",
      severity: trialBalance.isBalanced && activeBalance.isBalanced ? "ok" : "error",
      title:
        trialBalance.isBalanced && activeBalance.isBalanced
          ? "Balance générale et Bilan équilibrés"
          : "Déséquilibre comptable détecté",
      detail: `Total mouvements : ${formatXof(trialBalance.totalDebit)}`,
      targetScreen: "balance",
      actionLabel: "Voir balance",
    },
    {
      id: "depreciation",
      severity: hasDepreciation ? "ok" : "warning",
      title: hasDepreciation
        ? "Dotations aux amortissements (681) enregistrées"
        : "Aucune dotation aux amortissements (681) détectée",
      detail: hasDepreciation
        ? "Les dotations d'exploitation figurent au grand livre."
        : "Vérifiez si des immobilisations doivent être amorties avant clôture.",
      targetScreen: "ledger",
      actionLabel: "Vérifier",
    },
    {
      id: "inventory",
      severity: hasInventory ? "ok" : "warning",
      title: hasInventory
        ? "Écritures d'inventaire de stock (31 / 603) présentes"
        : "Aucun mouvement d'inventaire de stock détecté",
      detail: hasInventory
        ? "La variation de stock est intégrée à la marge commerciale (XA)."
        : "Confirmez avec le comptable si un stock final doit être constaté.",
      targetScreen: "ledger",
      actionLabel: "Vérifier",
    },
    ...(hasSuspense471
      ? [
          {
            id: "suspense-471",
            severity: "warning" as const,
            title: "Compte d'attente 471 non soldé",
            detail: "Les comptes d'attente doivent être apurés avant la clôture définitive.",
            targetScreen: "balance" as ScreenId,
            actionLabel: "Inspecter",
          },
        ]
      : []),
  ];

  const steps: ReadonlyArray<{
    id: string;
    label: string;
    done: boolean;
    screen: ScreenId;
  }> = [
    { id: "1", label: "1. Importer opérations", done: !isEmpty, screen: "import" },
    {
      id: "2",
      label: "2. Contrôler équilibre",
      done: !isEmpty && trialBalance.isBalanced && activeBalance.isBalanced,
      screen: "balance",
    },
    { id: "3", label: "3. Revoir XA..XI & Bilan", done: !isEmpty, screen: "closing" },
    { id: "4", label: "4. Clôturer l'exercice", done: isClosed, screen: "closing" },
    { id: "5", label: `5. Documents (${readyDocsCount}/10)`, done: isClosed, screen: "documents" },
  ];

  const ca = activeCascade.XB;
  const cascadeBars: ReadonlyArray<{
    code: string;
    label: string;
    formula: string;
    value: Xof;
  }> = [
    { code: "XA", label: "Marge commerciale", formula: "TA − (RA + RB)", value: activeCascade.XA },
    { code: "XB", label: "Chiffre d'affaires", formula: "TA + TB + TC + TD", value: activeCascade.XB },
    { code: "XC", label: "Valeur ajoutée", formula: "XA + prod. − conso. − RI", value: activeCascade.XC },
    { code: "XD", label: "Excédent brut d'exploitation", formula: "XC − RK", value: activeCascade.XD },
    { code: "XE", label: "Résultat d'exploitation", formula: "XD + TJ − RL", value: activeCascade.XE },
    { code: "XF", label: "Résultat financier", formula: "Produits fin. − Charges fin.", value: activeCascade.XF },
    { code: "XG", label: "Résultat activités ordinaires", formula: "XE + XF", value: activeCascade.XG },
    { code: "XH", label: "Résultat HAO", formula: "Produits HAO − Charges HAO", value: activeCascade.XH },
    { code: "XI", label: "Résultat net de l'exercice", formula: "XG + XH − RQ − RS", value: activeCascade.XI },
  ];

  const recentEntries = [...ledger.entries].slice(-5).reverse();

  return (
    <div className="space-y-6">
      {/* En-tête poste de pilotage */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Poste de pilotage — Exercice {ledger.fiscalYear.startDate.slice(0, 4)}
          </h2>
          <p className="text-sm text-muted-foreground">
            Progression de la clôture SYSCOHADA, points de vigilance et synthèse financière
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isEmpty && (
            <Button variant="outline" size="sm" onClick={resetEmpty}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Réinitialiser
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={loadSampleData}>
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            Jeu d'essai 2026
          </Button>
          <Button size="sm" onClick={() => onNavigate(isClosed ? "documents" : "closing")}>
            {isClosed ? (
              <>
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Exporter les 10 documents
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Préparer la clôture
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Parcours de clôture en 5 étapes */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
        {steps.map((step) => (
          <button
            key={step.id}
            type="button"
            onClick={() => onNavigate(step.screen)}
            className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2.5 text-left text-xs font-medium transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
          >
            {step.done ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <Circle className="h-4 w-4 shrink-0 text-muted-foreground/50" aria-hidden="true" />
            )}
            <span className="truncate text-foreground">{step.label}</span>
          </button>
        ))}
      </div>

      <StatePanel
        state={isEmpty ? "empty" : "nominal"}
        emptyTitle={`Exercice ${ledger.fiscalYear.startDate.slice(0, 4)} prêt à être alimenté`}
        emptyDescription="Importez votre fichier Excel/CSV d'opérations ou chargez le jeu d'essai 2026 pour démarrer les contrôles de clôture."
        emptyActionLabel="Charger le jeu d'essai 2026"
        onEmptyAction={loadSampleData}
      >
        <div className="space-y-6">
          {/* Synthèse financière : Cascade SYSCOHADA + Structure Bilan */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-3">
                <CardTitle className="text-foreground font-semibold">
                  Soldes significatifs de gestion (XA à XI)
                </CardTitle>
                <span className="font-mono text-xs text-muted-foreground">% du CA (XB)</span>
              </CardHeader>
              <CardContent className="space-y-2.5 pt-4">
                {cascadeBars.map((item) => {
                  const ratio = ca > 0 ? Math.max(0, Math.min(100, (item.value / ca) * 100)) : 0;
                  const pctText = ca > 0 ? `${((item.value / ca) * 100).toFixed(1)} %` : "—";
                  const isFinal = item.code === "XI";

                  return (
                    <div key={item.code} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 shrink-0 font-mono font-semibold text-primary">
                            {item.code}
                          </span>
                          <span
                            className={
                              isFinal
                                ? "truncate font-semibold text-foreground"
                                : "truncate text-foreground"
                            }
                          >
                            {item.label}
                          </span>
                          <span className="hidden truncate font-mono text-[11px] text-muted-foreground sm:inline">
                            ({item.formula})
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                          <span className="w-12 text-right text-muted-foreground">{pctText}</span>
                          <span
                            className={
                              isFinal
                                ? "w-28 text-right font-bold text-foreground"
                                : "w-28 text-right font-medium"
                            }
                          >
                            {formatXof(item.value)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={isFinal ? "h-full bg-primary" : "h-full bg-primary/65"}
                          style={{ width: `${ratio}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-3">
                <CardTitle className="text-foreground font-semibold">Structure du Bilan</CardTitle>
                <Badge variant={activeBalance.isBalanced ? "success" : "destructive"}>
                  {activeBalance.isBalanced ? "Équilibré" : "Écart"}
                </Badge>
              </CardHeader>
              <CardContent className="divide-y divide-border/60 pt-2 text-xs">
                <div className="flex items-center justify-between py-2">
                  <span className="text-muted-foreground">Actif immobilisé net</span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatXof(activeBalance.fixedAssetsNet)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-muted-foreground">Actif circulant (stocks + créances)</span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatXof(activeBalance.currentAssetsTotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-muted-foreground">Trésorerie actif</span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatXof(activeBalance.cashAssets)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 font-semibold text-foreground">
                  <span>TOTAL ACTIF / PASSIF</span>
                  <span className="font-mono tabular-nums">
                    {formatXof(activeBalance.totalAssets)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-muted-foreground">Capitaux propres (résultat inclus)</span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatXof(activeBalance.equity)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-muted-foreground">Dettes & passif circulant</span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatXof(activeBalance.currentLiabilities)}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Centre de vigilance + Activité récente */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="border-b border-border pb-3">
                <CardTitle className="text-foreground font-semibold">
                  Contrôles et points de vigilance
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border/60 p-0">
                {vigilanceItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {item.severity === "ok" ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-success"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className={
                            item.severity === "error"
                              ? "mt-0.5 h-4 w-4 shrink-0 text-destructive"
                              : "mt-0.5 h-4 w-4 shrink-0 text-warning"
                          }
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {item.title}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{item.detail}</p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onNavigate(item.targetScreen)}
                    >
                      {item.actionLabel}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-3">
                <CardTitle className="text-foreground font-semibold">
                  Dernières opérations ({ledger.entries.length})
                </CardTitle>
                <Button variant="ghost" size="sm" onClick={() => onNavigate("ledger")}>
                  Tout voir
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </CardHeader>
              <CardContent className="divide-y divide-border/60 p-0">
                {recentEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-muted-foreground">{entry.date}</span>
                      <Badge variant="neutral">{entry.journalCode}</Badge>
                      <span className="truncate font-medium text-foreground">{entry.label}</span>
                    </div>
                    <span className="shrink-0 font-mono font-medium text-muted-foreground">
                      {entry.reference}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </StatePanel>
    </div>
  );
}
