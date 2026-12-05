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
  if (lower.includes('not configured') || lower.includes('gemini_api_key')) {
    return 'Server AI search is currently unavailable. Please check your API key in Settings > Secrets, or use the direct search links below.';
  }
  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('403')) {
    return 'Your API key appears invalid or lacks permission. Please verify it in the Settings > Secrets panel.';
  }
  if (lower.includes('timeout')) {
    return 'Live search took too long to respond. Please try again or use the direct Google Maps & Facebook links below.';
  }

  return (
    extracted.replace(/\{[\s\S]*\}/g, '').trim() ||
    'Live search encountered a temporary issue. Please try again.'
  );
}
