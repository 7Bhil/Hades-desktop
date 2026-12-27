import type { ReactNode } from "react";
import { HardDrive } from "lucide-react";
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
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <aside className="flex w-[264px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="flex items-center gap-3 border-b border-sidebar-border px-5 py-5">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-foreground/70 bg-card after:absolute after:inset-[3px] after:rounded-[5px] after:border after:border-foreground/15">
            <span className="font-display text-[21px] leading-none font-medium text-foreground">
              H
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-display text-[22px] leading-none font-medium tracking-[-0.01em] text-sidebar-foreground">
              Hades
            </p>
            <p className="mt-1.5 font-mono text-[10px] leading-none text-sidebar-muted">
              Clôture SYSCOHADA
            </p>
          </div>
        </div>

        <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-2 font-mono text-[10px] text-sidebar-muted">Sommaire</p>
          <div className="space-y-0.5">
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
                    "relative flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-left text-[13px] font-medium",
                    "transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-foreground shadow-[0_1px_0_hsl(var(--foreground)/0.04)] before:absolute before:top-2 before:bottom-2 before:left-0 before:w-[2px] before:rounded-full before:bg-primary"
                      : "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-foreground" : "text-sidebar-muted",
                    )}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="space-y-2 border-t border-sidebar-border px-5 py-4">
          <div className="flex items-center gap-2 text-[11px] text-sidebar-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
            <span>Base locale SQLite</span>
          </div>
          <div className="flex items-center justify-between font-mono text-[11px] text-sidebar-muted">
            <span>{fiscalYearLabel}</span>
            <span>XOF</span>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-background px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="text-xs text-muted-foreground">{fiscalYearLabel}</span>
            <span className="text-muted-foreground/45">/</span>
            <span className="truncate font-display text-[17px] font-medium text-foreground">
              {currentNav.label}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge variant={fiscalYearStatus === "ouvert" ? "success" : "neutral"}>
              {fiscalYearStatus === "ouvert" ? "Exercice ouvert" : "Exercice clos"}
            </Badge>
            <Badge variant="neutral">
              <HardDrive className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
              Stockage local
            </Badge>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="sheet-enter mx-auto w-full max-w-[1400px] px-8 py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
