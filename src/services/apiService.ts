import type {
  BusinessProfile,
  CaptionVariation,
  CommercialSceneSlide,
  ContentLanguage,
  ContentTone,
  RealisticAdCastTheme,
} from '../types';
import { clientGeminiFallback, formatFriendlyGeminiError } from './clientGeminiFallback';
import type {
  FacebookAccountTypeOption,
  FacebookAgeGroupOption,
  FacebookAudienceLead,
  FacebookBehaviorOption,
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
    const cleanErr = data.error ? formatFriendlyGeminiError(data.error) : `Request failed with status ${res.status}`;
    if (res.status === 404 || res.status === 405 || res.status === 503 || res.status === 502) {
      throw new EndpointBypassedError(cleanErr || `Endpoint unavailable (${res.status}).`);
    }
    throw new Error(cleanErr);
  }
  return data;
}

function shouldFallback(err: unknown): boolean {
  return err instanceof EndpointBypassedError;
}

function extractStudioKeywords(promptText: string, category: string): string {
  const raw = `${promptText} ${category}`.toLowerCase();
  const mapped: string[] = [];

  if (/presenter|speaker|host|point|person|model|executive|entrepreneur/.test(raw)) {
    mapped.push('portrait', 'business');
  }
  if (/student|classroom|education|academy|coaching|institute|college|school|admission/.test(raw)) {
    mapped.push('student', 'education');
  }
  if (/computer|coding|software|tech|laptop|digital|ai|cyber|কম্পিউটার/.test(raw)) {
    mapped.push('computer', 'laptop');
  }
  if (/teacher|mentor|trainer|instructor|শিক্ষক/.test(raw)) {
    mapped.push('teacher', 'classroom');
  }
  if (/shop|retail|store|fashion|saree|sale|discount|offer|shopper|দোকান/.test(raw)) {
    mapped.push('shopping', 'retail');
  }
  if (/clinic|health|doctor|medical|dental|care/.test(raw)) {
    mapped.push('clinic', 'doctor');
  }
  if (/finance|stock|trading|invest|bank|office|শেয়ার/.test(raw)) {
    mapped.push('finance', 'office');
  }
  if (/food|cafe|restaurant|coffee|tea|chai/.test(raw)) {
    mapped.push('cafe', 'food');
  }
  if (/festive|puja|diwali|celebration|festival|পূজা|উৎসব/.test(raw)) {
    mapped.push('festival', 'celebration');
  }

  if (mapped.length === 0) {
    const asciiWords = raw
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['with', 'this', 'that', 'from', 'high', 'shot', 'unique', 'clean', 'modern', 'banner', 'poster', 'commercial', 'image', 'studio'].includes(w));
    mapped.push(...asciiWords.slice(0, 3));
  }

  const deduped = Array.from(new Set(mapped)).slice(0, 3);
  return deduped.length > 0 ? deduped.join(',') : 'business,studio,portrait';
}

