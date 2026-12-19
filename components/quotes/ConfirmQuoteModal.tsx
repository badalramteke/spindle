'use client';

import { Camera, CheckCircle2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { listOwnInventory, uploadPartPhoto, type InventoryItemRecord } from '@/lib/api/inventory';
import type { DealerIncomingRequestRecord } from '@/lib/api/matching';
import { submitSupplierQuote } from '@/lib/api/quotes';
import { PART_CONDITIONS, type PartCondition } from '@/lib/constants';
import { CONDITION_LABELS } from '@/lib/inventory/freshness';

interface ConfirmQuoteModalProps {
  open: boolean;
  userId: string;
  dealerId: string;
  request: DealerIncomingRequestRecord | null;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
}

export function ConfirmQuoteModal({
  open,
  userId,
  dealerId,
  request,
  onClose,
  onSubmitted,
}: ConfirmQuoteModalProps) {
  const [ownInventory, setOwnInventory] = useState<InventoryItemRecord[]>([]);
  const [inventoryId, setInventoryId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [price, setPrice] = useState('0');
  const [condition, setCondition] = useState<PartCondition>('new_oem');
  const [etaMins, setEtaMins] = useState('25');
  const [deliveryFee, setDeliveryFee] = useState('60');
  const [notes, setNotes] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !request) return;
    setError(null);
    setPhotoFile(null);
    setQuantity(String(request.requested_quantity));
    setEtaMins('25');
    setDeliveryFee('60');
    setNotes('');
    setInventoryId('');

    void listOwnInventory(dealerId)
      .then((rows) => {
        setOwnInventory(rows);
        const match = rows.find((r) => request.part_id && r.part_id === request.part_id);
        if (match) {
          setInventoryId(match.id);
          setPrice(String(match.price));
          setCondition(match.condition);
          const avail = Math.max(1, match.quantity - match.reserved_quantity);
          setQuantity(String(Math.min(request.requested_quantity, avail)));
        }
      })
      .catch(() => setOwnInventory([]));
  }, [open, dealerId, request]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !request) return null;

  const handleInventoryPick = (id: string) => {
    setInventoryId(id);
    const chosen = ownInventory.find((r) => r.id === id);
    if (chosen) {
      setPrice(String(chosen.price));
      setCondition(chosen.condition);
      const avail = Math.max(1, chosen.quantity - chosen.reserved_quantity);
      setQuantity(String(Math.min(request.requested_quantity, avail)));
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const qtyNum = Number(quantity);
    const priceNum = Number(price);
    const etaNum = Number(etaMins);
    const feeNum = Number(deliveryFee || '0');

    if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
      setError('Confirmed quantity must be a whole number greater than 0.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setError('Unit price cannot be negative.');
      return;
    }
    if (!Number.isInteger(etaNum) || etaNum <= 0) {
      setError('Estimated delivery time (mins) must be positive.');
      return;
    }

    setSubmitting(true);
    try {
      let photoUrl: string | undefined;
      if (photoFile) {
        photoUrl = await uploadPartPhoto(userId, photoFile);
      }

      await submitSupplierQuote(request.id, {
        inventory_id: inventoryId || null,
        quantity: qtyNum,
        price: priceNum,
        condition,
        estimated_delivery_time: etaNum,
        delivery_fee: Number.isFinite(feeNum) && feeNum >= 0 ? feeNum : 0,
        notes: notes.trim() || undefined,
        photo_url: photoUrl,
      });

      await onSubmitted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to confirm stock.');
    } finally {
      setSubmitting(false);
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
        aria-labelledby="quote-modal-title"
        className="spindle-modal-sheet w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-hero bg-surface-white border border-outline-subtle p-6 shadow-2xl flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="font-label text-[11px] text-green-ink bg-mint-surface px-2.5 py-0.5 rounded-full">
              Confirm Shelf Stock
            </span>
            <h2 id="quote-modal-title" className="font-headline text-headline-home text-on-surface mt-1">
              Confirm Stock &amp; Quote
            </h2>
            <p className="font-body text-body-sm text-slate-ink">
              {request.factories?.name ?? 'Factory'} needs {request.requested_quantity} unit(s):{' '}
              <strong>{request.parts?.name || request.description}</strong>
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-surface inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {ownInventory.length > 0 && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-micro text-on-surface">
                Link Shelf Inventory Item (locks stock when reserved)
              </span>
              <select
                value={inventoryId}
                onChange={(e) => handleInventoryPick(e.target.value)}
                className="h-10 px-3 py-2 leading-normal rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              >
                <option value="">— Quote without linking inventory row —</option>
                {ownInventory.map((item) => {
                  const avail = Math.max(0, item.quantity - item.reserved_quantity);
                  return (
                    <option key={item.id} value={item.id}>
                      {item.parts.name} ({avail} avail • ₹{item.price})
                    </option>
                  );
                })}
              </select>
            </label>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-micro text-on-surface">Confirmed Qty *</span>
              <input
                type="number"
                required
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="h-10 px-3 rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              />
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

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-micro text-on-surface">ETA (mins) *</span>
              <input
                type="number"
                required
                min="5"
                step="1"
                value={etaMins}
                onChange={(e) => setEtaMins(e.target.value)}
                className="h-10 px-3 rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-micro text-on-surface">Est. Delivery Fee (₹)</span>
              <input
                type="number"
                min="0"
                step="1"
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
                className="h-10 px-3 rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-micro text-on-surface">Condition *</span>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as PartCondition)}
              className="h-10 px-3 py-2 leading-normal rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
            >
              {PART_CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {CONDITION_LABELS[cond]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-micro text-on-surface">Notes (Optional)</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ready at Hingna Road counter for Porter pickup"
              className="p-3 rounded-xl border border-outline-subtle bg-surface-warm text-body-sm"
            />
          </label>

          <label className="h-10 px-3.5 rounded-xl border border-dashed border-outline-subtle bg-surface-warm flex items-center gap-2 text-body-sm text-slate-ink cursor-pointer">
            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {photoFile ? photoFile.name : 'Optional: Snap live shelf / nameplate photo'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </label>

          {error && (
            <p className="rounded-xl bg-blush-surface border border-blush-border px-3 py-2 text-body-sm text-crimson-urgent">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-full bg-surface border border-outline-subtle font-label text-label-micro"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 font-label text-label-micro inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? 'Confirming...' : 'Confirm Stock & Send Quote'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
