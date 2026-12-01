import { useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import {
  Bot,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  QrCode,
  Send,
} from 'lucide-react';
import type {
  AutoReplyConfig,
  AutoReplyLog,
  BusinessProfile,
  ContentLanguage,
} from '../../types';
import { apiService } from '../../services/apiService';
import { storageService } from '../../services/storageService';
import { DigitalCardView } from '../DigitalCardView';

interface AutoReplyQrTabProps {
  business: BusinessProfile;
  onLeadsChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

export function AutoReplyQrTab({
  business,
  onLeadsChanged,
  onNotify,
}: AutoReplyQrTabProps) {
  const [config, setConfig] = useState<AutoReplyConfig>(() =>
    storageService.getAutoReplyConfig(business.id)
  );
  const [logs, setLogs] = useState<AutoReplyLog[]>(() =>
    storageService.getAutoReplyLogs(business.id)
  );

  // Bot Simulator
  const [simChannel, setSimChannel] = useState<'WhatsApp' | 'Facebook' | 'Instagram'>(
    'WhatsApp'
  );
  const [simCustomerName, setSimCustomerName] = useState('Rohan Das');
  const [simQuestion, setSimQuestion] = useState(
    'ADCA course er fees koto ebong evening batch timing ki?'
  );
  const [simulating, setSimulating] = useState(false);

  // QR Code generation
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const cardShareUrl = `${window.location.origin}/#card=${business.id}`;

  useEffect(() => {
    setConfig(storageService.getAutoReplyConfig(business.id));
    setLogs(storageService.getAutoReplyLogs(business.id));
  }, [business.id]);

  useEffect(() => {
    QRCode.toDataURL(cardShareUrl, {
      width: 480,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [cardShareUrl]);

  function updateConfig(patch: Partial<AutoReplyConfig>) {
    const next = { ...config, ...patch, businessId: business.id };
    storageService.saveAutoReplyConfig(next);
    setConfig(next);
    onNotify('success', 'Auto-Reply settings updated');
  }

  async function handleSimulateReply(e: FormEvent) {
    e.preventDefault();
    if (!simQuestion.trim()) return;
    setSimulating(true);
    try {
      const aiReply = await apiService.generateAutoReply({
        customerMessage: simQuestion.trim(),
        customerName: simCustomerName.trim() || 'Customer',
        language: config.defaultLanguage,
        business,
      });

      const entry: AutoReplyLog = {
        id: `ar_${Date.now()}`,
        businessId: business.id,
        channel: simChannel,
        customerName: simCustomerName.trim() || 'Customer',
        customerPhoneOrHandle: simChannel === 'WhatsApp' ? '9830011223' : '@customer_fb',
        incomingText: simQuestion.trim(),
        aiReply,
        timestamp: new Date().toISOString(),
      };
      storageService.addAutoReplyLog(entry);
      setLogs(storageService.getAutoReplyLogs(business.id));
      onNotify('success', 'AI Auto-Reply generated', 'Grounded strictly in your Business FAQ.');
    } catch (err) {
      onNotify(
        'error',
        'Auto-Reply failed',
        err instanceof Error ? err.message : 'Unable to reach Gemini API.'
      );
    } finally {
      setSimulating(false);
    }
  }

  function handleDownloadQr() {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `${business.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr-card.png`;
    a.click();
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: AI Smart Auto-Reply Bot */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-blue-700" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  AI Smart Auto-Reply Bot
                </h2>
              </div>
              <select
                value={config.defaultLanguage}
                onChange={(e) =>
                  updateConfig({ defaultLanguage: e.target.value as ContentLanguage })
                }
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
              >
                <option value="English">English</option>
                <option value="Bengali">Bengali (বাংলা)</option>
                <option value="Bilingual">Bilingual Auto-Detect</option>
              </select>
            </div>

            <p className="text-xs text-slate-600">
              Answers customer questions on fees, prices, timings, and address using strictly your
              saved Business FAQ Knowledge Base.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  ['whatsappEnabled', 'WhatsApp DMs'],
                  ['facebookEnabled', 'FB Page / Comments'],
                  ['instagramEnabled', 'IG DMs / Comments'],
                ] as const
              ).map(([key, label]) => {
                const active = config[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => updateConfig({ [key]: !active })}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      active
                        ? 'border-blue-700 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    <p className="text-xs font-semibold">{label}</p>
                    <p className="mt-1 text-[11px] font-mono">
                      {active ? 'AUTO-REPLY ON' : 'PAUSED'}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Live Bot Test Simulator */}
            <form onSubmit={handleSimulateReply} className="pt-3 border-t border-slate-100 space-y-3">
              <h3 className="text-xs font-bold text-slate-800">
                Test Live AI Response Against Your Knowledge Base
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={simChannel}
                  onChange={(e) =>
                    setSimChannel(e.target.value as 'WhatsApp' | 'Facebook' | 'Instagram')
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Facebook">Facebook</option>
                  <option value="Instagram">Instagram</option>
                </select>
                <input
                  type="text"
                  value={simCustomerName}
                  onChange={(e) => setSimCustomerName(e.target.value)}
                  placeholder="Customer Name"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <textarea
                rows={2}
                value={simQuestion}
                onChange={(e) => setSimQuestion(e.target.value)}
                placeholder="Ask a customer question in Bengali or English..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
              <button
                type="submit"
                disabled={simulating}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {simulating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Generate Grounded AI Reply
              </button>
            </form>
          </div>

          {/* Reply Log */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Recent Auto-Reply Conversations ({logs.length})
              </h3>
            </div>
            {logs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No conversations tested yet. Try asking a question above.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 max-h-80 overflow-y-auto">
                {logs.map((item) => (
                  <div key={item.id} className="p-4 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-500">
                      <span className="font-semibold text-slate-800">
                        {item.customerName} · {item.channel}
                      </span>
                      <span className="font-mono tabular-nums">
                        {new Date(item.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="rounded-lg bg-slate-100 p-2.5 text-slate-800">
                      Customer: {item.incomingText}
                    </p>
                    <p className="rounded-lg bg-blue-50 p-2.5 text-slate-900">
                      AI Bot: {item.aiReply}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: QR Code & Digital Lead Capture Card */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
              <QrCode className="h-4 w-4 text-blue-700" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Business QR Code & Shareable Lead Card
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="rounded-xl border border-slate-200 bg-white p-3 shrink-0">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`${business.name} QR Code`}
                    className="h-36 w-36 object-contain"
                  />
                ) : (
                  <div className="h-36 w-36 bg-slate-100 animate-pulse rounded" />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Print this QR Code on brochures, shop desks, or posters. Scanning opens your
                  Digital Visiting Card where inquiries flow straight into your CRM Lead queue.
                </p>
                <p className="truncate rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-[11px] font-mono text-slate-700">
                  {cardShareUrl}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download QR PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(cardShareUrl);
                      onNotify('success', 'Card link copied');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Link
                  </button>
                  <a
                    href={cardShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Card
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Embedded Live Digital Visiting Card Preview */}
          <DigitalCardView
            business={business}
            compact
            onLeadSubmitted={(lead) => {
              onLeadsChanged();
              onNotify(
                'success',
                `New QR Lead: ${lead.name}`,
                'Added to WhatsApp Lead & Auto-Reminder queue.'
              );
            }}
          />
        </div>
      </div>
    </div>
  );
}
