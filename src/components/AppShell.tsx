"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Camera,
  Grid3X3,
  HelpCircle,
  Home,
  Lock,
  LogIn,
  Plus,
  Target,
  Users,
  Award,
} from "lucide-react";
import { useTimeCapsule } from "@/lib/store";
import { VerifyModal } from "@/components/VerifyModal";

const NAV_ITEMS = [
  { href: "/", label: "홈", icon: Home },
  { href: "/board", label: "만다라트", icon: Grid3X3 },
  { href: "/setup", label: "목표 설정", icon: Target },
  { href: "/friends", label: "놀러가기", icon: Users },
  { href: "/report", label: "연말 정산", icon: Award },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { openVerifyModal, isSupabaseMode, authUser, profile } = useTimeCapsule();

  // Unified 1:1 WPF-twin routes handle their own "27년 목표" shell (no old LOCK-IN 2027 double chrome)
  if (pathname === "/" || pathname.startsWith("/board")) {
    return <>{children}</>;
  }

  if (pathname.startsWith("/help")) {
    return (
      <div className="min-h-screen bg-[#F3F5F9] text-slate-900">
        <main className="mx-auto w-full max-w-2xl px-4 py-6">{children}</main>
      </div>
    );
  }

  const isWideRoute = pathname.startsWith("/report");

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div
          className={`mx-auto flex h-14 items-center justify-between px-4 ${
            isWideRoute ? "max-w-md md:max-w-4xl" : "max-w-md md:max-w-2xl"
          }`}
        >
          <Link href="/" className="flex items-center gap-2 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm group-hover:bg-indigo-600 transition-colors">
              <Lock className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <span className="font-extrabold tracking-tight text-sm text-slate-900">
                LOCK-IN <span className="text-indigo-600">2027</span>
              </span>
              <div className="flex items-center gap-1 text-[10px] text-slate-500">
                <span>타임캡슐</span>
                <span>·</span>
                <span className={isSupabaseMode ? "text-emerald-600 font-medium" : "text-amber-600 font-medium"}>
                  {isSupabaseMode ? "Supabase 연동" : "로컬 데모"}
                </span>
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => openVerifyModal()}
              className="ml-2 flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
              인증하기
            </button>

            <Link
              href="/help"
              title="도움말 & 앱 설치 가이드"
              className={`ml-1 flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                pathname.startsWith("/help")
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>도움말</span>
            </Link>

            <Link
              href="/profile"
              className="ml-1 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.nickname}
                  className="h-5 w-5 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] font-black text-white">
                  {profile.nickname.slice(0, 1)}
                </span>
              )}
              <span>{profile.nickname}</span>
            </Link>
          </nav>

          {/* Mobile Help & Profile Shortcut */}
          <div className="flex md:hidden items-center gap-1.5">
            <Link
              href="/help"
              aria-label="도움말"
              className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                pathname.startsWith("/help")
                  ? "border-indigo-500 bg-indigo-50 text-indigo-600"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              <HelpCircle className="h-4 w-4" />
            </Link>
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white pl-1 pr-2.5 py-1 text-[11px] font-bold text-slate-800"
            >
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.nickname}
                  className="h-5 w-5 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] font-black text-white">
                  {profile.nickname.slice(0, 1)}
                </span>
              )}
              <span>{profile.nickname}</span>
            </Link>
            {!authUser && (
              <Link
                href="/login"
                className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                <LogIn className="h-3 w-3" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 w-full mx-auto px-4 pt-5 pb-28 md:pb-12 print-full-width ${
          isWideRoute ? "max-w-md md:max-w-4xl" : "max-w-md md:max-w-2xl"
        }`}
      >
        {children}
      </main>

      {/* Floating Action Button (Mobile & Tablet) */}
      <button
        type="button"
        onClick={() => openVerifyModal()}
        aria-label="인증샷 업로드"
        className="no-print fixed bottom-20 right-4 md:bottom-8 md:right-8 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-700 active:scale-95 transition-all cursor-pointer"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Bottom Tab Bar (Mobile) */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-md grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                  active ? "text-indigo-600" : "text-slate-400 hover:text-slate-700"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Global Verification Upload Modal */}
      <VerifyModal />
    </div>
  );
}
