'use client';

import { FileSpreadsheet, X } from 'lucide-react';
import Papa from 'papaparse';
import { useEffect, useState } from 'react';
import { bulkImportInventory } from '@/lib/api/inventory';
import {
  guessCsvMapping,
  normalizeCsvRows,
  type CsvColumnMapping,
  type CsvSkipEntry,
} from '@/lib/inventory/csvParser';

interface CsvImportModalProps {
  open: boolean;
  dealerId: string;
  onClose: () => void;
  onImported: () => Promise<void>;
}

const MAPPING_FIELDS: ReadonlyArray<{ key: keyof CsvColumnMapping; label: string }> = [
  { key: 'part_name', label: 'Part Name *' },
  { key: 'part_number', label: 'Part Code' },
  { key: 'brand', label: 'Brand' },
  { key: 'category', label: 'Category' },
  { key: 'quantity', label: 'Quantity *' },
  { key: 'price', label: 'Price (₹)' },
  { key: 'condition', label: 'Condition' },
];

export function CsvImportModal({ open, dealerId, onClose, onImported }: CsvImportModalProps) {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<CsvColumnMapping>({
    part_name: '',
    part_number: '',
    brand: '',
    category: '',
    quantity: '',
    price: '',
    condition: '',
  });
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ imported_count: number; skipped: CsvSkipEntry[] } | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = (file: File | null) => {
    setError(null);
    setResult(null);
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (parsed) => {
        const cols = parsed.meta.fields ?? [];
        setHeaders(cols);
        setRawRows(parsed.data);
        setMapping(guessCsvMapping(cols));
      },
      error: (err) => setError(err.message || 'Unable to parse CSV file.'),
    });
  };

  const preview =
    rawRows.length > 0 && mapping.part_name && mapping.quantity
      ? normalizeCsvRows(rawRows, mapping)
      : { valid: [], skipped: [] };

  const handleImport = async () => {
    setError(null);
    if (preview.valid.length === 0) {
      setError('No valid rows found to import. Check Part Name and Quantity column mapping.');
      return;
    }

    setImporting(true);
    try {
      const apiRes = await bulkImportInventory(dealerId, preview.valid);
      setResult({
        imported_count: apiRes.imported_count,
        skipped: [...preview.skipped, ...apiRes.skipped],
      });
      await onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk CSV import failed.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-primary/50 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="csv-modal-title"
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-hero bg-surface-white border border-outline-subtle p-6 shadow-xl flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="csv-modal-title" className="font-headline text-headline-home text-on-surface">
            Bulk Import CSV Inventory
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-surface inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <label className="rounded-xl border border-dashed border-outline-subtle bg-surface-warm p-4 flex items-center gap-3 cursor-pointer">
          <FileSpreadsheet className="w-5 h-5 text-live-green shrink-0" aria-hidden="true" />
          <div className="flex flex-col">
            <span className="font-title text-title-card-sm text-on-surface">
              Upload CSV exported from Excel / Tally / Sheets
            </span>
            <span className="font-body text-body-sm text-slate-ink">
              Supports messy headers — map columns below before importing.
            </span>
          </div>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
        </label>

        {headers.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {MAPPING_FIELDS.map((field) => (
              <label key={field.key} className="flex flex-col gap-1">
                <span className="font-label text-label-micro text-on-surface">{field.label}</span>
                <select
                  value={mapping[field.key]}
                  onChange={(e) =>
                    setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="h-9 px-2.5 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
                >
                  <option value="">— Skip / Default —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}

        {rawRows.length > 0 && !result && (
          <p className="rounded-lg bg-surface border border-outline-subtle px-3 py-2 text-body-sm text-on-surface">
            Ready: <strong>{preview.valid.length}</strong> valid rows,{' '}
            <strong>{preview.skipped.length}</strong> skipped.
          </p>
        )}

        {result && (
          <div className="rounded-xl bg-mint-surface border border-live-green/30 p-3 text-body-sm text-green-ink flex flex-col gap-1">
            <p>
              Imported <strong>{result.imported_count}</strong> items cleanly. Skipped:{' '}
              <strong>{result.skipped.length}</strong>.
            </p>
            {result.skipped.slice(0, 5).map((s) => (
              <p key={`${s.row}-${s.reason}`} className="text-[11px] text-slate-ink">
                Row {s.row}: {s.reason}
              </p>
            ))}
          </div>
        )}

        {error && (
          <p className="rounded-xl bg-blush-surface border border-blush-border px-3 py-2 text-body-sm text-crimson-urgent">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-full bg-surface border border-outline-subtle font-label text-label-micro"
          >
            Close
          </button>
          <button
            type="button"
            disabled={importing || preview.valid.length === 0}
            onClick={() => void handleImport()}
            className="h-10 px-5 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-50 font-label text-label-micro"
          >
            {importing ? 'Importing...' : `Import ${preview.valid.length} Items`}
          </button>
        </div>
      </div>
    </div>
  );
}
