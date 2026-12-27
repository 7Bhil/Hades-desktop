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
      {/* Sidebar sombre encre profonde — contraste net cabinet financier */}
      <aside className="flex w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
              H
            </div>
            <div>
              <p className="text-sm font-semibold leading-none tracking-tight text-sidebar-foreground">
                Hades
              </p>
              <p className="mt-0.5 text-[11px] text-sidebar-muted">SYSCOHADA révisé</p>
            </div>
          </div>
        </div>

        <nav aria-label="Navigation principale" className="flex-1 space-y-0.5 p-2.5">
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
                    ? "bg-sidebar-accent text-sidebar-foreground"
                    : "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                )}
              >
                <Icon
                  className={cn("h-4 w-4 shrink-0", isActive ? "text-primary" : "text-sidebar-muted")}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border px-4 py-3">
          <div className="flex items-center justify-between text-xs text-sidebar-muted">
            <span className="font-mono">{fiscalYearLabel}</span>
            <span className="font-mono">XOF</span>
          </div>
        </div>
      </aside>

      {/* Zone de travail claire haute densité */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-card px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs font-medium text-muted-foreground">{fiscalYearLabel}</span>
            <span className="text-muted-foreground/40">/</span>
            <h1 className="truncate text-sm font-semibold text-foreground">{currentNav.label}</h1>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge variant={fiscalYearStatus === "ouvert" ? "success" : "neutral"}>
              {fiscalYearStatus === "ouvert" ? "Exercice ouvert" : "Exercice clos"}
            </Badge>
            <Badge variant="warning">
              <CloudOff className="h-3 w-3" aria-hidden="true" />
              Hors ligne
            </Badge>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl space-y-6 px-6 py-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
