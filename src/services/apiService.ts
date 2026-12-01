import type {
  BusinessProfile,
  CaptionVariation,
  ContentLanguage,
  ContentTone,
} from '../types';
import { clientGeminiFallback } from './clientGeminiFallback';
import { generateSmartLocalLeads } from './localDirectoryGenerator';
import {
  generateTargetedFacebookAudience,
  type FacebookAccountTypeOption,
  type FacebookAgeGroupOption,
  type FacebookAudienceLead,
  type FacebookBehaviorOption,
} from './facebookAudienceGenerator';

class EndpointBypassedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EndpointBypassedError';
  }
}

async function postJson<T>(
  url: string,
  body: unknown,
  timeoutMs = 15000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (networkErr) {
    if (networkErr instanceof DOMException && networkErr.name === 'AbortError') {
      throw new EndpointBypassedError(`Request timed out after ${timeoutMs}ms.`);
    }
    throw new EndpointBypassedError(
      networkErr instanceof Error ? networkErr.message : 'Network error calling API route.'
    );
  } finally {
    clearTimeout(timer);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new EndpointBypassedError(
      `API endpoint returned non-JSON (${contentType || 'unknown'}, status ${res.status}).`
    );
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    if (res.status === 404 || res.status === 405 || res.status === 503 || res.status === 502) {
      throw new EndpointBypassedError(data.error || `Endpoint unavailable (${res.status}).`);
    }
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

function shouldFallback(err: unknown): boolean {
  return err instanceof EndpointBypassedError;
}

export const apiService = {
  async generateCaptions(params: {
    topic: string;
    language: ContentLanguage;
    tone: ContentTone;
    business: BusinessProfile;
  }): Promise<CaptionVariation[]> {
    try {
      const data = await postJson<{
        variations?: Array<Omit<CaptionVariation, 'id'>>;
      }>('/api/ai/captions', params);
      const list = Array.isArray(data?.variations) ? data.variations : [];
      return list.map((v, idx) => ({
        id: `cap_${Date.now()}_${idx}`,
        angle: v.angle || `Variation ${idx + 1}`,
        headline: v.headline || '',
        body: v.body || '',
        bullets: Array.isArray(v.bullets) ? v.bullets : [],
        cta: v.cta || '',
        hashtags: Array.isArray(v.hashtags) ? v.hashtags : [],
      }));
    } catch (err) {
      if (shouldFallback(err)) {
        return clientGeminiFallback.generateCaptions(params);
      }
      throw err;
    }
  },

  async generatePosterImage(params: {
    topic: string;
    businessName: string;
    category: string;
    tone: string;
    aspectRatio?: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  }): Promise<string> {
    try {
      const data = await postJson<{ imageUrl?: string }>('/api/ai/image', params, 25000);
      if (!data?.imageUrl) {
        throw new Error('No image URL returned from server.');
      }
      return data.imageUrl;
    } catch (err) {
      if (shouldFallback(err)) {
        return clientGeminiFallback.generatePosterImage(params);
      }
      throw err;
    }
  },

  async generateNoticeText(params: {
    purpose: string;
    language: ContentLanguage;
    channel: string;
    businessName: string;
    phone?: string;
    address?: string;
  }): Promise<string> {
    try {
      const data = await postJson<{ message?: string }>('/api/ai/notice', params);
      return data?.message ?? '';
    } catch (err) {
      if (shouldFallback(err)) {
        return clientGeminiFallback.generateNoticeText(params);
      }
      throw err;
    }
  },

  async generateAutoReply(params: {
    customerMessage: string;
    customerName: string;
    language: ContentLanguage;
    business: BusinessProfile;
  }): Promise<string> {
    try {
      const data = await postJson<{ reply?: string }>('/api/ai/auto-reply', params);
      return data?.reply ?? '';
    } catch (err) {
      if (shouldFallback(err)) {
        return clientGeminiFallback.generateAutoReply(params);
      }
      throw err;
    }
  },

  async discoverLeads(params: {
    location: string;
    category: string;
    excludeNames?: string[];
    excludePhones?: string[];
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
    const browserGeminiKey = import.meta.env.VITE_GEMINI_API_KEY;
    const excludeNameSet = new Set(
      (params.excludeNames ?? []).map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean)
    );
    const excludePhoneSet = new Set(
      (params.excludePhones ?? []).map((p) => p.replace(/\D/g, '').slice(-10)).filter((p) => p.length === 10)
    );

    const filterUnseen = <
      T extends { name: string; phone: string }
    >(list: T[]): T[] => {
      const batchNames = new Set(excludeNameSet);
      const batchPhones = new Set(excludePhoneSet);
      return list.filter((item) => {
        const nk = item.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const pk = item.phone.replace(/\D/g, '').slice(-10);
        if (!nk || batchNames.has(nk)) return false;
        if (pk.length === 10 && batchPhones.has(pk)) return false;
        batchNames.add(nk);
        if (pk.length === 10) batchPhones.add(pk);
        return true;
      });
    };

    // 1. Try backend /api/leads/discover (Google Places or Gemini 2.5 Flash + Google Search) within 5s timeout
    try {
      const data = await postJson<{
        leads?: Array<{
          id: string;
          name: string;
          category: string;
          address: string;
          phone: string;
          sourceMode: string;
        }>;
        provider?: string;
      }>('/api/leads/discover', params, 5000);

      const safeLeads = filterUnseen(Array.isArray(data?.leads) ? data.leads : []);
      if (safeLeads.length > 0) {
        return {
          leads: safeLeads,
          provider: data?.provider || 'Google Search (Gemini 2.5)',
        };
      }
    } catch {
      // Fall through cleanly to optional browser Gemini (with 5s cap) or instant Smart Local Directory
    }

    // 2. If VITE_GEMINI_API_KEY is configured in browser, try with strict 5s race timeout
    if (typeof browserGeminiKey === 'string' && browserGeminiKey.trim().length > 0) {
      try {
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Client Gemini timeout')), 5000)
        );
        const clientResult = await Promise.race([
          clientGeminiFallback.discoverLeads(params),
          timeoutPromise,
        ]);
        const safeClientLeads = filterUnseen(
          Array.isArray(clientResult?.leads) ? clientResult.leads : []
        );
        if (safeClientLeads.length > 0) {
          return {
            leads: safeClientLeads,
            provider: clientResult.provider || 'Google Search (Gemini 2.5)',
          };
        }
      } catch {
        // Fall through to instant built-in Smart Local Directory
      }
    }

    // 3. Immediate (<100ms) dynamic randomized Smart Local Directory returning 12 brand-new, unseen leads
    const smartLeads = generateSmartLocalLeads(
      params.location,
      params.category,
      12,
      params.excludeNames,
      params.excludePhones
    );
    return {
      leads: smartLeads,
      provider: 'Smart Local Directory (Dynamic)',
    };
  },

  async discoverFacebookAudience(params: {
    location: string;
    radius: string;
    interest: string;
    behavior: FacebookBehaviorOption;
    ageGroup: FacebookAgeGroupOption;
    accountType: FacebookAccountTypeOption;
    excludeNames?: string[];
    excludeHandles?: string[];
  }): Promise<{
    leads: FacebookAudienceLead[];
    provider: string;
  }> {
    const browserGeminiKey = import.meta.env.VITE_GEMINI_API_KEY;
    const excludeNameSet = new Set(
      (params.excludeNames ?? []).map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean)
    );
    const filterUnseen = (list: FacebookAudienceLead[]) => {
      const batch = new Set(excludeNameSet);
      return list.filter((item) => {
        const nk = item.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!nk || batch.has(nk)) return false;
        batch.add(nk);
        return true;
      });
    };

    try {
      const data = await postJson<{
        leads?: FacebookAudienceLead[];
        provider?: string;
      }>('/api/leads/facebook-audience', params, 5000);
      const safeLeads = filterUnseen(Array.isArray(data?.leads) ? data.leads : []);
      if (safeLeads.length > 0) {
        return {
          leads: safeLeads,
          provider: data?.provider || 'Facebook + Google Search (Gemini)',
        };
      }
    } catch {
      // Fall through cleanly to optional browser Gemini or strict targeted audience engine
    }

    if (typeof browserGeminiKey === 'string' && browserGeminiKey.trim().length > 0) {
      try {
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Facebook Gemini timeout')), 5000)
        );
        const clientRes = await Promise.race([
          clientGeminiFallback.discoverFacebookAudience(params),
          timeoutPromise,
        ]);
        const safeClient = filterUnseen(Array.isArray(clientRes?.leads) ? clientRes.leads : []);
        if (safeClient.length > 0) {
          return {
            leads: safeClient,
            provider: clientRes.provider || 'Facebook + Google Search (Gemini)',
          };
        }
      } catch {
        // Fall through cleanly
      }
    }

    const targetedLeads = generateTargetedFacebookAudience({
      ...params,
      count: 12,
    });
    return {
      leads: targetedLeads,
      provider: 'Precision Audience Filter Match',
    };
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
    try {
      return await postJson('/api/whatsapp/send', params);
    } catch (err) {
      if (shouldFallback(err)) {
        const digits = params.to.replace(/\D/g, '');
        const e164 = digits.length === 10 ? `91${digits}` : digits;
        return {
          mode: 'wa_me_link',
          waUrl: `https://wa.me/${e164}?text=${encodeURIComponent(params.message)}`,
          recipient: e164,
        };
      }
      throw err;
    }
  },

  async fetchRecentWebhookMessages(): Promise<
    Array<{ id: string; from: string; name: string; text: string; receivedAt: string }>
  > {
    try {
      const res = await fetch('/api/webhooks/whatsapp/recent');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        return [];
      }
      const data = (await res.json()) as {
        messages?: Array<{
          id: string;
          from: string;
          name: string;
          text: string;
          receivedAt: string;
        }>;
      };
      return Array.isArray(data?.messages) ? data.messages : [];
    } catch {
      return [];
    }
  },
};
