import type { Express, Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import type { CommercialSceneSlide, RealisticAdCastTheme } from './src/types';
import { buildCommercialSceneSpecs } from './src/services/commercialScenes';

// Shared server-side Gemini client initialized with required telemetry header
function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// In-memory store for recent inbound WhatsApp webhook events
interface WebhookInboundMessage {
  id: string;
  from: string;
  name: string;
  text: string;
  receivedAt: string;
}
const inboundWebhookQueue: WebhookInboundMessage[] = [];

function extractRawErrorText(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try {
    return JSON.stringify(err);
  } catch {
    return 'Unexpected server error';
  }
}

function getErrorStatus(err: unknown): number {
  if (typeof err === 'object' && err !== null) {
    const anyErr = err as { status?: number; code?: number };
    if (typeof anyErr.status === 'number') return anyErr.status;
    if (typeof anyErr.code === 'number') return anyErr.code;
  }
  const raw = extractRawErrorText(err);
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') || /quota/i.test(raw)) {
    return 429;
  }
  if (raw.includes('404') || raw.includes('NOT_FOUND')) {
    return 404;
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return 503;
  }
  return 500;
}

function formatFriendlyError(err: unknown): string {
  const raw = extractRawErrorText(err);
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; status?: string; code?: number } };
    if (parsed?.error?.message) {
      extracted = parsed.error.message;
    }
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
  const status = getErrorStatus(err);

  if (
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests')
  ) {
    return 'Live AI search quota on the free tier is temporarily busy. Please wait a few seconds and try again, or use the direct Google Maps & Facebook search links below.';
  }

  if (lower.includes('gemini_api_key') && lower.includes('not configured')) {
    return 'Gemini API Key is not configured. Please add GEMINI_API_KEY (or VITE_GEMINI_API_KEY) in Settings / Environment Variables.';
  }

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || status === 403) {
    return 'The configured Gemini API Key appears invalid or lacks permission. Please verify it in Settings → Secrets / Environment Variables.';
  }

  if (lower.includes('timeout')) {
    return 'Live search took too long to respond. Please try again or use the direct Google Maps & Facebook links below.';
  }

  return extracted.replace(/\{[\s\S]*\}/g, '').trim() || 'Live search encountered a temporary issue. Please try again.';
}

function getErrorMessage(err: unknown): string {
  return formatFriendlyError(err);
}

