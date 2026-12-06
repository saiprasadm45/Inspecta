export const FETCH_TIMEOUT_MS = 5000;
export const MAX_FETCH_CONCURRENCY = 6;
export const MAX_REDIRECT_HOPS = 5;
export const MAX_HTML_INSPECT_BYTES = 50 * 1024;
export const CACHE_TTL_MS = 10 * 60 * 1000;
export const GITHUB_API_BASE = "https://api.github.com";
export const GITHUB_API_VERSION = "2022-11-28";
export const GITHUB_USER_AGENT = "Inspecta-Resume-Auditor/1.0";

export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export const BROWSER_ACCEPT_HEADER =
  "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";

export const BOT_CHALLENGE_SERVER_MARKERS = [
  "cloudflare",
  "akamai",
  "datadome",
  "perimeterx",
  "imperva",
  "incapsula",
  "sucuri",
] as const;

export const BOT_CHALLENGE_HEADER_NAMES = [
  "cf-ray",
  "cf-mitigated",
  "x-datadome",
  "x-px-vid",
  "x-iinfo",
  "x-sucuri-id",
] as const;

export const BOT_CHALLENGE_BODY_MARKERS = [
  "just a moment...",
  "attention required! | cloudflare",
  "cf-browser-verification",
  "cf-challenge",
  "verify you are human",
  "enable javascript and cookies to continue",
  "datadome",
  "perimeterx",
  "access denied",
] as const;

export const BROKEN_HTML_MARKERS = [
  "application error",
  "client-side exception",
  "internal server error",
  "this page could not be found",
  "error: unexpected",
  "there's nothing here, yet",
] as const;

export const PAUSED_APP_MARKERS = [
  "deployment_paused",
  "this deployment is temporarily paused",
  "deployment has been paused",
  "spending paused",
  "spending limit reached",
  "project is paused",
  "app has been paused",
  "this app is currently sleeping",
  "application is sleeping",
  "service suspended",
  "deployment disabled",
] as const;

export const LOGIN_WALL_INPUT_RE = /<input\b[^>]*\btype\s*=\s*(?:"password"|'password'|password\b)[^>]*>/i;
export const LOGIN_WALL_TEXT_RE = /\b(log\s*in|sign\s*in|password|authenticate|sso)\b/i;
export const EMPTY_ROOT_DIV_RE =
  /<div\b[^>]*\bid\s*=\s*(?:"(?:__next|root|app)"|'(?:__next|root|app)'|(?:__next|root|app)\b)[^>]*>\s*<\/div>/i;

export const DEAD_NETWORK_ERROR_CODES = new Set([
  "ENOTFOUND",
  "EAI_NONAME",
  "ERR_NAME_NOT_RESOLVED",
  "ECONNREFUSED",
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "ERR_CERT_AUTHORITY_INVALID",
  "ERR_SSL_WRONG_VERSION_NUMBER",
]);

export const TLS_ERROR_CODES = new Set([
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "ERR_CERT_AUTHORITY_INVALID",
  "ERR_SSL_WRONG_VERSION_NUMBER",
]);

export const TRANSIENT_NETWORK_ERROR_CODES = new Set([
  "ECONNRESET",
  "EPIPE",
  "EAI_AGAIN",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "UND_ERR_SOCKET",
  "UND_ERR_CONNECT",
]);

export const TIMEOUT_ERROR_CODES = new Set([
  "ETIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
]);

export const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
  "0.0.0.0",
]);

export const BLOCKED_HOSTNAME_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".localhost.localdomain",
] as const;

export const VERDICT_REASONS = {
  HEALTHY: "Page loads cleanly",
  BROKEN_200: "Loads but looks broken to a visitor",
  EMPTY_SHELL: "Loads as a blank page shell — app may have failed to render",
  PAUSED_APP: "Loads but hosting appears paused or sleeping",
  LOGIN_WALL: "Requires login — recruiters may bounce",
  NOT_FOUND_404: "Page not found (HTTP 404) — link looks broken",
  GONE_410: "Page permanently removed (HTTP 410)",
  BOT_PROTECTED: "Bot-protected — recruiter can open this fine; we can't",
  RATE_LIMITED: "Bot-protected (rate limited) — recruiter can open this fine; we can't",
  FORBIDDEN_AMBIGUOUS: "Access restricted (HTTP 403) — site blocked automated checking",
  AUTH_REQUIRED: "Requires login (HTTP 401) — automated checker cannot view content",
  SERVER_ERROR: "Site returned a server error (5xx) — may be temporarily down",
  AMBIGUOUS_STATUS: "Unexpected response — could not confirm page status",
  TIMEOUT: "Timed out after 5 seconds — site was too slow to respond",
  DNS_FAILED: "Domain could not be resolved — check for a typo or expired domain",
  CONNECTION_REFUSED: "Connection refused — nothing is responding at this address",
  TLS_INVALID: "Security certificate is invalid or expired",
  NETWORK_UNVERIFIED: "Could not reach site due to a temporary network error",
  REDIRECT_LIMIT: "Too many redirects (exceeded 5 hops) — could not reach destination",
  REDIRECT_LOOP: "Redirect loop detected — link could not resolve",
  INVALID_REDIRECT_TARGET: "Redirect pointed to an invalid or unsafe destination",
  SSRF_BLOCKED: "Blocked private or internal network address for security",
  INVALID_URL: "Invalid or unsupported link format",
  GITHUB_HEALTHY: "Public GitHub repository verified",
  GITHUB_PRIVATE_OR_DELETED: "Repository not accessible — may be private or deleted",
  GITHUB_RATE_LIMITED: "GitHub API rate limit reached — could not verify repository right now",
  GITHUB_ARCHIVED: "Repository is archived (read-only)",
  GITHUB_NO_README: "Repository loads, but has no README",
  GITHUB_EMPTY: "Repository appears empty (no code pushed)",
  GITHUB_BLOB_NOT_FOUND: "Repository exists, but the linked file path returned 404",
  GITHUB_API_ERROR: "Could not verify repository via GitHub right now",
} as const;
