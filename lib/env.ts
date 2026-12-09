/**
 * Typed server-only access to environment variables.
 * Never import this module from Client Components ("use client").
 */

if (typeof window !== "undefined") {
  throw new Error("lib/env.ts is server-only and cannot be imported in client code.");
}

export type ServerEnv = {
  readonly GITHUB_TOKEN: string | undefined;
  readonly GEMINI_API_KEY: string | undefined;
  readonly VISITOR_COUNTER_URL: string | undefined;
  readonly VISITOR_COUNTER_TOKEN: string | undefined;
};

function readOptionalEnv(
  name: "GITHUB_TOKEN" | "GEMINI_API_KEY" | "VISITOR_COUNTER_URL" | "VISITOR_COUNTER_TOKEN",
): string | undefined {
  const raw = process.env[name];
  if (typeof raw !== "string") {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Returns typed server-side credentials without throwing if optional keys are unset,
 * allowing graceful degradation (anonymous GitHub API / AI-free report fallback).
 */
export function getServerEnv(): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must only be called on the server.");
  }

  return {
    GITHUB_TOKEN: readOptionalEnv("GITHUB_TOKEN"),
    GEMINI_API_KEY: readOptionalEnv("GEMINI_API_KEY"),
    VISITOR_COUNTER_URL: readOptionalEnv("VISITOR_COUNTER_URL"),
    VISITOR_COUNTER_TOKEN: readOptionalEnv("VISITOR_COUNTER_TOKEN"),
  };
}
