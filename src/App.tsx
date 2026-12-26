import { useState } from "react";
import { AccountingProvider, useAccounting } from "./app/AccountingContext";
import { Shell } from "./app/Shell";
import type { ScreenId } from "./app/navigation";
import { BalancePage } from "./pages/BalancePage";
import { ClosingPage } from "./pages/ClosingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { ImportPage } from "./pages/ImportPage";
import { LedgerPage } from "./pages/LedgerPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SyncPage } from "./pages/SyncPage";

function AppContent() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>("dashboard");
  const { ledger } = useAccounting();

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
      case "sync":
        return <SyncPage />;
      case "settings":
        return <SettingsPage />;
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
