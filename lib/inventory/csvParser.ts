import { PART_CATEGORIES, PART_CONDITIONS, type PartCategory, type PartCondition } from '@/lib/constants';

export interface CsvColumnMapping {
  part_name: string;
  part_number: string;
  brand: string;
  category: string;
  quantity: string;
  price: string;
  condition: string;
}

export interface ParsedImportItem {
  part_name: string;
  part_number?: string;
  brand?: string;
  category: PartCategory;
  quantity: number;
  price: number;
  condition: PartCondition;
}

export interface CsvSkipEntry {
  row: number;
  reason: string;
}

const CATEGORY_LOOKUP = new Map(PART_CATEGORIES.map((c) => [c.toLowerCase(), c]));
const CONDITION_LOOKUP = new Map<string, PartCondition>([
  ['new_oem', 'new_oem'],
  ['new oem', 'new_oem'],
  ['oem', 'new_oem'],
  ['new', 'new_oem'],
  ['new_aftermarket', 'new_aftermarket'],
  ['aftermarket', 'new_aftermarket'],
  ['surplus_unused', 'surplus_unused'],
  ['surplus', 'surplus_unused'],
  ['unused', 'surplus_unused'],
  ['refurbished', 'refurbished'],
  ['repaired', 'refurbished'],
  ['used', 'refurbished'],
]);

export function guessCsvMapping(headers: string[]): CsvColumnMapping {
  const find = (patterns: string[]): string => {
    for (const h of headers) {
      const normalized = h.toLowerCase().trim();
      if (patterns.some((p) => normalized.includes(p))) return h;
    }
    return '';
  };

  return {
    part_name: find(['part name', 'part_name', 'name', 'item', 'description']),
    part_number: find(['part code', 'part_number', 'part number', 'sku', 'code']),
    brand: find(['brand', 'make', 'oem']),
    category: find(['category', 'cat', 'type', 'group']),
    quantity: find(['qty', 'quantity', 'stock', 'count']),
    price: find(['price', 'rate', 'mrp', 'inr', 'cost']),
    condition: find(['condition', 'state']),
  };
}

export function normalizeCsvRows(
  rows: Record<string, string>[],
  mapping: CsvColumnMapping
): { valid: ParsedImportItem[]; skipped: CsvSkipEntry[] } {
  const valid: ParsedImportItem[] = [];
  const skipped: CsvSkipEntry[] = [];

  rows.forEach((row, index) => {
    const rowNum = index + 2; // 1-indexed header + row offset
    const partName = (row[mapping.part_name] ?? '').trim();
    if (!partName) {
      skipped.push({ row: rowNum, reason: 'Missing Part Name' });
      return;
    }

    const rawQty = (row[mapping.quantity] ?? '').replace(/,/g, '').trim();
    const qty = Number(rawQty);
    if (!rawQty || !Number.isFinite(qty) || qty < 0 || !Number.isInteger(qty)) {
      skipped.push({ row: rowNum, reason: `Invalid quantity "${rawQty || 'empty'}"` });
      return;
    }

    const rawPrice = (row[mapping.price] ?? '0').replace(/[₹,\s]/g, '').trim();
    const price = rawPrice === '' ? 0 : Number(rawPrice);
    if (!Number.isFinite(price) || price < 0) {
      skipped.push({ row: rowNum, reason: `Invalid price "${rawPrice}"` });
      return;
    }

    const rawCat = (row[mapping.category] ?? '').trim().toLowerCase();
    const category: PartCategory = CATEGORY_LOOKUP.get(rawCat) ?? 'Other';

    const rawCond = (row[mapping.condition] ?? '').trim().toLowerCase();
    const condition: PartCondition =
      (PART_CONDITIONS.includes(rawCond as PartCondition) ? (rawCond as PartCondition) : undefined) ??
      CONDITION_LOOKUP.get(rawCond) ??
      'new_oem';

    const partNumber = (row[mapping.part_number] ?? '').trim();
    const brand = (row[mapping.brand] ?? '').trim();

    valid.push({
      part_name: partName,
      part_number: partNumber || undefined,
      brand: brand || undefined,
      category,
      quantity: qty,
      price,
      condition,
    });
  });

  return { valid, skipped };
}
