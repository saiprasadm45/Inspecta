import { ImageResponse } from "next/og";
import { OG_COLORS, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/siteConfig";

export const alt = SITE_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          backgroundColor: OG_COLORS.background,
          color: OG_COLORS.foreground,
          border: `1px solid ${OG_COLORS.border}`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            fontSize: "24px",
            color: OG_COLORS.accent,
          }}
        >
          <span>Inspecta</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "920px" }}>
          <div style={{ fontSize: "56px", fontWeight: 600, lineHeight: 1.15 }}>
            Your resume makes claims. This checks the proof.
          </div>
          <div style={{ fontSize: "26px", color: OG_COLORS.muted, lineHeight: 1.4 }}>
            {SITE_DESCRIPTION}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            fontSize: "20px",
            color: OG_COLORS.accent,
          }}
        >
          <span>No login</span>
          <span>No sign-up</span>
          <span>Nothing saved</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
