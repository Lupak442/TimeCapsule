import { ImageResponse } from "next/og";

export const size = { width: 192, height: 192 };
export const contentType = "image/png";

export default function Icon() {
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
          borderRadius: 42,
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 64, fontWeight: 900, letterSpacing: -2 }}>27</div>
        <div
          style={{
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: 3,
            color: "#a5b4fc",
            marginTop: -4,
          }}
        >
          LOCK
        </div>
      </div>
    ),
    { ...size }
  );
}
