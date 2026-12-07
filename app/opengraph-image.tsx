import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { BRAND_BLACK, BRAND_PINK } from "@/lib/site";

export const alt = "FlowNex Solutions: digital systems that flow";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const svg = await readFile(join(process.cwd(), "app", "icon.svg"));
  const logo = `data:image/svg+xml;base64,${svg.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: BRAND_BLACK,
          padding: "72px 80px",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} width={72} height={72} alt="" />
          <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: 6 }}>FLOWNEX SOLUTIONS</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1, maxWidth: 980 }}>
            Business systems that actually flow.
          </div>
          <div style={{ fontSize: 30, color: "rgba(255,255,255,0.65)", maxWidth: 940, lineHeight: 1.4 }}>
            Workflow automation, connected tools, reporting and AI, built around how your business really works.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ width: 160, height: 6, background: BRAND_PINK, borderRadius: 3 }} />
          <div style={{ fontSize: 26, color: "rgba(255,255,255,0.55)", letterSpacing: 2 }}>flownex-solutions.com</div>
        </div>
      </div>
    ),
    size,
  );
}
