import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bot,
  Building2,
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageSquare,
  Pencil,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AdminSettings,
  AutopilotLog,
  AutopilotRule,
  BulkCampaign,
  BusinessProfile,
  CustomNumberGroup,
  DashboardTab,
  LeadRecord,
  ScheduledNotice,
  ToastMessage,
} from './types';
import { apiService } from './services/apiService';
import {
  getSampleBusinessTemplate,
  JIT_DEFAULT_LOGO_URL,
  storageService,
} from './services/storageService';
import { AuthScreen } from './components/AuthScreen';
import { BusinessProfileModal } from './components/BusinessProfileModal';
import { AdminModal } from './components/AdminModal';
import { ToastContainer } from './components/ToastContainer';
import { DigitalCardView } from './components/DigitalCardView';
import { ContentStudioTab } from './components/tabs/ContentStudioTab';
import { SocialAutopilotTab } from './components/tabs/SocialAutopilotTab';
import { LeadFinderTab } from './components/tabs/LeadFinderTab';
import {
  WhatsappOutreachTab,
  type WhatsappPrefillBatch,
} from './components/tabs/WhatsappOutreachTab';
import { CustomNoticesTab } from './components/tabs/CustomNoticesTab';
import { AutoReplyQrTab } from './components/tabs/AutoReplyQrTab';
import { FestivalAnalyticsTab } from './components/tabs/FestivalAnalyticsTab';

const NAV_ITEMS: Array<{
  id: DashboardTab;
  label: string;
  shortLabel: string;
  icon: typeof Sparkles;
}> = [
  { id: 'studio', label: 'AI Content, Poster & Video', shortLabel: 'AI Studio', icon: Sparkles },
  { id: 'autopilot', label: 'FB & IG Auto-Post', shortLabel: 'Autopilot', icon: CalendarClock },
  { id: 'leads', label: 'Location Lead Finder', shortLabel: 'Lead Finder', icon: MapPin },
  { id: 'whatsapp', label: 'WhatsApp & Bulk SMS', shortLabel: 'WhatsApp', icon: MessageSquare },
  { id: 'notices', label: 'Custom Number Notices', shortLabel: 'Notices', icon: CalendarPlus },
  { id: 'autoreply', label: 'AI Auto-Reply & QR Card', shortLabel: 'Bot & QR', icon: Bot },
  { id: 'festivals', label: 'Festivals & Analytics', shortLabel: 'Analytics', icon: BarChart3 },
];

