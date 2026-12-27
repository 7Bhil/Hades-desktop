import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { closeFiscalYear, type ClosingResult } from "../engine/closing";
import {
  computeTrialBalance,
  createLedger,
  postEntry,
  reverseEntry,
  type FiscalYear,
  type JournalEntryInput,
  type Ledger,
  type TrialBalance,
} from "../engine/ledger";
import { xof } from "../engine/money";
import {
  computeAccountNetBalances,
  computeBalanceSheet,
  computeIncomeStatementCascade,
  type BalanceSheet,
  type IncomeStatementCascade,
} from "../engine/syscohada";
import {
  loadOrCreateLedger,
  persistEntry,
  persistFiscalYearStatus,
  resetFiscalYearStorage,
} from "../storage/db";

export const DEFAULT_ACCOUNT_LABELS: Readonly<Record<string, string>> = {
  "101": "Capital social",
  "131": "Résultat net : bénéfice",
  "244": "Matériel de bureau",
  "284": "Amortissements du matériel",
  "31": "Stock de marchandises",
  "401": "Fournisseurs",
  "411": "Clients",
  "521": "Banques",
  "571": "Caisse",
  "601": "Achats de marchandises",
  "6031": "Variation de stocks de marchandises",
  "622": "Locations",
  "641": "Impôts et taxes",
  "661": "Rémunérations du personnel",
  "681": "Dotations aux amortissements d'exploitation",
  "701": "Ventes de marchandises",
  "89": "Impôts sur le résultat",
};

const CURRENT_YEAR = new Date().getFullYear();

const INITIAL_FISCAL_YEAR: FiscalYear = {
  id: `fy-${CURRENT_YEAR}`,
  startDate: `${CURRENT_YEAR}-01-01`,
  endDate: `${CURRENT_YEAR}-12-31`,
  status: "ouvert",
};

function buildSampleEntries(): JournalEntryInput[] {
  const y = String(CURRENT_YEAR);
  const raw: Array<[string, string, string, string, Array<[string, number, number]>]> = [
    [`${y}-01-01`, "OD", "OD-001", "Constitution du capital social", [["521", 10_000_000, 0], ["101", 0, 10_000_000]]],
    [`${y}-01-05`, "BAN", "BAN-001", "Achat de matériel de bureau", [["244", 1_500_000, 0], ["521", 0, 1_500_000]]],
    [`${y}-01-10`, "ACH", "ACH-001", "Achat de marchandises à crédit", [["601", 3_000_000, 0], ["401", 0, 3_000_000]]],
    [`${y}-01-15`, "VTE", "VTE-001", "Vente de marchandises à crédit", [["411", 5_000_000, 0], ["701", 0, 5_000_000]]],
    [`${y}-01-20`, "BAN", "BAN-002", "Encaissement client", [["521", 3_000_000, 0], ["411", 0, 3_000_000]]],
    [`${y}-01-25`, "BAN", "BAN-003", "Règlement fournisseur", [["401", 2_000_000, 0], ["521", 0, 2_000_000]]],
    [`${y}-01-31`, "BAN", "BAN-004", "Salaires de janvier", [["661", 800_000, 0], ["521", 0, 800_000]]],
    [`${y}-02-15`, "BAN", "BAN-005", "Loyer du bureau", [["622", 300_000, 0], ["521", 0, 300_000]]],
    [`${y}-02-28`, "BAN", "BAN-006", "Impôts et taxes", [["641", 150_000, 0], ["521", 0, 150_000]]],
    [`${y}-06-30`, "VTE", "VTE-002", "Vente de marchandises au comptant", [["521", 4_000_000, 0], ["701", 0, 4_000_000]]],
    [`${y}-06-30`, "ACH", "ACH-002", "Achat de marchandises au comptant", [["601", 2_500_000, 0], ["521", 0, 2_500_000]]],
    [`${y}-12-31`, "OD", "OD-002", "Dotation aux amortissements du matériel", [["681", 300_000, 0], ["284", 0, 300_000]]],
    [`${y}-12-31`, "OD", "OD-003", "Stock final de marchandises (inventaire)", [["31", 1_200_000, 0], ["6031", 0, 1_200_000]]],
    [`${y}-12-31`, "OD", "OD-004", "Impôt sur le résultat (30%)", [["89", 945_000, 0], ["521", 0, 945_000]]],
  ];

  return raw.map(([date, journalCode, reference, label, lines], index) => ({
    id: `sample-${index + 1}`,
    idempotencyKey: `sample-key-${index + 1}`,
    date,
    journalCode,
    reference,
    label,
    lines: lines.map(([accountCode, debit, credit]) => ({
      accountCode,
      debit: xof(debit),
      credit: xof(credit),
    })),
  }));
}

export interface AccountingContextValue {
  ledger: Ledger;
  accountLabels: Readonly<Record<string, string>>;
  trialBalance: TrialBalance;
  cascade: IncomeStatementCascade;
  balanceSheet: BalanceSheet;
  closingResult: ClosingResult | null;
  isLoading: boolean;
  lastError: string | null;
  clearError: () => void;
  loadSampleData: () => void;
  resetEmpty: () => void;
  reverseJournalEntry: (targetEntryId: string, reason: string) => void;
  importEntries: (entries: readonly JournalEntryInput[]) => void;
  executeClosing: () => void;
}

