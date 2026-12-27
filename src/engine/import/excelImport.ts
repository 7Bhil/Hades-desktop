import type { JournalEntryInput, JournalLineInput, Ledger } from "../ledger";
import { ZERO_XOF, sumXof, xof, type Xof } from "../money";

export type ImportField =
  | "date"
  | "journalCode"
  | "reference"
  | "label"
  | "accountCode"
  | "debit"
  | "credit";

export type ColumnMapping = Record<ImportField, number | null>;

export interface RowRejection {
  readonly rowNumber: number; // 1-indexed (ligne 2 = première ligne de données après en-tête)
  readonly reference: string;
  readonly reason: string;
}

export interface ImportValidationResult {
  readonly validEntries: readonly JournalEntryInput[];
  readonly rejections: readonly RowRejection[];
}

export type RawCell = string | number | boolean | Date | null | undefined;
export type RawRow = readonly RawCell[];

function normalizeHeader(value: RawCell): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const FIELD_ALIASES: Record<ImportField, readonly string[]> = {
  date: ["date", "date_ecriture", "entry_date", "jour"],
  journalCode: ["journal", "code_journal", "jnl", "journal_code"],
  reference: ["piece", "reference", "ref", "num_piece", "numero_piece"],
  label: ["libelle", "label", "description", "intitule", "motif"],
  accountCode: ["compte", "account", "numero_compte", "account_code"],
  debit: ["debit", "montant_debit"],
  credit: ["credit", "montant_credit"],
};

export function detectColumnMapping(headers: RawRow): ColumnMapping {
  const normalized = headers.map(normalizeHeader);
  const mapping: ColumnMapping = {
    date: null,
    journalCode: null,
    reference: null,
    label: null,
    accountCode: null,
    debit: null,
    credit: null,
  };

  for (const field of Object.keys(FIELD_ALIASES) as ImportField[]) {
    const aliases = FIELD_ALIASES[field];
    const index = normalized.findIndex((h) => aliases.includes(h));
    mapping[field] = index >= 0 ? index : null;
  }

  return mapping;
}

