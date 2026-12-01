import type {
  AdminSettings,
  AutoReplyConfig,
  AutoReplyLog,
  AutopilotLog,
  AutopilotRule,
  BulkCampaign,
  BusinessProfile,
  CustomNumberGroup,
  GeneratedAsset,
  LeadRecord,
  ScheduledNotice,
  SocialAccountConfig,
  UserAccount,
  UserStatus,
} from '../types';

export const ADMIN_MOBILE = '8017462677';
export const DEMO_MOBILE = '8961260151';
export const JIT_DEFAULT_LOGO_URL = '/assets/aistudio/image_4d1ee071.png';

export const STORAGE_KEYS = {
  CURRENT_MOBILE: 'jit_studio_current_mobile',
  ACTIVE_BUSINESS_MAP: 'jit_studio_active_business_map',
  USERS: 'jit_studio_users',
  BUSINESSES: 'jit_studio_businesses',
  ASSETS: 'jit_studio_assets',
  SOCIAL_CONFIGS: 'jit_studio_social_configs',
  AUTOPILOT_RULES: 'jit_studio_autopilot_rules',
  AUTOPILOT_LOGS: 'jit_studio_autopilot_logs',
  LEADS: 'jit_studio_leads',
  CAMPAIGNS: 'jit_studio_campaigns',
  NUMBER_GROUPS: 'jit_studio_number_groups',
  SCHEDULED_NOTICES: 'jit_studio_scheduled_notices',
  AUTOREPLY_CONFIGS: 'jit_studio_autoreply_configs',
  AUTOREPLY_LOGS: 'jit_studio_autoreply_logs',
  ADMIN_SETTINGS: 'jit_studio_admin_settings',
} as const;

export const FIRESTORE_COLLECTIONS = {
  USERS: 'users',
  BUSINESSES: 'businesses',
  SCHEDULES: 'schedules',
  LEADS: 'leads',
  CAMPAIGNS: 'campaigns',
} as const;

export interface FirestoreAdapter {
  syncCollection<T>(collectionName: string, records: T[]): Promise<void>;
  fetchCollection<T>(collectionName: string): Promise<T[] | null>;
}

let firestoreAdapter: FirestoreAdapter | null = null;

export function registerFirestoreAdapter(adapter: FirestoreAdapter | null): void {
  firestoreAdapter = adapter;
}

/**
 * Normalizes any Indian mobile input (with spaces, +91, 91, or leading 0)
 * into a clean 10-digit string.
 */
export function normalizeIndianMobile(input: string): string {
  let digits = input.trim().replace(/[\s\-().+]/g, '');
  if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  }
  while (digits.startsWith('0') && digits.length > 10) {
    digits = digits.slice(1);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }
  return digits;
}

export function isValid10DigitMobile(input: string): boolean {
  const normalized = normalizeIndianMobile(input);
  return /^\d{10}$/.test(normalized);
}

export function parseMultipleMobiles(raw: string): string[] {
  const tokens = raw.split(/[\n,;]+/);
  const unique = new Set<string>();
  for (const token of tokens) {
    const norm = normalizeIndianMobile(token);
    if (/^\d{10}$/.test(norm)) {
      unique.add(norm);
    }
  }
  return Array.from(unique);
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T, firestoreCollection?: string): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (firestoreAdapter && firestoreCollection && Array.isArray(value)) {
      void firestoreAdapter.syncCollection(firestoreCollection, value).catch(() => {});
    }
  } catch {
    // Handle storage quota cleanly without crashing UI
  }
}

export function getSampleBusinessTemplate(ownerMobile: string): BusinessProfile {
  const now = new Date().toISOString();
  return {
    id: `biz_${Date.now()}`,
    ownerMobile,
    name: 'JIT Computer Training Institute',
    category: 'Computer Training Institute',
    contactPhone: '8961260151',
    whatsappNumber: '8961260151',
    address: 'Barasat, Kolkata - 700124, West Bengal',
    websiteUrl: 'https://jitcomputerbarasat.in',
    logoDataUrl: JIT_DEFAULT_LOGO_URL,
    brandColor: '#1d4ed8',
    knowledgeBase: `Courses & Fees:
- ADCA (1 Year Diploma): Rs. 600/month, includes MS Office, Tally Prime with GST, Photoshop, HTML/CSS & AI Tools.
- DCA (6 Months): Rs. 500/month, Office Automation & Internet.
- Tally Prime + GST Accounting: 3 Months, Rs. 3,500 total.
- Python & Web Design Bootcamp: 4 Months, Rs. 4,500 total.
Timings: Morning Batch 8:00 AM - 12:00 PM, Evening Batch 4:00 PM - 8:00 PM (Mon-Sat).
Location: Near Colony More, Barasat, Kolkata.
Benefits: 100% Practical Lab, Govt. Regd. Certificate, Free Demo Class Available.`,
    createdAt: now,
    updatedAt: now,
  };
}

