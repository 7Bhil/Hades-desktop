import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FiscalYear, JournalEntryInput } from "../engine/ledger";
import { xof } from "../engine/money";

const { executeMock, selectMock, loadMock } = vi.hoisted(() => ({
  executeMock: vi.fn(),
  selectMock: vi.fn(),
  loadMock: vi.fn(async () => ({ execute: executeMock, select: selectMock })),
}));

vi.mock("@tauri-apps/plugin-sql", () => ({
  default: { load: loadMock },
}));

const YEAR: FiscalYear = {
  id: "fy-2025",
  startDate: "2025-01-01",
  endDate: "2025-12-31",
  status: "ouvert",
};

const ENTRY: JournalEntryInput = {
  id: "e-1",
  idempotencyKey: "key-e-1",
  date: "2025-01-15",
  journalCode: "VTE",
  reference: "VTE-001",
  label: "Vente de marchandises",
  lines: [
    { accountCode: "411", debit: xof(500_000), credit: xof(0) },
    { accountCode: "701", debit: xof(0), credit: xof(500_000) },
  ],
};

function enableTauriRuntime() {
  Object.defineProperty(window, "__TAURI_INTERNALS__", {
    configurable: true,
    value: {},
  });
}

describe("storage/db.ts (SQLite local Tauri et fallback mémoire)", () => {
  beforeEach(() => {
    vi.resetModules();
    executeMock.mockReset();
    selectMock.mockReset();
    loadMock.mockClear();
  });

  afterEach(() => {
    delete (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
  });

  it("fonctionne en mémoire hors runtime Tauri sans toucher SQLite", async () => {
    const db = await import("./db");
    expect(db.isTauriRuntime()).toBe(false);

    const ledger = await db.loadOrCreateLedger(YEAR, ["411", "701"]);
    expect(ledger.entries).toHaveLength(0);

    await db.persistEntry(YEAR.id, ENTRY);
    await db.persistFiscalYearStatus(YEAR.id, "clos");
    await db.resetFiscalYearStorage(YEAR.id);

    expect(await db.loadSyncQueue()).toEqual([]);
    expect(loadMock).not.toHaveBeenCalled();
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("recharge un exercice existant depuis SQLite en runtime Tauri", async () => {
    enableTauriRuntime();
    selectMock
      .mockResolvedValueOnce([
        { id: "fy-2025", start_date: "2025-01-01", end_date: "2025-12-31", status: "clos" },
      ])
      .mockResolvedValueOnce([]);

    const db = await import("./db");
    const ledger = await db.loadOrCreateLedger(YEAR, ["411", "701"]);

    expect(ledger.fiscalYear.status).toBe("clos");
    expect(ledger.fiscalYear.startDate).toBe("2025-01-01");
    expect(loadMock).toHaveBeenCalledWith("sqlite:hades.db");
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("persiste une écriture, ses lignes et une entrée idempotente dans la file", async () => {
    enableTauriRuntime();
    const db = await import("./db");

    await db.persistEntry(YEAR.id, ENTRY);

    expect(executeMock).toHaveBeenCalledTimes(4);
    expect(executeMock.mock.calls[0][0]).toContain("INSERT INTO journal_entries");
    expect(executeMock.mock.calls[1][0]).toContain("INSERT INTO journal_lines");
    expect(executeMock.mock.calls[2][0]).toContain("INSERT INTO journal_lines");
    expect(executeMock.mock.calls[3][0]).toContain("INSERT OR IGNORE INTO sync_queue");
    const payload = JSON.parse(executeMock.mock.calls[3][1][2] as string) as {
      fiscalYearId: string;
      entry: { id: string };
    };
    expect(payload.fiscalYearId).toBe(YEAR.id);
    expect(payload.entry.id).toBe(ENTRY.id);
  });

  it("lit la file de synchronisation et expose son ordre", async () => {
    enableTauriRuntime();
    selectMock.mockResolvedValueOnce([
      {
        id: 2,
        idempotency_key: "key-e-1",
        operation_type: "post_entry",
        status: "pending",
        created_at: "2025-01-15 10:00:00",
      },
    ]);

    const db = await import("./db");
    const queue = await db.loadSyncQueue();

    expect(selectMock.mock.calls[0][0]).toContain("FROM sync_queue");
    expect(queue).toHaveLength(1);
    expect(queue[0].status).toBe("pending");
  });

  it("réinitialise les écritures d'un exercice sans toucher au statut des autres", async () => {
    enableTauriRuntime();
    const db = await import("./db");

    await db.resetFiscalYearStorage(YEAR.id);

    expect(executeMock).toHaveBeenCalledTimes(3);
    expect(executeMock.mock.calls[0][0]).toContain("DELETE FROM journal_lines");
    expect(executeMock.mock.calls[1][0]).toContain("DELETE FROM journal_entries");
    expect(executeMock.mock.calls[2][0]).toContain("UPDATE fiscal_years SET status = 'ouvert'");
  });
});
