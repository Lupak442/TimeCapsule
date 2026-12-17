"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  HelpCircle,
  ImageDown,
  Lock,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  Sparkles,
} from "lucide-react";

type PhoneOS = "ios" | "android";

export default function HelpPage() {
  const [os, setOs] = useState<PhoneOS>("ios");

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <Link
          href="/"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-lg font-black tracking-tight text-slate-900 flex items-center gap-1.5">
            <HelpCircle className="h-5 w-5 text-indigo-600" />
            도움말 & 사용 가이드
          </h1>
          <p className="text-xs text-slate-500">
            핸드폰 앱 설치 방법, 바탕화면 위젯 등록, 핵심 규칙을 한눈에 안내해 드려요
          </p>
        </div>
      </div>

      {/* Section 1: Phone App Install Guide (PWA) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-600">
              <Smartphone className="h-3 w-3" /> 1분 완료
            </span>
            <h2 className="mt-1.5 text-base font-black text-slate-900">
              핸드폰 바탕화면에 앱으로 설치하기
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              앱스토어 없이도 일반 앱처럼 전체 화면 + 전용 아이콘으로 쓸 수 있어요.
            </p>
          </div>
        </div>

        {/* OS Switcher */}
        <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setOs("ios")}
            className={`rounded-xl py-2 text-xs font-extrabold transition-colors cursor-pointer ${
              os === "ios"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            🍎 아이폰 (Safari)
          </button>
          <button
            type="button"
            onClick={() => setOs("android")}
            className={`rounded-xl py-2 text-xs font-extrabold transition-colors cursor-pointer ${
              os === "android"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            🤖 갤럭시 · 안드로이드 (Chrome)
          </button>
        </div>

        {os === "ios" ? (
          <ol className="space-y-2.5">
            <li className="flex items-start gap-3 rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-black text-white">
                1
              </span>
              <div className="text-xs leading-relaxed text-slate-700">
                <p className="font-extrabold text-slate-900">
                  반드시 <span className="text-indigo-600">Safari(사파리)</span> 브라우저로 열어주세요
                </p>
                <p className="mt-0.5 text-slate-500">
                  카카오톡 인앱 브라우저로 열렸다면 우측 하단 <strong>··· → Safari로 열기</strong>를 먼저 눌러주세요.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3 rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-black text-white">
                2
              </span>
              <div className="text-xs leading-relaxed text-slate-700">
                <p className="font-extrabold text-slate-900 flex items-center gap-1">
                  화면 맨 아래 중앙의 <Share className="inline h-3.5 w-3.5 text-indigo-600" />{" "}
                  <span className="text-indigo-600">공유 버튼</span>을 누르세요
                </p>
                <p className="mt-0.5 text-slate-500">
                  네모 상자 위로 화살표가 올라가는 아이콘(□↑)입니다.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3 rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-black text-white">
                3
              </span>
              <div className="text-xs leading-relaxed text-slate-700">
                <p className="font-extrabold text-slate-900 flex items-center gap-1">
                  메뉴를 살짝 아래로 내려 <PlusSquare className="inline h-3.5 w-3.5 text-indigo-600" />{" "}
                  <span className="text-indigo-600">홈 화면에 추가</span> 선택
                </p>
                <p className="mt-0.5 text-slate-500">
                  우측 상단 <strong>추가</strong> 버튼을 누르면 바탕화면에{" "}
                  <strong>LOCK-IN 2027</strong> 앱 아이콘이 생성됩니다!
                </p>
              </div>
            </li>
          </ol>
        ) : (
          <ol className="space-y-2.5">
            <li className="flex items-start gap-3 rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-black text-white">
                1
              </span>
              <div className="text-xs leading-relaxed text-slate-700">
                <p className="font-extrabold text-slate-900">
                  <span className="text-emerald-600">Chrome(크롬)</span> 또는{" "}
                  <span className="text-emerald-600">삼성 인터넷</span>으로 열어주세요
                </p>
                <p className="mt-0.5 text-slate-500">
                  카카오톡 안에서 열렸다면 우측 상단 <strong>⋮ → 다른 브라우저로 열기</strong>를 선택해 주세요.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3 rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-black text-white">
                2
              </span>
              <div className="text-xs leading-relaxed text-slate-700">
                <p className="font-extrabold text-slate-900 flex items-center gap-1">
                  화면 우측 상단 <MoreVertical className="inline h-3.5 w-3.5 text-emerald-600" />{" "}
                  <span className="text-emerald-600">더보기(점 3개)</span> 메뉴 클릭
                </p>
                <p className="mt-0.5 text-slate-500">
                  삼성 인터넷이라면 화면 맨 아래 우측의 <strong>≡ (줄 3개)</strong> 버튼을 누르세요.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3 rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-black text-white">
                3
              </span>
              <div className="text-xs leading-relaxed text-slate-700">
                <p className="font-extrabold text-slate-900">
                  <span className="text-emerald-600">홈 화면에 추가</span> 또는{" "}
                  <span className="text-emerald-600">앱 설치</span> 선택 후 확인!
                </p>
                <p className="mt-0.5 text-slate-500">
                  바탕화면에 <strong>LOCK-IN 2027</strong> 아이콘이 추가되어 바로 실행할 수 있어요.
                </p>
              </div>
            </li>
          </ol>
        )}
      </section>

      {/* Section 2: Home Screen Large Widget Guide */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <ImageDown className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-black text-slate-900">
            바탕화면에 목표 위젯 크게 띄우는 법
          </h2>
        </div>
        <ol className="space-y-2 text-xs text-slate-600 leading-relaxed">
          <li className="rounded-2xl bg-slate-50 px-3.5 py-2.5">
            <strong>1.</strong> 홈(`/`) 상단의 <strong>[위젯 이미지 저장]</strong> 버튼을 눌러{" "}
            <strong>1:1 위젯</strong> 또는 <strong>9:16 폰 배경</strong> PNG를 저장합니다.
          </li>
          <li className="rounded-2xl bg-slate-50 px-3.5 py-2.5">
            <strong>2. 아이폰:</strong> 바탕화면 빈 곳 길게 누르기 → 좌측 상단 <strong>+</strong> →{" "}
            <strong>사진 위젯</strong>(또는 Widgetsmith)을 크게 배치하고 저장한 이미지를 지정하세요.
          </li>
          <li className="rounded-2xl bg-slate-50 px-3.5 py-2.5">
            <strong>3. 갤럭시:</strong> 바탕화면 빈 곳 길게 누르기 → 하단 <strong>위젯</strong> →{" "}
            <strong>갤러리 위젯</strong>을 크게 배치하고 저장한 이미지를 선택하세요.
          </li>
        </ol>
      </section>

      {/* Section 3: Core Rules FAQ */}
      <section className="rounded-3xl bg-slate-900 p-5 text-white shadow-sm space-y-3">
        <h2 className="text-sm font-black flex items-center gap-1.5 text-emerald-300">
          <Sparkles className="h-4 w-4" /> LOCK-IN 2027 핵심 가이드
        </h2>
        <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
          <div className="rounded-2xl bg-white/10 p-3.5">
            <p className="font-extrabold text-white flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-amber-300" /> 24시간 개별 봉인 규칙
            </p>
            <p className="mt-1">
              언제든지 새 목표를 추가할 수 있으며, 각 목표는 봉인 후 <strong>24시간 유예</strong>가 지나면
              제목·목표치 수정과 삭제가 잠깁니다. (공개 범위 전환과 중도 포기 회고 기록만 허용)
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5">
            <p className="font-extrabold text-white flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-indigo-300" /> AI 비서 캐릭터 성장 & 알림
            </p>
            <p className="mt-1">
              홈 화면의 <strong>[비서 변경]</strong>에서 6명의 캐릭터 중 원하는 비서를 고르세요.
              달성률(0% / 30% / 70% / 100%)에 따라 비서의 작업실이 웅장하게 진화하고, 12월 25일 연말 정산에서 전용 피날레가 열립니다!
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