function ensureSeeded(): void {
  const users = readJson<UserAccount[]>(STORAGE_KEYS.USERS, []);
  if (users.length === 0) {
    const now = new Date().toISOString();
    const demoUser: UserAccount = {
      id: 'usr_demo_8961260151',
      mobile: DEMO_MOBILE,
      status: 'pro',
      createdAt: now,
      lastLoginAt: now,
    };
    const adminUser: UserAccount = {
      id: 'usr_admin_8017462677',
      mobile: ADMIN_MOBILE,
      status: 'pro',
      createdAt: now,
      lastLoginAt: now,
    };
    writeJson(STORAGE_KEYS.USERS, [demoUser, adminUser], FIRESTORE_COLLECTIONS.USERS);

    const demoBiz: BusinessProfile = {
      ...getSampleBusinessTemplate(DEMO_MOBILE),
      id: 'biz_jit_barasat_01',
    };
    writeJson(STORAGE_KEYS.BUSINESSES, [demoBiz], FIRESTORE_COLLECTIONS.BUSINESSES);

    const demoLeads: LeadRecord[] = [
      {
        id: 'lead_demo_1',
        businessId: demoBiz.id,
        name: 'Anirban Chatterjee',
        phone: '9830145210',
        category: 'Student Inquiry',
        address: 'Barasat Station Road',
        source: 'WhatsApp Incoming',
        interest: 'ADCA & Tally Prime Evening Batch',
        lastMessage: 'Sir, ADCA course er monthly fees koto r evening batch timing ki?',
        reminderRule: '2 Hours',
        reminderAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
        reminderMessage:
          'Namaskar Anirban! Thank you for inquiring about ADCA & Tally Prime at JIT Computer Training Institute, Barasat. Book your free demo class today! Call 8961260151.',
        reminderStatus: 'Pending',
        createdAt: now,
      },
      {
        id: 'lead_demo_2',
        businessId: demoBiz.id,
        name: 'Sreya Mukherjee',
        phone: '9051278943',
        category: 'Student Inquiry',
        address: 'Madhyamgram Chowmatha',
        source: 'QR Card',
        interest: 'Python & Web Design',
        lastMessage: 'Interested in weekend Web Design & AI batch.',
        reminderRule: '24 Hours',
        reminderAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
        reminderMessage:
          'Hi Sreya! New Python & Web Design batch starts this Monday at JIT Barasat. Reply YES to reserve a seat.',
        reminderStatus: 'Pending',
        createdAt: now,
      },
    ];
    writeJson(STORAGE_KEYS.LEADS, demoLeads, FIRESTORE_COLLECTIONS.LEADS);

    const demoRules: AutopilotRule[] = [
      {
        id: 'rule_demo_1',
        businessId: demoBiz.id,
        label: 'Morning Admission Boost',
        timeOfDay: '10:00',
        frequency: 'Daily',
        platforms: ['Facebook', 'Instagram'],
        contentMode: 'Alternating (Photo / Video)',
        language: 'Bilingual',
        topicFocus: 'ADCA + AI Tools + Tally Prime Admissions Open with Free Demo Class',
        enabled: true,
        createdAt: now,
      },
    ];
    writeJson(STORAGE_KEYS.AUTOPILOT_RULES, demoRules, FIRESTORE_COLLECTIONS.SCHEDULES);

    const demoGroups: CustomNumberGroup[] = [
      {
        id: 'grp_demo_1',
        businessId: demoBiz.id,
        name: 'Morning Batch Students',
        numbers: ['9830145210', '9051278943', '8961260151'],
        createdAt: now,
      },
    ];
    writeJson(STORAGE_KEYS.NUMBER_GROUPS, demoGroups);
  }

  const adminSettings = readJson<AdminSettings | null>(STORAGE_KEYS.ADMIN_SETTINGS, null);
  if (!adminSettings) {
    writeJson(STORAGE_KEYS.ADMIN_SETTINGS, {
      announcementEnabled: true,
      announcementText:
        'Festival Season Automation Active: Schedule Durga Puja & Diwali AI posters and WhatsApp bulk wishes in Tab 7.',
      defaultMetaAppId: '',
      defaultWhatsappPhoneId: '',
      defaultWebhookVerifyToken: 'jit_verify_token',
      defaultPlacesRegion: 'West Bengal, India',
      updatedAt: new Date().toISOString(),
    } satisfies AdminSettings);
  }
}

