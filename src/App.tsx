import { useState } from "react";
import { AccountingProvider, useAccounting } from "./app/AccountingContext";
import { Shell } from "./app/Shell";
import { NAV_ITEMS, type ScreenId } from "./app/navigation";
import { BalancePage } from "./pages/BalancePage";
import { ClosingPage } from "./pages/ClosingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { ImportPage } from "./pages/ImportPage";
import { LedgerPage } from "./pages/LedgerPage";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/primitives/Card";

function AppContent() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>("dashboard");
  const { ledger } = useAccounting();

  const currentNav = NAV_ITEMS.find((item) => item.id === activeScreen) ?? NAV_ITEMS[0];

  const renderScreen = () => {
    switch (activeScreen) {
      case "dashboard":
        return <DashboardPage onNavigate={setActiveScreen} />;
      case "import":
        return <ImportPage />;
      case "ledger":
        return <LedgerPage />;
      case "balance":
        return <BalancePage />;
      case "closing":
        return <ClosingPage />;
      case "documents":
        return <DocumentsPage />;
      default:
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {currentNav.label}
              </h2>
              <p className="text-sm text-muted-foreground">{currentNav.description}</p>
            </div>
            <Card>
              <CardHeader>
                <CardTitle>Module en cours de préparation</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                L'écran <strong className="text-foreground">{currentNav.label}</strong> sera
                branché lors de la prochaine étape (import Excel, exports PDF/Excel, SQLite et
                synchronisation).
              </CardContent>
            </Card>
          </div>
        );
    }
  };

  return (
    <Shell
      activeScreen={activeScreen}
      onSelectScreen={setActiveScreen}
      fiscalYearLabel={`Exercice ${ledger.fiscalYear.startDate.slice(0, 4)}`}
      fiscalYearStatus={ledger.fiscalYear.status}
    >
      {renderScreen()}
    </Shell>
  );
}

export function App() {
  return (
    <AccountingProvider>
      <AppContent />
    </AccountingProvider>
  );
}

export default App;
