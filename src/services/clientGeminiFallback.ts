import { GoogleGenAI, Type } from '@google/genai';
import type {
  BusinessProfile,
  CaptionVariation,
  CommercialSceneSlide,
  ContentLanguage,
  ContentTone,
  RealisticAdCastTheme,
} from '../types';
import { buildCommercialSceneSpecs } from './commercialScenes';

function getBrowserAiClient(): GoogleGenAI {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
    throw new Error(
      'Gemini API Key is not configured. Please add VITE_GEMINI_API_KEY (or server GEMINI_API_KEY) in Settings / Environment Variables.'
    );
  }
  return new GoogleGenAI({ apiKey: apiKey.trim() });
}

const TAB3_FREE_TIER_MODELS = [
  'gemini-2.0-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
] as const;

function extractRawErrorText(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try {
    return JSON.stringify(err);
  } catch {
    return 'Unexpected error';
  }
}

export function formatFriendlyGeminiError(err: unknown): string {
  const raw = extractRawErrorText(err);
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) extracted = parsed.error.message;
  } catch {
    const nestedJsonMatch = raw.match(/\{[\s\S]*"error"[\s\S]*\}/);
    if (nestedJsonMatch) {
      try {
        const parsed = JSON.parse(nestedJsonMatch[0]) as { error?: { message?: string } };
        if (parsed?.error?.message) extracted = parsed.error.message;
      } catch {
        // ignore nested parse error
      }
    }
  }

  const lower = `${raw} ${extracted}`.toLowerCase();
  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests')
  ) {
    return 'Live AI search quota on the free tier is temporarily busy. Please wait a few seconds and try again, or use the direct Google Maps & Facebook search links below.';
  }
  if (lower.includes('not configured') || lower.includes('vite_gemini_api_key')) {
    return 'Gemini API Key is not configured. Please add VITE_GEMINI_API_KEY (or server GEMINI_API_KEY) in Settings / Environment Variables.';
  }
  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('403')) {
    return 'The configured Gemini API Key appears invalid or lacks permission. Please verify it in Settings → Secrets / Environment Variables.';
  }
  if (lower.includes('timeout')) {
    return 'Live search took too long to respond. Please try again or use the direct Google Maps & Facebook search links below.';
  }

  return extracted.replace(/\{[\s\S]*\}/g, '').trim() || 'Live search encountered a temporary issue. Please try again.';
}

function isRetryableClientError(err: unknown): boolean {
  const raw = extractRawErrorText(err).toLowerCase();
  return (
    raw.includes('404') ||
    raw.includes('503') ||
    raw.includes('429') ||
    raw.includes('500') ||
    raw.includes('resource_exhausted') ||
    raw.includes('quota') ||
    raw.includes('rate limit') ||
    raw.includes('too many requests') ||
    raw.includes('not_found') ||
    raw.includes('not found') ||
    raw.includes('unavailable') ||
    raw.includes('high demand') ||
    raw.includes('overloaded') ||
    raw.includes('grounding') ||
    raw.includes('googlesearch')
  );
}

async function generateClientTextWithFallback(
  ai: GoogleGenAI,
  contents: string,
  config?: Record<string, unknown>
) {
  const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastErr: unknown;

  for (const model of models) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config,
      });
    } catch (err) {
      lastErr = err;
      if (!isRetryableClientError(err)) {
        throw new Error(formatFriendlyGeminiError(err));
      }
    }
  }
  throw new Error(formatFriendlyGeminiError(lastErr));
}

function extractJsonArraySafe(rawText: string): Array<Record<string, unknown>> | null {
  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const arrayMatch = stripped.match(/\[[\s\S]*\]/);
  const jsonStr = arrayMatch ? arrayMatch[0] : stripped;
  try {
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? (parsed as Array<Record<string, unknown>>) : null;
  } catch {
    return null;
  }
}

