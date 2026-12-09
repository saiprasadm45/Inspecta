import { z } from "zod";
import { getServerEnv } from "@/lib/env";

const VISITOR_TIMEOUT_MS = 3000;

const WorkerCounterResponseSchema = z.object({
  total: z.number().int().nonnegative(),
});

export type VisitorCounterResult =
  | { total: number; available: true }
  | { total: null; available: false };

export type VisitorCounterDeps = {
  fetchFn?: typeof fetch;
  workerUrl?: string;
  workerToken?: string;
  timeoutMs?: number;
};

async function callVisitorWorker(
  method: "GET" | "POST",
  deps: VisitorCounterDeps = {},
): Promise<VisitorCounterResult> {
  const env = deps.workerUrl !== undefined ? null : getServerEnv();
  const baseUrl = (deps.workerUrl ?? env?.VISITOR_COUNTER_URL ?? "").replace(/\/+$/, "");
  if (!baseUrl) {
    return { total: null, available: false };
  }

  const token = deps.workerToken ?? env?.VISITOR_COUNTER_TOKEN;
  const fetchFn = deps.fetchFn ?? fetch;
  const timeoutMs = deps.timeoutMs ?? VISITOR_TIMEOUT_MS;
  const endpoint = method === "POST" ? `${baseUrl}/increment` : `${baseUrl}/count`;

  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetchFn(endpoint, {
      method,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      return { total: null, available: false };
    }

    const parsed = WorkerCounterResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      return { total: null, available: false };
    }

    return { total: parsed.data.total, available: true };
  } catch {
    return { total: null, available: false };
  }
}

export async function fetchVisitorCount(deps: VisitorCounterDeps = {}): Promise<VisitorCounterResult> {
  return callVisitorWorker("GET", deps);
}

export async function incrementVisitorCount(
  deps: VisitorCounterDeps = {},
): Promise<VisitorCounterResult> {
  return callVisitorWorker("POST", deps);
}
