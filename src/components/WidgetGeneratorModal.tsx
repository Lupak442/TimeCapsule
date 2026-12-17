"use client";

import React, { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { Download, Lock, Monitor, Smartphone, Square, X } from "lucide-react";
import { useTimeCapsule } from "@/lib/store";
import { CATEGORY_MAP } from "@/data/goalTemplates";
import { getAssistant, getEvolutionStage } from "@/data/assistants";
import { getYearDDay } from "@/lib/format";

type WidgetRatio = "1:1" | "9:16" | "16:9";
type WidgetTheme = "assistant" | "dark" | "light";

interface WidgetGeneratorModalProps {
  open: boolean;
  onClose: () => void;
}

export function WidgetGeneratorModal({ open, onClose }: WidgetGeneratorModalProps) {
  const { profile, goals, overallProgress } = useTimeCapsule();
  const [ratio, setRatio] = useState<WidgetRatio>("1:1");
  const [theme, setTheme] = useState<WidgetTheme>("assistant");
  const [downloading, setDownloading] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  if (!open) return null;

  const assistant = getAssistant(profile.assistant_id);
  const stage = getEvolutionStage(assistant, overallProgress);
  const activeGoals = goals
    .filter((g) => !g.is_dropped)
    .slice(0, ratio === "9:16" ? 5 : 4);
  const dday = getYearDDay(profile.target_year);

  const themeClasses: Record<
    WidgetTheme,
    { bg: string; text: string; muted: string; track: string; bar: string; itemBg: string }
  > = {
    assistant: {
      bg: `bg-gradient-to-br ${assistant.heroGradientClass}`,
      text: "text-white",
      muted: "text-slate-300",
      track: "bg-white/15",
      bar: `bg-gradient-to-r ${assistant.barGradientClass}`,
      itemBg: "bg-white/10 border-white/15",
    },
    dark: {
      bg: "bg-slate-950",
      text: "text-white",
      muted: "text-slate-400",
      track: "bg-slate-800",
      bar: "bg-indigo-400",
      itemBg: "bg-white/5 border-white/10",
    },
    light: {
      bg: "bg-white",
      text: "text-slate-900",
      muted: "text-slate-500",
      track: "bg-slate-200",
      bar: "bg-slate-900",
      itemBg: "bg-slate-50 border-slate-200",
    },
  };

  const t = themeClasses[theme];

  const handleDownload = async () => {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 3,
        cacheBust: true,
      });
      const link = document.createElement("a");
      const suffix =
        ratio === "1:1" ? "widget-square" : ratio === "9:16" ? "lockscreen" : "pc-desktop";
      link.download = `LOCK-IN-2027-${suffix}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              바탕화면 위젯 / 배경화면 저장
            </h2>
            <p className="text-xs text-slate-500">
              폰 사진 위젯·잠금화면 또는 PC 바탕화면에 내 목표를 크게 띄워두세요
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setRatio("1:1")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                ratio === "1:1" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
              }`}
            >
              <Square className="h-3.5 w-3.5" /> 1:1 위젯
            </button>
            <button
              type="button"
              onClick={() => setRatio("9:16")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                ratio === "9:16" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> 9:16 폰 배경
            </button>
            <button
              type="button"
              onClick={() => setRatio("16:9")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                ratio === "16:9" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" /> 16:9 PC
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "assistant", label: `${assistant.name} 테마` },
                { id: "dark", label: "다크" },
                { id: "light", label: "라이트" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-all cursor-pointer ${
                  theme === opt.id
                    ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Capture Target */}
        <div className="flex justify-center">
          <div
            ref={cardRef}
            className={`relative overflow-hidden rounded-3xl p-5 shadow-xl border border-slate-200/30 flex ${
              ratio === "16:9"
                ? "w-full aspect-video flex-row gap-5 items-center"
                : ratio === "1:1"
                ? "w-full max-w-[340px] aspect-square flex-col justify-between"
                : "w-[265px] aspect-[9/16] flex-col justify-between"
            } ${t.bg} ${t.text}`}
          >
            {/* Header / Assistant Block */}
            <div
              className={
                ratio === "16:9"
                  ? "w-2/5 flex flex-col justify-between h-full py-1"
                  : ratio === "9:16"
                  ? "pt-6"
                  : ""
              }
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center gap-1 text-[10px] font-black tracking-wider uppercase">
                    <Lock className="h-3 w-3" />
                    LOCK-IN {profile.target_year}
                  </div>
                  <span className={`text-[10px] font-bold ${t.muted}`}>{dday.label}</span>
                </div>

                <div className="mt-3 flex items-center gap-2.5">
                  <img
                    src={assistant.avatarPath}
                    alt={assistant.name}
                    className="h-11 w-11 rounded-2xl object-cover ring-2 ring-white/25 shrink-0"
                  />
                  <div>
                    <p className={`text-[10px] font-bold ${t.muted}`}>
                      {profile.nickname} · {stage.label}
                    </p>
                    <p className="text-3xl font-black tracking-tight leading-none mt-0.5">
                      {overallProgress}%
                    </p>
                  </div>
                </div>

                <div className={`mt-2.5 h-2 w-full overflow-hidden rounded-full ${t.track}`}>
                  <div
                    className={`h-full rounded-full ${t.bar}`}
                    style={{ width: `${overallProgress}%` }}
                  />
                </div>
              </div>

              {ratio === "16:9" && (
                <p className={`text-[10px] font-semibold ${t.muted}`}>
                  {assistant.finaleEmoji} {stage.workshopTitle}
                </p>
              )}
            </div>

            {/* Goals List */}
            <div
              className={
                ratio === "16:9"
                  ? "w-3/5 space-y-2"
                  : "space-y-2 my-2"
              }
            >
              {activeGoals.map((goal) => {
                const cat = CATEGORY_MAP[goal.category];
                const pct = Math.min(
                  100,
                  Math.round((goal.current_count / Math.max(1, goal.target_count)) * 100)
                );
                return (
                  <div
                    key={goal.id}
                    className={`rounded-xl border px-3 py-2 ${t.itemBg}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold truncate">
                        {cat.emoji} {goal.title}
                      </span>
                      <span className={`shrink-0 font-bold text-[10px] ${t.muted}`}>
                        {goal.current_count}/{goal.target_count}
                      </span>
                    </div>
                    <div className={`mt-1.5 h-1 w-full overflow-hidden rounded-full ${t.track}`}>
                      <div
                        className={`h-full rounded-full ${t.bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {ratio !== "16:9" && (
              <div className={`flex items-center justify-between text-[10px] font-medium ${t.muted}`}>
                <span>{assistant.finaleEmoji} {stage.workshopTitle}</span>
                <span>#{profile.invite_code}</span>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white hover:bg-indigo-600 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Download className="h-4 w-4" />
          {downloading ? "PNG 생성 중..." : "고화질 PNG 저장하기"}
        </button>

        {/* Quick Home Screen Widget Setup Guide */}
        <div className="mt-3 rounded-2xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 space-y-1">
          <p className="font-extrabold text-slate-800">📱 바탕화면 사진 위젯 10초 등록법</p>
          <p>
            • <strong>iPhone:</strong> 홈 화면 길게 누르기 → <code>+</code> → <strong>사진 위젯</strong> 크게 추가 → 저장한 1:1 이미지 선택
          </p>
          <p>
            • <strong>갤럭시:</strong> 홈 화면 길게 누르기 → 위젯 → <strong>갤러리 위젯</strong> 크게 배치 → 저장한 이미지 선택
          </p>
        </div>
      </div>
    </div>
  );
}
