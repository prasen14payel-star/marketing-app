import { useState, type FormEvent } from 'react';
import { ArrowRight, Layers, ShieldAlert, Smartphone } from 'lucide-react';
import {
  DEMO_MOBILE,
  isValid10DigitMobile,
  normalizeIndianMobile,
} from '../services/storageService';
import { PRESET_BACKDROPS } from '../services/festivalData';

interface AuthScreenProps {
  onLogin: (mobile: string) => void;
  onLogoClickTrigger: () => void;
  suspendedError?: string | null;
}

export function AuthScreen({
  onLogin,
  onLogoClickTrigger,
  suspendedError,
}: AuthScreenProps) {
  const [mobileInput, setMobileInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const normalizedPreview = normalizeIndianMobile(mobileInput);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValid10DigitMobile(mobileInput)) {
      setError('Please enter a valid 10-digit Indian mobile number (e.g., 8961260151).');
      return;
    }
    setError(null);
    onLogin(normalizedPreview);
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Clean Top Bar */}
      <header className="w-full border-b border-slate-200 bg-white px-6 py-4 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={onLogoClickTrigger}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
          title="JIT AI Marketing Studio"
        >
          <div className="h-9 w-9 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
            <Layers className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            JIT AI Marketing Studio
          </span>
        </button>

        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={() => onLogin(DEMO_MOBILE)}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
          >
            Launch Demo Workspace
          </button>
        </div>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-semibold tracking-wide text-blue-700 uppercase">
            Social Media · WhatsApp · Lead Automation
          </p>
          <h1 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
            All-in-One AI Marketing & Lead Automation for Local Businesses
          </h1>
          <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
            Generate branded posters and short promo reels, run scheduled Facebook & Instagram
            autopilot, discover local leads, send bulk WhatsApp reminders, and deploy an
            AI auto-reply desk grounded in your business FAQ.
          </p>

          {/* Passwordless Mobile Login Card */}
          <form
            onSubmit={handleSubmit}
            className="mt-8 bg-white border border-slate-200 rounded-xl p-6 max-w-md"
          >
            <label
              htmlFor="mobile-login-input"
              className="block text-sm font-semibold text-slate-900"
            >
              Sign in with your 10-digit Mobile Number
            </label>
            <p className="mt-1 text-xs text-slate-500">
              Instant passwordless workspace access. Spaces, +91, or leading 0 are normalized automatically.
            </p>

            <div className="mt-4 flex items-stretch gap-2">
              <div className="relative flex-1">
                <Smartphone className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="mobile-login-input"
                  type="tel"
                  inputMode="tel"
                  value={mobileInput}
                  onChange={(e) => {
                    setMobileInput(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. 8961260151 or +91 89612 60151"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {mobileInput.trim().length > 0 && (
              <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
                Normalized ID: {normalizedPreview || '—'} ({normalizedPreview.length}/10 digits)
              </p>
            )}

            {error && (
              <p className="mt-2 text-xs font-medium text-red-600" role="alert">
                {error}
              </p>
            )}

            {suspendedError && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{suspendedError}</span>
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">Want to explore pre-loaded Barasat demo?</span>
              <button
                type="button"
                onClick={() => onLogin(DEMO_MOBILE)}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-2 whitespace-nowrap"
              >
                Use 8961260151
              </button>
            </div>
          </form>
        </div>

        {/* Visual Editorial Preview Column */}
        <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="relative h-64 sm:h-80 lg:flex-1 bg-slate-900 overflow-hidden">
            <img
              src={PRESET_BACKDROPS[0].url}
              alt="JIT Computer Training Institute classroom showcase"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent flex flex-col justify-end p-6">
              <p className="text-xs font-medium text-blue-200">
                Featured Demo Profile · Barasat, Kolkata
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-white">
                JIT Computer Training Institute
              </h2>
              <p className="mt-1 text-xs text-slate-200">
                Multi-business switching, AI poster branding, bilingual Bengali/English copy, and WhatsApp lead follow-up.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-slate-200 bg-white p-5">
            <div className="pr-4">
              <p className="text-xs text-slate-500">Automation Modules</p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums">7 Suites</p>
            </div>
            <div className="px-4">
              <p className="text-xs text-slate-500">Languages</p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900">EN · বাংলা</p>
            </div>
            <div className="pl-4">
              <p className="text-xs text-slate-500">Access Mode</p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900">Multi-Brand</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
