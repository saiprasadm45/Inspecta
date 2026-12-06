import { NextResponse } from "next/server";
import { MAX_FILE_SIZE_BYTES, UPLOAD_ERRORS } from "@/lib/constants";
import {
  DocxExtractionError,
  PdfExtractionError,
  extractFromDocx,
  extractFromPdf,
} from "@/lib/extraction";
import { validateResumeFile } from "@/lib/uploadValidation";

export async function POST(request: Request): Promise<NextResponse> {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: UPLOAD_ERRORS.REQUIRED }, { status: 400 });
  }

  const entry = formData.get("file");
  if (!(entry instanceof File)) {
    return NextResponse.json({ error: UPLOAD_ERRORS.REQUIRED }, { status: 400 });
  }

  const validation = validateResumeFile({
    name: entry.name,
    size: entry.size,
    type: entry.type,
  });

  if (!validation.ok) {
    const status = entry.size > MAX_FILE_SIZE_BYTES ? 413 : 400;
    return NextResponse.json({ error: validation.error }, { status });
  }

  const buffer = await entry.arrayBuffer();

  try {
    if (validation.fileType === "pdf") {
      const result = await extractFromPdf(buffer);
      return NextResponse.json({
        fileName: entry.name,
        fileType: "pdf",
        pageCount: result.pageCount,
        text: result.text,
        links: result.links,
        truncatedLinkCount: result.truncatedLinkCount,
      });
    }

    const result = await extractFromDocx(buffer);
    return NextResponse.json({
      fileName: entry.name,
      fileType: "docx",
      text: result.text,
      links: result.links,
      truncatedLinkCount: result.truncatedLinkCount,
    });
  } catch (error) {
    if (error instanceof PdfExtractionError || error instanceof DocxExtractionError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    return NextResponse.json({ error: UPLOAD_ERRORS.EXTRACT_FAILED }, { status: 500 });
  }
}
