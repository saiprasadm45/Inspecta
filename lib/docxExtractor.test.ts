import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { DocxExtractionError, extractFromDocx } from "@/lib/extraction";

/** Builds a minimal uncompressed (STORE) ZIP buffer in memory for testing DOCX parsing. */
function buildZip(entries: Array<{ name: string; content: string }>): Uint8Array {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const dataBuf = Buffer.from(entry.content, "utf8");
    const checksum = crc32(dataBuf) >>> 0;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return new Uint8Array(Buffer.concat([...localChunks, centralDir, eocd]));
}

function buildTestDocx(options: {
  paragraphs: string[];
  hyperlinks?: Array<{ id: string; target: string }>;
}): Uint8Array {
  const relsXml = (options.hyperlinks ?? [])
    .map(
      (link) =>
        `<Relationship Id="${link.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${link.target.replace(/&/g, "&amp;")}" TargetMode="External"/>`,
    )
    .join("");

  const bodyXml = options.paragraphs.join("");

  return buildZip([
    {
      name: "[Content_Types].xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/contenttypes">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
    },
    {
      name: "_rels/.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
    },
    {
      name: "word/_rels/document.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${relsXml}
</Relationships>`,
    },
    {
      name: "word/document.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${bodyXml}
  </w:body>
</w:document>`,
    },
  ]);
}

describe("extractFromDocx", () => {
  it("extracts embedded hyperlinks, plain-text URLs, and obfuscated emails with dedup", async () => {
    const docx = buildTestDocx({
      hyperlinks: [
        { id: "rId10", target: "https://realtime-chat.vercel.app/?ref=cv&utm=1" },
        { id: "rId11", target: "https://github.com/alexrivera/realtime-chat/" },
        { id: "rId12", target: "javascript:alert(1)" },
      ],
      paragraphs: [
        `<w:p><w:r><w:t>Alex Rivera — Contact: alex [at] gmail [dot] com</w:t></w:r></w:p>`,
        `<w:p><w:r><w:t>Built with React and WebSockets. </w:t></w:r><w:hyperlink r:id="rId10"><w:r><w:t>Live Demo</w:t></w:r></w:hyperlink></w:p>`,
        `<w:p><w:hyperlink r:id="rId11"><w:r><w:t>GitHub Repo</w:t></w:r></w:hyperlink><w:r><w:t> also at https://github.com/alexrivera/realtime-chat</w:t></w:r></w:p>`,
        `<w:p><w:r><w:t>LinkedIn: linkedin.com/in/alexrivera</w:t></w:r></w:p>`,
        `<w:p><w:hyperlink r:id="rId12"><w:r><w:t>Unsafe</w:t></w:r></w:hyperlink></w:p>`,
      ],
    });

    const result = await extractFromDocx(docx);

    expect(result.truncatedLinkCount).toBe(0);
    expect(result.text).toContain("Alex Rivera");
    expect(result.links).toHaveLength(4);

    const demo = result.links.find((l) => l.url.includes("realtime-chat.vercel.app"));
    expect(demo).toMatchObject({
      url: "https://realtime-chat.vercel.app?ref=cv&utm=1",
      extractedFrom: "annotation",
      needsConfirmation: false,
      anchorText: "Live Demo",
      linkType: "LIVE_DEMO",
    });

    const repo = result.links.find((l) => l.url === "https://github.com/alexrivera/realtime-chat");
    expect(repo).toMatchObject({
      extractedFrom: "annotation",
      needsConfirmation: false,
      anchorText: "GitHub Repo",
      linkType: "GITHUB_REPO",
    });

    const email = result.links.find((l) => l.url === "mailto:alex@gmail.com");
    expect(email).toMatchObject({
      extractedFrom: "regex",
      needsConfirmation: true,
      linkType: "EMAIL",
    });

    const linkedin = result.links.find((l) => l.url === "https://linkedin.com/in/alexrivera");
    expect(linkedin).toMatchObject({
      extractedFrom: "regex",
      needsConfirmation: true,
      linkType: "LINKEDIN",
    });
  });

  it("handles zero-link DOCX and 50-link truncation cleanly", async () => {
    const emptyLinksDocx = buildTestDocx({
      paragraphs: [`<w:p><w:r><w:t>Jane Doe Software Engineer</w:t></w:r></w:p>`],
    });
    const emptyResult = await extractFromDocx(emptyLinksDocx);
    expect(emptyResult.text).toBe("Jane Doe Software Engineer");
    expect(emptyResult.links).toEqual([]);

    const manyParagraphs = Array.from({ length: 60 }, (_, idx) => {
      return `<w:p><w:r><w:t>https://demo-${idx + 1}.vercel.app</w:t></w:r></w:p>`;
    });
    const manyLinksDocx = buildTestDocx({ paragraphs: manyParagraphs });
    const cappedResult = await extractFromDocx(manyLinksDocx);
    expect(cappedResult.links).toHaveLength(50);
    expect(cappedResult.truncatedLinkCount).toBe(10);
  });

  it("rejects empty, renamed PDF, non-DOCX, and corrupted DOCX files politely", async () => {
    await expect(extractFromDocx(new Uint8Array())).rejects.toMatchObject({
      code: "EMPTY_FILE",
    });

    await expect(
      extractFromDocx(new TextEncoder().encode("%PDF-1.4\nfake-renamed-pdf")),
    ).rejects.toMatchObject({
      code: "NOT_A_DOCX",
    });

    await expect(
      extractFromDocx(new TextEncoder().encode("plain text disguised as docx")),
    ).rejects.toMatchObject({
      code: "NOT_A_DOCX",
    });

    await expect(
      extractFromDocx(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0xff, 0xfe])),
    ).rejects.toBeInstanceOf(DocxExtractionError);
  });
});
