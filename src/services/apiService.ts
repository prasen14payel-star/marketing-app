import type {
  BusinessProfile,
  CaptionVariation,
  ContentLanguage,
  ContentTone,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export const apiService = {
  async generateCaptions(params: {
    topic: string;
    language: ContentLanguage;
    tone: ContentTone;
    business: BusinessProfile;
  }): Promise<CaptionVariation[]> {
    const data = await postJson<{
      variations: Array<Omit<CaptionVariation, 'id'>>;
    }>('/api/ai/captions', params);
    return (data.variations ?? []).map((v, idx) => ({
      id: `cap_${Date.now()}_${idx}`,
      angle: v.angle || `Variation ${idx + 1}`,
      headline: v.headline || '',
      body: v.body || '',
      bullets: Array.isArray(v.bullets) ? v.bullets : [],
      cta: v.cta || '',
      hashtags: Array.isArray(v.hashtags) ? v.hashtags : [],
    }));
  },

  async generatePosterImage(params: {
    topic: string;
    businessName: string;
    category: string;
    tone: string;
    aspectRatio?: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  }): Promise<string> {
    const data = await postJson<{ imageUrl: string }>('/api/ai/image', params);
    return data.imageUrl;
  },

  async generateNoticeText(params: {
    purpose: string;
    language: ContentLanguage;
    channel: string;
    businessName: string;
    phone?: string;
    address?: string;
  }): Promise<string> {
    const data = await postJson<{ message: string }>('/api/ai/notice', params);
    return data.message;
  },

  async generateAutoReply(params: {
    customerMessage: string;
    customerName: string;
    language: ContentLanguage;
    business: BusinessProfile;
  }): Promise<string> {
    const data = await postJson<{ reply: string }>('/api/ai/auto-reply', params);
    return data.reply;
  },

  async discoverLeads(params: {
    location: string;
    category: string;
  }): Promise<{
    leads: Array<{
      id: string;
      name: string;
      category: string;
      address: string;
      phone: string;
      sourceMode: string;
    }>;
    provider: string;
  }> {
    return postJson('/api/leads/discover', params);
  },

  async publishSocialPost(params: {
    platform: 'Facebook' | 'Instagram';
    pageId?: string;
    igUserId?: string;
    accessToken?: string;
    message: string;
    imageUrl?: string;
  }): Promise<{ ok: boolean; postId?: string; platform: string }> {
    return postJson('/api/social/publish', params);
  },

  async sendWhatsappMessage(params: {
    to: string;
    message: string;
    phoneNumberId?: string;
    accessToken?: string;
  }): Promise<{
    mode: 'wa_me_link' | 'cloud_api';
    waUrl?: string;
    messageId?: string;
    recipient: string;
  }> {
    return postJson('/api/whatsapp/send', params);
  },

  async fetchRecentWebhookMessages(): Promise<
    Array<{ id: string; from: string; name: string; text: string; receivedAt: string }>
  > {
    const res = await fetch('/api/webhooks/whatsapp/recent');
    if (!res.ok) return [];
    const data = (await res.json()) as {
      messages?: Array<{ id: string; from: string; name: string; text: string; receivedAt: string }>;
    };
    return data.messages ?? [];
  },
};
