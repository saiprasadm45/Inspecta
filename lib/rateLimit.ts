const MAX_SCANS_PER_HOUR = 5;
const WINDOW_MS = 60 * 60 * 1000;

export const RATE_LIMIT_ERROR_MESSAGE =
  "Take a break — you've reached the 5 scans per hour limit. Try again in a bit.";

const ipScanTimestamps = new Map<string, number[]>();

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

export function isLoopbackClientIp(ip: string): boolean {
  return (
    ip === "local" ||
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip === "::ffff:127.0.0.1"
  );
}

export function checkRateLimit(
  ip: string,
  nowMs: number = Date.now(),
  maxRequests: number = MAX_SCANS_PER_HOUR,
): { allowed: true; remaining: number } | { allowed: false; retryAfterSeconds: number } {
  const cutoff = nowMs - WINDOW_MS;
  const recent = (ipScanTimestamps.get(ip) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    ipScanTimestamps.set(ip, recent);
    const oldest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + WINDOW_MS - nowMs) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  recent.push(nowMs);
  ipScanTimestamps.set(ip, recent);
  return { allowed: true, remaining: maxRequests - recent.length };
}

export function resetRateLimitForTests(): void {
  ipScanTimestamps.clear();
}
