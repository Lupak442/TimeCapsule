import type { Metadata, Viewport } from "next";
import "./globals.css";
import { TimeCapsuleProvider } from "@/lib/store";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "LOCK-IN 2027 — 신년 목표 타임캡슐 & 연말 정산",
  description:
    "24시간 유예 후 1년간 봉인되는 신년 목표 타임캡슐, 시각적 인증, 친구 놀러가기, 홈 화면 위젯 카드 & 연말 결산 포트폴리오",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased">
        <TimeCapsuleProvider>
          <AppShell>{children}</AppShell>
        </TimeCapsuleProvider>
      </body>
    </html>
  );
}