async function generateClientTab3WithFreeTierFallback(
  ai: GoogleGenAI,
  params: {
    searchPrompt: string;
    plainPrompt: string;
    searchSystemInstruction: string;
    plainSystemInstruction: string;
  }
): Promise<{ items: Array<Record<string, unknown>>; model: string; usedGrounding: boolean }> {
  let lastErr: unknown;

  // Stage 1: Try free-tier models in requested order with Google Search grounding
  for (const model of TAB3_FREE_TIER_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.searchPrompt,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction: params.searchSystemInstruction,
        },
      });
      const parsed = extractJsonArraySafe(response.text ?? '');
      if (parsed && parsed.length > 0) {
        return { items: parsed, model, usedGrounding: true };
      }
    } catch (err) {
      lastErr = err;
      const raw = extractRawErrorText(err).toLowerCase();
      if (!isRetryableClientError(err) && !raw.includes('tool') && !raw.includes('400')) {
        throw new Error(formatFriendlyGeminiError(err));
      }
    }
  }

  // Stage 2: Google Search grounding quota temporarily exhausted — plain-text grounded prompt starting on gemini-2.0-flash
  for (const model of TAB3_FREE_TIER_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.plainPrompt,
        config: {
          systemInstruction: params.plainSystemInstruction,
          responseMimeType: 'application/json',
        },
      });
      const parsed = extractJsonArraySafe(response.text ?? '');
      if (parsed) {
        return { items: parsed, model, usedGrounding: false };
      }
    } catch (err) {
      lastErr = err;
      if (!isRetryableClientError(err)) {
        throw new Error(formatFriendlyGeminiError(err));
      }
    }
  }

  throw new Error(formatFriendlyGeminiError(lastErr));
}

function isValidRealIndianMobile(digits: string): boolean {
  if (!/^[6-9]\d{9}$/.test(digits)) return false;
  if (/^(\d)\1{9}$/.test(digits)) return false;
  if (digits === '9876543210' || digits === '1234567890') return false;
  return true;
}