function isRetryableGeminiError(err: unknown): boolean {
  const status = getErrorStatus(err);
  const raw = extractRawErrorText(err).toLowerCase();
  return (
    status === 404 ||
    status === 503 ||
    status === 429 ||
    status === 500 ||
    raw.includes('429') ||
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

function safeStr(val: unknown, maxLen = 4000): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

const TAB3_FREE_TIER_MODELS = [
  'gemini-2.0-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
] as const;

async function generateTextWithFallback(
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
      if (!isRetryableGeminiError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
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

async function generateTab3WithFreeTierFallback(
  ai: GoogleGenAI,
  params: {
    searchPrompt: string;
    plainPrompt: string;
    searchSystemInstruction: string;
    plainSystemInstruction: string;
  }
): Promise<{ items: Array<Record<string, unknown>>; model: string; usedGrounding: boolean }> {
  let lastErr: unknown;

  // Stage 1: Try high-quota free-tier models in requested order with Google Search Grounding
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
      if (!isRetryableGeminiError(err)) {
        const raw = extractRawErrorText(err).toLowerCase();
        if (!raw.includes('tool') && !raw.includes('search') && getErrorStatus(err) !== 400) {
          throw err;
        }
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
      if (!isRetryableGeminiError(err)) {
        throw err;
      }
    }
  }

  throw lastErr ?? new Error('Unable to fetch live results right now.');
}

export function mountApiRoutes(app: Express): void {
  // Health & server readiness endpoint (never exposes secrets)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      placesConfigured: Boolean(process.env.GOOGLE_PLACES_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  // 1. AI Copy Generation (3 Caption Variations)
  app.post('/api/ai/captions', async (req: Request, res: Response) => {
    try {
      const topic = safeStr(req.body?.topic, 600);
      const customPrompt = safeStr(req.body?.customPrompt, 800);
      const variationSeed = Number(req.body?.variationSeed) || Date.now();
      const language = safeStr(req.body?.language, 40) || 'English';
      const tone = safeStr(req.body?.tone, 40) || 'Professional';
      const business = req.body?.business ?? {};

      if (!topic) {
        res.status(400).json({ error: 'Topic or offer description is required.' });
        return;
      }

      const businessName = safeStr(business.name, 140) || 'Local Business';
      const category = safeStr(business.category, 80) || 'Business';
      const phone = safeStr(business.whatsappNumber || business.contactPhone, 30);
      const address = safeStr(business.address, 240);
      const knowledge = safeStr(business.knowledgeBase, 1200);

      const ai = getAiClient();
      const prompt = `Create 3 distinct, fresh, high-converting social media marketing caption variations for Facebook & Instagram (Variation Run ID: #${variationSeed}).

Business Name: ${businessName}
Category: ${category}
Phone/WhatsApp: ${phone || 'Not provided'}
Location/Address: ${address || 'India'}
Business Context / Highlights: ${knowledge || 'Quality services and customer support.'}

Offer / Topic: ${topic}
${customPrompt ? `User's Custom Scene / Visual & Mood Direction: ${customPrompt}` : ''}
Language Requirement: ${language} (If Bengali, write natural idiomatic Bengali script; if Bilingual, blend English clarity with Bengali warmth/phrases; if English, write crisp Indian English).
Tone: ${tone}

For each of the 3 variations, make headlines and copy fresh and uniquely angled (never repeat generic clichés):
- angle: short label like "Benefit Focused", "Urgency & Offer", or "Story & Trust"
- headline: punchy hook line (max 12 words)
- body: 2-3 engaging sentences tailored to local customers & matching the visual mood
- bullets: 3 concise key points or offer highlights
- cta: clear call-to-action mentioning contact/WhatsApp if phone provided
- hashtags: 5 relevant local/industry hashtags`;

      const response = await generateTextWithFallback(ai, prompt, {
        systemInstruction:
          'You are a senior digital marketing copywriter specializing in Indian local businesses, institutes, retail shops, and clinics. Return strictly valid JSON matching the requested schema.',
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

      const raw = (response.text ?? '[]').trim();
      const parsed = JSON.parse(raw);
      res.json({ variations: Array.isArray(parsed) ? parsed : [] });
    } catch (err) {
      const status = getErrorStatus(err);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: getErrorMessage(err),
      });
    }
  });

  // 2. AI Promotional Banner Image Generation (Prompt-Accurate + Unique Variation Seed)
  app.post('/api/ai/image', async (req: Request, res: Response) => {
    try {
      const topic = safeStr(req.body?.topic, 500);
      const customPrompt = safeStr(req.body?.customPrompt, 800);
      const variationSeed = Number(req.body?.variationSeed) || Math.floor(Math.random() * 1000000);
      const businessName = safeStr(req.body?.businessName, 140) || 'Local Business';
      const category = safeStr(req.body?.category, 80) || 'Business';
      const tone = safeStr(req.body?.tone, 40) || 'Professional';
      const aspectRatio = safeStr(req.body?.aspectRatio, 10) || '1:1';
      const allowedRatios = new Set(['1:1', '3:4', '4:3', '9:16', '16:9']);
      const safeRatio = allowedRatios.has(aspectRatio) ? aspectRatio : '1:1';

      if (!topic && !customPrompt) {
        res.status(400).json({ error: 'Topic or custom visual prompt is required to generate an image.' });
        return;
      }

      const cameraAngles = [
        'wide editorial studio shot with depth-of-field bokeh',
        'dynamic three-quarter perspective with rim lighting',
        'dramatic hero close-up with atmospheric volumetric light rays',
        'clean overhead angled showcase with sculpted studio shadows',
        'cinematic architectural framing with warm/cool contrast',
      ];
      const chosenFraming = cameraAngles[Math.abs(variationSeed) % cameraAngles.length];

      const ai = getAiClient();
      const visualPrompt = `High-resolution commercial advertising artwork / photograph for a ${category} named "${businessName}".
Primary Subject & Offer Topic: ${topic || customPrompt}.
${customPrompt ? `EXACT SCENE, MOOD, SUBJECT & COLOR DIRECTION (follow strictly; if written in Bengali or Hindi, interpret its visual meaning accurately): ${customPrompt}.` : ''}
Mood & Tone: ${tone}.
Composition & Unique Art Direction (Variation #${variationSeed}): ${chosenFraming}. Leave clean breathing space for headline and branding overlays. Zero garbled text, zero random letters, zero watermarks, ultra-sharp commercial quality.`;

      const geminiImageModels = [
        'gemini-2.5-flash-image',
        'gemini-2.0-flash-exp-image-generation',
        'gemini-3.1-flash-lite-image',
        'gemini-nano-banana-2.1',
      ];

      let imageUrl = '';
      let lastImgErr: unknown;

      // Try Imagen 3 first via generateImages
      try {
        const imgResp = await ai.models.generateImages({
          model: 'imagen-3.0-generate-002',
          prompt: visualPrompt,
          config: {
            numberOfImages: 1,
            aspectRatio: safeRatio,
          },
        });
        const imgBytes = imgResp.generatedImages?.[0]?.image?.imageBytes;
        if (imgBytes) {
          const mime = imgResp.generatedImages?.[0]?.image?.mimeType ?? 'image/png';
          imageUrl = `data:${mime};base64,${imgBytes}`;
        }
      } catch (err) {
        lastImgErr = err;
        if (!isRetryableGeminiError(err)) {
          // Only abort early on non-retryable auth errors
          const status = getErrorStatus(err);
          if (status === 401 || status === 403) throw err;
        }
      }

      // Try Gemini native image generation models in order
      if (!imageUrl) {
        for (const imgModel of geminiImageModels) {
          try {
            const response = await ai.models.generateContent({
              model: imgModel,
              contents: {
                parts: [{ text: visualPrompt }],
              },
              config: {
                imageConfig: {
                  aspectRatio: safeRatio,
                },
              },
            });
            for (const part of response.candidates?.[0]?.content?.parts ?? []) {
              if (part.inlineData?.data) {
                const mime = part.inlineData.mimeType ?? 'image/png';
                imageUrl = `data:${mime};base64,${part.inlineData.data}`;
                break;
              }
            }
            if (imageUrl) break;
          } catch (err) {
            lastImgErr = err;
            if (!isRetryableGeminiError(err)) {
              const status = getErrorStatus(err);
              if (status === 401 || status === 403) throw err;
            }
          }
        }
      }

      if (!imageUrl) {
        throw lastImgErr ?? new Error('Unable to generate image from Gemini right now.');
      }

      res.json({ imageUrl });
    } catch (err) {
      const status = getErrorStatus(err);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: getErrorMessage(err),
      });
    }
  });

  // 2a. Clean Keyword-Matched Studio Photography Fallback (loremflickr + lock seed -> CORS-safe Data URL)
  app.post('/api/media/studio-photo', async (req: Request, res: Response) => {
    try {
      const keywordsRaw = safeStr(req.body?.keywords, 120) || 'student,laptop,studio';
      const width = Math.min(1280, Math.max(400, Number(req.body?.width) || 1080));
      const height = Math.min(1920, Math.max(400, Number(req.body?.height) || 1080));
      const lockSeed = Math.abs(Math.floor(Number(req.body?.lockSeed) || Date.now())) % 1000000;

      const cleanTags = keywordsRaw
        .toLowerCase()
        .replace(/[^a-z0-9,\s-]/g, ' ')
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
        .slice(0, 3)
        .join(',') || 'business,studio,portrait';

      const targetUrl = `https://loremflickr.com/${width}/${height}/${cleanTags}?lock=${lockSeed}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);

      try {
        const imgResp = await fetch(targetUrl, {
          redirect: 'follow',
          signal: controller.signal,
          headers: {
            Accept: 'image/*',
            'User-Agent': 'Mozilla/5.0 (compatible; StudioArtFetcher/1.0)',
          },
        });
        if (!imgResp.ok) {
          res.status(502).json({ error: `Studio photo provider returned ${imgResp.status}` });
          return;
        }
        const contentType = imgResp.headers.get('content-type') || 'image/jpeg';
        if (!contentType.startsWith('image/')) {
          res.status(502).json({ error: 'Invalid non-image response from studio photo provider' });
          return;
        }
        const arrayBuf = await imgResp.arrayBuffer();
        const b64 = Buffer.from(arrayBuf).toString('base64');
        res.json({
          imageUrl: `data:${contentType.split(';')[0]};base64,${b64}`,
          source: 'loremflickr',
          tags: cleanTags,
        });
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      res.status(502).json({
        error: getErrorMessage(err),
      });
    }
  });

  // 2b. Multi-Scene Photorealistic Commercial Ad Generator (4 Scenes)
  app.post('/api/ai/video-scenes', async (req: Request, res: Response) => {
    try {
      const topic = safeStr(req.body?.topic, 500);
      const customPrompt = safeStr(req.body?.customPrompt, 800);
      const variationSeed = Number(req.body?.variationSeed) || Math.floor(Math.random() * 1000000);
      const businessName = safeStr(req.body?.businessName, 140) || 'Local Business';
      const category = safeStr(req.body?.category, 80) || 'Business';
      const tone = safeStr(req.body?.tone, 40) || 'Professional';
      const aspectRatio = safeStr(req.body?.aspectRatio, 10) || '9:16';
      const allowedRatios = new Set(['1:1', '3:4', '4:3', '9:16', '16:9']);
      const safeRatio = allowedRatios.has(aspectRatio) ? aspectRatio : '9:16';

      const rawCast = safeStr(req.body?.adCastTheme, 40) as RealisticAdCastTheme;
      const validCasts = new Set<RealisticAdCastTheme>([
        'all-in-one',
        'teacher-classroom',
        'human-students',
        'animal-mascot',
        'utility-gadgets',
        'custom-prompt-only',
      ]);
      const adCastTheme: RealisticAdCastTheme = validCasts.has(rawCast) ? rawCast : 'all-in-one';

      if (!topic && !customPrompt) {
        res.status(400).json({ error: 'Topic or custom prompt is required to generate commercial scenes.' });
        return;
      }

      const ai = getAiClient();
      const specs = buildCommercialSceneSpecs({
        topic,
        customPrompt,
        businessName,
        category,
        tone,
        adCastTheme,
        variationSeed,
      });

      const imageModels = [
        'gemini-3.1-flash-lite-image',
        'gemini-2.5-flash-image',
        'gemini-nano-banana-2.1',
      ];

      async function generateSingleSceneImage(visualPrompt: string): Promise<string> {
        let lastErr: unknown;
        for (const imgModel of imageModels) {
          try {
            const resp = await ai.models.generateContent({
              model: imgModel,
              contents: { parts: [{ text: visualPrompt }] },
              config: { imageConfig: { aspectRatio: safeRatio } },
            });
            for (const part of resp.candidates?.[0]?.content?.parts ?? []) {
              if (part.inlineData?.data) {
                const mime = part.inlineData.mimeType ?? 'image/png';
                return `data:${mime};base64,${part.inlineData.data}`;
              }
            }
          } catch (err) {
            lastErr = err;
            if (!isRetryableGeminiError(err)) {
              throw err;
            }
          }
        }
        throw lastErr ?? new Error('Unable to generate scene image');
      }

      const settled = await Promise.allSettled(
        specs.map((spec) => generateSingleSceneImage(spec.visualDirection))
      );

      let aiGeneratedCount = 0;
      let firstError: unknown = null;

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
        if (outcome.status === 'rejected' && !firstError) {
          firstError = outcome.reason;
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

      res.json({
        scenes,
        aiGeneratedCount,
        adCastTheme,
        warning: aiGeneratedCount === 0 && firstError ? getErrorMessage(firstError) : undefined,
      });
    } catch (err) {
      const status = getErrorStatus(err);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: getErrorMessage(err),
      });
    }
  });

  // 3. AI Notice / WhatsApp Campaign / Festival Wish Writer
  app.post('/api/ai/notice', async (req: Request, res: Response) => {
    try {
      const purpose = safeStr(req.body?.purpose, 500);
      const language = safeStr(req.body?.language, 40) || 'English';
      const channel = safeStr(req.body?.channel, 40) || 'WhatsApp';
      const businessName = safeStr(req.body?.businessName, 140) || 'Our Business';
      const phone = safeStr(req.body?.phone, 30);
      const address = safeStr(req.body?.address, 200);

      if (!purpose) {
        res.status(400).json({ error: 'Notice purpose or festival prompt is required.' });
        return;
      }

      const ai = getAiClient();
      const prompt = `Write a concise, polite, high-response ${channel} message for "${businessName}".
Purpose / Occasion: ${purpose}
Language: ${language}
Contact Number: ${phone || 'Not provided'}
Address: ${address || 'Not provided'}

Requirements:
- Keep it crisp (40 to 90 words) and scannable for WhatsApp/SMS.
- If helpful for bulk personalization, you may include {name} once at the greeting.
- Include a warm closing with business name and phone if provided.
- Return plain message text only (no markdown code fences).`;

      const response = await generateTextWithFallback(ai, prompt, {
        systemInstruction:
          'You write crisp, natural WhatsApp & SMS customer notices, reminders, and Indian festival wishes in English, Bengali, or Bilingual style.',
      });

      res.json({ message: (response.text ?? '').trim() });
    } catch (err) {
      const status = getErrorStatus(err);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: getErrorMessage(err),
      });
    }
  });

  // 4. AI Smart Auto-Reply Bot (Strictly grounded in Business Profile & FAQ Knowledge Base)
  app.post('/api/ai/auto-reply', async (req: Request, res: Response) => {
    try {
      const customerMessage = safeStr(req.body?.customerMessage, 1000);
      const customerName = safeStr(req.body?.customerName, 80) || 'Customer';
      const language = safeStr(req.body?.language, 40) || 'Bilingual';
      const business = req.body?.business ?? {};

      if (!customerMessage) {
        res.status(400).json({ error: 'Customer message is required.' });
        return;
      }

      const businessName = safeStr(business.name, 140) || 'Our Business';
      const category = safeStr(business.category, 80) || 'Business';
      const phone = safeStr(business.whatsappNumber || business.contactPhone, 30);
      const address = safeStr(business.address, 240);
      const website = safeStr(business.websiteUrl, 200);
      const knowledgeBase = safeStr(business.knowledgeBase, 4000);

      const ai = getAiClient();
      const prompt = `Customer Name: ${customerName}
Customer Inquiry: "${customerMessage}"

Respond politely and accurately using ONLY the verified business details below:
- Business Name: ${businessName}
- Category: ${category}
- Phone / WhatsApp: ${phone || 'Not listed'}
- Address: ${address || 'Not listed'}
- Website: ${website || 'Not listed'}
- Verified FAQ & Pricing Knowledge Base:
${knowledgeBase || 'No detailed FAQ provided yet.'}

Language Preference: ${language} (If the customer writes in Bengali or Banglish, reply in natural polite Bengali or Bilingual; otherwise match ${language}).
If the customer asks for a specific fee, timing, or policy NOT present in the Knowledge Base above, do NOT invent prices or promises—politely acknowledge the question and invite them to call or message on ${phone || 'our official WhatsApp'} for exact confirmation.`;

      const response = await generateTextWithFallback(ai, prompt, {
        systemInstruction:
          'You are the official customer support assistant for a local business. Stay strictly grounded in the provided Business Profile and FAQ Knowledge Base. Keep replies concise (2-4 sentences), warm, and actionable.',
      });

      res.json({ reply: (response.text ?? '').trim() });
    } catch (err) {
      const status = getErrorStatus(err);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: getErrorMessage(err),
      });
    }
  });

  // 5. Location-Based Lead Finder (Google Places API if key set, else Gemini 2.5 Flash + Google Search grounding)
  app.post('/api/leads/discover', async (req: Request, res: Response) => {
    try {
      const location = safeStr(req.body?.location, 150);
      const category = safeStr(req.body?.category, 150);
      const rawCoords = req.body?.coords as { lat?: unknown; lng?: unknown } | undefined;
      const hasCoords =
        rawCoords &&
        typeof rawCoords.lat === 'number' &&
        typeof rawCoords.lng === 'number' &&
        Number.isFinite(rawCoords.lat) &&
        Number.isFinite(rawCoords.lng);
      const coordClause = hasCoords
        ? ` (exact GPS pin: ${Number(rawCoords!.lat).toFixed(5)}, ${Number(rawCoords!.lng).toFixed(5)})`
        : '';
      const rawExcludeNames = Array.isArray(req.body?.excludeNames) ? req.body.excludeNames : [];
      const rawExcludePhones = Array.isArray(req.body?.excludePhones) ? req.body.excludePhones : [];

      const excludeNames = rawExcludeNames
        .filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
        .map((x: string) => x.trim())
        .slice(-80);
      const excludeNameSet = new Set(
        excludeNames.map((n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, ''))
      );
      const excludePhoneSet = new Set(
        rawExcludePhones
          .filter((x: unknown): x is string => typeof x === 'string')
          .map((x: string) => x.replace(/\D/g, '').slice(-10))
          .filter((p: string) => p.length === 10)
      );

      if (!location || !category) {
        res.status(400).json({ error: 'Both location and business/audience category are required.' });
        return;
      }

      const placesKey = process.env.GOOGLE_PLACES_API_KEY;
      if (placesKey) {
        try {
          const textQuery = `${category} in ${location}`;
          const placesBody: Record<string, unknown> = { textQuery, maxResultCount: 15 };
          if (hasCoords) {
            placesBody.locationBias = {
              circle: {
                center: { latitude: Number(rawCoords!.lat), longitude: Number(rawCoords!.lng) },
                radius: 5000.0,
              },
            };
          }
          const placesRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': placesKey,
              'X-Goog-FieldMask':
                'places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.internationalPhoneNumber,places.primaryTypeDisplayName',
            },
            body: JSON.stringify(placesBody),
          });

          if (placesRes.ok) {
            const placesData = (await placesRes.json()) as {
              places?: Array<{
                displayName?: { text?: string };
                formattedAddress?: string;
                nationalPhoneNumber?: string;
                internationalPhoneNumber?: string;
                primaryTypeDisplayName?: { text?: string };
              }>;
            };
            const leads = (placesData.places ?? [])
              .map((p, idx) => ({
                id: `places_${Date.now()}_${idx}`,
                name: p.displayName?.text ?? `${category} Listing`,
                category: p.primaryTypeDisplayName?.text ?? category,
                address: p.formattedAddress ?? location,
                phone: (p.nationalPhoneNumber || p.internationalPhoneNumber || '')
                  .replace(/\D/g, '')
                  .slice(-10),
                sourceMode: 'Google Places API',
              }))
              .filter((l) => {
                const nk = l.name.toLowerCase().replace(/[^a-z0-9]/g, '');
                if (nk && excludeNameSet.has(nk)) return false;
                if (l.phone.length === 10 && excludePhoneSet.has(l.phone)) return false;
                return true;
              })
              .slice(0, 12);

            if (leads.length > 0) {
              res.json({ leads, provider: 'Google Places API' });
              return;
            }
          }
        } catch {
          // Fall through cleanly to Gemini Google Search discovery
        }
      }

      const ai = getAiClient();
      const exclusionClause =
        excludeNames.length > 0
          ? `\nCRITICAL EXCLUSION LIST — DO NOT include any of these already-shown businesses or close variants:\n- ${excludeNames.join('\n- ')}\n`
          : '';

      const searchPrompt = `Use Google Search to search live Google Maps listings, web directories (Justdial, Sulekha, IndiaMART, Shiksha), and official business websites for up to 12 REAL, currently operating "${category}" businesses, shops, schools, clinics, or institutes in or around "${location}", India${coordClause}.${exclusionClause}
STRICT TRUTH RULES:
1. NEVER invent, guess, or make up any business name, address, or phone number.
2. Only include businesses you directly observed in Google Search results.
3. For "phone", extract ONLY the real 10-digit Indian mobile/WhatsApp number explicitly found in the search results (digits only, starting with 6, 7, 8, or 9). If no real 10-digit mobile number was found for a listing, set "phone": "". Prioritize real businesses that have publicly listed 10-digit numbers.
Return ONLY a raw JSON array (no markdown fences, no commentary) of objects with keys: "name", "category", "address", "phone".`;

      const plainPrompt = `List up to 12 REAL, well-known, publicly established "${category}" businesses, institutes, shops, clinics, or public directory listings actually operating in or around "${location}", India${coordClause}.${exclusionClause}
STRICT TRUTH RULES:
1. Include ONLY genuine, real-world organizations/businesses you know with high certainty from verified public directories (Justdial, Google Maps, Shiksha, Sulekha, official websites). NEVER invent fictional names.
2. For "phone", ONLY provide a real 10-digit Indian mobile/WhatsApp number (starting with 6, 7, 8, or 9) if you are 100% certain of its real publicly listed helpline/office number; otherwise set "phone": "" (never guess or pattern-generate digits).
Return ONLY a valid JSON array of objects with keys: "name", "category", "address", "phone".`;

      const result = await Promise.race([
        generateTab3WithFreeTierFallback(ai, {
          searchPrompt,
          plainPrompt,
          searchSystemInstruction:
            'You are a strict real-world Indian business directory researcher. Use Google Search to locate real, currently operating local businesses. Never fabricate business names or phone numbers.',
          plainSystemInstruction:
            'You are a factual Indian local business & public directory assistant. Return strictly valid JSON listing only real, well-known establishments for the requested city and category. Never invent fake names or fake phone numbers.',
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Google Search lead discovery timeout')), 24000)
        ),
      ]);

      const parsed = result.items as Array<{
        name?: string;
        category?: string;
        address?: string;
        phone?: string;
      }>;

      const batchSeenNames = new Set(excludeNameSet);
      const batchSeenPhones = new Set(excludePhoneSet);

      const isValidRealIndianMobile = (digits: string): boolean => {
        if (!/^[6-9]\d{9}$/.test(digits)) return false;
        if (/^(\d)\1{9}$/.test(digits)) return false;
        if (digits === '9876543210' || digits === '1234567890') return false;
        return true;
      };

      const providerLabel = result.usedGrounding
        ? `Google Search (${result.model})`
        : `Public Directory Grounded (${result.model})`;

      const leads = (Array.isArray(parsed) ? parsed : [])
        .map((item, idx) => {
          const cleanName = safeStr(item.name, 140);
          const rawDigits = safeStr(item.phone, 25).replace(/\D/g, '').slice(-10);
          return {
            id: `gsearch_${Date.now()}_${idx}`,
            name: cleanName,
            category: safeStr(item.category, 80) || category,
            address: safeStr(item.address, 220) || location,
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

      res.json({ leads, provider: providerLabel });
    } catch (err) {
      const status = getErrorStatus(err);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: getErrorMessage(err),
      });
    }
  });

  // 5b. Facebook Targeted Audience & Community Finder (Real Pages & Groups via Google Search Grounding)
  app.post('/api/leads/facebook-audience', async (req: Request, res: Response) => {
    try {
      const location = safeStr(req.body?.location, 150);
      const radius = safeStr(req.body?.radius, 50) || 'Within 10 km';
      const interest = safeStr(req.body?.interest, 150);
      const behavior = safeStr(req.body?.behavior, 120) || 'Actively Looking for Courses';
      const ageGroup = safeStr(req.body?.ageGroup, 80) || 'All Ages';
      const accountType = safeStr(req.body?.accountType, 60) || 'All Account Types';
      const rawCoords = req.body?.coords as { lat?: unknown; lng?: unknown } | undefined;
      const hasCoords =
        rawCoords &&
        typeof rawCoords.lat === 'number' &&
        typeof rawCoords.lng === 'number' &&
        Number.isFinite(rawCoords.lat) &&
        Number.isFinite(rawCoords.lng);
      const coordClause = hasCoords
        ? ` (exact GPS pin: ${Number(rawCoords!.lat).toFixed(5)}, ${Number(rawCoords!.lng).toFixed(5)})`
        : '';
      const rawExcludeNames = Array.isArray(req.body?.excludeNames) ? req.body.excludeNames : [];

      const excludeNames = rawExcludeNames
        .filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
        .map((x: string) => x.trim())
        .slice(-80);
      const excludeNameSet = new Set(
        excludeNames.map((n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, ''))
      );

      if (!location || !interest) {
        res.status(400).json({ error: 'Location and target category/interest are required.' });
        return;
      }

      const ai = getAiClient();
      const exclusionClause =
        excludeNames.length > 0
          ? `\nDO NOT repeat any of these previously shown pages/groups:\n- ${excludeNames.join('\n- ')}\n`
          : '';

      const searchPrompt = `Use Google Search (including site:facebook.com) to find up to 12 REAL, LIVE public Facebook Pages, Business Accounts, and Public Facebook Groups located in or serving "${location}"${coordClause} (${radius}) matching:
- Category / Target Interest: "${interest}"
- Behavior / Intent: "${behavior}"
- Segment: "${ageGroup}"
- Requested Type: "${accountType}"${exclusionClause}
STRICT TRUTH RULES:
1. NEVER invent person names or fictional accounts. ONLY return real, live Facebook Pages, Business Accounts, or Public Groups found in Google Search results.
2. Every result MUST have a real, exact "https://www.facebook.com/..." Page or "/groups/..." URL directly observed in search results (NEVER fabricate or use /search/ URLs).
Return ONLY a raw JSON array (no markdown fences) of objects with keys:
- "name": exact real public Facebook Page or Group title
- "handle": "@slug" derived from the real Facebook URL
- "accountType": "Business Page" | "Public Group"
- "location": real area/city served around ${location}
- "intentSummary": 1 short factual sentence describing what this Page/Group posts or serves
- "profileUrl": exact real "https://www.facebook.com/..." URL from search results`;

      const plainPrompt = `List up to 12 REAL, publicly known Facebook Pages, Business Accounts, and Public Facebook Groups serving "${location}"${coordClause} (${radius}) matching "${interest}" (${behavior}, ${ageGroup}, ${accountType}).${exclusionClause}
STRICT TRUTH RULES:
1. NEVER invent person names or fictional profiles. Include ONLY verified public organizations, local community groups, colleges, coaching brands, or businesses with genuine known "https://www.facebook.com/..." Page or "/groups/..." URLs.
2. Do NOT use "/search/" URLs. Only include items whose real public Facebook Page/Group URL you know accurately.
Return ONLY a valid JSON array of objects with keys: "name", "handle", "accountType" ("Business Page" | "Public Group"), "location", "intentSummary", "profileUrl".`;

      const result = await Promise.race([
        generateTab3WithFreeTierFallback(ai, {
          searchPrompt,
          plainPrompt,
          searchSystemInstruction:
            'You are a precision Meta/Facebook researcher for India. Extract ONLY real, live Facebook Pages, Business Accounts, and Public Groups from Google Search results. Never invent fictional names or URLs.',
          plainSystemInstruction:
            'You are a factual Meta/Facebook directory assistant for India. Return strictly valid JSON of verified real-world Facebook Pages, Business Accounts, and Public Groups. Never fabricate personal names or fake URLs.',
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Facebook audience search timeout')), 24000)
        ),
      ]);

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
          const cleanName = safeStr(item.name, 140);
          const rawUrl = safeStr(item.profileUrl, 320).replace(
            /^https?:\/\/(m\.|web\.|mobile\.)?facebook\.com\//i,
            'https://www.facebook.com/'
          );

          const isValidRealFbUrl =
            rawUrl.startsWith('https://www.facebook.com/') &&
            !rawUrl.includes('/search/') &&
            rawUrl.length > 'https://www.facebook.com/'.length + 1;

          if (!cleanName || !isValidRealFbUrl) {
            return null;
          }

          const isGroupUrl = rawUrl.includes('/groups/');
          const normAccountType: 'Business Page' | 'Public Group' =
            accountType === 'Public Groups' ||
            isGroupUrl ||
            String(item.accountType || '').toLowerCase().includes('group')
              ? 'Public Group'
              : 'Business Page';

          const rawHandle = safeStr(item.handle, 80);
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
            id: `fb_live_${Date.now()}_${idx}`,
            name: cleanName,
            handle: cleanHandle,
            accountType: normAccountType,
            location: safeStr(item.location, 140) || location,
            radius,
            interest,
            behavior,
            ageGroup,
            intentSummary:
              safeStr(item.intentSummary, 220) ||
              `Live Facebook ${normAccountType} for ${interest} in ${location}`,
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

      res.json({ leads, provider: providerLabel });
    } catch (err) {
      const status = getErrorStatus(err);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: getErrorMessage(err),
      });
    }
  });

  // 6. Meta Graph API Proxy (Facebook Page & Instagram Business Publishing)
  app.post('/api/social/publish', async (req: Request, res: Response) => {
    try {
      const platform = safeStr(req.body?.platform, 30);
      const pageId = safeStr(req.body?.pageId, 80);
      const igUserId = safeStr(req.body?.igUserId, 80);
      const accessToken = safeStr(req.body?.accessToken, 500);
      const message = safeStr(req.body?.message, 2200);
      const imageUrl = safeStr(req.body?.imageUrl, 2000);

      if (!message) {
        res.status(400).json({ error: 'Post caption message is required.' });
        return;
      }

      if (platform === 'Facebook') {
        if (!pageId || !accessToken) {
          res.status(400).json({
            error: 'Facebook Page ID and Graph API Access Token are required for automated publishing.',
            fallbackRecommended: true,
          });
          return;
        }

        const isPublicHttp = imageUrl.startsWith('https://') || imageUrl.startsWith('http://');
        const endpoint = isPublicHttp
          ? `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/photos`
          : `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/feed`;

        const payload: Record<string, string> = isPublicHttp
          ? { url: imageUrl, caption: message, access_token: accessToken }
          : { message, access_token: accessToken };

        const fbRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const fbData = (await fbRes.json()) as { id?: string; error?: { message?: string } };
        if (!fbRes.ok) {
          res.status(fbRes.status).json({
            error: fbData.error?.message || 'Facebook Graph API rejected the request.',
          });
          return;
        }
        res.json({ ok: true, postId: fbData.id, platform: 'Facebook' });
        return;
      }

      if (platform === 'Instagram') {
        if (!igUserId || !accessToken) {
          res.status(400).json({
            error: 'Instagram Business User ID and Graph API Access Token are required.',
            fallbackRecommended: true,
          });
          return;
        }
        const isPublicHttp = imageUrl.startsWith('https://');
        if (!isPublicHttp) {
          res.status(400).json({
            error:
              'Instagram Graph API requires a publicly hosted HTTPS image URL. Use "Direct Share + Copy Caption" for local canvas/AI posters.',
            fallbackRecommended: true,
          });
          return;
        }

        const createRes = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}/media`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              image_url: imageUrl,
              caption: message,
              access_token: accessToken,
            }),
          }
        );
        const createData = (await createRes.json()) as { id?: string; error?: { message?: string } };
        if (!createRes.ok || !createData.id) {
          res.status(createRes.status).json({
            error: createData.error?.message || 'Failed to create Instagram media container.',
          });
          return;
        }

        const publishRes = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}/media_publish`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              creation_id: createData.id,
              access_token: accessToken,
            }),
          }
        );
        const publishData = (await publishRes.json()) as { id?: string; error?: { message?: string } };
        if (!publishRes.ok) {
          res.status(publishRes.status).json({
            error: publishData.error?.message || 'Failed to publish Instagram media.',
          });
          return;
        }
        res.json({ ok: true, postId: publishData.id, platform: 'Instagram' });
        return;
      }

      res.status(400).json({ error: 'Unsupported platform. Choose Facebook or Instagram.' });
    } catch (err) {
      res.status(500).json({ error: getErrorMessage(err) });
    }
  });

  // 7. WhatsApp Cloud API Dispatch Proxy
  app.post('/api/whatsapp/send', async (req: Request, res: Response) => {
    try {
      const to = safeStr(req.body?.to, 20).replace(/\D/g, '');
      const message = safeStr(req.body?.message, 2000);
      const phoneNumberId = safeStr(req.body?.phoneNumberId, 80);
      const accessToken = safeStr(req.body?.accessToken, 500);

      if (!to || to.length < 10 || !message) {
        res.status(400).json({ error: 'Valid 10-digit recipient number and message are required.' });
        return;
      }

      const normalizedE164 = to.length === 10 ? `91${to}` : to;

      if (!phoneNumberId || !accessToken) {
        res.json({
          mode: 'wa_me_link',
          waUrl: `https://wa.me/${normalizedE164}?text=${encodeURIComponent(message)}`,
          recipient: normalizedE164,
        });
        return;
      }

      const waRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalizedE164,
            type: 'text',
            text: { body: message },
          }),
        }
      );

      const waData = (await waRes.json()) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      };
      if (!waRes.ok) {
        res.status(waRes.status).json({
          error: waData.error?.message || 'WhatsApp Cloud API delivery failed.',
        });
        return;
      }

      res.json({
        mode: 'cloud_api',
        messageId: waData.messages?.[0]?.id ?? 'sent',
        recipient: normalizedE164,
      });
    } catch (err) {
      res.status(500).json({ error: getErrorMessage(err) });
    }
  });

  // 8. WhatsApp Cloud API Webhook Verification & Receiver
  app.get('/api/webhooks/whatsapp', (req: Request, res: Response) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const expectedToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'jit_verify_token';

    if (mode === 'subscribe' && token === expectedToken) {
      res.status(200).send(String(challenge ?? ''));
      return;
    }
    res.sendStatus(403);
  });

  app.post('/api/webhooks/whatsapp', (req: Request, res: Response) => {
    try {
      const entry = req.body?.entry?.[0];
      const changes = entry?.changes?.[0];
      const value = changes?.value;
      const msg = value?.messages?.[0];
      const contact = value?.contacts?.[0];

      if (msg) {
        const fromDigits = String(msg.from ?? '').replace(/\D/g, '').slice(-10);
        const text = String(msg.text?.body ?? msg.button?.text ?? 'Incoming WhatsApp message');
        const name = String(contact?.profile?.name ?? 'WhatsApp Lead');
        inboundWebhookQueue.unshift({
          id: `wh_${Date.now()}`,
          from: fromDigits || '0000000000',
          name,
          text,
          receivedAt: new Date().toISOString(),
        });
        if (inboundWebhookQueue.length > 50) {
          inboundWebhookQueue.length = 50;
        }
      }
      res.sendStatus(200);
    } catch {
      res.sendStatus(200);
    }
  });

  app.get('/api/webhooks/whatsapp/recent', (_req: Request, res: Response) => {
    res.json({ messages: inboundWebhookQueue });
  });
}
