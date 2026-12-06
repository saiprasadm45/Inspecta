import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp, RATE_LIMIT_ERROR_MESSAGE } from "@/lib/rateLimit";
import { ScanRequestSchema } from "@/lib/scanContract";
import { createScanNdjsonStream } from "@/lib/scanRunner";

export async function POST(request: Request): Promise<Response> {
  const clientIp = getClientIp(request);
  const isLoopbackIp =
    clientIp === "local" ||
    clientIp === "127.0.0.1" ||
    clientIp === "::1" ||
    clientIp === "::ffff:127.0.0.1";
  const bypassDevLocalLimit = process.env.NODE_ENV === "development" && isLoopbackIp;
  if (!bypassDevLocalLimit) {
    const limit = checkRateLimit(clientIp);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: RATE_LIMIT_ERROR_MESSAGE },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        },
      );
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid scan request payload." }, { status: 400 });
  }

  const parsed = ScanRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide valid extracted links before starting a scan." },
      { status: 400 },
    );
  }

  const stream = createScanNdjsonStream(parsed.data, { signal: request.signal });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
