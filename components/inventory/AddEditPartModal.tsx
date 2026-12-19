'use client';

import { UploadCloud, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  createInventoryItem,
  updateInventoryItem,
  uploadPartPhoto,
  type InventoryItemRecord,
  type PartRecord,
} from '@/lib/api/inventory';
import {
  PART_CATEGORIES,
  PART_CONDITIONS,
  type PartCategory,
  type PartCondition,
} from '@/lib/constants';
import { CONDITION_LABELS } from '@/lib/inventory/freshness';

interface AddEditPartModalProps {
  open: boolean;
  userId: string;
  dealerId: string;
  catalogParts: PartRecord[];
  editingItem: InventoryItemRecord | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function AddEditPartModal({
  open,
  userId,
  dealerId,
  catalogParts,
  editingItem,
  onClose,
  onSaved,
}: AddEditPartModalProps) {
  const [selectedPartId, setSelectedPartId] = useState<string>('');
  const [partName, setPartName] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<PartCategory>('Bearings');
  const [compatibleCodes, setCompatibleCodes] = useState('');
  const [weightKg, setWeightKg] = useState('1');
  const [quantity, setQuantity] = useState('1');
  const [minQuantity, setMinQuantity] = useState('1');
  const [condition, setCondition] = useState<PartCondition>('new_oem');
  const [price, setPrice] = useState('0');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPhotoFile(null);
    if (editingItem) {
      setSelectedPartId(editingItem.part_id);
      setQuantity(String(editingItem.quantity));
      setMinQuantity(String(editingItem.minimum_quantity));
      setCondition(editingItem.condition);
      setPrice(String(editingItem.price));
    } else {
      setSelectedPartId('');
      setPartName('');
      setPartNumber('');
      setBrand('');
      setCategory('Bearings');
      setCompatibleCodes('');
      setWeightKg('1');
      setQuantity('1');
      setMinQuantity('1');
      setCondition('new_oem');
      setPrice('0');
    }
  }, [open, editingItem]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const qtyNum = Number(quantity);
    const minNum = Number(minQuantity);
    const priceNum = Number(price);
    const weightNum = Number(weightKg);

    if (!Number.isInteger(qtyNum) || qtyNum < 0) {
      setError('Quantity must be a whole number 0 or greater.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setError('Price cannot be negative.');
      return;
    }

    setSaving(true);
    try {
      let imageUrl: string | undefined;
      if (photoFile) {
        imageUrl = await uploadPartPhoto(userId, photoFile);
      }

      if (editingItem) {
        await updateInventoryItem(dealerId, editingItem, {
          quantity: qtyNum,
          minimum_quantity: Number.isInteger(minNum) && minNum >= 0 ? minNum : 1,
          condition,
          price: priceNum,
          ...(imageUrl ? { image_url: imageUrl } : {}),
        });
      } else {
        await createInventoryItem(dealerId, {
          ...(selectedPartId
            ? { part_id: selectedPartId }
            : {
                part: {
                  name: partName.trim(),
                  part_number: partNumber.trim() || undefined,
                  brand: brand.trim() || undefined,
                  category,
                  compatible_codes: compatibleCodes.trim() || undefined,
                  weight_kg: Number.isFinite(weightNum) && weightNum >= 0 ? weightNum : 1.0,
                },
              }),
          quantity: qtyNum,
          minimum_quantity: Number.isInteger(minNum) && minNum >= 0 ? minNum : 1,
          condition,
          price: priceNum,
          image_url: imageUrl,
        });
      }

      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save inventory item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="spindle-modal-backdrop fixed inset-0 z-50 bg-primary/50 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="part-modal-title"
        className="spindle-modal-sheet w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-hero bg-surface-white border border-outline-subtle p-6 shadow-2xl flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="part-modal-title" className="font-headline text-headline-home text-on-surface">
            {editingItem ? `Edit ${editingItem.parts.name}` : 'Add Spare-Part Listing'}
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

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {!editingItem && (
            <>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-micro text-on-surface">
                  Catalog Part (or leave blank to add a new part)
                </span>
                <select
                  value={selectedPartId}
                  onChange={(e) => setSelectedPartId(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
                >
                  <option value="">+ Create new spare part</option>
                  {catalogParts.map((part) => (
                    <option key={part.id} value={part.id}>
                      {part.name} {part.part_number ? `(${part.part_number})` : ''}
                    </option>
                  ))}
                </select>
              </label>

              {!selectedPartId && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-surface-warm border border-outline-subtle p-3.5">
                  <label className="sm:col-span-2 flex flex-col gap-1">
                    <span className="font-label text-label-micro text-on-surface">Part Name *</span>
                    <input
                      type="text"
                      required
                      value={partName}
                      onChange={(e) => setPartName(e.target.value)}
                      placeholder="Deep Groove Ball Bearing 6205-2RS"
                      className="h-10 px-3 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-micro text-on-surface">Part Code</span>
                    <input
                      type="text"
                      value={partNumber}
                      onChange={(e) => setPartNumber(e.target.value)}
                      placeholder="6205-2RS"
                      className="h-10 px-3 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-micro text-on-surface">Brand</span>
                    <input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="SKF"
                      className="h-10 px-3 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-micro text-on-surface">Category *</span>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as PartCategory)}
                      className="h-10 px-3 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
                    >
                      {PART_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-micro text-on-surface">Weight (kg)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      className="h-10 px-3 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
                    />
                  </label>
                  <label className="sm:col-span-2 flex flex-col gap-1">
                    <span className="font-label text-label-micro text-on-surface">
                      Compatible / Equivalent Codes
                    </span>
                    <input
                      type="text"
                      value={compatibleCodes}
                      onChange={(e) => setCompatibleCodes(e.target.value)}
                      placeholder="FAG 6205-2RSR, NBC 6205"
                      className="h-10 px-3 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
                    />
                  </label>
                </div>
              )}
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-micro text-on-surface">Quantity *</span>
              <input
                type="number"
                required
                min={editingItem ? editingItem.reserved_quantity : 0}
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="h-10 px-3 rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-micro text-on-surface">Min Stock Alert</span>
              <input
                type="number"
                min="0"
                step="1"
                value={minQuantity}
                onChange={(e) => setMinQuantity(e.target.value)}
                className="h-10 px-3 rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-micro text-on-surface">Condition *</span>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as PartCondition)}
                className="h-10 px-3 rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              >
                {PART_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {CONDITION_LABELS[cond]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-micro text-on-surface">Unit Price (₹) *</span>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="h-10 px-3 rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-micro text-on-surface">
              Part Photo (Optional, auto-compressed)
            </span>
            <span className="h-11 px-3.5 rounded-xl border border-dashed border-outline-subtle bg-surface-warm flex items-center gap-2 text-body-sm text-slate-ink cursor-pointer">
              <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {photoFile ? photoFile.name : 'Choose JPG, PNG, or WebP (camera supported)'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </span>
          </label>

          {error && (
            <p className="rounded-xl bg-blush-surface border border-blush-border px-3 py-2 text-body-sm text-crimson-urgent">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-full bg-surface border border-outline-subtle font-label text-label-micro"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 font-label text-label-micro"
            >
              {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Add to Inventory'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
