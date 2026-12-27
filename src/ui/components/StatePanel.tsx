import type { ReactNode } from "react";
import { AlertCircle, BookOpen, RefreshCw } from "lucide-react";
import { Button } from "../primitives/Button";
import { Card } from "../primitives/Card";
import { Skeleton } from "../primitives/Skeleton";

export type ViewState = "loading" | "nominal" | "empty" | "error";

export interface StatePanelProps {
  state: ViewState;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  errorMessage?: string;
  onRetry?: () => void;
  children: ReactNode;
}

export function StatePanel({
  state,
  emptyTitle = "Aucune donnée disponible",
  emptyDescription = "Aucun élément n'a encore été enregistré pour cet exercice.",
  emptyActionLabel,
  onEmptyAction,
  errorMessage = "Impossible de charger les données locales. Vérifiez l'état du stockage et réessayez.",
  onRetry,
  children,
}: StatePanelProps) {
  if (state === "loading") {
    return (
      <Card aria-busy="true" aria-label="Chargement en cours">
        <div className="space-y-4 px-6 py-6">
          <Skeleton className="h-6 w-1/4" />
          <Skeleton className="h-4 w-2/3" />
          <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </Card>
    );
  }

  if (state === "error") {
    return (
      <Card role="alert">
        <div className="flex flex-col items-start gap-4 px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Une erreur est survenue</p>
              <p className="text-sm text-muted-foreground">{errorMessage}</p>
            </div>
          </div>
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Réessayer
            </Button>
          )}
        </div>
      </Card>
    );
  }

  if (state === "empty") {
    return (
      <Card className="rule-double overflow-hidden border-t-0">
        <div className="flex flex-col gap-6 px-8 py-10 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-xl">
            <div className="mb-4 flex items-center gap-2 text-muted-foreground">
              <BookOpen className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span className="font-mono text-[11px]">Grand livre non ouvert</span>
            </div>
            <p className="font-display text-[26px] leading-tight font-medium text-foreground">
              {emptyTitle}
            </p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{emptyDescription}</p>
            {emptyActionLabel && onEmptyAction && (
              <Button onClick={onEmptyAction} className="mt-5">
                {emptyActionLabel}
              </Button>
            )}
          </div>
          <div
            aria-hidden="true"
            className="hidden h-20 w-20 shrink-0 rotate-[-3deg] items-center justify-center rounded-lg border-2 border-primary/35 text-primary/55 sm:flex"
          >
            <span className="font-display text-[30px] leading-none font-medium">H</span>
          </div>
        </div>
      </Card>
    );
  }

  return <>{children}</>;
}