export const clientGeminiFallback = {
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
    const ai = getBrowserAiClient();
    const excludeNames = (params.excludeNames ?? []).filter(Boolean).slice(-80);
    const excludeNameSet = new Set(
      excludeNames.map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, ''))
    );
    const excludePhoneSet = new Set(
      (params.excludePhones ?? []).map((p) => p.replace(/\D/g, '').slice(-10)).filter((p) => p.length === 10)
    );
    const coordClause =
      params.coords &&
      Number.isFinite(params.coords.lat) &&
      Number.isFinite(params.coords.lng)
        ? ` (exact GPS pin: ${params.coords.lat.toFixed(5)}, ${params.coords.lng.toFixed(5)})`
        : '';

    const exclusionClause =
      excludeNames.length > 0
        ? `\nCRITICAL EXCLUSION LIST — DO NOT include any of these already-shown businesses:\n- ${excludeNames.join('\n- ')}\n`
        : '';

    const searchPrompt = `Use Google Search to search live Google Maps listings, web directories (Justdial, Sulekha, IndiaMART, Shiksha), and official business websites for up to 12 REAL, currently operating "${params.category}" businesses, shops, schools, clinics, or institutes located in or around "${params.location}", India${coordClause}.${exclusionClause}
STRICT TRUTH RULES:
1. NEVER invent, guess, or pattern-generate any business name, address, or phone number.
2. Only include businesses directly observed in your Google Search results.
3. For "phone", extract ONLY the real 10-digit Indian mobile/WhatsApp number found in search results (digits only, starting with 6, 7, 8, or 9; if unlisted, set ""). Prioritize real listings that have publicly available phone numbers.
Return ONLY a raw JSON array (no markdown fences, no extra text) of objects with keys: "name", "category", "address", "phone".`;

    const plainPrompt = `List up to 12 REAL, well-known, publicly established "${params.category}" businesses, institutes, shops, clinics, or public directory listings actually operating in or around "${params.location}", India${coordClause}.${exclusionClause}
STRICT TRUTH RULES:
1. Include ONLY genuine, real-world organizations/businesses you know with high certainty from verified public directories (Justdial, Google Maps, Shiksha, Sulekha, official websites). NEVER invent fictional names.
2. For "phone", ONLY provide a real 10-digit Indian mobile/WhatsApp number (starting with 6, 7, 8, or 9) if you are 100% certain of its real publicly listed helpline/office number; otherwise set "phone": "" (never guess or pattern-generate digits).
Return ONLY a valid JSON array of objects with keys: "name", "category", "address", "phone".`;

    try {
      const result = await generateClientTab3WithFreeTierFallback(ai, {
        searchPrompt,
        plainPrompt,
        searchSystemInstruction:
          'You are a strict real-world Indian business discovery researcher. Use Google Search to locate real, currently operating local businesses. Never fabricate business names or phone numbers.',
        plainSystemInstruction:
          'You are a factual Indian local business & public directory assistant. Return strictly valid JSON listing only real, well-known establishments for the requested city and category. Never invent fake names or fake phone numbers.',
      });

      const parsed = result.items as Array<{
        name?: string;
        category?: string;
        address?: string;
        phone?: string;
      }>;

      const batchSeenNames = new Set(excludeNameSet);
      const batchSeenPhones = new Set(excludePhoneSet);

      const providerLabel = result.usedGrounding
        ? `Google Search (${result.model})`
        : `Public Directory Grounded (${result.model})`;

      const leads = (Array.isArray(parsed) ? parsed : [])
        .map((item, idx) => {
          const cleanName = String(item.name ?? '').trim();
          const rawDigits = String(item.phone ?? '').replace(/\D/g, '').slice(-10);
          return {
            id: `gsearch_client_${Date.now()}_${idx}`,
            name: cleanName,
            category: String(item.category ?? params.category).trim(),
            address: String(item.address ?? params.location).trim(),
            phone: isValidRealIndianMobile(rawDigits) ? rawDigits : '',
            sourceMode: providerLabel,
          };
        })
        .filter((item) => {
          if (!item.name) return false;
          const nk = item.name.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (!nk || batchSeenNames.has(nk)) return false;
          if (item.phone && batchSeenPhones.has(item.phone)) return false;
          batchSeenNames.add(nk);
          if (item.phone) batchSeenPhones.add(item.phone);
          return true;
        })
        .slice(0, 12);

      return { leads, provider: providerLabel };
    } catch (err) {
      throw new Error(formatFriendlyGeminiError(err));
    }
  },

  async discoverFacebookAudience(params: {
    location: string;
    radius: string;
    interest: string;
    behavior: string;
    ageGroup: string;
    accountType: string;
    coords?: { lat: number; lng: number } | null;
    excludeNames?: string[];
  }) {
    const ai = getBrowserAiClient();
    const excludeNames = (params.excludeNames ?? []).filter(Boolean).slice(-80);
    const excludeNameSet = new Set(
      excludeNames.map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, ''))
    );
    const coordClause =
      params.coords &&
      Number.isFinite(params.coords.lat) &&
      Number.isFinite(params.coords.lng)
        ? ` (exact GPS pin: ${params.coords.lat.toFixed(5)}, ${params.coords.lng.toFixed(5)})`
        : '';

    const exclusionClause =
      excludeNames.length > 0
        ? `\nDO NOT repeat any of these previously shown pages/groups:\n- ${excludeNames.join('\n- ')}\n`
        : '';

    const searchPrompt = `Use Google Search (including site:facebook.com) to find up to 12 REAL, LIVE public Facebook Pages, Business Accounts, and Public Facebook Groups in or serving "${params.location}"${coordClause} (${params.radius}) matching:
- Category / Target Interest: "${params.interest}"
- Behavior / Intent: "${params.behavior}"
- Segment: "${params.ageGroup}"
- Requested Type: "${params.accountType}"${exclusionClause}
STRICT TRUTH RULES:
1. NEVER invent person names or fictional profiles. Extract ONLY real, live Facebook Pages, Business Accounts, and Public Groups observed in Google Search results.
2. Every item MUST include its real "https://www.facebook.com/..." URL from search results (never fabricated or /search/ URLs).
Return ONLY a raw JSON array of objects with keys: name, handle, accountType ("Business Page" | "Public Group"), location, intentSummary, profileUrl.`;

    const plainPrompt = `List up to 12 REAL, publicly known Facebook Pages, Business Accounts, and Public Facebook Groups serving "${params.location}"${coordClause} (${params.radius}) matching "${params.interest}" (${params.behavior}, ${params.ageGroup}, ${params.accountType}).${exclusionClause}
STRICT TRUTH RULES:
1. NEVER invent person names or fictional profiles. Include ONLY verified public organizations, local community groups, colleges, coaching brands, or businesses with genuine known "https://www.facebook.com/..." Page or "/groups/..." URLs.
2. Do NOT use "/search/" URLs. Only include items whose real public Facebook Page/Group URL you know accurately.
Return ONLY a valid JSON array of objects with keys: "name", "handle", "accountType" ("Business Page" | "Public Group"), "location", "intentSummary", "profileUrl".`;

    try {
      const result = await generateClientTab3WithFreeTierFallback(ai, {
        searchPrompt,
        plainPrompt,
        searchSystemInstruction:
          'You are a precision Facebook researcher for India. Return strictly a raw JSON array of REAL live Facebook Pages, Business Accounts, and Public Groups found via Google Search.',
        plainSystemInstruction:
          'You are a factual Meta/Facebook directory assistant for India. Return strictly valid JSON of verified real-world Facebook Pages, Business Accounts, and Public Groups. Never fabricate personal names or fake URLs.',
      });

      const parsed = result.items as Array<{
        name?: string;
        handle?: string;
        accountType?: string;
        location?: string;
        intentSummary?: string;
        profileUrl?: string;
      }>;

      const providerLabel = result.usedGrounding
        ? `Facebook Live Search (${result.model})`
        : `Verified Facebook Directory (${result.model})`;

      const batchSeen = new Set(excludeNameSet);
      const leads = (Array.isArray(parsed) ? parsed : [])
        .map((item, idx) => {
          const cleanName = String(item.name ?? '').trim();
          const rawUrl = String(item.profileUrl ?? '')
            .trim()
            .replace(/^https?:\/\/(m\.|web\.|mobile\.)?facebook\.com\//i, 'https://www.facebook.com/');

          const isValidRealFbUrl =
            rawUrl.startsWith('https://www.facebook.com/') &&
            !rawUrl.includes('/search/') &&
            rawUrl.length > 'https://www.facebook.com/'.length + 1;

          if (!cleanName || !isValidRealFbUrl) {
            return null;
          }

          const isGroupUrl = rawUrl.includes('/groups/');
          const acctType: 'Business Page' | 'Public Group' =
            params.accountType === 'Public Groups' ||
            isGroupUrl ||
            String(item.accountType || '').toLowerCase().includes('group')
              ? 'Public Group'
              : 'Business Page';

          const rawHandle = String(item.handle ?? '').trim();
          const urlSlug = rawUrl
            .replace('https://www.facebook.com/', '')
            .replace(/^groups\//, '')
            .split(/[/?#]/)[0];
          const cleanHandle = rawHandle
            ? rawHandle.startsWith('@')
              ? rawHandle
              : `@${rawHandle}`
            : urlSlug
            ? `@${urlSlug}`
            : `@${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}`;

          return {
            id: `fb_live_client_${Date.now()}_${idx}`,
            name: cleanName,
            handle: cleanHandle,
            accountType: acctType,
            location: String(item.location ?? params.location).trim(),
            radius: params.radius,
            interest: params.interest,
            behavior: params.behavior,
            ageGroup: params.ageGroup,
            intentSummary:
              String(item.intentSummary ?? '').trim() ||
              `Live Facebook ${acctType} for ${params.interest} in ${params.location}`,
            profileUrl: rawUrl,
            sourceMode: providerLabel,
          };
        })
        .filter((item): item is NonNullable<typeof item> => {
          if (!item) return false;
          const nk = item.name.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (!nk || batchSeen.has(nk)) return false;
          batchSeen.add(nk);
          return true;
        })
        .slice(0, 12);

      return { leads, provider: providerLabel };
    } catch (err) {
      throw new Error(formatFriendlyGeminiError(err));
    }
  },

  async generateCaptions(params: {
    topic: string;
    customPrompt?: string;
    variationSeed?: number;
    language: ContentLanguage;
    tone: ContentTone;
    business: BusinessProfile;
  }): Promise<CaptionVariation[]> {
    const ai = getBrowserAiClient();
    const phone = params.business.whatsappNumber || params.business.contactPhone;
    const seed = params.variationSeed || Date.now();
    const prompt = `Create 3 distinct, fresh, high-converting social media marketing caption variations for Facebook & Instagram (Variation Run #${seed}).

Business Name: ${params.business.name}
Category: ${params.business.category}
Phone/WhatsApp: ${phone || 'Not provided'}
Location/Address: ${params.business.address || 'India'}
Business Context / Highlights: ${params.business.knowledgeBase || 'Quality services and customer support.'}

Offer / Topic: ${params.topic}
${params.customPrompt ? `User's Custom Visual & Mood Direction: ${params.customPrompt}` : ''}
Language Requirement: ${params.language}
Tone: ${params.tone}

For each of the 3 variations, provide fresh distinct angle, headline, body, bullets (3 items), cta, and hashtags (5 items).`;

    const response = await generateClientTextWithFallback(ai, prompt, {
      systemInstruction:
        'You are a senior digital marketing copywriter specializing in Indian local businesses. Return strictly valid JSON.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            angle: { type: Type.STRING },
            headline: { type: Type.STRING },
            body: { type: Type.STRING },
            bullets: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            cta: { type: Type.STRING },
            hashtags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '[]').trim()) as Array<
      Partial<Omit<CaptionVariation, 'id'>>
    >;

    return (Array.isArray(parsed) ? parsed : []).map((v, idx) => ({
      id: `cap_client_${Date.now()}_${idx}`,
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
    customPrompt?: string;
    variationSeed?: number;
    businessName: string;
    category: string;
    tone: string;
    aspectRatio?: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  }): Promise<string> {
    const ai = getBrowserAiClient();
    const seed = params.variationSeed || Math.floor(Math.random() * 1000000);
    const cameraAngles = [
      'wide editorial studio shot with depth-of-field bokeh',
      'dynamic three-quarter perspective with rim lighting',
      'dramatic hero close-up with atmospheric volumetric light rays',
      'clean overhead angled showcase with sculpted studio shadows',
      'cinematic architectural framing with warm/cool contrast',
    ];
    const chosenFraming = cameraAngles[Math.abs(seed) % cameraAngles.length];

    const visualPrompt = `High-resolution commercial advertising artwork / photograph for a ${params.category} named "${params.businessName}".
Primary Topic: ${params.topic || params.customPrompt}.
${params.customPrompt ? `EXACT SCENE, MOOD, SUBJECT & COLOR DIRECTION (follow strictly; if written in Bengali or Hindi, interpret its visual meaning accurately): ${params.customPrompt}.` : ''}
Mood & Tone: ${params.tone}.
Unique Composition (Variation #${seed}): ${chosenFraming}. Leave clean space for branding overlay. Zero distorted text, zero random letters, zero watermarks.`;

    const imageModels = [
      'gemini-2.5-flash-image',
      'gemini-2.0-flash-exp-image-generation',
      'gemini-3.1-flash-lite-image',
      'gemini-nano-banana-2.1',
    ];

    let lastErr: unknown;

    // Try Imagen 3 first
    try {
      const imgResp = await ai.models.generateImages({
        model: 'imagen-3.0-generate-002',
        prompt: visualPrompt,
        config: {
          numberOfImages: 1,
          aspectRatio: params.aspectRatio || '1:1',
        },
      });
      const imgBytes = imgResp.generatedImages?.[0]?.image?.imageBytes;
      if (imgBytes) {
        const mime = imgResp.generatedImages?.[0]?.image?.mimeType ?? 'image/png';
        return `data:${mime};base64,${imgBytes}`;
      }
    } catch (err) {
      lastErr = err;
    }

    for (const imgModel of imageModels) {
      try {
        const response = await ai.models.generateContent({
          model: imgModel,
          contents: { parts: [{ text: visualPrompt }] },
          config: { imageConfig: { aspectRatio: params.aspectRatio || '1:1' } },
        });
        for (const part of response.candidates?.[0]?.content?.parts ?? []) {
          if (part.inlineData?.data) {
            const mime = part.inlineData.mimeType ?? 'image/png';
            return `data:${mime};base64,${part.inlineData.data}`;
          }
        }
      } catch (err) {
        lastErr = err;
        if (!isRetryableClientError(err)) {
          const msg = formatFriendlyGeminiError(err);
          if (msg.toLowerCase().includes('not valid')) {
            throw new Error(msg);
          }
        }
      }
    }

    throw new Error(formatFriendlyGeminiError(lastErr));
  },

  async generateVideoScenes(params: {
    topic: string;
    customPrompt?: string;
    variationSeed?: number;
    businessName: string;
    category: string;
    tone: string;
    adCastTheme?: RealisticAdCastTheme;
    aspectRatio?: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  }): Promise<{
    scenes: CommercialSceneSlide[];
    aiGeneratedCount: number;
    warning?: string;
  }> {
    const ai = getBrowserAiClient();
    const seed = params.variationSeed || Math.floor(Math.random() * 1000000);
    const adCastTheme: RealisticAdCastTheme = params.adCastTheme || 'all-in-one';
    const specs = buildCommercialSceneSpecs({
      topic: params.topic,
      customPrompt: params.customPrompt,
      businessName: params.businessName,
      category: params.category,
      tone: params.tone,
      adCastTheme,
      variationSeed: seed,
    });

    const imageModels = [
      'gemini-3.1-flash-lite-image',
      'gemini-2.5-flash-image',
      'gemini-nano-banana-2.1',
    ];

    async function generateOne(visualPrompt: string): Promise<string> {
      let lastErr: unknown;
      for (const imgModel of imageModels) {
        try {
          const response = await ai.models.generateContent({
            model: imgModel,
            contents: { parts: [{ text: visualPrompt }] },
            config: { imageConfig: { aspectRatio: params.aspectRatio || '9:16' } },
          });
          for (const part of response.candidates?.[0]?.content?.parts ?? []) {
            if (part.inlineData?.data) {
              const mime = part.inlineData.mimeType ?? 'image/png';
              return `data:${mime};base64,${part.inlineData.data}`;
            }
          }
        } catch (err) {
          lastErr = err;
          if (!isRetryableClientError(err)) {
            throw new Error(formatFriendlyGeminiError(err));
          }
        }
      }
      throw lastErr ?? new Error('Unable to generate scene image');
    }

    const settled = await Promise.allSettled(
      specs.map((spec) => generateOne(spec.visualDirection))
    );

    let aiGeneratedCount = 0;
    let firstWarning: string | undefined;

    const scenes: CommercialSceneSlide[] = specs.map((spec, idx) => {
      const outcome = settled[idx];
      if (outcome.status === 'fulfilled' && outcome.value) {
        aiGeneratedCount += 1;
        return {
          sceneNumber: spec.sceneNumber,
          role: spec.role,
          title: spec.title,
          lowerThirdCaption: spec.defaultCaption,
          imageUrl: outcome.value,
          sourceType: 'ai',
        };
      }
      if (outcome.status === 'rejected' && !firstWarning) {
        firstWarning = formatFriendlyGeminiError(outcome.reason);
      }
      return {
        sceneNumber: spec.sceneNumber,
        role: spec.role,
        title: spec.title,
        lowerThirdCaption: spec.defaultCaption,
        imageUrl: spec.fallbackImageUrl,
        sourceType: 'studio-photo',
      };
    });

    return { scenes, aiGeneratedCount, warning: firstWarning };
  },

  async generateNoticeText(params: {
    purpose: string;
    language: ContentLanguage;
    channel: string;
    businessName: string;
    phone?: string;
    address?: string;
  }): Promise<string> {
    const ai = getBrowserAiClient();
    const prompt = `Write a concise, polite, high-response ${params.channel} message for "${params.businessName}".
Purpose / Occasion: ${params.purpose}
Language: ${params.language}
Contact Number: ${params.phone || 'Not provided'}
Address: ${params.address || 'Not provided'}
Keep it crisp (40 to 90 words), include {name} if helpful, and return plain message text only.`;

    const response = await generateClientTextWithFallback(ai, prompt, {
      systemInstruction:
        'You write crisp, natural WhatsApp & SMS customer notices, reminders, and Indian festival wishes in English, Bengali, or Bilingual style.',
    });
    return (response.text ?? '').trim();
  },

  async generateAutoReply(params: {
    customerMessage: string;
    customerName: string;
    language: ContentLanguage;
    business: BusinessProfile;
  }): Promise<string> {
    const ai = getBrowserAiClient();
    const phone = params.business.whatsappNumber || params.business.contactPhone;
    const prompt = `Customer Name: ${params.customerName}
Customer Inquiry: "${params.customerMessage}"

Respond politely using ONLY these verified business details:
- Business Name: ${params.business.name}
- Category: ${params.business.category}
- Phone / WhatsApp: ${phone || 'Not listed'}
- Address: ${params.business.address || 'Not listed'}
- Website: ${params.business.websiteUrl || 'Not listed'}
- Verified FAQ & Pricing Knowledge Base:
${params.business.knowledgeBase || 'No detailed FAQ provided yet.'}

Language Preference: ${params.language}. Do not invent fees or timings not listed above.`;

    const response = await generateClientTextWithFallback(ai, prompt, {
      systemInstruction:
        'You are the official customer support assistant for a local business. Stay strictly grounded in the provided Business Profile and FAQ Knowledge Base.',
    });
    return (response.text ?? '').trim();
  },
};
