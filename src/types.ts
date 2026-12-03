export type UserStatus = 'active' | 'suspended' | 'pro';

export type BusinessCategory =
  | 'Computer Training Institute'
  | 'Retail Shop'
  | 'Clinic'
  | 'Real Estate'
  | 'Coaching Center'
  | 'Service'
  | 'Restaurant & Cafe'
  | 'Other';

export type ContentLanguage = 'English' | 'Bengali' | 'Bilingual';
export type ContentTone = 'Professional' | 'Exciting' | 'Urgent Offer' | 'Friendly';
export type MediaFormat = 'Photo Banner' | 'Short Promo Video' | 'Text Caption Only';
export type AutopilotContentMode =
  | 'Unique AI Photo Every Time'
  | 'Unique AI Short Video Every Time'
  | 'Alternating (Photo / Video)';

export type CreativeFormatRatio = '1:1' | '9:16';
export type VideoMusicMood =
  | 'Upbeat Corporate'
  | 'Festive Celebration'
  | 'Modern Tech'
  | 'Mute';

export type VideoVisualStyle =
  | 'cinematic-full-frame'
  | 'split-screen-storyteller'
  | 'reels-pop-cut'
  | 'floating-3d-showcase';

export type RealisticAdCastTheme =
  | 'all-in-one'
  | 'teacher-classroom'
  | 'human-students'
  | 'animal-mascot'
  | 'utility-gadgets'
  | 'custom-prompt-only';

export type CommercialSceneRole = 'hook' | 'moment' | 'solution' | 'outro';

export interface CommercialSceneSlide {
  sceneNumber: number;
  role: CommercialSceneRole;
  title: string;
  lowerThirdCaption: string;
  imageUrl: string;
  sourceType?: 'ai' | 'studio-photo';
}

export type AgencyTemplateId =
  | 'agency-dual-curve'
  | 'agency-circular-badge'
  | 'agency-chalkboard-split'
  | 'agency-geometric-neon';

export type AgencyThemeId =
  | 'royal-purple-gold'
  | 'crimson-sunburst'
  | 'navy-chalkboard'
  | 'emerald-gold';

export type TypographyPairing =
  | 'modern-jakarta'
  | 'editorial-serif'
  | 'tech-mono'
  | 'bold-condensed';

export type BadgePlacement =
  | 'top-right'
  | 'top-left'
  | 'bottom-right'
  | 'top-center';

export interface CreativeEnhancements {
  offerBadge: string;
  featureImageUrl: string;
  highlights: [string, string, string];
  ctaLabel: string;
  websiteHandle: string;
  aspectRatio: CreativeFormatRatio;
  musicMood: VideoMusicMood;
  videoDurationSeconds?: number;
  videoStyle?: VideoVisualStyle;
  agencyTheme?: AgencyThemeId;
}

export type DashboardTab =
  | 'studio'
  | 'autopilot'
  | 'leads'
  | 'whatsapp'
  | 'notices'
  | 'autoreply'
  | 'festivals';

export interface UserAccount {
  id: string;
  mobile: string; // normalized 10-digit Indian mobile
  status: UserStatus;
  createdAt: string;
  lastLoginAt: string;
}

export interface BusinessProfile {
  id: string;
  ownerMobile: string;
  name: string;
  category: BusinessCategory;
  contactPhone: string;
  whatsappNumber: string;
  address: string;
  websiteUrl: string;
  knowledgeBase: string;
  logoDataUrl?: string;
  brandColor: string;
  createdAt: string;
  updatedAt: string;
}

export interface CaptionVariation {
  id: string;
  angle: string;
  headline: string;
  body: string;
  bullets: string[];
  cta: string;
  hashtags: string[];
}

export interface GeneratedAsset {
  id: string;
  businessId: string;
  topic: string;
  customPrompt?: string;
  adCastTheme?: RealisticAdCastTheme;
  language: ContentLanguage;
  tone: ContentTone;
  format: MediaFormat;
  videoDurationSeconds?: number;
  videoStyle?: VideoVisualStyle;
  captions: CaptionVariation[];
  imageUrl?: string;
  sceneImages?: CommercialSceneSlide[];
  createdAt: string;
}