export const storageService = {
  init(): void {
    ensureSeeded();
  },

  // Auth & Users
  getCurrentMobile(): string | null {
    return localStorage.getItem(STORAGE_KEYS.CURRENT_MOBILE);
  },

  setCurrentMobile(mobile: string | null): void {
    if (mobile) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_MOBILE, normalizeIndianMobile(mobile));
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_MOBILE);
    }
  },

  getUsers(): UserAccount[] {
    ensureSeeded();
    return readJson<UserAccount[]>(STORAGE_KEYS.USERS, []);
  },

  loginOrRegisterUser(rawMobile: string): { user: UserAccount; isNew: boolean } {
    ensureSeeded();
    const mobile = normalizeIndianMobile(rawMobile);
    const users = this.getUsers();
    const existing = users.find((u) => u.mobile === mobile);
    const now = new Date().toISOString();
    if (existing) {
      const updated = users.map((u) =>
        u.mobile === mobile ? { ...u, lastLoginAt: now } : u
      );
      writeJson(STORAGE_KEYS.USERS, updated, FIRESTORE_COLLECTIONS.USERS);
      return { user: { ...existing, lastLoginAt: now }, isNew: false };
    }
    const newUser: UserAccount = {
      id: `usr_${Date.now()}`,
      mobile,
      status: mobile === ADMIN_MOBILE ? 'pro' : 'active',
      createdAt: now,
      lastLoginAt: now,
    };
    writeJson(STORAGE_KEYS.USERS, [...users, newUser], FIRESTORE_COLLECTIONS.USERS);
    return { user: newUser, isNew: true };
  },

  updateUserStatus(mobile: string, status: UserStatus): UserAccount[] {
    const users = this.getUsers().map((u) =>
      u.mobile === mobile ? { ...u, status } : u
    );
    writeJson(STORAGE_KEYS.USERS, users, FIRESTORE_COLLECTIONS.USERS);
    return users;
  },

  // Businesses
  getAllBusinesses(): BusinessProfile[] {
    ensureSeeded();
    return readJson<BusinessProfile[]>(STORAGE_KEYS.BUSINESSES, []);
  },

  getBusinessesForUser(mobile: string): BusinessProfile[] {
    const norm = normalizeIndianMobile(mobile);
    return this.getAllBusinesses().filter((b) => b.ownerMobile === norm);
  },

  getBusinessById(id: string): BusinessProfile | undefined {
    return this.getAllBusinesses().find((b) => b.id === id);
  },

  saveBusiness(profile: BusinessProfile): BusinessProfile[] {
    const all = this.getAllBusinesses();
    const exists = all.some((b) => b.id === profile.id);
    const updated = exists
      ? all.map((b) => (b.id === profile.id ? { ...profile, updatedAt: new Date().toISOString() } : b))
      : [...all, profile];
    writeJson(STORAGE_KEYS.BUSINESSES, updated, FIRESTORE_COLLECTIONS.BUSINESSES);
    return updated;
  },

  deleteBusiness(id: string): BusinessProfile[] {
    const updated = this.getAllBusinesses().filter((b) => b.id !== id);
    writeJson(STORAGE_KEYS.BUSINESSES, updated, FIRESTORE_COLLECTIONS.BUSINESSES);
    return updated;
  },

  getActiveBusinessId(mobile: string): string | null {
    const map = readJson<Record<string, string>>(STORAGE_KEYS.ACTIVE_BUSINESS_MAP, {});
    return map[normalizeIndianMobile(mobile)] ?? null;
  },

  setActiveBusinessId(mobile: string, businessId: string): void {
    const map = readJson<Record<string, string>>(STORAGE_KEYS.ACTIVE_BUSINESS_MAP, {});
    map[normalizeIndianMobile(mobile)] = businessId;
    writeJson(STORAGE_KEYS.ACTIVE_BUSINESS_MAP, map);
  },

  // Generated Assets
  getAssets(businessId?: string): GeneratedAsset[] {
    const all = readJson<GeneratedAsset[]>(STORAGE_KEYS.ASSETS, []);
    return businessId ? all.filter((a) => a.businessId === businessId) : all;
  },

  saveAsset(asset: GeneratedAsset): GeneratedAsset[] {
    const all = this.getAssets();
    const updated = [asset, ...all].slice(0, 40);
    writeJson(STORAGE_KEYS.ASSETS, updated);
    return updated;
  },

  // Social Configs
  getSocialConfig(businessId: string): SocialAccountConfig {
    const all = readJson<SocialAccountConfig[]>(STORAGE_KEYS.SOCIAL_CONFIGS, []);
    const found = all.find((c) => c.businessId === businessId);
    return (
      found ?? {
        businessId,
        fbPageId: '',
        fbAccessToken: '',
        igUserId: '',
        igAccessToken: '',
        waPhoneNumberId: '',
        waAccessToken: '',
        updatedAt: new Date().toISOString(),
      }
    );
  },

  saveSocialConfig(config: SocialAccountConfig): void {
    const all = readJson<SocialAccountConfig[]>(STORAGE_KEYS.SOCIAL_CONFIGS, []);
    const exists = all.some((c) => c.businessId === config.businessId);
    const updated = exists
      ? all.map((c) => (c.businessId === config.businessId ? config : c))
      : [...all, config];
    writeJson(STORAGE_KEYS.SOCIAL_CONFIGS, updated);
  },

  // Autopilot Rules & Logs
  getAutopilotRules(businessId?: string): AutopilotRule[] {
    ensureSeeded();
    const all = readJson<AutopilotRule[]>(STORAGE_KEYS.AUTOPILOT_RULES, []);
    return businessId ? all.filter((r) => r.businessId === businessId) : all;
  },

  saveAutopilotRule(rule: AutopilotRule): AutopilotRule[] {
    const all = this.getAutopilotRules();
    const exists = all.some((r) => r.id === rule.id);
    const updated = exists ? all.map((r) => (r.id === rule.id ? rule : r)) : [rule, ...all];
    writeJson(STORAGE_KEYS.AUTOPILOT_RULES, updated, FIRESTORE_COLLECTIONS.SCHEDULES);
    return updated;
  },

  deleteAutopilotRule(ruleId: string): AutopilotRule[] {
    const updated = this.getAutopilotRules().filter((r) => r.id !== ruleId);
    writeJson(STORAGE_KEYS.AUTOPILOT_RULES, updated, FIRESTORE_COLLECTIONS.SCHEDULES);
    return updated;
  },

  getAutopilotLogs(businessId?: string): AutopilotLog[] {
    const all = readJson<AutopilotLog[]>(STORAGE_KEYS.AUTOPILOT_LOGS, []);
    return businessId ? all.filter((l) => l.businessId === businessId) : all;
  },

  addAutopilotLog(log: AutopilotLog): AutopilotLog[] {
    const all = this.getAutopilotLogs();
    const updated = [log, ...all].slice(0, 100);
    writeJson(STORAGE_KEYS.AUTOPILOT_LOGS, updated);
    return updated;
  },

  // Leads
  getLeads(businessId?: string): LeadRecord[] {
    ensureSeeded();
    const all = readJson<LeadRecord[]>(STORAGE_KEYS.LEADS, []);
    return businessId ? all.filter((l) => l.businessId === businessId) : all;
  },

  saveLead(lead: LeadRecord): LeadRecord[] {
    const all = this.getLeads();
    const exists = all.some((l) => l.id === lead.id);
    const updated = exists ? all.map((l) => (l.id === lead.id ? lead : l)) : [lead, ...all];
    writeJson(STORAGE_KEYS.LEADS, updated, FIRESTORE_COLLECTIONS.LEADS);
    return updated;
  },

  saveManyLeads(newLeads: LeadRecord[]): LeadRecord[] {
    const all = this.getLeads();
    const existingPhones = new Set(all.map((l) => `${l.businessId}_${l.phone}`));
    const filtered = newLeads.filter((l) => !existingPhones.has(`${l.businessId}_${l.phone}`));
    const updated = [...filtered, ...all];
    writeJson(STORAGE_KEYS.LEADS, updated, FIRESTORE_COLLECTIONS.LEADS);
    return updated;
  },

  deleteLead(leadId: string): LeadRecord[] {
    const updated = this.getLeads().filter((l) => l.id !== leadId);
    writeJson(STORAGE_KEYS.LEADS, updated, FIRESTORE_COLLECTIONS.LEADS);
    return updated;
  },

  // Bulk Campaigns
  getCampaigns(businessId?: string): BulkCampaign[] {
    const all = readJson<BulkCampaign[]>(STORAGE_KEYS.CAMPAIGNS, []);
    return businessId ? all.filter((c) => c.businessId === businessId) : all;
  },

  saveCampaign(campaign: BulkCampaign): BulkCampaign[] {
    const all = this.getCampaigns();
    const exists = all.some((c) => c.id === campaign.id);
    const updated = exists ? all.map((c) => (c.id === campaign.id ? campaign : c)) : [campaign, ...all];
    writeJson(STORAGE_KEYS.CAMPAIGNS, updated, FIRESTORE_COLLECTIONS.CAMPAIGNS);
    return updated;
  },

  // Custom Number Groups & Scheduled Notices
  getNumberGroups(businessId?: string): CustomNumberGroup[] {
    ensureSeeded();
    const all = readJson<CustomNumberGroup[]>(STORAGE_KEYS.NUMBER_GROUPS, []);
    return businessId ? all.filter((g) => g.businessId === businessId) : all;
  },

  saveNumberGroup(group: CustomNumberGroup): CustomNumberGroup[] {
    const all = this.getNumberGroups();
    const exists = all.some((g) => g.id === group.id);
    const updated = exists ? all.map((g) => (g.id === group.id ? group : g)) : [group, ...all];
    writeJson(STORAGE_KEYS.NUMBER_GROUPS, updated);
    return updated;
  },

  deleteNumberGroup(groupId: string): CustomNumberGroup[] {
    const updated = this.getNumberGroups().filter((g) => g.id !== groupId);
    writeJson(STORAGE_KEYS.NUMBER_GROUPS, updated);
    return updated;
  },

  getScheduledNotices(businessId?: string): ScheduledNotice[] {
    const all = readJson<ScheduledNotice[]>(STORAGE_KEYS.SCHEDULED_NOTICES, []);
    return businessId ? all.filter((n) => n.businessId === businessId) : all;
  },

  saveScheduledNotice(notice: ScheduledNotice): ScheduledNotice[] {
    const all = this.getScheduledNotices();
    const exists = all.some((n) => n.id === notice.id);
    const updated = exists ? all.map((n) => (n.id === notice.id ? notice : n)) : [notice, ...all];
    writeJson(STORAGE_KEYS.SCHEDULED_NOTICES, updated, FIRESTORE_COLLECTIONS.SCHEDULES);
    return updated;
  },

  deleteScheduledNotice(id: string): ScheduledNotice[] {
    const updated = this.getScheduledNotices().filter((n) => n.id !== id);
    writeJson(STORAGE_KEYS.SCHEDULED_NOTICES, updated, FIRESTORE_COLLECTIONS.SCHEDULES);
    return updated;
  },

  // Auto-Reply Bot
  getAutoReplyConfig(businessId: string): AutoReplyConfig {
    const all = readJson<AutoReplyConfig[]>(STORAGE_KEYS.AUTOREPLY_CONFIGS, []);
    const found = all.find((c) => c.businessId === businessId);
    return (
      found ?? {
        businessId,
        whatsappEnabled: true,
        facebookEnabled: true,
        instagramEnabled: false,
        defaultLanguage: 'Bilingual',
        fallbackMessage: 'Thank you for contacting us! Our team will reach back shortly.',
      }
    );
  },

  saveAutoReplyConfig(config: AutoReplyConfig): void {
    const all = readJson<AutoReplyConfig[]>(STORAGE_KEYS.AUTOREPLY_CONFIGS, []);
    const exists = all.some((c) => c.businessId === config.businessId);
    const updated = exists
      ? all.map((c) => (c.businessId === config.businessId ? config : c))
      : [...all, config];
    writeJson(STORAGE_KEYS.AUTOREPLY_CONFIGS, updated);
  },

  getAutoReplyLogs(businessId?: string): AutoReplyLog[] {
    const all = readJson<AutoReplyLog[]>(STORAGE_KEYS.AUTOREPLY_LOGS, []);
    return businessId ? all.filter((l) => l.businessId === businessId) : all;
  },

  addAutoReplyLog(log: AutoReplyLog): AutoReplyLog[] {
    const all = this.getAutoReplyLogs();
    const updated = [log, ...all].slice(0, 60);
    writeJson(STORAGE_KEYS.AUTOREPLY_LOGS, updated);
    return updated;
  },

  // Admin Settings
  getAdminSettings(): AdminSettings {
    ensureSeeded();
    return readJson<AdminSettings>(STORAGE_KEYS.ADMIN_SETTINGS, {
      announcementEnabled: false,
      announcementText: '',
      defaultMetaAppId: '',
      defaultWhatsappPhoneId: '',
      defaultWebhookVerifyToken: 'jit_verify_token',
      defaultPlacesRegion: 'India',
      updatedAt: new Date().toISOString(),
    });
  },

  saveAdminSettings(settings: AdminSettings): AdminSettings {
    const next = { ...settings, updatedAt: new Date().toISOString() };
    writeJson(STORAGE_KEYS.ADMIN_SETTINGS, next);
    return next;
  },
};
