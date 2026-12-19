'use client';

import { ArrowRight, Camera, Minus, Plus, UploadCloud, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { listCatalogParts, type PartRecord } from '@/lib/api/inventory';
import { createFactoryRequest, uploadRequestPartPhoto } from '@/lib/api/requests';
import { REQUEST_URGENCIES, type PartCategory, type RequestUrgency } from '@/lib/constants';
import { getCategoryPartImage } from '@/lib/parts/partImages';
import { PartVisualPicker } from './PartVisualPicker';
import { URGENCY_META } from './requestMeta';

interface CreateRequestFormProps {
  userId: string;
  factoryId: string;
  onCreated: (requestId: string) => void;
}

export function CreateRequestForm({ userId, factoryId, onCreated }: CreateRequestFormProps) {
  const [catalogParts, setCatalogParts] = useState<PartRecord[]>([]);
  const [selectedPart, setSelectedPart] = useState<PartRecord | null>(null);
  const [category, setCategory] = useState<PartCategory>('Bearings');
  const [searchQuery, setSearchQuery] = useState('');
  const [description, setDescription] = useState('');
  const [machineName, setMachineName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [urgency, setUrgency] = useState<RequestUrgency>('critical');
  const [requiredByLocal, setRequiredByLocal] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void listCatalogParts().then(setCatalogParts);
  }, []);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreviewUrl(null);
      return;
    }
    const objUrl = URL.createObjectURL(photoFile);
    setPhotoPreviewUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [photoFile]);

  const handleSelectPart = (part: PartRecord | null) => {
    setSelectedPart(part);
    if (part) {
      setCategory(part.category);
      if (!description.trim()) {
        setDescription(
          [part.brand, part.part_number, part.name, part.description].filter(Boolean).join(' — ')
        );
      }
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (description.trim().length < 3) {
      setError('Describe the spare part or specs needed (at least 3 characters).');
      return;
    }

    setSubmitting(true);
    try {
      let uploadedPath: string | undefined;
      if (photoFile) {
        uploadedPath = await uploadRequestPartPhoto(userId, photoFile);
      }

      let requiredByIso: string | undefined;
      if (requiredByLocal) {
        const dt = new Date(requiredByLocal);
        if (!Number.isNaN(dt.getTime())) {
          requiredByIso = dt.toISOString();
        }
      }

      const created = await createFactoryRequest(factoryId, {
        part_id: selectedPart?.id ?? null,
        search_query: searchQuery.trim() || selectedPart?.part_number || undefined,
        category,
        description: description.trim(),
        machine_name: machineName.trim() || undefined,
        quantity,
        urgency,
        required_by: requiredByIso,
        image_url: uploadedPath,
      });

      onCreated(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit spare-part request.');
    } finally {
      setSubmitting(false);
    }
  };

  const heroPreview = photoPreviewUrl ?? getCategoryPartImage(category);

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Stitch Bento: Hero Part Visual & Urgency Selector */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="relative aspect-[4/3] w-full rounded-hero overflow-hidden bg-surface-warm border border-outline-subtle shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={heroPreview}
            alt={selectedPart?.name ?? `${category} reference photo`}
            className="w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-primary/80 via-primary/30 to-transparent"
          />

          <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
            <span className="px-3 py-1 rounded-full bg-surface-white/95 backdrop-blur-sm border border-outline-subtle font-label text-[11px] text-on-surface">
              {photoPreviewUrl ? 'Your Uploaded Photo' : `${category} Preview`}
            </span>
            {photoFile && (
              <button
                type="button"
                aria-label="Remove uploaded photo"
                onClick={() => setPhotoFile(null)}
                className="w-8 h-8 rounded-full bg-surface-white/95 border border-outline-subtle inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="absolute bottom-3.5 left-3.5 right-3.5 flex flex-wrap items-center gap-2">
            <label className="h-9 px-3.5 rounded-full bg-cream-display text-primary hover:bg-surface-white font-label text-label-micro inline-flex items-center gap-1.5 cursor-pointer shadow-sm">
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{photoFile ? 'Retake Photo' : 'Snap Broken Part'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
            <label className="h-9 px-3.5 rounded-full bg-surface-white/90 backdrop-blur-sm border border-outline-subtle text-on-surface hover:bg-surface-white font-label text-label-micro inline-flex items-center gap-1.5 cursor-pointer">
              <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Upload</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {/* Tactile Urgency Selector */}
        <div className="rounded-bento bg-surface-white border border-outline-subtle p-4 shadow-sm flex flex-col gap-2.5">
          <span className="font-label text-label-micro text-on-surface">Urgency Level *</span>
          <div className="grid grid-cols-1 gap-2">
            {REQUEST_URGENCIES.map((level) => {
              const meta = URGENCY_META[level];
              const active = urgency === level;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setUrgency(level)}
                  className={`rounded-2xl border p-3.5 text-left flex items-center justify-between gap-3 transition-all duration-press ${
                    active
                      ? meta.cardActiveClass
                      : 'bg-surface-warm border-outline-subtle text-slate-ink hover:bg-surface-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                    <span>
                      <span className="block font-title text-title-card-sm text-on-surface">
                        {meta.label}
                      </span>
                      <span className="block font-body text-[12px] text-slate-ink">
                        {meta.subtitle}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Stitch Bento: Structured Part Picker & Specs */}
      <div className="lg:col-span-7 rounded-hero bg-surface-white border border-outline-subtle p-5 sm:p-7 shadow-sm flex flex-col gap-4">
        <PartVisualPicker
          catalogParts={catalogParts}
          selectedPart={selectedPart}
          category={category}
          searchQuery={searchQuery}
          onSelectCategory={setCategory}
          onSearchChange={setSearchQuery}
          onSelectPart={handleSelectPart}
        />

        <div className="flex flex-col gap-1.5 pt-2 border-t border-outline-subtle">
          <label htmlFor="request-description" className="font-label text-label-micro text-on-surface">
            Part Description &amp; Specs *
          </label>
          <textarea
            id="request-description"
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. SKF 6205-2RS deep groove bearing, 25mm bore, rubber sealed. Urgent CNC spindle replacement."
            className="p-3.5 rounded-xl border border-outline-subtle bg-surface-warm text-body-sm focus:outline-none focus:border-primary focus:bg-surface-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-micro text-on-surface">Quantity *</span>
            <div className="h-11 px-2 rounded-xl border border-outline-subtle bg-surface-warm flex items-center justify-between">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-8 h-8 rounded-full bg-surface-white border border-outline-subtle inline-flex items-center justify-center hover:bg-secondary"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="font-title text-title-card tabular-nums">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => q + 1)}
                className="w-8 h-8 rounded-full bg-surface-white border border-outline-subtle inline-flex items-center justify-center hover:bg-secondary"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-micro text-on-surface">Machine (Optional)</span>
            <input
              type="text"
              value={machineName}
              onChange={(e) => setMachineName(e.target.value)}
              placeholder="CNC Lathe #3"
              className="h-11 px-3.5 rounded-xl border border-outline-subtle bg-surface-warm text-body-sm focus:outline-none focus:border-primary focus:bg-surface-white"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-micro text-on-surface">Required By</span>
            <input
              type="datetime-local"
              value={requiredByLocal}
              onChange={(e) => setRequiredByLocal(e.target.value)}
              className="h-11 px-3 rounded-xl border border-outline-subtle bg-surface-warm text-body-sm focus:outline-none focus:border-primary focus:bg-surface-white"
            />
          </label>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-blush-surface border border-blush-border px-3.5 py-2.5 text-body-sm text-crimson-urgent"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className={`h-12 px-6 rounded-full font-label text-label-action inline-flex items-center justify-center gap-2 transition-all duration-press active:scale-[0.98] disabled:opacity-60 ${
            urgency === 'critical'
              ? 'bg-crimson-urgent text-on-primary hover:opacity-90'
              : 'bg-primary text-on-primary hover:bg-primary-hover'
          }`}
        >
          <span>
            {submitting
              ? 'Submitting Request...'
              : urgency === 'critical'
                ? 'Raise Critical Request'
                : 'Submit Spare-Part Request'}
          </span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
