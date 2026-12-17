"use client";

import React, { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { Download, Lock, Smartphone, Square, X } from "lucide-react";
import { useTimeCapsule } from "@/lib/store";
import { CATEGORY_MAP } from "@/data/goalTemplates";
import { getYearDDay } from "@/lib/format";

type WidgetRatio = "1:1" | "9:16";
type WidgetTheme = "dark" | "light" | "indigo";

interface WidgetGeneratorModalProps {
  open: boolean;
  onClose: () => void;
}

export function WidgetGeneratorModal({ open, onClose }: WidgetGeneratorModalProps) {
  const { profile, goals, overallProgress } = useTimeCapsule();
  const [ratio, setRatio] = useState<WidgetRatio>("1:1");
  const [theme, setTheme] = useState<WidgetTheme>("dark");
  const [downloading, setDownloading] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  if (!open) return null;

  const activeGoals = goals.filter((g) => !g.is_dropped).slice(0, ratio === "9:16" ? 5 : 4);
  const dday = getYearDDay(profile.target_year);

  const themeClasses: Record<
    WidgetTheme,
    { bg: string; text: string; muted: string; track: string; bar: string; itemBg: string }
  > = {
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
    indigo: {
      bg: "bg-gradient-to-br from-indigo-950 via-slate-900 to-violet-950",
      text: "text-white",
      muted: "text-indigo-200/75",
      track: "bg-white/15",
      bar: "bg-emerald-400",
      itemBg: "bg-white/10 border-white/15",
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
      link.download = `LOCK-IN-2027-widget-${ratio === "1:1" ? "square" : "wallpaper"}.png`;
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
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              홈 화면 위젯 / 배경화면 저장
            </h2>
            <p className="text-xs text-slate-500">
              사진 위젯이나 잠금화면에 등록할 요약 카드를 PNG로 저장해요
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
              <Smartphone className="h-3.5 w-3.5" /> 9:16 잠금화면
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "dark", label: "다크", swatch: "bg-slate-950" },
                { id: "light", label: "라이트", swatch: "bg-white border border-slate-300" },
                { id: "indigo", label: "오로라", swatch: "bg-indigo-700" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-all cursor-pointer ${
                  theme === opt.id
                    ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${opt.swatch}`} />
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Capture Target */}
        <div className="flex justify-center">
          <div
            ref={cardRef}
            className={`relative overflow-hidden rounded-3xl p-6 shadow-xl border border-slate-200/30 flex flex-col justify-between ${
              t.bg
            } ${t.text} ${
              ratio === "1:1" ? "w-full max-w-[340px] aspect-square" : "w-[270px] aspect-[9/16]"
            }`}
          >
            {/* Header */}
            <div className={ratio === "9:16" ? "pt-8" : ""}>
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-wider uppercase">
                  <Lock className="h-3 w-3" />
                  LOCK-IN {profile.target_year}
                </div>
                <span className={`text-[11px] font-bold ${t.muted}`}>{dday.label}</span>
              </div>

              <div className="mt-3 flex items-end justify-between">
                <div>
                  <p className={`text-[11px] font-medium ${t.muted}`}>
                    {profile.nickname}의 타임캡슐
                  </p>
                  <p className="text-3xl font-black tracking-tight leading-none mt-1">
                    {overallProgress}%
                  </p>
                </div>
                <span className={`text-[11px] font-semibold ${t.muted}`}>
                  완료 {goals.filter((g) => g.is_completed && !g.is_dropped).length}/
                  {goals.filter((g) => !g.is_dropped).length}
                </span>
              </div>

              <div className={`mt-2.5 h-2 w-full overflow-hidden rounded-full ${t.track}`}>
                <div
                  className={`h-full rounded-full ${t.bar}`}
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
            </div>

            {/* Goals */}
            <div className="space-y-2 my-3">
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
                      <span className={`shrink-0 font-bold text-[11px] ${t.muted}`}>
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

            {/* Footer */}
            <div className={`flex items-center justify-between text-[10px] font-medium ${t.muted}`}>
              <span>NO EDIT · JUST PROVE IT</span>
              <span>#{profile.invite_code}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="mt-5 w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white hover:bg-indigo-600 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Download className="h-4 w-4" />
          {downloading ? "PNG 생성 중..." : "PNG 이미지 저장하기"}
        </button>
      </div>
    </div>
  );
}