export interface SocialAccountConfig {
  businessId: string;
  fbPageId: string;
  fbAccessToken: string;
  fbPageName?: string;
  igUserId: string;
  igAccessToken: string;
  igHandle?: string;
  waPhoneNumberId: string;
  waAccessToken: string;
  updatedAt: string;
}

export interface AutopilotRule {
  id: string;
  businessId: string;
  label: string;
  timeOfDay: string; // HH:mm
  specificDate?: string; // YYYY-MM-DD optional
  frequency: 'Daily' | 'One-Time' | 'Weekdays';
  platforms: ('Facebook' | 'Instagram')[];
  contentMode: AutopilotContentMode;
  language: ContentLanguage;
  topicFocus: string;
  enabled: boolean;
  lastRunKey?: string; // e.g. 2026-11-30_10:00
  createdAt: string;
}

export interface AutopilotLog {
  id: string;
  businessId: string;
  ruleId?: string;
  platforms: ('Facebook' | 'Instagram')[];
  mediaType: 'Photo' | 'Video' | 'Text';
  headline: string;
  caption: string;
  imageUrl?: string;
  status: 'Published' | 'Queued (Direct Share Ready)' | 'Failed';
  details: string;
  timestamp: string;
}

export interface LeadRecord {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  category?: string;
  address?: string;
  source: 'Location Finder' | 'WhatsApp Incoming' | 'QR Card' | 'CSV Import' | 'Manual';
  interest?: string;
  lastMessage?: string;
  reminderRule: 'None' | '2 Hours' | '24 Hours' | '3 Days' | 'Custom';
  reminderAt?: string; // ISO string
  reminderMessage?: string;
  reminderStatus: 'None' | 'Pending' | 'Completed';
  createdAt: string;
}

export interface BulkCampaign {
  id: string;
  businessId: string;
  title: string;
  channel: 'WhatsApp' | 'SMS' | 'WhatsApp + SMS';
  recipientCount: number;
  deliveredCount: number;
  messageTemplate: string;
  delaySeconds: number;
  status: 'Completed' | 'In Progress' | 'Paused';
  createdAt: string;
}

export interface CustomNumberGroup {
  id: string;
  businessId: string;
  name: string;
  numbers: string[];
  createdAt: string;
}

export interface ScheduledNotice {
  id: string;
  businessId: string;
  title: string;
  numbers: string[];
  groupName?: string;
  message: string;
  scheduledAt: string; // ISO or YYYY-MM-DDTHH:mm
  frequency: 'One-Time' | 'Daily' | 'Weekly' | 'Monthly';
  channel: 'WhatsApp' | 'SMS';
  status: 'Scheduled' | 'Sent' | 'Paused';
  lastSentAt?: string;
  createdAt: string;
}

export interface AutoReplyConfig {
  businessId: string;
  whatsappEnabled: boolean;
  facebookEnabled: boolean;
  instagramEnabled: boolean;
  defaultLanguage: ContentLanguage;
  fallbackMessage: string;
}

export interface AutoReplyLog {
  id: string;
  businessId: string;
  channel: 'WhatsApp' | 'Facebook' | 'Instagram';
  customerName: string;
  customerPhoneOrHandle: string;
  incomingText: string;
  aiReply: string;
  timestamp: string;
}

export interface FestivalEvent {
  id: string;
  name: string;
  bengaliName: string;
  dateLabel: string;
  monthDay: string; // MM-DD
  themeColor: string;
  defaultOfferIdea: string;
}

export interface AdminSettings {
  announcementEnabled: boolean;
  announcementText: string;
  defaultMetaAppId: string;
  defaultWhatsappPhoneId: string;
  defaultWebhookVerifyToken: string;
  defaultPlacesRegion: string;
  updatedAt: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
