import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/extract/route";
import { MAX_FILE_SIZE_BYTES } from "@/lib/constants";

function makeMinimalPdfBytes(line: string): Uint8Array {
  const stream = `BT /F1 12 Tf 72 720 Td (${line}) Tj ET`;
  const objects = [
    "",
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = Buffer.byteLength(pdf, "latin1");
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

describe("POST /api/extract", () => {
  it("extracts links and text from a valid PDF upload", async () => {
    const pdfBytes = makeMinimalPdfBytes("Repo: https://github.com/alice/inspecta");
    const form = new FormData();
    form.append("file", new File([Buffer.from(pdfBytes)], "resume.pdf", { type: "application/pdf" }));

    const response = await POST(new Request("http://localhost/api/extract", { method: "POST", body: form }));
    expect(response.status).toBe(200);

    const json = (await response.json()) as {
      fileName: string;
      fileType: string;
      links: Array<{ url: string }>;
    };
    expect(json.fileName).toBe("resume.pdf");
    expect(json.fileType).toBe("pdf");
    expect(json.links.map((l) => l.url)).toContain("https://github.com/alice/inspecta");
  });

  it("rejects missing, oversized, and spoofed files with friendly status codes", async () => {
    const emptyForm = new FormData();
    const missingRes = await POST(
      new Request("http://localhost/api/extract", { method: "POST", body: emptyForm }),
    );
    expect(missingRes.status).toBe(400);

    const bigBuffer = new Uint8Array(MAX_FILE_SIZE_BYTES + 10);
    const bigForm = new FormData();
    bigForm.append("file", new File([bigBuffer], "big.pdf", { type: "application/pdf" }));
    const bigRes = await POST(
      new Request("http://localhost/api/extract", { method: "POST", body: bigForm }),
    );
    expect(bigRes.status).toBe(413);

    const spoofForm = new FormData();
    spoofForm.append(
      "file",
      new File([new TextEncoder().encode("%PDF-1.4\nnot-a-docx")], "fake.docx", {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
    );
    const spoofRes = await POST(
      new Request("http://localhost/api/extract", { method: "POST", body: spoofForm }),
    );
    expect(spoofRes.status).toBe(422);
  });
});
