import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0f172a 0%, #312e81 60%, #059669 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 64, fontWeight: 900, letterSpacing: -2 }}>27</div>
        <div
          style={{
            fontSize: 20,
            fontWeight: 800,
            letterSpacing: 3,
            color: "#6ee7b7",
            marginTop: -4,
          }}
        >
          LOCK-IN
        </div>
      </div>
    ),
    { ...size }
  );
}
