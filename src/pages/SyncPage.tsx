import { useCallback, useEffect, useState } from "react";
import { CloudOff, RefreshCw } from "lucide-react";
import { isTauriRuntime, loadSyncQueue, type SyncQueueRow } from "../storage/db";
import { StatePanel, type ViewState } from "../ui/components/StatePanel";
import { Badge } from "../ui/primitives/Badge";
import { Button } from "../ui/primitives/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/primitives/Card";

export function SyncPage() {
  const [queue, setQueue] = useState<readonly SyncQueueRow[]>([]);
  const [viewState, setViewState] = useState<ViewState>("loading");
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);

  const refresh = useCallback(() => {
    setViewState("loading");
    setErrorMessage(undefined);
    loadSyncQueue()
      .then((rows) => {
        setQueue(rows);
        setViewState(rows.length === 0 ? "empty" : "nominal");
      })
      .catch((err) => {
        setErrorMessage(
          err instanceof Error ? err.message : "Impossible de lire la file de synchronisation.",
        );
        setViewState("error");
      });
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const pendingCount = queue.filter((q) => q.status === "pending").length;
  const conflictCount = queue.filter((q) => q.status === "conflict").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Synchronisation</h2>
          <p className="text-sm text-muted-foreground">
            Mode offline-first : file locale idempotente en attente du serveur Laravel
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refresh}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Actualiser
          </Button>
          <Button size="sm" disabled>
            Synchroniser (serveur non configuré)
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>État de connexion</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2">
            <CloudOff className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Badge variant="warning">Hors ligne</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Opérations en attente</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-xl font-semibold tabular-nums">{pendingCount}</p>
            <p className="text-xs text-muted-foreground">
              {isTauriRuntime() ? "Stockage SQLite actif" : "Mode navigateur (mémoire)"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Conflits à arbitrer</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-xl font-semibold tabular-nums">{conflictCount}</p>
            <p className="text-xs text-muted-foreground">Aucune résolution silencieuse</p>
          </CardContent>
        </Card>
      </div>

      <StatePanel
        state={viewState}
        emptyTitle="Aucune opération en attente dans la file"
        emptyDescription="Chaque import, contre-passation ou clôture effectué dans Tauri apparaît ici avec sa clé d'idempotence."
        errorMessage={errorMessage}
        onRetry={refresh}
      >
        <Card>
          <CardHeader>
            <CardTitle>File locale de synchronisation (sync_queue)</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2 font-medium">#</th>
                  <th className="px-4 py-2 font-medium">Opération</th>
                  <th className="px-4 py-2 font-medium">Clé d'idempotence</th>
                  <th className="px-4 py-2 font-medium">Statut</th>
                  <th className="px-4 py-2 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((item) => (
                  <tr key={item.id} className="border-b border-border/50">
                    <td className="px-4 py-2 font-mono text-xs">{item.id}</td>
                    <td className="px-4 py-2 font-mono text-xs">{item.operation_type}</td>
                    <td className="px-4 py-2 font-mono text-xs text-muted-foreground">
                      {item.idempotency_key}
                    </td>
                    <td className="px-4 py-2">
                      <Badge
                        variant={
                          item.status === "synced"
                            ? "success"
                            : item.status === "conflict"
                              ? "destructive"
                              : "warning"
                        }
                      >
                        {item.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-muted-foreground">
                      {item.created_at}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </StatePanel>
    </div>
  );
}
