const SAFE_PROTOCOLS = new Set(["http:", "https:"]);

export function sanitizeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (!SAFE_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidExternalUrl(raw: string | null | undefined): boolean {
  if (!raw || !raw.trim()) return true; // optional URL
  return sanitizeExternalUrl(raw) !== null;
}

export function sanitizeText(input: string, maxLength = 10000): string {
  // Remove null bytes and ASCII control chars except newline/tab
  const cleaned = input
    .replace(/\0/g, "")
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/<\s*script\b[^>]*>([\s\S]*?)<\s*\/\s*script\s*>/gi, "")
    .trim();
  return cleaned.slice(0, maxLength);
}

interface RateLimitEntry {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitEntry>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const entry = rateLimitStore.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldest + windowMs,
    };
  }

  entry.timestamps.push(now);
  rateLimitStore.set(key, entry);

  // Periodic cleanup if map grows large
  if (rateLimitStore.size > 5000) {
    for (const [k, v] of rateLimitStore.entries()) {
      if (v.timestamps.every((t) => t <= cutoff)) {
        rateLimitStore.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: maxRequests - entry.timestamps.length,
    resetAt: now + windowMs,
  };
}

export function resetRateLimitForTest(keyPrefix?: string): void {
  if (!keyPrefix) {
    rateLimitStore.clear();
    return;
  }
  for (const key of rateLimitStore.keys()) {
    if (key.startsWith(keyPrefix)) {
      rateLimitStore.delete(key);
    }
  }
}

export function verifyCsrfOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }
  const origin = request.headers.get("origin");
  if (!origin) {
    // Allow non-browser test clients / curl only when no origin header is sent,
    // or verify referer if present
    return true;
  }
  const host = request.headers.get("host");
  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host === host) {
      return true;
    }
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (appUrl && new URL(appUrl).host === originUrl.host) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