export const apiService = {
  async generateCaptions(params: {
    topic: string;
    customPrompt?: string;
    variationSeed?: number;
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
    customPrompt?: string;
    variationSeed?: number;
    businessName: string;
    category: string;
    tone: string;
    aspectRatio?: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  }): Promise<string> {
    const uniqueSeed =
      params.variationSeed || Date.now() + Math.floor(Math.random() * 1000000);
    const enrichedParams = { ...params, variationSeed: uniqueSeed };

    // 1. Try Gemini Image API (imagen-3.0-generate-002 / gemini-2.0-flash-exp-image-generation / flash-image)
    try {
      const data = await postJson<{ imageUrl?: string }>('/api/ai/image', enrichedParams, 25000);
      if (data?.imageUrl) {
        return data.imageUrl;
      }
    } catch (err) {
      if (shouldFallback(err)) {
        try {
          const clientImg = await clientGeminiFallback.generatePosterImage(enrichedParams);
          if (clientImg) return clientImg;
        } catch {
          // Fall through cleanly to clean keyword-matched studio photography
        }
      }
    }

    // 2. Clean Keyword-Matched Studio Photography (loremflickr with unique lock seed — zero rate limits)
    const width = 1080;
    const height = params.aspectRatio === '9:16' ? 1920 : 1080;
    const keywords = extractStudioKeywords(
      `${params.customPrompt || ''} ${params.topic || ''}`,
      params.category
    );

    try {
      const proxyRes = await postJson<{ imageUrl?: string }>(
        '/api/media/studio-photo',
        {
          keywords,
          width,
          height,
          lockSeed: uniqueSeed,
        },
        16000
      );
      if (proxyRes?.imageUrl) {
        return proxyRes.imageUrl;
      }
    } catch {
      // Try direct CORS browser image load next
    }

    const loremFlickrUrl = `https://loremflickr.com/${width}/${height}/${keywords}?lock=${
      Math.abs(uniqueSeed) % 1000000
    }`;

    if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
      const loadedDataUrl = await new Promise<string | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const timer = window.setTimeout(() => resolve(null), 12000);

        img.onload = () => {
          window.clearTimeout(timer);
          try {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth || width;
            c.height = img.naturalHeight || height;
            const cctx = c.getContext('2d');
            if (cctx) {
              cctx.drawImage(img, 0, 0);
              resolve(c.toDataURL('image/jpeg', 0.92));
              return;
            }
          } catch {
            // Canvas conversion blocked -> return null so we don't taint HD PNG export
            resolve(null);
            return;
          }
          resolve(loremFlickrUrl);
        };
        img.onerror = () => {
          window.clearTimeout(timer);
          resolve(null);
        };
        img.src = loremFlickrUrl;
      });

      if (loadedDataUrl) {
        return loadedDataUrl;
      }
    }

    // 3. Last-resort dynamic procedural studio backdrop (never returns stuck defaults)
    const { generateDynamicPromptBackdrop } = await import('./dynamicBackdropGenerator');
    return generateDynamicPromptBackdrop({
      topic: params.topic,
      customPrompt: params.customPrompt,
      category: params.category,
      tone: params.tone,
      aspectRatio: params.aspectRatio === '9:16' ? '9:16' : '1:1',
      seed: uniqueSeed,
    });
  },

  async generateVideoScenes(params: {
    topic: string;
    customPrompt?: string;
    variationSeed?: number;
    businessName: string;
    category: string;
    tone: string;
    brandColor?: string;
    adCastTheme?: RealisticAdCastTheme;
    aspectRatio?: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  }): Promise<{
    scenes: CommercialSceneSlide[];
    aiGeneratedCount: number;
    warning?: string;
  }> {
    const seed = params.variationSeed || Date.now();
    const theme = params.adCastTheme || 'all-in-one';
    const ratio = params.aspectRatio === '1:1' ? '1:1' : '9:16';

    const hydrateDistinctFallbacks = async (
      rawScenes: CommercialSceneSlide[]
    ): Promise<CommercialSceneSlide[]> => {
      const { generateDistinctIllustratedScene } = await import(
        './illustratedSceneGenerator'
      );
      const specs = (await import('./commercialScenes')).buildCommercialSceneSpecs({
        topic: params.topic,
        customPrompt: params.customPrompt,
        businessName: params.businessName,
        category: params.category,
        tone: params.tone,
        adCastTheme: theme,
        variationSeed: seed,
      });

      const base = rawScenes.length >= 4 ? rawScenes : specs.map((sp) => ({
        sceneNumber: sp.sceneNumber,
        role: sp.role,
        title: sp.title,
        lowerThirdCaption: sp.defaultCaption,
        imageUrl: '',
        sourceType: 'studio-photo' as const,
      }));

      return base.map((sc, idx) => {
        if (sc.sourceType === 'ai' && sc.imageUrl) {
          return sc;
        }
        const illusUrl = generateDistinctIllustratedScene({
          sceneNumber: sc.sceneNumber || idx + 1,
          role: sc.role,
          adCastTheme: theme,
          topic: params.topic,
          customPrompt: params.customPrompt,
          brandColor: params.brandColor,
          aspectRatio: ratio,
          variationSeed: seed,
        });
        return {
          ...sc,
          imageUrl: illusUrl || sc.imageUrl,
          sourceType: 'studio-photo',
        };
      });
    };

    try {
      const data = await postJson<{
        scenes?: CommercialSceneSlide[];
        aiGeneratedCount?: number;
        warning?: string;
      }>('/api/ai/video-scenes', params, 45000);
      if (Array.isArray(data?.scenes) && data.scenes.length > 0) {
        return {
          scenes: await hydrateDistinctFallbacks(data.scenes),
          aiGeneratedCount: Number(data.aiGeneratedCount ?? 0),
          warning: data.warning,
        };
      }
    } catch (err) {
      if (shouldFallback(err)) {
        try {
          const clientRes = await clientGeminiFallback.generateVideoScenes(params);
          return {
            scenes: await hydrateDistinctFallbacks(clientRes.scenes),
            aiGeneratedCount: clientRes.aiGeneratedCount,
            warning: clientRes.warning,
          };
        } catch (clientErr) {
          return {
            scenes: await hydrateDistinctFallbacks([]),
            aiGeneratedCount: 0,
            warning:
              clientErr instanceof Error
                ? clientErr.message
                : 'Generated 4 distinct bright studio scenes.',
          };
        }
      }
      return {
        scenes: await hydrateDistinctFallbacks([]),
        aiGeneratedCount: 0,
        warning:
          err instanceof Error
            ? err.message
            : 'Generated 4 distinct bright studio scenes.',
      };
    }
    return {
      scenes: await hydrateDistinctFallbacks([]),
      aiGeneratedCount: 0,
    };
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
    coords?: { lat: number; lng: number } | null;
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
    const hasBrowserGeminiKey =
      typeof import.meta.env.VITE_GEMINI_API_KEY === 'string' &&
      import.meta.env.VITE_GEMINI_API_KEY.trim().length > 0;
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

    // 1. Try server endpoint first (with generous timeout for free-tier multi-model fallback)
    let serverErr: unknown = null;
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
      }>('/api/leads/discover', params, 26000);

      const safeLeads = filterUnseen(Array.isArray(data?.leads) ? data.leads : []);
      return {
        leads: safeLeads,
        provider: data?.provider || 'Google Search (gemini-2.0-flash)',
      };
    } catch (err) {
      serverErr = err;
    }

    // 2. Fallback to browser Gemini Google Search + plain-text grounded prompt using VITE_GEMINI_API_KEY
    if (hasBrowserGeminiKey) {
      const clientResult = await clientGeminiFallback.discoverLeads(params);
      const safeClientLeads = filterUnseen(
        Array.isArray(clientResult?.leads) ? clientResult.leads : []
      );
      return {
        leads: safeClientLeads,
        provider: clientResult.provider || 'Google Search (gemini-2.0-flash)',
      };
    }

    // 3. Propagate clean human-friendly error (never raw JSON 429)
    if (serverErr instanceof EndpointBypassedError) {
      throw new Error(
        'Gemini API Key is not configured for live search. Add VITE_GEMINI_API_KEY (or server GEMINI_API_KEY) in Settings / Environment Variables.'
      );
    }
    throw new Error(formatFriendlyGeminiError(serverErr));
  },

  async discoverFacebookAudience(params: {
    location: string;
    radius: string;
    interest: string;
    behavior: FacebookBehaviorOption;
    ageGroup: FacebookAgeGroupOption;
    accountType: FacebookAccountTypeOption;
    coords?: { lat: number; lng: number } | null;
    excludeNames?: string[];
    excludeHandles?: string[];
  }): Promise<{
    leads: FacebookAudienceLead[];
    provider: string;
  }> {
    const hasBrowserGeminiKey =
      typeof import.meta.env.VITE_GEMINI_API_KEY === 'string' &&
      import.meta.env.VITE_GEMINI_API_KEY.trim().length > 0;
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

    let serverErr: unknown = null;
    try {
      const data = await postJson<{
        leads?: FacebookAudienceLead[];
        provider?: string;
      }>('/api/leads/facebook-audience', params, 26000);
      const safeLeads = filterUnseen(Array.isArray(data?.leads) ? data.leads : []);
      return {
        leads: safeLeads,
        provider: data?.provider || 'Facebook Live Search (gemini-2.0-flash)',
      };
    } catch (err) {
      serverErr = err;
    }

    if (hasBrowserGeminiKey) {
      const clientRes = await clientGeminiFallback.discoverFacebookAudience(params);
      const safeClient = filterUnseen(Array.isArray(clientRes?.leads) ? clientRes.leads : []);
      return {
        leads: safeClient,
        provider: clientRes.provider || 'Facebook Live Search (gemini-2.0-flash)',
      };
    }

    if (serverErr instanceof EndpointBypassedError) {
      throw new Error(
        'Gemini API Key is not configured for live search. Add VITE_GEMINI_API_KEY (or server GEMINI_API_KEY) in Settings / Environment Variables.'
      );
    }
    throw new Error(formatFriendlyGeminiError(serverErr));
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
