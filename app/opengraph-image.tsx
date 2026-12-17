import { ImageResponse } from "next/og";

// docs/07 §1: OG image generated with next/og — logo mark + headline on the brand ink.
export const alt = "Meriverge — Capital, converged.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#07080C", color: "#F4F5F7", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="64" height="64" viewBox="0 0 40 40">
            <path d="M8 32V11l12 12.5" fill="none" stroke="#D7263D" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M20 23.5L32 11v21" fill="none" stroke="#F4F5F7" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M20 3.5l3.4 3.4L20 10.3l-3.4-3.4z" fill="#FF4D5E" />
          </svg>
          <span style={{ fontSize: 44, fontWeight: 700, letterSpacing: "-0.03em" }}>Meriverge</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 120, fontWeight: 700, lineHeight: 0.95, letterSpacing: "-0.045em" }}>Capital,</span>
          <span style={{ fontSize: 120, fontWeight: 700, lineHeight: 0.95, letterSpacing: "-0.045em", color: "#FF4D5E" }}>converged.</span>
          <span style={{ marginTop: 28, fontSize: 30, color: "#AEB5C2" }}>Crypto, forex, metals, energy and real estate in one secure account.</span>
        </div>
      </div>
    ),
    size,
  );
}
