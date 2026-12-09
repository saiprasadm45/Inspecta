interface DurableObjectStorageLike {
  get<T = unknown>(key: string): Promise<T | undefined>;
  put<T = unknown>(key: string, value: T): Promise<void>;
}

interface DurableObjectStateLike {
  storage: DurableObjectStorageLike;
}

interface DurableObjectStubLike {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStubLike;
}

export interface Env {
  VISITOR_COUNTER: DurableObjectNamespaceLike;
  WORKER_AUTH_TOKEN?: string;
}

const COUNTER_KEY = "total_visitors";
const GLOBAL_INSTANCE_NAME = "global";

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
    },
  });
}

function isAuthorized(request: Request, expectedToken?: string): boolean {
  if (!expectedToken || !expectedToken.trim()) {
    return false;
  }
  const authHeader = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!authHeader.startsWith(prefix)) {
    return false;
  }
  const provided = authHeader.slice(prefix.length);
  if (provided.length !== expectedToken.length) {
    return false;
  }
  let mismatch = 0;
  for (let i = 0; i < provided.length; i++) {
    mismatch |= provided.charCodeAt(i) ^ expectedToken.charCodeAt(i);
  }
  return mismatch === 0;
}

export class VisitorCounterDO {
  private readonly state: DurableObjectStateLike;

  constructor(state: DurableObjectStateLike) {
    this.state = state;
  }

  async fetch(request: Request): Promise<Response> {
    if (request.method === "GET") {
      const current = (await this.state.storage.get<number>(COUNTER_KEY)) ?? 0;
      return jsonResponse({ total: current });
    }

    if (request.method === "POST") {
      const current = (await this.state.storage.get<number>(COUNTER_KEY)) ?? 0;
      const next = current + 1;
      await this.state.storage.put(COUNTER_KEY, next);
      return jsonResponse({ total: next });
    }

    return jsonResponse({ error: "Method not allowed" }, 405);
  }
}

const workerHandler = {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!isAuthorized(request, env.WORKER_AUTH_TOKEN)) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const url = new URL(request.url);
    if (url.pathname !== "/" && url.pathname !== "/count" && url.pathname !== "/increment") {
      return jsonResponse({ error: "Not found" }, 404);
    }

    if (request.method !== "GET" && request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed" }, 405);
    }

    const id = env.VISITOR_COUNTER.idFromName(GLOBAL_INSTANCE_NAME);
    const stub = env.VISITOR_COUNTER.get(id);
    return stub.fetch(new Request("https://visitor-counter.internal/", { method: request.method }));
  },
};

export default workerHandler;
