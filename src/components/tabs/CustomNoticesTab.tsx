import { useState, type FormEvent } from 'react';
import {
  CalendarPlus,
  FolderPlus,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  BusinessProfile,
  CustomNumberGroup,
  ScheduledNotice,
} from '../../types';
import { apiService } from '../../services/apiService';
import { parseMultipleMobiles, storageService } from '../../services/storageService';

interface CustomNoticesTabProps {
  business: BusinessProfile;
  groups: CustomNumberGroup[];
  notices: ScheduledNotice[];
  onGroupsChanged: () => void;
  onNoticesChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

export function CustomNoticesTab({
  business,
  groups,
  notices,
  onGroupsChanged,
  onNoticesChanged,
  onNotify,
}: CustomNoticesTabProps) {
  const [numbersRaw, setNumbersRaw] = useState('9830145210\n9051278943');
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedGroupName, setSelectedGroupName] = useState('');

  const [noticeTitle, setNoticeTitle] = useState('Fee Reminder & Class Schedule Notice');
  const [noticeMessage, setNoticeMessage] = useState(
    `Dear Student/Parent, reminder from ${business.name}: Tomorrow's practical batch starts on time at ${business.address}. For queries call ${business.whatsappNumber}.`
  );
  const [aiPurpose, setAiPurpose] = useState('Monthly tuition fee reminder and holiday notice');
  const [generatingAi, setGeneratingAi] = useState(false);

  const [scheduledAt, setScheduledAt] = useState(() => {
    const dt = new Date(Date.now() + 3600 * 1000);
    return dt.toISOString().slice(0, 16);
  });
  const [frequency, setFrequency] = useState<ScheduledNotice['frequency']>('One-Time');
  const [channel, setChannel] = useState<'WhatsApp' | 'SMS'>('WhatsApp');

  const parsedNumbers = parseMultipleMobiles(numbersRaw);

  function handleSaveGroup() {
    if (!newGroupName.trim() || parsedNumbers.length === 0) {
      onNotify(
        'error',
        'Group name & numbers required',
        'Enter at least one valid 10-digit number and a group name.'
      );
      return;
    }
    const group: CustomNumberGroup = {
      id: `grp_${Date.now()}`,
      businessId: business.id,
      name: newGroupName.trim(),
      numbers: parsedNumbers,
      createdAt: new Date().toISOString(),
    };
    storageService.saveNumberGroup(group);
    onGroupsChanged();
    setSelectedGroupName(group.name);
    setNewGroupName('');
    onNotify('success', `Saved group "${group.name}"`, `${group.numbers.length} numbers stored.`);
  }

  function handleLoadGroup(group: CustomNumberGroup) {
    setNumbersRaw(group.numbers.join('\n'));
    setSelectedGroupName(group.name);
    onNotify('info', `Loaded "${group.name}"`, `${group.numbers.length} numbers ready.`);
  }

  async function handleWriteWithAi() {
    if (!aiPurpose.trim()) return;
    setGeneratingAi(true);
    try {
      const msg = await apiService.generateNoticeText({
        purpose: aiPurpose.trim(),
        language: 'Bilingual',
        channel,
        businessName: business.name,
        phone: business.whatsappNumber,
        address: business.address,
      });
      setNoticeMessage(msg);
      onNotify('success', 'Notice drafted with Gemini');
    } catch (err) {
      onNotify(
        'error',
        'AI draft failed',
        err instanceof Error ? err.message : 'Unable to generate notice.'
      );
    } finally {
      setGeneratingAi(false);
    }
  }

  function handleScheduleNotice(e: FormEvent) {
    e.preventDefault();
    if (parsedNumbers.length === 0) {
      onNotify('error', 'Valid numbers required', 'Enter one or more 10-digit Indian mobile numbers.');
      return;
    }
    if (!noticeMessage.trim()) {
      onNotify('error', 'Message required', 'Write or generate the notice content.');
      return;
    }

    const notice: ScheduledNotice = {
      id: `not_${Date.now()}`,
      businessId: business.id,
      title: noticeTitle.trim() || 'Custom Notice',
      numbers: parsedNumbers,
      groupName: selectedGroupName || undefined,
      message: noticeMessage.trim(),
      scheduledAt,
      frequency,
      channel,
      status: 'Scheduled',
      createdAt: new Date().toISOString(),
    };
    storageService.saveScheduledNotice(notice);
    onNoticesChanged();
    onNotify(
      'success',
      'Notice scheduled',
      `${parsedNumbers.length} recipient(s) · ${frequency} at ${scheduledAt.replace('T', ' ')}`
    );
  }