export default function App() {
  // Initialize storage once
  const [initialized] = useState(() => {
    storageService.init();
    return true;
  });

  // Check URL hash for standalone shareable Digital Card (#card=<businessId>)
  const [cardHashBusinessId, setCardHashBusinessId] = useState<string | null>(() => {
    if (window.location.hash.startsWith('#card=')) {
      return window.location.hash.slice('#card='.length);
    }
    return null;
  });

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash.startsWith('#card=')) {
        setCardHashBusinessId(window.location.hash.slice('#card='.length));
      } else {
        setCardHashBusinessId(null);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Auth & User State
  const [currentMobile, setCurrentMobile] = useState<string | null>(() =>
    storageService.getCurrentMobile()
  );
  const [suspendedError, setSuspendedError] = useState<string | null>(null);

  // Businesses
  const [businesses, setBusinesses] = useState<BusinessProfile[]>(() =>
    currentMobile ? storageService.getBusinessesForUser(currentMobile) : []
  );
  const [activeBusinessId, setActiveBusinessId] = useState<string | null>(() =>
    currentMobile ? storageService.getActiveBusinessId(currentMobile) : null
  );

  // Modals & Navigation
  const [activeTab, setActiveTab] = useState<DashboardTab>('studio');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [bizModalOpen, setBizModalOpen] = useState(false);
  const [editingBiz, setEditingBiz] = useState<BusinessProfile | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(() =>
    storageService.getAdminSettings()
  );

  // Cross-tab prefill when sending from Studio to Social Auto-Post or Lead Finder to Tab 4
  const [socialPrefillCaption, setSocialPrefillCaption] = useState<string | undefined>();
  const [socialPrefillImage, setSocialPrefillImage] = useState<string | undefined>();
  const [tab4PrefillBatch, setTab4PrefillBatch] = useState<WhatsappPrefillBatch | null>(null);

  // Reactive Business-Scoped Data
  const activeBusiness =
    businesses.find((b) => b.id === activeBusinessId) ?? businesses[0] ?? null;

  const [rules, setRules] = useState<AutopilotRule[]>([]);
  const [autopilotLogs, setAutopilotLogs] = useState<AutopilotLog[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [campaigns, setCampaigns] = useState<BulkCampaign[]>([]);
  const [numberGroups, setNumberGroups] = useState<CustomNumberGroup[]>([]);
  const [notices, setNotices] = useState<ScheduledNotice[]>([]);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (type: 'success' | 'error' | 'info', title: string, description?: string) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // 5-Click Secret Admin Panel Logo Trigger (within 3 seconds)
  const logoClicksRef = useRef<number[]>([]);
  function handleLogoClick() {
    const now = Date.now();
    const recent = logoClicksRef.current.filter((t) => now - t <= 3000);
    recent.push(now);
    logoClicksRef.current = recent;
    if (recent.length >= 5) {
      logoClicksRef.current = [];
      setAdminModalOpen(true);
    }
  }

  const refreshBusinessData = useCallback((bizId: string | undefined) => {
    if (!bizId) {
      setRules([]);
      setAutopilotLogs([]);
      setLeads([]);
      setCampaigns([]);
      setNumberGroups([]);
      setNotices([]);
      return;
    }
    setRules(storageService.getAutopilotRules(bizId));
    setAutopilotLogs(storageService.getAutopilotLogs(bizId));
    setLeads(storageService.getLeads(bizId));
    setCampaigns(storageService.getCampaigns(bizId));
    setNumberGroups(storageService.getNumberGroups(bizId));
    setNotices(storageService.getScheduledNotices(bizId));
  }, []);

  useEffect(() => {
    refreshBusinessData(activeBusiness?.id);
  }, [activeBusiness?.id, refreshBusinessData]);

  // Scheduled Automation Queue Ticker (checks every 30s while app is open)
  useEffect(() => {
    if (!activeBusiness) return;
    const biz = activeBusiness;

    const tick = async () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const yyyyMmDd = now.toISOString().slice(0, 10);
      const dayOfWeek = now.getDay(); // 0 Sun .. 6 Sat
      const runKey = `${yyyyMmDd}_${hhmm}`;

      const activeRules = storageService.getAutopilotRules(biz.id).filter((r) => r.enabled);
      for (const rule of activeRules) {
        if (rule.lastRunKey === runKey) continue;
        if (rule.timeOfDay !== hhmm) continue;
        if (rule.frequency === 'Weekdays' && (dayOfWeek === 0 || dayOfWeek === 6)) continue;
        if (rule.frequency === 'One-Time' && rule.specificDate !== yyyyMmDd) continue;

        storageService.saveAutopilotRule({ ...rule, lastRunKey: runKey });
        try {
          const variations = await apiService.generateCaptions({
            topic: `${rule.topicFocus} (Scheduled ${hhmm})`,
            language: rule.language,
            tone: 'Exciting',
            business: biz,
          });
          const chosen = variations[0];
          const caption = chosen
            ? `${chosen.headline}\n\n${chosen.body}\n\n${chosen.cta}`
            : rule.topicFocus;

          storageService.addAutopilotLog({
            id: `log_auto_${Date.now()}`,
            businessId: biz.id,
            ruleId: rule.id,
            platforms: rule.platforms,
            mediaType:
              rule.contentMode === 'Unique AI Short Video Every Time' ? 'Video' : 'Photo',
            headline: chosen?.headline || rule.label,
            caption,
            status: 'Queued (Direct Share Ready)',
            details: `Scheduled Autopilot triggered automatically at ${hhmm}.`,
            timestamp: new Date().toISOString(),
          });
          refreshBusinessData(biz.id);
          notify('info', `Autopilot triggered: ${rule.label}`, 'Fresh AI post generated.');
        } catch {
          // Skip silent failure on background tick
        }
      }

      // Check due custom scheduled notices
      const scheduled = storageService
        .getScheduledNotices(biz.id)
        .filter((n) => n.status === 'Scheduled');
      for (const n of scheduled) {
        const targetTime = new Date(n.scheduledAt).getTime();
        if (!Number.isNaN(targetTime) && targetTime <= now.getTime()) {
          const socialCfg = storageService.getSocialConfig(biz.id);
          for (const num of n.numbers) {
            await apiService
              .sendWhatsappMessage({
                to: num,
                message: n.message,
                phoneNumberId: socialCfg.waPhoneNumberId,
                accessToken: socialCfg.waAccessToken,
              })
              .catch(() => {});
          }
          storageService.saveScheduledNotice({
            ...n,
            status: n.frequency === 'One-Time' ? 'Sent' : 'Scheduled',
            lastSentAt: now.toISOString(),
            scheduledAt:
              n.frequency === 'Daily'
                ? new Date(targetTime + 24 * 3600 * 1000).toISOString().slice(0, 16)
                : n.frequency === 'Weekly'
                ? new Date(targetTime + 7 * 24 * 3600 * 1000).toISOString().slice(0, 16)
                : n.scheduledAt,
          });
          refreshBusinessData(biz.id);
          notify('success', `Scheduled notice dispatched`, n.title);
        }
      }
    };

    const interval = setInterval(() => {
      void tick();
    }, 30000);
    return () => clearInterval(interval);
  }, [activeBusiness, notify, refreshBusinessData]);

  function handleLogin(mobile: string) {
    const { user, isNew } = storageService.loginOrRegisterUser(mobile);
    if (user.status === 'suspended') {
      setSuspendedError(
        `Mobile ID ${user.mobile} is currently suspended by the platform administrator.`
      );
      return;
    }
    setSuspendedError(null);
    storageService.setCurrentMobile(user.mobile);
    setCurrentMobile(user.mobile);

    const userBusinesses = storageService.getBusinessesForUser(user.mobile);
    setBusinesses(userBusinesses);
    const savedActiveId = storageService.getActiveBusinessId(user.mobile);
    if (savedActiveId && userBusinesses.some((b) => b.id === savedActiveId)) {
      setActiveBusinessId(savedActiveId);
    } else if (userBusinesses[0]) {
      setActiveBusinessId(userBusinesses[0].id);
      storageService.setActiveBusinessId(user.mobile, userBusinesses[0].id);
    } else {
      setActiveBusinessId(null);
    }

    notify(
      'success',
      isNew ? 'Workspace created' : 'Signed in successfully',
      `Mobile ID: ${user.mobile}`
    );
  }

  function handleLogout() {
    storageService.setCurrentMobile(null);
    setCurrentMobile(null);
    setBusinesses([]);
    setActiveBusinessId(null);
  }

  function handleSaveBusiness(profile: BusinessProfile) {
    storageService.saveBusiness(profile);
    if (currentMobile) {
      const updatedList = storageService.getBusinessesForUser(currentMobile);
      setBusinesses(updatedList);
      setActiveBusinessId(profile.id);
      storageService.setActiveBusinessId(currentMobile, profile.id);
    }
    setBizModalOpen(false);
    setEditingBiz(null);
    notify('success', `Saved "${profile.name}"`);
  }

  function handleLoadSampleBusiness() {
    if (!currentMobile) return;
    const sample = getSampleBusinessTemplate(currentMobile);
    handleSaveBusiness(sample);
  }

  // Standalone Digital Visiting Card View (when opened via QR code link #card=...)
  if (cardHashBusinessId) {
    const cardBiz = storageService.getBusinessById(cardHashBusinessId);
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-10">
        <div className="max-w-lg mx-auto mb-4 flex items-center justify-between">
          <span className="font-display text-sm font-bold text-slate-700">
            Digital Business Card
          </span>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              window.location.hash = '';
              setCardHashBusinessId(null);
            }}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            Back to Studio
          </a>
        </div>
        {cardBiz ? (
          <DigitalCardView
            business={cardBiz}
            onLeadSubmitted={() =>
              notify('success', 'Inquiry submitted', 'The business will contact you shortly.')
            }
          />
        ) : (
          <div className="max-w-md mx-auto rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-900">Business card not found</p>
            <p className="mt-1 text-xs text-slate-500">
              This QR link belongs to a profile created on another device or cleared session.
            </p>
          </div>
        )}
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
        />
      </div>
    );
  }

  if (!initialized) return null;

  if (!currentMobile) {
    return (
      <>
        <AuthScreen
          onLogin={handleLogin}
          onLogoClickTrigger={handleLogoClick}
          suspendedError={suspendedError}
        />
        <AdminModal
          isOpen={adminModalOpen}
          onClose={() => setAdminModalOpen(false)}
          onAdminSettingsUpdated={setAdminSettings}
          onNotify={notify}
        />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  const activeQueueCount =
    rules.filter((r) => r.enabled).length +
    notices.filter((n) => n.status === 'Scheduled').length +
    leads.filter((l) => l.reminderStatus === 'Pending').length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Global Live Announcement Banner (Controlled via Admin Panel) */}
      {adminSettings.announcementEnabled && adminSettings.announcementText.trim() && (
        <div className="bg-slate-900 text-white text-xs py-1.5 px-4 overflow-hidden border-b border-slate-800">
          <div className="max-w-7xl mx-auto flex items-center gap-3">
            <Megaphone className="h-3.5 w-3.5 text-blue-400 shrink-0" />
            <div className="overflow-hidden flex-1">
              <div className="animate-ticker">
                <span className="pr-16">{adminSettings.announcementText}</span>
                <span className="pr-16">{adminSettings.announcementText}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {/* Desktop Collapsible Left Sidebar */}
        <aside
          className={`hidden lg:flex flex-col border-r border-slate-200 bg-white shrink-0 transition-all duration-200 ${
            sidebarCollapsed ? 'w-[76px]' : 'w-64'
          }`}
        >
          {/* Logo Header with 5-Click Secret Admin Trigger */}
          <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleLogoClick}
              className="flex items-center gap-2.5 text-left min-w-0 focus:outline-none"
              title="JIT AI Marketing Studio"
            >
              <div className="h-9 w-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                <img
                  src={JIT_DEFAULT_LOGO_URL}
                  alt="JIT Official Logo"
                  className="h-full w-full object-contain"
                />
              </div>
              {!sidebarCollapsed && (
                <span className="font-display text-sm font-bold tracking-tight text-slate-900 truncate">
                  JIT AI Studio
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
              aria-label="Toggle sidebar"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* 7 Module Nav Items */}
          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  title={item.label}
                  className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-blue-700' : 'text-slate-500'
                    }`}
                  />
                  {!sidebarCollapsed && (
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sidebar Footer: Logged-in Mobile & Sign Out */}
          <div className="p-3 border-t border-slate-200 space-y-2">
            {!sidebarCollapsed && (
              <div className="px-2 py-1">
                <p className="text-[11px] text-slate-500">Logged in Mobile</p>
                <p className="text-xs font-mono tabular-nums font-semibold text-slate-900">
                  {currentMobile}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        {/* Mobile Slide-Over Navigation Drawer */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/50"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="relative z-50 w-72 max-w-[82vw] bg-white h-full flex flex-col border-r border-slate-200">
              <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleLogoClick}
                  className="flex items-center gap-2.5"
                >
                  <div className="h-8 w-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden p-0.5">
                    <img
                      src={JIT_DEFAULT_LOGO_URL}
                      alt="JIT Official Logo"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <span className="font-display text-sm font-bold text-slate-900">
                    JIT AI Studio
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-1.5 text-slate-500"
                  aria-label="Close navigation"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileDrawerOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold ${
                        isActive
                          ? 'bg-blue-50 text-blue-800'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-slate-200 flex items-center justify-between">
                <span className="text-xs font-mono tabular-nums text-slate-700">
                  {currentMobile}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs font-semibold text-red-600"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Workspace Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header Bar: Business Switcher + Automation Queue Count + Add Business */}
          <header className="h-16 border-b border-slate-200 bg-white px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              {/* Mobile Logo Trigger */}
              <button
                type="button"
                onClick={handleLogoClick}
                className="lg:hidden h-8 w-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden p-0.5"
                aria-label="JIT AI Studio"
              >
                <img
                  src={JIT_DEFAULT_LOGO_URL}
                  alt="JIT Official Logo"
                  className="h-full w-full object-contain"
                />
              </button>

              {/* Business Switcher */}
              {businesses.length > 0 && activeBusiness ? (
                <div className="flex items-center gap-2 min-w-0">
                  <div className="relative min-w-0">
                    <select
                      value={activeBusiness.id}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setActiveBusinessId(nextId);
                        storageService.setActiveBusinessId(currentMobile, nextId);
                      }}
                      aria-label="Switch active business profile"
                      className="appearance-none rounded-lg border border-slate-300 bg-white pl-3 pr-8 py-1.5 text-xs sm:text-sm font-semibold text-slate-900 max-w-[200px] sm:max-w-xs truncate focus:border-blue-600 focus:outline-none"
                    >
                      {businesses.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingBiz(activeBusiness);
                      setBizModalOpen(true);
                    }}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 shrink-0"
                    title="Edit active business"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <span className="text-xs font-semibold text-slate-700">
                  No Business Profile Selected
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden sm:inline text-xs font-mono tabular-nums text-slate-600">
                Queue: <strong className="text-slate-900">{activeQueueCount}</strong> active
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingBiz(null);
                  setBizModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Business
              </button>
            </div>
          </header>

          {/* Main Tab Content Viewport */}
          <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
            {!activeBusiness ? (
              <div className="max-w-xl mx-auto mt-10 rounded-xl border border-slate-200 bg-white p-8 text-center space-y-4">
                <div className="mx-auto h-12 w-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                  <Building2 className="h-6 w-6" />
                </div>
                <h1 className="font-display text-xl font-bold text-slate-900">
                  Create Your First Business Profile
                </h1>
                <p className="text-sm text-slate-600">
                  Add your business name, phone, address, logo, and FAQ knowledge base so AI
                  posters, social autopilot, and auto-replies represent your brand accurately.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBiz(null);
                      setBizModalOpen(true);
                    }}
                    className="w-full sm:w-auto rounded-lg bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    Create Business Profile
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSampleBusiness}
                    className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Load Sample Template (JIT Barasat)
                  </button>
                </div>
              </div>
            ) : (
              <>
                {activeTab === 'studio' && (
                  <ContentStudioTab
                    key={`studio_${activeBusiness.id}`}
                    business={activeBusiness}
                    onNotify={notify}
                    onSendToSocialTab={(cap, img) => {
                      setSocialPrefillCaption(cap);
                      setSocialPrefillImage(img);
                      setActiveTab('autopilot');
                      notify('info', 'Loaded into Auto-Post', 'Ready to publish or schedule.');
                    }}
                  />
                )}

                {activeTab === 'autopilot' && (
                  <SocialAutopilotTab
                    key={`auto_${activeBusiness.id}`}
                    business={activeBusiness}
                    prefilledCaption={socialPrefillCaption}
                    prefilledImageUrl={socialPrefillImage}
                    rules={rules}
                    logs={autopilotLogs}
                    onRulesChanged={() => refreshBusinessData(activeBusiness.id)}
                    onLogsChanged={() => refreshBusinessData(activeBusiness.id)}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'leads' && (
                  <LeadFinderTab
                    key={`leads_${activeBusiness.id}`}
                    business={activeBusiness}
                    loggedInMobile={currentMobile}
                    onLeadsAdded={() => refreshBusinessData(activeBusiness.id)}
                    onCampaignLogged={() => refreshBusinessData(activeBusiness.id)}
                    onSendToTab4={(contacts, messageTemplate) => {
                      setTab4PrefillBatch({
                        contacts,
                        messageTemplate,
                        token: Date.now(),
                      });
                      setActiveTab('whatsapp');
                      notify(
                        'success',
                        `Loaded ${contacts.length} contacts in Tab 4`,
                        'Ready to dispatch bulk WhatsApp / SMS campaign.'
                      );
                    }}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'whatsapp' && (
                  <WhatsappOutreachTab
                    key={`wa_${activeBusiness.id}`}
                    business={activeBusiness}
                    leads={leads}
                    prefilledBatch={tab4PrefillBatch}
                    onLeadsChanged={() => refreshBusinessData(activeBusiness.id)}
                    onCampaignLogged={() => refreshBusinessData(activeBusiness.id)}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'notices' && (
                  <CustomNoticesTab
                    key={`notices_${activeBusiness.id}`}
                    business={activeBusiness}
                    groups={numberGroups}
                    notices={notices}
                    onGroupsChanged={() => refreshBusinessData(activeBusiness.id)}
                    onNoticesChanged={() => refreshBusinessData(activeBusiness.id)}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'autoreply' && (
                  <AutoReplyQrTab
                    key={`qr_${activeBusiness.id}`}
                    business={activeBusiness}
                    onLeadsChanged={() => refreshBusinessData(activeBusiness.id)}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'festivals' && (
                  <FestivalAnalyticsTab
                    key={`fest_${activeBusiness.id}`}
                    business={activeBusiness}
                    leads={leads}
                    autopilotLogs={autopilotLogs}
                    campaigns={campaigns}
                    onCampaignLogged={() => refreshBusinessData(activeBusiness.id)}
                    onNotify={notify}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Modals & Toasts */}
      {bizModalOpen && (
        <BusinessProfileModal
          key={editingBiz?.id ?? 'new_biz'}
          isOpen={bizModalOpen}
          ownerMobile={currentMobile}
          editingBusiness={editingBiz}
          onClose={() => {
            setBizModalOpen(false);
            setEditingBiz(null);
          }}
          onSave={handleSaveBusiness}
        />
      )}

      <AdminModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        onAdminSettingsUpdated={setAdminSettings}
        onNotify={notify}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
      />
    </div>
  );
}
