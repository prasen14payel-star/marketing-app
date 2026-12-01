import { GoogleGenAI, Type } from '@google/genai';
import type {
  BusinessProfile,
  CaptionVariation,
  ContentLanguage,
  ContentTone,
} from '../types';

function getBrowserAiClient(): GoogleGenAI {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
    throw new Error(
      'Gemini API Key is not configured. Please add VITE_GEMINI_API_KEY (or server GEMINI_API_KEY) in Settings / Environment Variables.'
    );
  }
  return new GoogleGenAI({ apiKey: apiKey.trim() });
}

async function generateClientTextWithFallback(
  ai: GoogleGenAI,
  contents: string,
  config?: Record<string, unknown>
) {
  const models = ['gemini-2.5-flash', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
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
      const msg = err instanceof Error ? err.message : String(err);
      const isTransientOrMissing =
        msg.includes('404') ||
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('NOT_FOUND') ||
        msg.includes('not found') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand');
      if (!isTransientOrMissing) {
        throw err;
      }
    }
  }
  throw lastErr;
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

    const exclusionClause =
      excludeNames.length > 0
        ? `\nCRITICAL EXCLUSION LIST — DO NOT include any of these already-shown businesses:\n- ${excludeNames.join('\n- ')}\n`
        : '';

    const prompt = `Use Google Search to search live Google Maps listings, web directories (Justdial, Sulekha, IndiaMART, Shiksha), and official business websites for up to 12 REAL, currently operating "${params.category}" businesses, shops, schools, clinics, or institutes located in or around "${params.location}", India.${exclusionClause}
STRICT TRUTH RULES:
1. NEVER invent, guess, or pattern-generate any business name, address, or phone number.
2. Only include businesses directly observed in your Google Search results.
3. For "phone", extract ONLY the real 10-digit Indian mobile/WhatsApp number found in search results (digits only, starting with 6, 7, 8, or 9; if unlisted, set ""). Prioritize real listings that have publicly available phone numbers.
Return ONLY a raw JSON array (no markdown fences, no extra text) of objects with keys: "name", "category", "address", "phone".`;

    const response = await generateClientTextWithFallback(ai, prompt, {
      tools: [{ googleSearch: {} }],
      systemInstruction:
        'You are a strict real-world Indian business discovery researcher. Use Google Search to locate real, currently operating local businesses. Never fabricate business names or phone numbers.',
    });

    const rawText = (response.text ?? '[]').trim();
    const stripped = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    const arrayMatch = stripped.match(/\[[\s\S]*\]/);
    const jsonStr = arrayMatch ? arrayMatch[0] : stripped;
    const parsed = JSON.parse(jsonStr) as Array<{
      name?: string;
      category?: string;
      address?: string;
      phone?: string;
    }>;

    const batchSeenNames = new Set(excludeNameSet);
    const batchSeenPhones = new Set(excludePhoneSet);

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
          sourceMode: 'Google Search (Gemini 2.5)',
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

    return { leads, provider: 'Google Search (Gemini 2.5)' };
  },

  async discoverFacebookAudience(params: {
    location: string;
    radius: string;
    interest: string;
    behavior: string;
    ageGroup: string;
    accountType: string;
    excludeNames?: string[];
  }) {
    const ai = getBrowserAiClient();
    const excludeNames = (params.excludeNames ?? []).filter(Boolean).slice(-80);
    const excludeNameSet = new Set(
      excludeNames.map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, ''))
    );

    const exclusionClause =
      excludeNames.length > 0
        ? `\nDO NOT repeat any of these previously shown pages/groups:\n- ${excludeNames.join('\n- ')}\n`
        : '';

    const prompt = `Use Google Search (including site:facebook.com) to find up to 12 REAL, LIVE public Facebook Pages, Business Accounts, and Public Facebook Groups in or serving "${params.location}" (${params.radius}) matching:
- Category / Target Interest: "${params.interest}"
- Behavior / Intent: "${params.behavior}"
- Segment: "${params.ageGroup}"
- Requested Type: "${params.accountType}"${exclusionClause}
STRICT TRUTH RULES:
1. NEVER invent person names or fictional profiles. Extract ONLY real, live Facebook Pages, Business Accounts, and Public Groups observed in Google Search results.
2. Every item MUST include its real "https://www.facebook.com/..." URL from search results (never fabricated or /search/ URLs).
Return ONLY a raw JSON array of objects with keys: name, handle, accountType ("Business Page" | "Public Group"), location, intentSummary, profileUrl.`;

    const response = await generateClientTextWithFallback(ai, prompt, {
      tools: [{ googleSearch: {} }],
      systemInstruction:
        'You are a precision Facebook researcher for India. Return strictly a raw JSON array of REAL live Facebook Pages, Business Accounts, and Public Groups found via Google Search.',
    });

    const rawText = (response.text ?? '[]').trim();
    const stripped = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    const arrayMatch = stripped.match(/\[[\s\S]*\]/);
    const parsed = JSON.parse(arrayMatch ? arrayMatch[0] : stripped) as Array<{
      name?: string;
      handle?: string;
      accountType?: string;
      location?: string;
      intentSummary?: string;
      profileUrl?: string;
    }>;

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
          sourceMode: 'Facebook Live Search (Gemini 2.5)',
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

    return { leads, provider: 'Facebook Live Search (Gemini 2.5)' };
  },

  async generateCaptions(params: {
    topic: string;
    language: ContentLanguage;
    tone: ContentTone;
    business: BusinessProfile;
  }): Promise<CaptionVariation[]> {
    const ai = getBrowserAiClient();
    const phone = params.business.whatsappNumber || params.business.contactPhone;
    const prompt = `Create 3 distinct, high-converting social media marketing caption variations for Facebook & Instagram.

Business Name: ${params.business.name}
Category: ${params.business.category}
Phone/WhatsApp: ${phone || 'Not provided'}
Location/Address: ${params.business.address || 'India'}
Business Context / Highlights: ${params.business.knowledgeBase || 'Quality services and customer support.'}

Offer / Topic: ${params.topic}
Language Requirement: ${params.language}
Tone: ${params.tone}

For each of the 3 variations, provide angle, headline, body, bullets (3 items), cta, and hashtags (5 items).`;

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
    businessName: string;
    category: string;
    tone: string;
    aspectRatio?: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  }): Promise<string> {
    const ai = getBrowserAiClient();
    const visualPrompt = `Commercial promotional advertising background photograph or clean graphic illustration for a ${params.category} named "${params.businessName}". Theme: ${params.topic}. Mood: ${params.tone}. Clean modern studio lighting, rich focal composition with subtle clean space at bottom and top edges for branding overlay. No distorted text, no watermarks.`;

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: visualPrompt }] },
        config: { imageConfig: { aspectRatio: params.aspectRatio || '1:1' } },
      });
    } catch {
      response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: { parts: [{ text: visualPrompt }] },
        config: { imageConfig: { aspectRatio: params.aspectRatio || '1:1' } },
      });
    }

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? 'image/png';
        return `data:${mime};base64,${part.inlineData.data}`;
      }
    }
    throw new Error('No image bytes returned for this prompt.');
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