  async function handleDispatchNoticeNow(notice: ScheduledNotice) {
    const socialCfg = storageService.getSocialConfig(business.id);
    let sent = 0;
    for (const num of notice.numbers) {
      try {
        await apiService.sendWhatsappMessage({
          to: num,
          message: notice.message,
          phoneNumberId: socialCfg.waPhoneNumberId,
          accessToken: socialCfg.waAccessToken,
        });
        sent++;
      } catch {
        // continue
      }
    }
    storageService.saveScheduledNotice({
      ...notice,
      status: notice.frequency === 'One-Time' ? 'Sent' : 'Scheduled',
      lastSentAt: new Date().toISOString(),
    });
    onNoticesChanged();
    onNotify('success', `Dispatched "${notice.title}"`, `Processed ${sent}/${notice.numbers.length} numbers.`);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Number Input & Saved Named Groups */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Custom Number(s) Input & Groups
              </h2>
              <p className="text-xs text-slate-500">
                Type or paste 10-digit numbers separated by commas or new lines. +91 and 0 are
                stripped automatically.
              </p>
            </div>

            <textarea
              rows={5}
              value={numbersRaw}
              onChange={(e) => setNumbersRaw(e.target.value)}
              placeholder={'8961260151\n9830145210, +91 90512 78943'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums text-slate-900"
            />

            <p className="text-xs font-mono tabular-nums text-slate-600">
              Valid Normalized Numbers: <strong className="text-slate-900">{parsedNumbers.length}</strong>
            </p>

            <div className="flex gap-2 pt-1 border-t border-slate-100">
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Save as group (e.g. VIP Customers)"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={handleSaveGroup}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Save Group
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-700" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Saved Number Groups ({groups.length})
              </h3>
            </div>
            {groups.length === 0 ? (
              <p className="text-xs text-slate-500">No groups saved yet.</p>
            ) : (
              <div className="space-y-2">
                {groups.map((grp) => (
                  <div
                    key={grp.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadGroup(grp)}
                      className="text-left flex-1 min-w-0"
                    >
                      <p className="text-xs font-semibold text-slate-900 truncate">{grp.name}</p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500">
                        {grp.numbers.length} numbers · Click to load
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        storageService.deleteNumberGroup(grp.id);
                        onGroupsChanged();
                      }}
                      className="p-1 text-slate-400 hover:text-red-600"
                      aria-label="Delete group"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Notice Composer & Flexible Scheduler */}
        <form
          onSubmit={handleScheduleNotice}
          className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <CalendarPlus className="h-4 w-4 text-blue-700" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Notice & Reminder Scheduler
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Notice Title
            </label>
            <input
              type="text"
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Draft Notice with Gemini AI (Optional)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={aiPurpose}
                onChange={(e) => setAiPurpose(e.target.value)}
                placeholder="Describe notice purpose..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={handleWriteWithAi}
                disabled={generatingAi}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
              >
                {generatingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                AI Write
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Notice / SMS Text *
            </label>
            <textarea
              rows={4}
              value={noticeMessage}
              onChange={(e) => setNoticeMessage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Schedule Date & Time
              </label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono text-slate-900"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Repeat Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as ScheduledNotice['frequency'])
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="One-Time">One-Time</option>
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
                <option value="Monthly">Monthly on this date</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Channel
              </label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'WhatsApp' | 'SMS')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="SMS">SMS</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Schedule Notice ({parsedNumbers.length} numbers)
          </button>
        </form>
      </div>

      {/* Scheduled Notices Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Scheduled Notices & Recurring Reminders ({notices.length})
          </h3>
        </div>
        {notices.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No notices scheduled yet. Add numbers and pick a date/time above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Notice</th>
                  <th className="px-3 py-2.5 font-semibold">Recipients</th>
                  <th className="px-3 py-2.5 font-semibold">Schedule & Repeat</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {notices.map((n) => (
                  <tr key={n.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-semibold text-slate-900">{n.title}</p>
                      <p className="text-slate-500 truncate">{n.message}</p>
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-700">
                      {n.numbers.length} numbers
                      {n.groupName && (
                        <span className="block font-sans text-[11px] text-slate-500">
                          Group: {n.groupName}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-600">
                      {n.frequency} · {n.scheduledAt.replace('T', ' ')}
                    </td>
                    <td className="px-3 py-3 font-semibold text-blue-700">{n.status}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDispatchNoticeNow(n)}
                          className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                        >
                          <Send className="h-3 w-3" />
                          Send Now
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            storageService.deleteScheduledNotice(n.id);
                            onNoticesChanged();
                          }}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
