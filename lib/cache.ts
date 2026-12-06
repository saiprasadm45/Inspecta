import { CACHE_TTL_MS } from "@/lib/constants";
import type { CheckResult } from "@/lib/types";

type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

/** In-memory TTL cache (cleared on redeploy, never persisted to disk or DB). */
export class TtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly defaultTtlMs: number;
  private readonly nowFn: () => number;

  constructor(defaultTtlMs = CACHE_TTL_MS, nowFn: () => number = () => Date.now()) {
    this.defaultTtlMs = defaultTtlMs;
    this.nowFn = nowFn;
  }

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }
    if (this.nowFn() >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T, ttlMs = this.defaultTtlMs): void {
    this.store.set(key, {
      value,
      expiresAt: this.nowFn() + ttlMs,
    });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  size(): number {
    return this.store.size;
  }
}

export const checkResultCache = new TtlCache<CheckResult>(CACHE_TTL_MS);
