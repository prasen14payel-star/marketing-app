import { useState, type FormEvent } from 'react';
import { Lock, Megaphone, Settings, ShieldCheck, Users, X } from 'lucide-react';
import type { AdminSettings, UserAccount, UserStatus } from '../types';
import {
  ADMIN_MOBILE,
  normalizeIndianMobile,
  storageService,
} from '../services/storageService';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdminSettingsUpdated: (settings: AdminSettings) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

export function AdminModal({
  isOpen,
  onClose,
  onAdminSettingsUpdated,
  onNotify,
}: AdminModalProps) {
  const [authenticated, setAuthenticated] = useState(false);
  const [adminInput, setAdminInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [users, setUsers] = useState<UserAccount[]>(() => storageService.getUsers());
  const [settings, setSettings] = useState<AdminSettings>(() =>
    storageService.getAdminSettings()
  );

  if (!isOpen) return null;

  const allBusinesses = storageService.getAllBusinesses();
  const allRules = storageService.getAutopilotRules();
  const allNotices = storageService.getScheduledNotices();
  const allCampaigns = storageService.getCampaigns();
  const totalBulkSent = allCampaigns.reduce((sum, c) => sum + c.deliveredCount, 0);

  function handleAdminLogin(e: FormEvent) {
    e.preventDefault();
    const norm = normalizeIndianMobile(adminInput);
    if (norm !== ADMIN_MOBILE) {
      setAuthError('Invalid Admin ID. Access restricted to authorized operator.');
      return;
    }
    setAuthError(null);
    setAuthenticated(true);
    setUsers(storageService.getUsers());
    setSettings(storageService.getAdminSettings());
  }

  function handleStatusChange(mobile: string, status: UserStatus) {
    const updated = storageService.updateUserStatus(mobile, status);
    setUsers(updated);
    onNotify('success', `User ${mobile} updated`, `Status set to ${status.toUpperCase()}.`);
  }

  function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    const saved = storageService.saveAdminSettings(settings);
    setSettings(saved);
    onAdminSettingsUpdated(saved);
    onNotify('success', 'Platform settings updated', 'Global announcement & defaults saved.');
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-blue-400" />
            <div>
              <h2 className="font-display text-base font-bold">
                Platform Operator Admin Console
              </h2>
              <p className="text-xs text-slate-400">
                Hidden 5-Click Trigger · Operator ID Verification Required
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Close admin panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!authenticated ? (
          <form onSubmit={handleAdminLogin} className="p-8 max-w-md mx-auto">
            <div className="flex items-center gap-2 text-slate-900 mb-2">
              <Lock className="h-4 w-4 text-blue-700" />
              <h3 className="font-display text-base font-bold">Verify Operator ID</h3>
            </div>
            <p className="text-xs text-slate-600 mb-4">
              Enter the authorized 10-digit Admin Mobile ID to unlock user management, global
              announcements, and platform webhook defaults.
            </p>
            <input
              type="tel"
              value={adminInput}
              onChange={(e) => setAdminInput(e.target.value)}
              placeholder="Enter 10-digit Admin ID"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              autoFocus
            />
            {authError && <p className="mt-2 text-xs font-medium text-red-600">{authError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Unlock Console
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
            {/* KPI Summary Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Registered Users</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {users.length}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Active Businesses</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {allBusinesses.length}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Scheduled Auto-Posts</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {allRules.length + allNotices.length}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs text-slate-500">Bulk WhatsApp / SMS</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {totalBulkSent}
                </p>
              </div>
            </div>

            {/* User Management Table */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Users className="h-4 w-4 text-slate-700" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Registered Mobile Accounts
                </h3>
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Mobile ID</th>
                      <th className="px-4 py-2.5 font-semibold">Businesses</th>
                      <th className="px-4 py-2.5 font-semibold">Last Login</th>
                      <th className="px-4 py-2.5 font-semibold">Account Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {users.map((u) => {
                      const bizCount = allBusinesses.filter(
                        (b) => b.ownerMobile === u.mobile
                      ).length;
                      return (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-mono tabular-nums font-medium text-slate-900">
                            {u.mobile}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums text-slate-600">{bizCount}</td>
                          <td className="px-4 py-2.5 tabular-nums text-slate-500">
                            {new Date(u.lastLoginAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-2.5">
                            <select
                              value={u.status}
                              onChange={(e) =>
                                handleStatusChange(u.mobile, e.target.value as UserStatus)
                              }
                              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
                            >
                              <option value="active">Active</option>
                              <option value="pro">Unlimited Pro Access</option>
                              <option value="suspended">Suspended</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Global Announcement & Platform Defaults */}
            <form onSubmit={handleSaveSettings} className="space-y-4 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Megaphone className="h-4 w-4 text-blue-700" />
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Global Live Announcement Banner
                  </h3>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.announcementEnabled}
                    onChange={(e) =>
                      setSettings({ ...settings, announcementEnabled: e.target.checked })
                    }
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Show Live Top Banner
                </label>
              </div>
              <input
                type="text"
                value={settings.announcementText}
                onChange={(e) =>
                  setSettings({ ...settings, announcementText: e.target.value })
                }
                placeholder="Enter scrolling platform notice visible to all users..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />

              <div className="pt-2">
                <div className="flex items-center gap-2 mb-3">
                  <Settings className="h-4 w-4 text-slate-700" />
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Platform Default Webhook & Integration Configuration
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Default Meta App ID
                    </label>
                    <input
                      type="text"
                      value={settings.defaultMetaAppId}
                      onChange={(e) =>
                        setSettings({ ...settings, defaultMetaAppId: e.target.value })
                      }
                      placeholder="Optional Meta App ID"
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Default WhatsApp Phone ID
                    </label>
                    <input
                      type="text"
                      value={settings.defaultWhatsappPhoneId}
                      onChange={(e) =>
                        setSettings({ ...settings, defaultWhatsappPhoneId: e.target.value })
                      }
                      placeholder="Optional Cloud API Phone ID"
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Webhook Verify Token
                    </label>
                    <input
                      type="text"
                      value={settings.defaultWebhookVerifyToken}
                      onChange={(e) =>
                        setSettings({ ...settings, defaultWebhookVerifyToken: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Default Places Discovery Region
                    </label>
                    <input
                      type="text"
                      value={settings.defaultPlacesRegion}
                      onChange={(e) =>
                        setSettings({ ...settings, defaultPlacesRegion: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors"
                >
                  Save Platform Configuration
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
