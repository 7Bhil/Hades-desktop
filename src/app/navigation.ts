import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Lock,
  RefreshCw,
  Scale,
  Settings,
} from "lucide-react";

export type ScreenId =
  | "dashboard"
  | "import"
  | "ledger"
  | "balance"
  | "closing"
  | "documents"
  | "sync"
  | "settings";

export interface NavItem {
  id: ScreenId;
  label: string;
  description: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: readonly NavItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    description: "Vue d'ensemble de l'exercice et des contrôles",
    icon: LayoutDashboard,
  },
  {
    id: "import",
    label: "Import Excel",
    description: "Chargement, correspondance des colonnes et validation",
    icon: FileSpreadsheet,
  },
  {
    id: "ledger",
    label: "Grand livre",
    description: "Opérations comptables et contre-passations",
    icon: BookOpen,
  },
  {
    id: "balance",
    label: "Balance",
    description: "Balance générale et contrôles d'équilibre",
    icon: Scale,
  },
  {
    id: "closing",
    label: "Clôture",
    description: "Contrôles préalables, résultat net et verrouillage",
    icon: Lock,
  },
  {
    id: "documents",
    label: "Documents",
    description: "Les 10 documents SYSCOHADA (aperçu, PDF, Excel)",
    icon: FileText,
  },
  {
    id: "sync",
    label: "Synchronisation",
    description: "File locale offline-first et arbitrage des conflits",
    icon: RefreshCw,
  },
  {
    id: "settings",
    label: "Paramètres",
    description: "Entreprise, exercice, plan comptable et serveur",
    icon: Settings,
  },
];
