import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Building2, Sparkles, Upload, X } from 'lucide-react';
import type { BusinessCategory, BusinessProfile } from '../types';
import {
  getSampleBusinessTemplate,
  normalizeIndianMobile,
} from '../services/storageService';

const CATEGORIES: BusinessCategory[] = [
  'Computer Training Institute',
  'Retail Shop',
  'Clinic',
  'Real Estate',
  'Coaching Center',
  'Service',
  'Restaurant & Cafe',
  'Other',
];

interface BusinessProfileModalProps {
  isOpen: boolean;
  ownerMobile: string;
  editingBusiness: BusinessProfile | null;
  onClose: () => void;
  onSave: (profile: BusinessProfile) => void;
}

export function BusinessProfileModal({
  isOpen,
  ownerMobile,
  editingBusiness,
  onClose,
  onSave,
}: BusinessProfileModalProps) {
  const [name, setName] = useState(editingBusiness?.name ?? '');
  const [category, setCategory] = useState<BusinessCategory>(
    editingBusiness?.category ?? 'Computer Training Institute'
  );
  const [contactPhone, setContactPhone] = useState(
    editingBusiness?.contactPhone ?? ownerMobile
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    editingBusiness?.whatsappNumber ?? ownerMobile
  );
  const [address, setAddress] = useState(editingBusiness?.address ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(editingBusiness?.websiteUrl ?? '');
  const [brandColor, setBrandColor] = useState(editingBusiness?.brandColor ?? '#1d4ed8');
  const [knowledgeBase, setKnowledgeBase] = useState(editingBusiness?.knowledgeBase ?? '');
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(
    editingBusiness?.logoDataUrl
  );
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  function handleFillSample() {
    const sample = getSampleBusinessTemplate(ownerMobile);
    setName(sample.name);
    setCategory(sample.category);
    setContactPhone(sample.contactPhone);
    setWhatsappNumber(sample.whatsappNumber);
    setAddress(sample.address);
    setWebsiteUrl(sample.websiteUrl);
    setBrandColor(sample.brandColor);
    setKnowledgeBase(sample.knowledgeBase);
  }

  function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 240;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setLogoDataUrl(canvas.toDataURL('image/png', 0.9));
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !address.trim()) {
      setError('Business Name and Address/Location are required.');
      return;
    }
    const now = new Date().toISOString();
    const profile: BusinessProfile = {
      id: editingBusiness?.id ?? `biz_${Date.now()}`,
      ownerMobile,
      name: name.trim(),
      category,
      contactPhone: normalizeIndianMobile(contactPhone) || ownerMobile,
      whatsappNumber: normalizeIndianMobile(whatsappNumber) || ownerMobile,
      address: address.trim(),
      websiteUrl: websiteUrl.trim(),
      knowledgeBase: knowledgeBase.trim(),
      logoDataUrl,
      brandColor,
      createdAt: editingBusiness?.createdAt ?? now,
      updatedAt: now,
    };
    onSave(profile);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden my-auto">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 text-blue-700" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              {editingBusiness ? 'Edit Business Profile' : 'Add Business Profile'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleFillSample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5 text-blue-700" />
              Pre-fill Sample Template
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Business Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. JIT Computer Training Institute"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Business Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BusinessCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contact Phone (10-digit)
              </label>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="8961260151"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                WhatsApp Number (10-digit)
              </label>
              <input
                type="tel"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="8961260151"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Address / Location *
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Barasat, Kolkata - 700124"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Website URL (Optional)
              </label>
              <input
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Brand Accent Color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                />
                <span className="text-xs font-mono text-slate-600">{brandColor}</span>
              </div>
            </div>
          </div>

          {/* Business Logo Upload */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Business Logo (Auto-overlaid on AI Posters, Videos & QR Card)
            </label>
            <div className="flex items-center gap-4">
              {logoDataUrl ? (
                <img
                  src={logoDataUrl}
                  alt="Business logo preview"
                  className="h-14 w-14 rounded-lg border border-slate-200 object-contain bg-slate-50 p-1"
                />
              ) : (
                <div className="h-14 w-14 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-400">
                  No Logo
                </div>
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors">
                <Upload className="h-3.5 w-3.5" />
                Upload PNG / JPG
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="sr-only"
                />
              </label>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setLogoDataUrl(undefined)}
                  className="text-xs text-red-600 hover:underline"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          {/* Knowledge Base */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Business FAQ / Pricing Knowledge Base (Powers AI Auto-Reply & Copy)
            </label>
            <textarea
              rows={5}
              value={knowledgeBase}
              onChange={(e) => setKnowledgeBase(e.target.value)}
              placeholder="List your courses/products, fees/prices, opening hours, batch timings, landmarks, and special offers..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
            >
              {editingBusiness ? 'Save Changes' : 'Create Business Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
