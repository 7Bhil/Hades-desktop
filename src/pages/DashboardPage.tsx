import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Lock,
  RotateCcw,
  Square,
} from "lucide-react";
import { useAccounting } from "../app/AccountingContext";
import type { ScreenId } from "../app/navigation";
import { formatXof, type Xof } from "../engine/money";
import { PageHeader } from "../ui/components/PageHeader";
import { StatePanel } from "../ui/components/StatePanel";
import { Badge } from "../ui/primitives/Badge";
import { Button } from "../ui/primitives/Button";
import { Card } from "../ui/primitives/Card";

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
  const year = ledger.fiscalYear.startDate.slice(0, 4);
  const activeCascade = closingResult ? closingResult.cascade : cascade;
  const activeBalance = closingResult ? closingResult.balanceSheet : balanceSheet;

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
          ? "Balance et bilan équilibrés"
          : "Déséquilibre comptable détecté",
      detail: `Total des mouvements : ${formatXof(trialBalance.totalDebit)}`,
      targetScreen: "balance",
      actionLabel: "Voir la balance",
    },
    {
      id: "depreciation",
      severity: hasDepreciation ? "ok" : "warning",
      title: hasDepreciation
        ? "Dotations aux amortissements (681) enregistrées"
        : "Aucune dotation aux amortissements (681)",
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
        ? "Inventaire de stock (31 / 603) présent"
        : "Aucun mouvement d'inventaire de stock",
      detail: hasInventory
        ? "La variation de stock entre dans la marge commerciale (XA)."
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
    index: string;
    label: string;
    done: boolean;
    screen: ScreenId;
  }> = [
    { id: "1", index: "01", label: "Importer", done: !isEmpty, screen: "import" },
    {
      id: "2",
      index: "02",
      label: "Contrôler",
      done: !isEmpty && trialBalance.isBalanced && activeBalance.isBalanced,
      screen: "balance",
    },
    { id: "3", index: "03", label: "Revoir les soldes", done: !isEmpty, screen: "closing" },
    { id: "4", index: "04", label: "Clôturer", done: isClosed, screen: "closing" },
    { id: "5", index: "05", label: "Éditer les états", done: isClosed, screen: "documents" },
  ];

  const ca = activeCascade.XB;
  const cascadeRows: ReadonlyArray<{
    code: string;
    label: string;
    formula: string;
    value: Xof;
    result: boolean;
  }> = [
    { code: "XA", label: "Marge commerciale", formula: "TA − (RA + RB)", value: activeCascade.XA, result: true },
    { code: "XB", label: "Chiffre d'affaires", formula: "TA + TB + TC + TD", value: activeCascade.XB, result: true },
    { code: "XC", label: "Valeur ajoutée", formula: "XA + production − consommations − RI", value: activeCascade.XC, result: true },
    { code: "XD", label: "Excédent brut d'exploitation", formula: "XC − RK", value: activeCascade.XD, result: true },
    { code: "XE", label: "Résultat d'exploitation", formula: "XD + TJ − RL", value: activeCascade.XE, result: true },
    { code: "XF", label: "Résultat financier", formula: "Produits financiers − charges financières", value: activeCascade.XF, result: true },
    { code: "XG", label: "Résultat des activités ordinaires", formula: "XE + XF", value: activeCascade.XG, result: true },
    { code: "XH", label: "Résultat hors activités ordinaires", formula: "Produits HAO − charges HAO", value: activeCascade.XH, result: true },
  ];

  const recentEntries = [...ledger.entries].slice(-6).reverse();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`Exercice ${year} · ${ledger.entries.length} écriture${ledger.entries.length > 1 ? "s" : ""} au grand livre`}
        title="Poste de pilotage"
        description="Contrôles, soldes significatifs de gestion et situation patrimoniale avant clôture."
        actions={
          !isEmpty ? (
            <>
              <Button variant="ghost" size="sm" onClick={resetEmpty}>
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                Réinitialiser
              </Button>
              <Button variant="outline" size="sm" onClick={loadSampleData}>
                Jeu d'essai {year}
              </Button>
              <Button size="sm" onClick={() => onNavigate(isClosed ? "documents" : "closing")}>
                {isClosed ? (
                  <>
                    <FileText className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    Éditer les documents
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    Préparer la clôture
                  </>
                )}
              </Button>
            </>
          ) : undefined
        }
      />

      <StatePanel
        state={isEmpty ? "empty" : "nominal"}
        emptyTitle={`L'exercice ${year} attend ses premières écritures`}
        emptyDescription="Importez votre fichier Excel ou CSV d'opérations, ou chargez le jeu d'essai pour parcourir les contrôles, la cascade SYSCOHADA et les documents."
        emptyActionLabel={`Charger le jeu d'essai ${year}`}
        onEmptyAction={loadSampleData}
      >
        <div className="space-y-8">
          {/* Sommaire de clôture : folios numérotés, sans cartes */}
          <section aria-label="Progression de la clôture" className="border-y border-border">
            <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-5 sm:divide-x sm:divide-y-0">
              {steps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onNavigate(step.screen)}
                  className="group flex items-center gap-3 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary cursor-pointer"
                >
                  <span className="font-mono text-[11px] text-muted-foreground">{step.index}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-foreground">
                      {step.label}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {step.done ? "Étape franchie" : "À faire"}
                    </span>
                  </span>
                  {step.done ? (
                    <Check className="h-4 w-4 shrink-0 text-success" strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Square className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" strokeWidth={1.5} aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            {/* État comptable : cascade SYSCOHADA composée comme un grand livre */}
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-end justify-between gap-3 px-6 pt-6 pb-4">
                <div>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Compte de résultat · SYSCOHADA révisé
                  </p>
                  <h3 className="mt-1 font-display text-[24px] leading-tight font-medium text-foreground">
                    Soldes significatifs de gestion
                  </h3>
                </div>
                <div className="flex items-center gap-3">
                  {isClosed && (
                    <span
                      aria-label="Exercice clôturé"
                      className="rotate-[-3deg] rounded-sm border-2 border-primary/70 px-2 py-0.5 font-display text-[13px] font-medium text-primary"
                    >
                      Clôturé
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-muted-foreground">% du CA (XB)</span>
                </div>
              </div>

              <div className="px-6">
                {cascadeRows.map((row, index) => {
                  const pctText = ca > 0 ? `${((row.value / ca) * 100).toFixed(1)} %` : "—";
                  return (
                    <div
                      key={row.code}
                      className={`grid grid-cols-[32px_minmax(0,1fr)_auto] items-baseline gap-x-4 py-3 ${
                        index === 0 ? "border-t border-border" : "border-t border-border/60"
                      }`}
                    >
                      <span className="font-mono text-[11px] text-muted-foreground">{row.code}</span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-foreground">{row.label}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                          {row.formula}
                        </p>
                      </div>
                      <div className="flex items-baseline justify-end gap-4 font-mono tabular-nums">
                        <span className="hidden w-14 text-right text-[11px] text-muted-foreground sm:inline">
                          {pctText}
                        </span>
                        <span className="text-[13px] font-medium text-foreground">
                          {formatXof(row.value)}
                        </span>
                      </div>
                    </div>
                  );
                })}

                <div className="mt-2 flex flex-wrap items-end justify-between gap-4 border-t-2 border-foreground/75 py-5">
                  <div className="flex items-baseline gap-4">
                    <span className="font-mono text-[11px] text-primary">XI</span>
                    <div>
                      <p className="font-display text-[20px] leading-none font-medium text-foreground">
                        Résultat net de l'exercice
                      </p>
                      <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                        XG + XH − RQ − RS
                      </p>
                    </div>
                  </div>
                  <div className="flex items-baseline gap-4 font-mono tabular-nums">
                    <span className="hidden w-14 text-right text-[11px] text-muted-foreground sm:inline">
                      {ca > 0 ? `${((activeCascade.XI / ca) * 100).toFixed(1)} %` : "—"}
                    </span>
                    <span className="text-[26px] leading-none font-medium text-primary">
                      {formatXof(activeCascade.XI)}
                    </span>
                  </div>
                </div>
              </div>
            </Card>

            {/* Situation patrimoniale */}
            <Card className="flex flex-col">
              <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-4">
                <div>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Bilan au {ledger.fiscalYear.endDate.split("-").reverse().join("/")}
                  </p>
                  <h3 className="mt-1 font-display text-[24px] leading-tight font-medium text-foreground">
                    Situation patrimoniale
                  </h3>
                </div>
                <Badge variant={activeBalance.isBalanced ? "success" : "destructive"}>
                  {activeBalance.isBalanced ? "Équilibré" : "Écart"}
                </Badge>
              </div>

              <div className="flex-1 px-6 pb-6">
                <p className="border-t border-border pt-4 font-mono text-[11px] text-muted-foreground">
                  Actif
                </p>
                <dl className="mt-2 space-y-0">
                  {[
                    ["Actif immobilisé net", activeBalance.fixedAssetsNet],
                    ["Stocks et créances", activeBalance.currentAssetsTotal],
                    ["Trésorerie active", activeBalance.cashAssets],
                  ].map(([label, amount]) => (
                    <div
                      key={String(label)}
                      className="flex items-baseline justify-between gap-4 border-b border-border/50 py-2.5"
                    >
                      <dt className="text-[13px] text-secondary-foreground">{label}</dt>
                      <dd className="whitespace-nowrap font-mono text-[13px] tabular-nums text-foreground">
                        {formatXof(amount as Xof)}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="flex items-baseline justify-between gap-4 border-b-2 border-foreground/70 py-3">
                  <span className="text-[13px] font-medium text-foreground">Total actif</span>
                  <span className="whitespace-nowrap font-mono text-[14px] font-medium tabular-nums text-foreground">
                    {formatXof(activeBalance.totalAssets)}
                  </span>
                </div>

                <p className="pt-5 font-mono text-[11px] text-muted-foreground">Passif</p>
                <dl className="mt-2 space-y-0">
                  {[
                    ["Capitaux propres", activeBalance.equity],
                    ["Dettes et passif circulant", activeBalance.currentLiabilities],
                  ].map(([label, amount]) => (
                    <div
                      key={String(label)}
                      className="flex items-baseline justify-between gap-4 border-b border-border/50 py-2.5"
                    >
                      <dt className="text-[13px] text-secondary-foreground">{label}</dt>
                      <dd className="whitespace-nowrap font-mono text-[13px] tabular-nums text-foreground">
                        {formatXof(amount as Xof)}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="flex items-baseline justify-between gap-4 border-b-2 border-foreground/70 py-3">
                  <span className="text-[13px] font-medium text-foreground">Total passif</span>
                  <span className="whitespace-nowrap font-mono text-[14px] font-medium tabular-nums text-foreground">
                    {formatXof(activeBalance.totalAssets)}
                  </span>
                </div>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            {/* Contrôles */}
            <Card>
              <div className="flex items-baseline justify-between gap-3 px-6 pt-6 pb-4">
                <h3 className="text-[15px] font-medium text-foreground">Contrôles de clôture</h3>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {vigilanceItems.length} point{vigilanceItems.length > 1 ? "s" : ""}
                </span>
              </div>
              <div className="divide-y divide-border/60 border-t border-border">
                {vigilanceItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-4 px-6 py-3.5"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      {item.severity === "ok" ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-success"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className={
                            item.severity === "error"
                              ? "mt-0.5 h-4 w-4 shrink-0 text-destructive"
                              : "mt-0.5 h-4 w-4 shrink-0 text-warning"
                          }
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-foreground">{item.title}</p>
                        <p className="mt-0.5 text-[12px] leading-5 text-muted-foreground">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.targetScreen)}
                      className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-primary transition-colors duration-150 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                    >
                      {item.actionLabel}
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </Card>

            {/* Dernières opérations */}
            <Card>
              <div className="flex items-baseline justify-between gap-3 px-6 pt-6 pb-4">
                <h3 className="text-[15px] font-medium text-foreground">Dernières opérations</h3>
                <button
                  type="button"
                  onClick={() => onNavigate("ledger")}
                  className="flex items-center gap-1 text-[12px] font-medium text-primary transition-colors duration-150 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                >
                  Tout voir
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <div className="divide-y divide-border/60 border-t border-border">
                {recentEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="grid grid-cols-[84px_36px_minmax(0,1fr)_auto] items-baseline gap-3 px-6 py-2.5"
                  >
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {entry.date.split("-").reverse().join("/")}
                    </span>
                    <span className="font-mono text-[11px] text-secondary-foreground">
                      {entry.journalCode}
                    </span>
                    <span className="truncate text-[13px] text-foreground">{entry.label}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {entry.reference}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </StatePanel>
    </div>
  );
}