export function parseCsvText(text: string): RawRow[] {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((line) => line.trim().length > 0);

  if (lines.length === 0) return [];

  const delimiter = lines[0].includes(";") ? ";" : ",";
  return lines.map((line) => {
    const cells: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

function parseDateCell(cell: RawCell): string | null {
  if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
    const year = cell.getFullYear();
    const month = String(cell.getMonth() + 1).padStart(2, "0");
    const day = String(cell.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  const raw = String(cell ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }

  // Format DD/MM/YYYY courant dans les exports Excel francophones
  const frMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw);
  if (frMatch) {
    return `${frMatch[3]}-${frMatch[2]}-${frMatch[1]}`;
  }

  return null;
}

function parseXofCell(cell: RawCell): Xof | null {
  if (cell === null || cell === undefined || String(cell).trim() === "") {
    return ZERO_XOF;
  }
  if (typeof cell === "number") {
    if (!Number.isSafeInteger(cell) || cell < 0) return null;
    return xof(cell);
  }
  const cleaned = String(cell).replace(/\s+/g, "").replace(/\u00a0/g, "");
  if (!/^\d+$/.test(cleaned)) {
    return null;
  }
  const parsed = Number(cleaned);
  if (!Number.isSafeInteger(parsed)) return null;
  return xof(parsed);
}

interface ParsedLineItem {
  rowNumber: number;
  date: string;
  journalCode: string;
  reference: string;
  label: string;
  line: JournalLineInput;
}

export function validateImportedRows(
  dataRows: readonly RawRow[],
  mapping: ColumnMapping,
  ledger: Ledger,
): ImportValidationResult {
  const rejections: RowRejection[] = [];

  const missingFields = (Object.keys(mapping) as ImportField[]).filter(
    (field) => mapping[field] === null,
  );
  if (missingFields.length > 0) {
    return {
      validEntries: [],
      rejections: [
        {
          rowNumber: 1,
          reference: "En-tête",
          reason: `Colonnes non associées : ${missingFields.join(", ")}`,
        },
      ],
    };
  }

  const grouped = new Map<string, ParsedLineItem[]>();

  dataRows.forEach((row, index) => {
    const rowNumber = index + 2;
    const isRowEmpty = row.every((c) => c === null || c === undefined || String(c).trim() === "");
    if (isRowEmpty) return;

    const date = parseDateCell(row[mapping.date!]);
    const journalCode = String(row[mapping.journalCode!] ?? "")
      .trim()
      .toUpperCase();
    const reference = String(row[mapping.reference!] ?? "").trim();
    const label = String(row[mapping.label!] ?? "").trim();
    const accountCode = String(row[mapping.accountCode!] ?? "").trim();
    const debit = parseXofCell(row[mapping.debit!]);
    const credit = parseXofCell(row[mapping.credit!]);

    if (!date) {
      rejections.push({ rowNumber, reference, reason: "Date invalide (format YYYY-MM-DD ou JJ/MM/AAAA attendu)." });
      return;
    }
    if (date < ledger.fiscalYear.startDate || date > ledger.fiscalYear.endDate) {
      rejections.push({
        rowNumber,
        reference,
        reason: `Date ${date} hors de l'exercice [${ledger.fiscalYear.startDate}, ${ledger.fiscalYear.endDate}].`,
      });
      return;
    }
    if (!journalCode || !reference) {
      rejections.push({ rowNumber, reference, reason: "Code journal ou numéro de pièce manquant." });
      return;
    }
    if (!ledger.chartOfAccounts.has(accountCode)) {
      rejections.push({ rowNumber, reference, reason: `Compte inconnu du plan comptable : ${accountCode || "(vide)"}.` });
      return;
    }
    if (debit === null || credit === null) {
      rejections.push({ rowNumber, reference, reason: "Montant débit ou crédit invalide (entier XOF positif requis)." });
      return;
    }
    if ((debit > 0 && credit > 0) || (debit === 0 && credit === 0)) {
      rejections.push({ rowNumber, reference, reason: "Une ligne doit comporter soit un débit, soit un crédit strictement positif." });
      return;
    }

    const groupKey = `${date}|${journalCode}|${reference}`;
    const bucket = grouped.get(groupKey) ?? [];
    bucket.push({
      rowNumber,
      date,
      journalCode,
      reference,
      label,
      line: { accountCode, debit, credit },
    });
    grouped.set(groupKey, bucket);
  });

  const validEntries: JournalEntryInput[] = [];
  const seenKeys = new Set<string>(ledger.idempotencyKeys);

  for (const [, items] of grouped.entries()) {
    const first = items[0];
    if (items.length < 2) {
      rejections.push({
        rowNumber: first.rowNumber,
        reference: first.reference,
        reason: "Pièce incomplète : au moins deux lignes sont requises en double entrée.",
      });
      continue;
    }

    const totalDebit = sumXof(items.map((i) => i.line.debit));
    const totalCredit = sumXof(items.map((i) => i.line.credit));
    if (totalDebit !== totalCredit) {
      rejections.push({
        rowNumber: first.rowNumber,
        reference: first.reference,
        reason: `Pièce déséquilibrée : débit ${totalDebit} != crédit ${totalCredit}.`,
      });
      continue;
    }

    const label = items.find((i) => i.label.length > 0)?.label ?? `Pièce ${first.reference}`;
    const signature = items
      .map((i) => `${i.line.accountCode}:${i.line.debit}:${i.line.credit}`)
      .join(",");
    const idempotencyKey = `imp|${first.date}|${first.journalCode}|${first.reference}|${signature}`;

    if (seenKeys.has(idempotencyKey)) {
      rejections.push({
        rowNumber: first.rowNumber,
        reference: first.reference,
        reason: "Doublon détecté (pièce déjà importée ou en double dans le fichier).",
      });
      continue;
    }

    seenKeys.add(idempotencyKey);
    validEntries.push({
      id: `imp-${first.date}-${first.reference}-${validEntries.length + 1}`,
      idempotencyKey,
      date: first.date,
      journalCode: first.journalCode,
      reference: first.reference,
      label,
      lines: items.map((i) => i.line),
    });
  }

  return { validEntries, rejections };
}
