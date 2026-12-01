import { useState, type FormEvent } from 'react';
import { CheckCircle2, Globe, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { BusinessProfile, LeadRecord } from '../types';
import {
  isValid10DigitMobile,
  normalizeIndianMobile,
  storageService,
} from '../services/storageService';

interface DigitalCardViewProps {
  business: BusinessProfile;
  onLeadSubmitted?: (lead: LeadRecord) => void;
  compact?: boolean;
}

export function DigitalCardView({
  business,
  onLeadSubmitted,
  compact = false,
}: DigitalCardViewProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [interest, setInterest] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleInquirySubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!isValid10DigitMobile(phone)) {
      setError('Please enter a valid 10-digit WhatsApp number.');
      return;
    }
    setError(null);

    const normalizedPhone = normalizeIndianMobile(phone);
    const newLead: LeadRecord = {
      id: `lead_qr_${Date.now()}`,
      businessId: business.id,
      name: name.trim(),
      phone: normalizedPhone,
      category: business.category,
      address: business.address,
      source: 'QR Card',
      interest: interest.trim() || 'Requested callback via Digital Card',
      lastMessage: interest.trim() || 'Submitted Digital Card Callback Form',
      reminderRule: '2 Hours',
      reminderAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
      reminderMessage: `Namaskar ${name.trim()}! Thank you for contacting ${business.name}. Our team is connecting with you shortly. Call ${business.whatsappNumber || business.contactPhone}.`,
      reminderStatus: 'Pending',
      createdAt: new Date().toISOString(),
    };

    storageService.saveLead(newLead);
    onLeadSubmitted?.(newLead);
    setSubmitted(true);
    setName('');
    setPhone('');
    setInterest('');
  }

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white overflow-hidden ${
        compact ? '' : 'max-w-lg mx-auto shadow-lg'
      }`}
    >
      {/* Brand Header */}
      <div
        className="px-6 py-6 text-white"
        style={{ backgroundColor: business.brandColor || '#1d4ed8' }}
      >
        <div className="flex items-center gap-4">
          {business.logoDataUrl ? (
            <img
              src={business.logoDataUrl}
              alt={`${business.name} logo`}
              className="h-14 w-14 rounded-xl bg-white object-contain p-1.5 shrink-0"
            />
          ) : (
            <div className="h-14 w-14 rounded-xl bg-white/15 flex items-center justify-center font-display text-xl font-bold shrink-0">
              {business.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs text-white/80">{business.category}</p>
            <h3 className="font-display text-lg font-bold truncate">{business.name}</h3>
          </div>
        </div>

        <div className="mt-4 space-y-1.5 text-xs text-white/90">
          <p className="flex items-center gap-2">
            <Phone className="h-3.5 w-3.5 shrink-0" />
            <span className="font-mono tabular-nums">
              {business.whatsappNumber || business.contactPhone}
            </span>
          </p>
          <p className="flex items-start gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>{business.address}</span>
          </p>
          {business.websiteUrl && (
            <p className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{business.websiteUrl}</span>
            </p>
          )}
        </div>

        <div className="mt-4 flex gap-2">
          <a
            href={`https://wa.me/91${normalizeIndianMobile(
              business.whatsappNumber || business.contactPhone
            )}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
            Chat on WhatsApp
          </a>
          <a
            href={`tel:${normalizeIndianMobile(business.contactPhone)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
          >
            <Phone className="h-3.5 w-3.5" />
            Call Now
          </a>
        </div>
      </div>

      {/* Embedded Quick Inquiry / Callback Form */}
      <form onSubmit={handleInquirySubmit} className="p-5 space-y-3">
        <div>
          <h4 className="font-display text-sm font-bold text-slate-900">
            Quick Inquiry / Request Callback
          </h4>
          <p className="text-xs text-slate-500">
            Submit your details to get fees, brochure & instant callback on WhatsApp.
          </p>
        </div>

        {submitted && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Inquiry received and added to Lead & Auto-Reminder queue.</span>
          </div>
        )}

        <div>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSubmitted(false);
            }}
            placeholder="Your Full Name *"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <input
            type="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setSubmitted(false);
            }}
            placeholder="10-Digit WhatsApp Number *"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div>
          <input
            type="text"
            value={interest}
            onChange={(e) => setInterest(e.target.value)}
            placeholder="Course / Product / Service Interest"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          type="submit"
          className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
        >
          Request Instant Callback
        </button>
      </form>
    </div>
  );
}
