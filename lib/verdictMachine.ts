import {
  BOT_CHALLENGE_BODY_MARKERS,
  BOT_CHALLENGE_HEADER_NAMES,
  BOT_CHALLENGE_SERVER_MARKERS,
  TIMEOUT_ERROR_CODES,
  TLS_ERROR_CODES,
  TRANSIENT_NETWORK_ERROR_CODES,
  VERDICT_REASONS,
} from "@/lib/constants";
import type { Verdict } from "@/lib/types";

export type VerdictDecision = {
  verdict: Verdict;
  reason: string;
};

export type BodyInspector = (html: string, status: number) => VerdictDecision | null;

export function hasBotChallengeMarkers(headers: Headers, bodySnippet = ""): boolean {
  for (const headerName of BOT_CHALLENGE_HEADER_NAMES) {
    if (headers.has(headerName)) {
      return true;
    }
  }

  const serverHeader = `${headers.get("server") ?? ""} ${headers.get("via") ?? ""}`.toLowerCase();
  if (BOT_CHALLENGE_SERVER_MARKERS.some((marker) => serverHeader.includes(marker))) {
    return true;
  }

  const lowerBody = bodySnippet.toLowerCase();
  return BOT_CHALLENGE_BODY_MARKERS.some((marker) => lowerBody.includes(marker));
}

export function resolveHttpStatusVerdict(params: {
  status: number;
  headers: Headers;
  bodySnippet?: string;
  inspectBody?: BodyInspector;
}): VerdictDecision {
  const { status, headers, bodySnippet = "", inspectBody } = params;

  if (status === 999) {
    return { verdict: "BOT_PROTECTED", reason: VERDICT_REASONS.BOT_PROTECTED };
  }

  if (status === 429) {
    return { verdict: "BOT_PROTECTED", reason: VERDICT_REASONS.RATE_LIMITED };
  }

  if (status === 403) {
    if (hasBotChallengeMarkers(headers, bodySnippet)) {
      return { verdict: "BOT_PROTECTED", reason: VERDICT_REASONS.BOT_PROTECTED };
    }
    return { verdict: "UNVERIFIED", reason: VERDICT_REASONS.FORBIDDEN_AMBIGUOUS };
  }

  if (status === 404) {
    return { verdict: "DEAD", reason: VERDICT_REASONS.NOT_FOUND_404 };
  }

  if (status === 410) {
    return { verdict: "DEAD", reason: VERDICT_REASONS.GONE_410 };
  }

  if (status === 401) {
    return { verdict: "UNVERIFIED", reason: VERDICT_REASONS.AUTH_REQUIRED };
  }

  if (status >= 500) {
    return { verdict: "UNVERIFIED", reason: VERDICT_REASONS.SERVER_ERROR };
  }

  if (status >= 200 && status < 300) {
    if (inspectBody && bodySnippet) {
      const inspected = inspectBody(bodySnippet, status);
      if (inspected) {
        return inspected;
      }
    }
    return { verdict: "HEALTHY", reason: VERDICT_REASONS.HEALTHY };
  }

  return { verdict: "UNVERIFIED", reason: VERDICT_REASONS.AMBIGUOUS_STATUS };
}

export function extractNetworkErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && typeof current === "object" && current !== null; depth++) {
    if ("code" in current && typeof (current as { code?: unknown }).code === "string") {
      return (current as { code: string }).code;
    }
    current = "cause" in current ? (current as { cause?: unknown }).cause : undefined;
  }
  return undefined;
}

export function isTimeoutError(error: unknown): boolean {
  const code = extractNetworkErrorCode(error);
  if (code && TIMEOUT_ERROR_CODES.has(code)) {
    return true;
  }
  if (error instanceof Error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return true;
    }
    return /timed?\s*out|aborted/i.test(error.message);
  }
  return false;
}

export function isTransientNetworkError(error: unknown): boolean {
  if (isTimeoutError(error)) {
    return false;
  }
  const code = extractNetworkErrorCode(error);
  return Boolean(code && TRANSIENT_NETWORK_ERROR_CODES.has(code));
}

export function resolveNetworkErrorVerdict(error: unknown): VerdictDecision {
  if (isTimeoutError(error)) {
    return { verdict: "UNVERIFIED", reason: VERDICT_REASONS.TIMEOUT };
  }

  const code = extractNetworkErrorCode(error);
  const message = error instanceof Error ? error.message : String(error);

  if (code === "ECONNREFUSED") {
    return { verdict: "DEAD", reason: VERDICT_REASONS.CONNECTION_REFUSED };
  }

  if (code === "ENOTFOUND" || code === "EAI_NONAME" || code === "ERR_NAME_NOT_RESOLVED") {
    return { verdict: "DEAD", reason: VERDICT_REASONS.DNS_FAILED };
  }

  if (
    (code && TLS_ERROR_CODES.has(code)) ||
    /certificate.*(expired|invalid|mismatch|self[- ]signed)|altname|wrong version number/i.test(
      message,
    )
  ) {
    return { verdict: "DEAD", reason: VERDICT_REASONS.TLS_INVALID };
  }

  return { verdict: "UNVERIFIED", reason: VERDICT_REASONS.NETWORK_UNVERIFIED };
}
