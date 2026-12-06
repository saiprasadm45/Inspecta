import { NextResponse } from "next/server";
import { AI_UNAVAILABLE_MESSAGE } from "@/lib/constants";
import { createAiSummaryNdjsonStream } from "@/lib/geminiStream";
import { AiSummaryRequestSchema, generateAiSummary } from "@/lib/geminiSummary";

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid summary request payload." }, { status: 400 });
  }

  const parsed = AiSummaryRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid summary payload fields." }, { status: 400 });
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
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { aiSummary: null, aiUnavailableReason: AI_UNAVAILABLE_MESSAGE },
      { status: 200 },
    );
  }
}
