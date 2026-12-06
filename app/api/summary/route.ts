import { NextResponse } from "next/server";
import { AI_UNAVAILABLE_MESSAGE } from "@/lib/constants";
import { createAiSummaryNdjsonStream } from "@/lib/geminiStream";
import { AiSummaryRequestSchema, generateAiSummary } from "@/lib/geminiSummary";
import {
  checkRateLimit,
  getClientIp,
  isLoopbackClientIp,
  RATE_LIMIT_ERROR_MESSAGE,
} from "@/lib/rateLimit";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function POST(request: Request): Promise<Response> {
  const clientIp = getClientIp(request);
  const bypassDevLocalLimit =
    process.env.NODE_ENV === "development" && isLoopbackClientIp(clientIp);
  if (!bypassDevLocalLimit) {
    const limit = checkRateLimit(`summary:${clientIp}`, Date.now(), 15);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: RATE_LIMIT_ERROR_MESSAGE },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(limit.retryAfterSeconds),
          },
        },
      );
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid summary request payload." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const parsed = AiSummaryRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid summary payload fields." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (request.headers.get("accept")?.includes("application/x-ndjson")) {
    const stream = createAiSummaryNdjsonStream(parsed.data, { signal: request.signal });
    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  try {
    const result = await generateAiSummary(parsed.data);
    return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { aiSummary: null, aiUnavailableReason: AI_UNAVAILABLE_MESSAGE },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }
}
