import { NextResponse } from "next/server";
import { MAX_FILE_SIZE_BYTES, UPLOAD_ERRORS } from "@/lib/constants";
import {
  DocxExtractionError,
  PdfExtractionError,
  extractFromDocx,
  extractFromPdf,
} from "@/lib/extraction";
import {
  checkRateLimit,
  getClientIp,
  isLoopbackClientIp,
  RATE_LIMIT_ERROR_MESSAGE,
} from "@/lib/rateLimit";
import { validateResumeFile } from "@/lib/uploadValidation";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function POST(request: Request): Promise<NextResponse> {
  const clientIp = getClientIp(request);
  const bypassDevLocalLimit =
    process.env.NODE_ENV === "development" && isLoopbackClientIp(clientIp);
  if (!bypassDevLocalLimit) {
    const limit = checkRateLimit(`extract:${clientIp}`, Date.now(), 20);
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

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: UPLOAD_ERRORS.REQUIRED },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const entry = formData.get("file");
  if (!(entry instanceof File)) {
    return NextResponse.json(
      { error: UPLOAD_ERRORS.REQUIRED },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const validation = validateResumeFile({
    name: entry.name,
    size: entry.size,
    type: entry.type,
  });

  if (!validation.ok) {
    const status = entry.size > MAX_FILE_SIZE_BYTES ? 413 : 400;
    return NextResponse.json({ error: validation.error }, { status, headers: NO_STORE_HEADERS });
  }

  const buffer = await entry.arrayBuffer();

  try {
    if (validation.fileType === "pdf") {
      const result = await extractFromPdf(buffer);
      return NextResponse.json(
        {
          fileName: entry.name,
          fileType: "pdf",
          pageCount: result.pageCount,
          text: result.text,
          links: result.links,
          truncatedLinkCount: result.truncatedLinkCount,
        },
        { headers: NO_STORE_HEADERS },
      );
    }

    const result = await extractFromDocx(buffer);
    return NextResponse.json(
      {
        fileName: entry.name,
        fileType: "docx",
        text: result.text,
        links: result.links,
        truncatedLinkCount: result.truncatedLinkCount,
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    if (error instanceof PdfExtractionError || error instanceof DocxExtractionError) {
      return NextResponse.json({ error: error.message }, { status: 422, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json(
      { error: UPLOAD_ERRORS.EXTRACT_FAILED },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