const AccountingContext = createContext<AccountingContextValue | null>(null);

export function AccountingProvider({ children }: { children: ReactNode }) {
  const [ledger, setLedger] = useState<Ledger>(() =>
    createLedger(INITIAL_FISCAL_YEAR, Object.keys(DEFAULT_ACCOUNT_LABELS)),
  );
  const [closingResult, setClosingResult] = useState<ClosingResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastError, setLastError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadOrCreateLedger(INITIAL_FISCAL_YEAR, Object.keys(DEFAULT_ACCOUNT_LABELS))
      .then((loaded) => {
        if (active) {
          setLedger(loaded);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setLastError(
            err instanceof Error ? err.message : "Erreur de chargement de la base locale SQLite.",
          );
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const computed = useMemo(() => {
    const trialBalance = computeTrialBalance(ledger);
    const netBalances = computeAccountNetBalances(ledger);
    const cascade = computeIncomeStatementCascade(netBalances);
    const balanceSheet = computeBalanceSheet(netBalances, cascade.XI);
    return { trialBalance, cascade, balanceSheet };
  }, [ledger]);

  const loadSampleData = () => {
    void (async () => {
      try {
        await resetFiscalYearStorage(INITIAL_FISCAL_YEAR.id);
        let next = createLedger(INITIAL_FISCAL_YEAR, Object.keys(DEFAULT_ACCOUNT_LABELS));
        const entries = buildSampleEntries();
        for (const entry of entries) {
          next = postEntry(next, entry);
          await persistEntry(INITIAL_FISCAL_YEAR.id, entry, "post_entry");
        }
        setLedger(next);
        setClosingResult(null);
        setLastError(null);
      } catch (err) {
        setLastError(
          err instanceof Error ? err.message : "Erreur lors du chargement du jeu d'essai.",
        );
      }
    })();
  };

  const resetEmpty = () => {
    void (async () => {
      try {
        await resetFiscalYearStorage(ledger.fiscalYear.id);
        setLedger(createLedger(INITIAL_FISCAL_YEAR, Object.keys(DEFAULT_ACCOUNT_LABELS)));
        setClosingResult(null);
        setLastError(null);
      } catch (err) {
        setLastError(err instanceof Error ? err.message : "Erreur lors de la réinitialisation.");
      }
    })();
  };

  const reverseJournalEntry = (targetEntryId: string, reason: string) => {
    void (async () => {
      try {
        const seq = ledger.entries.length + 1;
        const next = reverseEntry(ledger, {
          targetEntryId,
          reversalId: `rev-${seq}`,
          idempotencyKey: `rev-key-${targetEntryId}-${seq}`,
          date: ledger.fiscalYear.endDate,
          reference: `CP-${String(seq).padStart(3, "0")}`,
          reason: reason.trim() || "Correction comptable",
        });
        const newEntry = next.entries[next.entries.length - 1];
        await persistEntry(ledger.fiscalYear.id, newEntry, "reverse_entry");
        setLedger(next);
        setLastError(null);
      } catch (err) {
        setLastError(
          err instanceof Error ? err.message : "Impossible de contre-passer l'écriture.",
        );
      }
    })();
  };

  const importEntries = (entries: readonly JournalEntryInput[]) => {
    void (async () => {
      try {
        let next = ledger;
        for (const entry of entries) {
          next = postEntry(next, entry);
          await persistEntry(ledger.fiscalYear.id, entry, "post_entry");
        }
        setLedger(next);
        setLastError(null);
      } catch (err) {
        setLastError(err instanceof Error ? err.message : "Erreur lors de l'import des écritures.");
      }
    })();
  };

  const executeClosing = () => {
    void (async () => {
      try {
        const result = closeFiscalYear(ledger, {
          closingDate: ledger.fiscalYear.endDate,
          nextYearOpeningDate: `${CURRENT_YEAR + 1}-01-01`,
          idempotencyPrefix: ledger.fiscalYear.id,
        });
        for (const entry of result.closingEntries) {
          await persistEntry(ledger.fiscalYear.id, entry, "closing_entry");
        }
        await persistFiscalYearStatus(ledger.fiscalYear.id, "clos");
        setLedger(result.closedLedger);
        setClosingResult(result);
        setLastError(null);
      } catch (err) {
        setLastError(err instanceof Error ? err.message : "Impossible de clôturer l'exercice.");
      }
    })();
  };

  return (
    <AccountingContext.Provider
      value={{
        ledger,
        accountLabels: DEFAULT_ACCOUNT_LABELS,
        trialBalance: computed.trialBalance,
        cascade: computed.cascade,
        balanceSheet: computed.balanceSheet,
        closingResult,
        isLoading,
        lastError,
        clearError: () => setLastError(null),
        loadSampleData,
        resetEmpty,
        reverseJournalEntry,
        importEntries,
        executeClosing,
      }}
    >
      {children}
    </AccountingContext.Provider>
  );
}

export function useAccounting(): AccountingContextValue {
  const ctx = useContext(AccountingContext);
  if (!ctx) {
    throw new Error("useAccounting doit être utilisé dans un AccountingProvider.");
  }
  return ctx;
}
