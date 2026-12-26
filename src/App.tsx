import { useState } from "react";
import { Shell } from "./app/Shell";
import { NAV_ITEMS, type ScreenId } from "./app/navigation";
import { StatePanel, type ViewState } from "./ui/components/StatePanel";
import { Badge } from "./ui/primitives/Badge";
import { Button } from "./ui/primitives/Button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/primitives/Card";

export function App() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>("dashboard");
  const [previewState, setPreviewState] = useState<ViewState>("nominal");

  const currentNav = NAV_ITEMS.find((item) => item.id === activeScreen) ?? NAV_ITEMS[0];

  return (
    <Shell
      activeScreen={activeScreen}
      onSelectScreen={setActiveScreen}
      fiscalYearLabel="Exercice 2026"
      fiscalYearStatus="ouvert"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">{currentNav.label}</h2>
          <p className="text-sm text-muted-foreground">{currentNav.description}</p>
        </div>

        {/* Sélecteur temporaire pour vérifier les 4 états DESIGN-SYSTEM sur chaque écran */}
        <div className="flex items-center gap-1 rounded-md border border-border bg-card p-1">
          {(["nominal", "loading", "empty", "error"] as const).map((state) => (
            <Button
              key={state}
              size="sm"
              variant={previewState === state ? "primary" : "ghost"}
              onClick={() => setPreviewState(state)}
            >
              {state}
            </Button>
          ))}
        </div>
      </div>

      <StatePanel
        state={previewState}
        emptyTitle={`Aucune donnée dans « ${currentNav.label} »`}
        emptyDescription="Importez un fichier Excel d'opérations pour alimenter le grand livre et activer cet écran."
        emptyActionLabel="Aller à l'import Excel"
        onEmptyAction={() => {
          setActiveScreen("import");
          setPreviewState("nominal");
        }}
        onRetry={() => setPreviewState("nominal")}
      >
        {activeScreen === "dashboard" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader>
                <CardTitle>Statut de l'exercice</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <span className="text-xl font-semibold">Ouvert</span>
                <Badge variant="success">Conforme</Badge>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Équilibre grand livre</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-xl font-semibold tabular-nums">0 XOF</p>
                <p className="text-xs text-muted-foreground">Écart débit / crédit</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Résultat net provisoire</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-xl font-semibold tabular-nums">0 XOF</p>
                <p className="text-xs text-muted-foreground">Rubrique XI SYSCOHADA</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Anomalies détectées</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-xl font-semibold tabular-nums">0</p>
                <p className="text-xs text-muted-foreground">Contrôles préalables</p>
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Écran initialisé</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              L'écran <strong className="text-foreground">{currentNav.label}</strong> est prêt à
              être branché sur le moteur comptable local et SQLite.
            </CardContent>
          </Card>
        )}
      </StatePanel>
    </Shell>
  );
}

export default App;
