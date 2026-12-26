import type { ReactNode } from "react";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { Button } from "../primitives/Button";
import { Card, CardContent } from "../primitives/Card";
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
        <CardContent className="space-y-3 p-6">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
          <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (state === "error") {
    return (
      <Card role="alert">
        <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">Une erreur est survenue</p>
              <p className="text-sm text-muted-foreground">{errorMessage}</p>
            </div>
          </div>
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Réessayer
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  if (state === "empty") {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Inbox className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">{emptyTitle}</p>
            <p className="max-w-md text-sm text-muted-foreground">{emptyDescription}</p>
          </div>
          {emptyActionLabel && onEmptyAction && (
            <Button size="sm" onClick={onEmptyAction} className="mt-2">
              {emptyActionLabel}
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  return <>{children}</>;
}
