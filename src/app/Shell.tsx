import type { ReactNode } from "react";
import { CloudOff } from "lucide-react";
import { Badge } from "../ui/primitives/Badge";
import { cn } from "../ui/cn";
import { NAV_ITEMS, type ScreenId } from "./navigation";

export interface ShellProps {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  fiscalYearLabel: string;
  fiscalYearStatus: "ouvert" | "clos";
  children: ReactNode;
}

export function Shell({
  activeScreen,
  onSelectScreen,
  fiscalYearLabel,
  fiscalYearStatus,
  children,
}: ShellProps) {
  const currentNav = NAV_ITEMS.find((item) => item.id === activeScreen) ?? NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Sidebar verticale fixe */}
      <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-card">
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          <div>
            <p className="text-sm font-bold tracking-tight text-foreground">Hades</p>
            <p className="text-xs text-muted-foreground">Clôture SYSCOHADA</p>
          </div>
          <Badge variant={fiscalYearStatus === "ouvert" ? "success" : "neutral"}>
            {fiscalYearStatus === "ouvert" ? "Ouvert" : "Clos"}
          </Badge>
        </div>

        <nav aria-label="Navigation principale" className="flex-1 space-y-1 p-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeScreen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectScreen(item.id)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors cursor-pointer",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Mode local</span>
            <span className="font-mono">XOF</span>
          </div>
        </div>
      </aside>

      {/* Zone principale */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card px-6">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">
              {currentNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-muted-foreground">{fiscalYearLabel}</span>
            <Badge variant="warning">
              <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
              Hors ligne
            </Badge>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
