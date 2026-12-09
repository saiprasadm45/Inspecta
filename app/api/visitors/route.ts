import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp, isLoopbackClientIp } from "@/lib/rateLimit";
import { fetchVisitorCount, incrementVisitorCount } from "@/lib/visitorCounter";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
} as const;

export async function GET(): Promise<NextResponse> {
  const result = await fetchVisitorCount();
  return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS });
}

export async function POST(request: Request): Promise<NextResponse> {
  const clientIp = getClientIp(request);
  const bypassDevLocalLimit =
    process.env.NODE_ENV === "development" && isLoopbackClientIp(clientIp);
  if (!bypassDevLocalLimit) {
    const limit = checkRateLimit(`visitors:${clientIp}`, Date.now(), 20);
    if (!limit.allowed) {
      const current = await fetchVisitorCount();
      return NextResponse.json(current, { status: 200, headers: NO_STORE_HEADERS });
    }
  }

  const result = await incrementVisitorCount();
  return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS });
}
