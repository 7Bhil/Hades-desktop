import { useState, type FormEvent } from "react";
import { CheckCircle2, Save } from "lucide-react";
import { useAccounting } from "../app/AccountingContext";
import { Badge } from "../ui/primitives/Badge";
import { Button } from "../ui/primitives/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/primitives/Card";

interface LocalSettings {
  companyName: string;
  taxRatePercent: string;
  serverUrl: string;
}

const STORAGE_KEY = "hades.desktop.settings.v1";

function readInitialSettings(): LocalSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as LocalSettings;
    }
  } catch {
    // Fallback par défaut si localStorage indisponible
  }
  return {
    companyName: "NEGOCE FICTIF SA",
    taxRatePercent: "30",
    serverUrl: "",
  };
}

export function SettingsPage() {
  const { ledger, accountLabels } = useAccounting();
  const [settings, setSettings] = useState<LocalSettings>(readInitialSettings);
  const [saved, setSaved] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  };

  const accounts = Object.entries(accountLabels).sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-foreground">Paramètres</h2>
        <p className="text-sm text-muted-foreground">
          Identité entreprise, exercice courant, serveur backend et plan comptable SYSCOHADA
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Configuration générale</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-muted-foreground">Raison sociale</span>
              <input
                type="text"
                value={settings.companyName}
                onChange={(e) => {
                  setSettings((prev) => ({ ...prev, companyName: e.target.value }));
                  setSaved(false);
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-muted-foreground">
                Taux d'IS indicatif (%)
              </span>
              <input
                type="number"
                min={0}
                max={100}
                value={settings.taxRatePercent}
                onChange={(e) => {
                  setSettings((prev) => ({ ...prev, taxRatePercent: e.target.value }));
                  setSaved(false);
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>

            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="font-medium text-muted-foreground">
                URL du serveur Hades (Laravel API)
              </span>
              <input
                type="url"
                placeholder="https://api.hades.exemple.com"
                value={settings.serverUrl}
                onChange={(e) => {
                  setSettings((prev) => ({ ...prev, serverUrl: e.target.value }));
                  setSaved(false);
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 sm:col-span-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>Exercice :</span>
                <span className="font-mono text-foreground">
                  {ledger.fiscalYear.startDate} → {ledger.fiscalYear.endDate}
                </span>
                <Badge variant="neutral">Devise : XOF</Badge>
              </div>

              <div className="flex items-center gap-3">
                {saved && (
                  <span className="inline-flex items-center gap-1 text-xs text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Enregistré
                  </span>
                )}
                <Button type="submit" size="sm">
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Enregistrer
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Plan comptable actif ({accounts.length} comptes)</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map(([code, label]) => (
            <div
              key={code}
              className="flex items-center gap-2 rounded-md border border-border/60 px-3 py-1.5 text-sm"
            >
              <span className="font-mono text-xs font-semibold text-primary">{code}</span>
              <span className="truncate text-muted-foreground">{label}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
