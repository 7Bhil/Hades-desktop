import Database from "@tauri-apps/plugin-sql";
import {
  createLedger,
  postEntry,
  type FiscalYear,
  type FiscalYearStatus,
  type JournalEntryInput,
  type Ledger,
} from "../engine/ledger";
import { xof } from "../engine/money";

const DB_URL = "sqlite:hades.db";

interface FiscalYearRow {
  id: string;
  start_date: string;
  end_date: string;
  status: FiscalYearStatus;
}

interface JournalEntryRow {
  id: string;
  fiscal_year_id: string;
  idempotency_key: string;
  entry_date: string;
  journal_code: string;
  reference: string;
  label: string;
  reversal_of_id: string | null;
}

interface JournalLineRow {
  entry_id: string;
  account_code: string;
  label: string | null;
  debit: number;
  credit: number;
}

let dbPromise: Promise<Database> | null = null;

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

async function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = Database.load(DB_URL);
  }
  return dbPromise;
}

export async function loadOrCreateLedger(
  defaultFiscalYear: FiscalYear,
  accountCodes: Iterable<string>,
): Promise<Ledger> {
  if (!isTauriRuntime()) {
    return createLedger(defaultFiscalYear, accountCodes);
  }

  const db = await getDb();
  const years = await db.select<FiscalYearRow[]>(
    "SELECT id, start_date, end_date, status FROM fiscal_years WHERE id = $1",
    [defaultFiscalYear.id],
  );

  let fiscalYear: FiscalYear = defaultFiscalYear;
  if (years.length === 0) {
    await db.execute(
      "INSERT INTO fiscal_years (id, start_date, end_date, status) VALUES ($1, $2, $3, $4)",
      [
        defaultFiscalYear.id,
        defaultFiscalYear.startDate,
        defaultFiscalYear.endDate,
        defaultFiscalYear.status,
      ],
    );
  } else {
    fiscalYear = {
      id: years[0].id,
      startDate: years[0].start_date,
      endDate: years[0].end_date,
      status: years[0].status,
    };
  }

  const entries = await db.select<JournalEntryRow[]>(
    `SELECT id, fiscal_year_id, idempotency_key, entry_date, journal_code, reference, label, reversal_of_id
     FROM journal_entries
     WHERE fiscal_year_id = $1
     ORDER BY entry_date ASC, rowid ASC`,
    [fiscalYear.id],
  );

  if (entries.length === 0) {
    return createLedger(fiscalYear, accountCodes);
  }

  const lines = await db.select<JournalLineRow[]>(
    `SELECT l.entry_id, l.account_code, l.label, l.debit, l.credit
     FROM journal_lines l
     INNER JOIN journal_entries e ON e.id = l.entry_id
     WHERE e.fiscal_year_id = $1
     ORDER BY l.id ASC`,
    [fiscalYear.id],
  );

  const linesByEntry = new Map<string, JournalLineRow[]>();
  for (const line of lines) {
    const bucket = linesByEntry.get(line.entry_id) ?? [];
    bucket.push(line);
    linesByEntry.set(line.entry_id, bucket);
  }

  // Reconstruit le Ledger en passant par le moteur (vérifie tous les invariants au chargement)
  let ledger = createLedger({ ...fiscalYear, status: "ouvert" }, accountCodes);
  for (const entry of entries) {
    const entryLines = linesByEntry.get(entry.id) ?? [];
    ledger = postEntry(ledger, {
      id: entry.id,
      idempotencyKey: entry.idempotency_key,
      date: entry.entry_date,
      journalCode: entry.journal_code,
      reference: entry.reference,
      label: entry.label,
      reversalOfId: entry.reversal_of_id ?? undefined,
      lines: entryLines.map((l) => ({
        accountCode: l.account_code,
        label: l.label ?? undefined,
        debit: xof(l.debit),
        credit: xof(l.credit),
      })),
    });
  }

  if (fiscalYear.status === "clos") {
    return {
      ...ledger,
      fiscalYear: Object.freeze({ ...fiscalYear }),
    };
  }

  return ledger;
}

export async function persistEntry(
  fiscalYearId: string,
  entry: JournalEntryInput,
  operationType: "post_entry" | "reverse_entry" | "closing_entry" = "post_entry",
): Promise<void> {
  if (!isTauriRuntime()) return;

  const db = await getDb();
  await db.execute(
    `INSERT INTO journal_entries
      (id, fiscal_year_id, idempotency_key, entry_date, journal_code, reference, label, reversal_of_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      entry.id,
      fiscalYearId,
      entry.idempotencyKey,
      entry.date,
      entry.journalCode,
      entry.reference,
      entry.label,
      entry.reversalOfId ?? null,
    ],
  );

  for (const line of entry.lines) {
    await db.execute(
      `INSERT INTO journal_lines (entry_id, account_code, label, debit, credit)
       VALUES ($1, $2, $3, $4, $5)`,
      [entry.id, line.accountCode, line.label ?? null, line.debit, line.credit],
    );
  }

  await db.execute(
    `INSERT OR IGNORE INTO sync_queue (idempotency_key, operation_type, payload_json)
     VALUES ($1, $2, $3)`,
    [entry.idempotencyKey, operationType, JSON.stringify({ fiscalYearId, entry })],
  );
}

export async function persistFiscalYearStatus(
  fiscalYearId: string,
  status: FiscalYearStatus,
): Promise<void> {
  if (!isTauriRuntime()) return;
  const db = await getDb();
  await db.execute("UPDATE fiscal_years SET status = $1 WHERE id = $2", [status, fiscalYearId]);
}

export interface SyncQueueRow {
  id: number;
  idempotency_key: string;
  operation_type: string;
  status: "pending" | "synced" | "conflict";
  created_at: string;
}

export async function loadSyncQueue(): Promise<readonly SyncQueueRow[]> {
  if (!isTauriRuntime()) return [];
  const db = await getDb();
  return db.select<SyncQueueRow[]>(
    `SELECT id, idempotency_key, operation_type, status, created_at
     FROM sync_queue
     ORDER BY id DESC
     LIMIT 100`,
  );
}

export async function resetFiscalYearStorage(fiscalYearId: string): Promise<void> {
  if (!isTauriRuntime()) return;
  const db = await getDb();
  await db.execute(
    "DELETE FROM journal_lines WHERE entry_id IN (SELECT id FROM journal_entries WHERE fiscal_year_id = $1)",
    [fiscalYearId],
  );
  await db.execute("DELETE FROM journal_entries WHERE fiscal_year_id = $1", [fiscalYearId]);
  await db.execute("UPDATE fiscal_years SET status = 'ouvert' WHERE id = $1", [fiscalYearId]);
}
