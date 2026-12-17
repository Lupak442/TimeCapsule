"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  CalendarPlus,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Flag,
  Flame,
  Lock,
  Play,
  Printer,
  Share2,
  Sparkles,
  Unlock,
  X,
  Zap,
} from "lucide-react";
import { useTimeCapsule } from "@/lib/store";
import { CATEGORY_MAP, GOAL_CATEGORIES } from "@/data/goalTemplates";
import { getAssistant } from "@/data/assistants";
import { formatKoreanDate, getReportDDay } from "@/lib/format";
import { uploadVerificationImage } from "@/lib/supabase";

const TOTAL_SLIDES = 7;

function CountUpNumber({ target, duration = 900 }: { target: number; duration?: number }) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const animate = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(eased * target));
      if (t < 1) {
        rafId = requestAnimationFrame(animate);
      }
    };
    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return <>{value}</>;
}

export default function ReportPage() {
  const {
    profile,
    goals,
    verifications,
    overallProgress,
    previewReportUnlocked,
    setPreviewReportUnlocked,
    carryOverGoal,
    updateYearPhotos,
  } = useTimeCapsule();

  const [viewMode, setViewMode] = useState<"slides" | "print">("slides");
  const [slideIndex, setSlideIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [downloadingStory, setDownloadingStory] = useState(false);
  const [uploadingPhotoType, setUploadingPhotoType] = useState<"start" | "end" | null>(null);
  const storyCardRef = useRef<HTMLDivElement>(null);
  const startPhotoRef = useRef<HTMLInputElement>(null);
  const endPhotoRef = useRef<HTMLInputElement>(null);

  const handleYearPhotoChange = async (
    type: "start" | "end",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhotoType(type);
    try {
      const res = await uploadVerificationImage(file, profile.id);
      if (type === "start") {
        updateYearPhotos({ start_photo_url: res.url });
      } else {
        updateYearPhotos({ end_photo_url: res.url });
      }
    } finally {
      setUploadingPhotoType(null);
    }
  };

  const reportDDay = getReportDDay(profile.target_year);
  const isUnlocked = reportDDay.isNaturallyUnlocked || previewReportUnlocked;
  const assistant = getAssistant(profile.assistant_id);

  const analytics = useMemo(() => {
    const activeGoals = goals.filter((g) => !g.is_dropped);
    const completedGoals = activeGoals.filter((g) => g.is_completed);
    const droppedGoals = goals.filter((g) => g.is_dropped);
    const unfinishedGoals = goals.filter((g) => g.is_dropped || !g.is_completed);

    // Execution grade & percentile copy
    let grade = "B+";
    let topPercentile = 35;
    if (overallProgress >= 80) {
      grade = "S";
      topPercentile = 5;
    } else if (overallProgress >= 50) {
      grade = "A+";
      topPercentile = 15;
    } else if (overallProgress >= 25) {
      grade = "A";
      topPercentile = 25;
    }

    // Fastest completed goal
    let fastestGoal: { title: string; days: number; category: (typeof goals)[number]["category"] } | null =
      null;
    for (const g of completedGoals) {
      if (g.completed_at) {
        const diffMs =
          new Date(g.completed_at).getTime() - new Date(g.created_at).getTime();
        const days = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
        if (!fastestGoal || days < fastestGoal.days) {
          fastestGoal = { title: g.title, days, category: g.category };
        }
      }
    }

    // Most verified goal + representative photo
    let mostVerifiedGoal: {
      title: string;
      count: number;
      unit: string;
      photoUrl?: string;
      memo?: string;
    } | null = null;
    for (const g of goals) {
      const gVers = verifications.filter((v) => v.goal_id === g.id);
      if (gVers.length > 0 && (!mostVerifiedGoal || gVers.length > mostVerifiedGoal.count)) {
        mostVerifiedGoal = {
          title: g.title,
          count: gVers.length,
          unit: g.unit,
          photoUrl: gVers[0]?.image_url,
          memo: gVers[0]?.memo,
        };
      }
    }

    const categoryStats = GOAL_CATEGORIES.map((cat) => {
      const catGoals = activeGoals.filter((g) => g.category === cat.id);
      if (catGoals.length === 0) return null;
      const pct = Math.round(
        (catGoals.reduce(
          (acc, g) => acc + Math.min(1, g.current_count / Math.max(1, g.target_count)),
          0
        ) /
          catGoals.length) *
          100
      );
      return { cat, count: catGoals.length, pct };
    }).filter(Boolean) as {
      cat: (typeof GOAL_CATEGORIES)[number];
      count: number;
      pct: number;
    }[];

    return {
      activeGoals,
      completedGoals,
      droppedGoals,
      unfinishedGoals,
      grade,
      topPercentile,
      fastestGoal,
      mostVerifiedGoal,
      categoryStats,
    };
  }, [goals, verifications, overallProgress]);

  const goSlide = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, next));
      if (clamped === slideIndex) return;
      setSlideDir(clamped > slideIndex ? 1 : -1);
      setSlideIndex(clamped);
    },
    [slideIndex]
  );

  // Keyboard navigation (ArrowLeft / ArrowRight)
  useEffect(() => {
    if (!isUnlocked || viewMode !== "slides") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") goSlide(slideIndex + 1);
      if (e.key === "ArrowLeft") goSlide(slideIndex - 1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isUnlocked, viewMode, slideIndex, goSlide]);

  const handleDownloadStory = async () => {
    if (!storyCardRef.current) return;
    setDownloadingStory(true);
    try {
      const dataUrl = await toPng(storyCardRef.current, {
        pixelRatio: 3,
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `LOCK-IN-${profile.target_year}-Wrapped-Story.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloadingStory(false);
    }
  };

  const slideBgGradients = [
    assistant.heroGradientClass, // 0 Cover (Assistant theme)
    "from-slate-950 via-slate-900 to-slate-950", // 1 Summary
    "from-slate-950 via-slate-900 to-slate-950", // 2 Best Habit
    "from-slate-950 via-slate-900 to-slate-950", // 3 Fastest Win
    "from-slate-950 via-slate-900 to-slate-950", // 4 Photo Mosaic
    "from-slate-950 via-slate-900 to-slate-950", // 5 Carry-Over
    assistant.heroGradientClass, // 6 Final Card (Assistant Finale theme)
  ];

  const slideVariants = {
    enter: (dir: number) => ({ opacity: 0, x: dir > 0 ? 48 : -48 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => ({ opacity: 0, x: dir > 0 ? -48 : 48 }),
  };

  return (
    <div className="space-y-5">
      {/* Top Bar (Hidden on Print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-black text-slate-900">
            {profile.target_year} 연말 결산 브리핑
          </h1>
          <p className="text-xs text-slate-500">
            1년의 기록을 한 장씩 넘겨보는 스토리 브리핑 & A4 인쇄 리포트
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!reportDDay.isNaturallyUnlocked && (
            <button
              type="button"
              onClick={() => setPreviewReportUnlocked(!previewReportUnlocked)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                previewReportUnlocked
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
              }`}
            >
              {previewReportUnlocked ? (
                <>
                  <Lock className="h-3.5 w-3.5" /> 잠금 화면
                </>
              ) : (
                <>
                  <Unlock className="h-3.5 w-3.5" /> 미리보기 봉인 해제
                </>
              )}
            </button>
          )}

          {isUnlocked && (
            <div className="inline-flex rounded-xl bg-slate-200/80 p-1">
              <button
                type="button"
                onClick={() => setViewMode("slides")}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === "slides"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Play className="h-3 w-3" /> 브리핑 슬라이드
              </button>
              <button
                type="button"
                onClick={() => setViewMode("print")}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === "print"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FileText className="h-3 w-3" /> A4 전체 리포트
              </button>
            </div>
          )}
        </div>
      </div>

      {/* LOCKED STATE (Before Dec 25) */}
      {!isUnlocked ? (
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-900 min-h-[460px] flex items-center justify-center p-6 text-center text-white">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.35),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.25),transparent_55%)]" />
          <div className="relative z-10 max-w-sm space-y-4">
            <motion.div
              animate={{ y: [0, -6, 0] }}
              transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
              className="mx-auto h-28 w-28 overflow-hidden rounded-3xl ring-2 ring-indigo-400/40 shadow-2xl"
            >
              <img
                src="/assets/capsule-hero.jpg"
                alt="2027 타임캡슐"
                className="h-full w-full object-cover"
              />
            </motion.div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-black tracking-wide text-emerald-300">
              12월 25일 봉인 해제 · D-{reportDDay.daysUntilUnlock}
            </span>
            <h2 className="text-2xl font-black tracking-tight">
              {profile.target_year} 타임캡슐이<br />숙성 중입니다
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              12월 25일이 되면 1년간의 달성률, 최다 인증 사진, 최단 달성 기록이
              풀스크린 스토리 브리핑으로 열립니다.
            </p>
            <button
              type="button"
              onClick={() => {
                setPreviewReportUnlocked(true);
                setSlideIndex(0);
                setViewMode("slides");
              }}
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3.5 text-xs font-extrabold text-slate-900 shadow-lg hover:bg-indigo-50 transition-colors cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-indigo-600" />
              지금 미리보기 봉인 해제하기 (테스트용)
            </button>
          </div>
        </div>
      ) : viewMode === "slides" ? (
        /* ===================================================================
           SPOTIFY WRAPPED + PPT BRIEFING SLIDESHOW (7 SLIDES)
           =================================================================== */
        <section
          className={`no-print relative overflow-hidden rounded-3xl bg-gradient-to-br ${slideBgGradients[slideIndex]} text-white shadow-2xl min-h-[580px] sm:min-h-[620px] flex flex-col justify-between p-5 sm:p-7 select-none transition-colors duration-500`}
        >
          {/* Cinematic Assistant Theme Backdrops (No cheesy emojis!) */}
          {/* Subtle character color ambient glow across all slides */}
          <div
            className="pointer-events-none absolute inset-0 opacity-35 transition-all duration-700"
            style={{
              background: `radial-gradient(circle at 80% 20%, ${assistant.primaryHex}66, transparent 55%), radial-gradient(circle at 15% 85%, ${assistant.primaryHex}44, transparent 50%)`,
            }}
          />

          {/* Cover Slide: Humble Lv.1 Starting Workshop Backdrop */}
          {slideIndex === 0 && (
            <>
              <img
                src={`/assets/scene-${assistant.id}-1.jpg`}
                alt={`${assistant.name} 시작 장면`}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/65 to-slate-950/75" />
            </>
          )}

          {/* Ending Slide: Grand Lv.4 Finale Artwork Backdrop */}
          {slideIndex === 6 && (
            <>
              <img
                src={`/assets/scene-${assistant.id}-4.jpg`}
                alt={assistant.finaleTitle}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-75"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-slate-950/65" />
            </>
          )}

          {/* Top Story Progress Segments */}
          <div className="relative z-20 space-y-3">
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`슬라이드 ${idx + 1}`}
                  onClick={() => goSlide(idx)}
                  className="h-1.5 rounded-full bg-white/20 overflow-hidden cursor-pointer"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      idx < slideIndex
                        ? "w-full bg-white"
                        : idx === slideIndex
                        ? "w-full bg-emerald-400"
                        : "w-0"
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
              <span className="font-mono tracking-widest uppercase">
                LOCK-IN {profile.target_year} · BRIEFING {slideIndex + 1}/{TOTAL_SLIDES}
              </span>
              <span className="text-slate-400 hidden sm:inline">
                키보드 ← / → 또는 버튼으로 넘기기
              </span>
            </div>
          </div>

          {/* Left / Right Invisible Tap Zones (Desktop & Mobile) */}
          <button
            type="button"
            aria-label="이전 슬라이드"
            onClick={() => goSlide(slideIndex - 1)}
            disabled={slideIndex === 0}
            className="absolute left-0 top-16 bottom-20 w-1/5 z-10 cursor-pointer disabled:cursor-default"
          />
          <button
            type="button"
            aria-label="다음 슬라이드"
            onClick={() => goSlide(slideIndex + 1)}
            disabled={slideIndex === TOTAL_SLIDES - 1}
            className="absolute right-0 top-16 bottom-20 w-1/5 z-10 cursor-pointer disabled:cursor-default"
          />

          {/* Animated Slide Body */}
          <div className="relative z-20 flex-1 flex items-center justify-center py-6">
            <AnimatePresence mode="wait" custom={slideDir}>
              {/* SLIDE 1: Opening Cover (Left: Start-of-Year Me Polaroid, Right: Opening Copy) */}
              {slideIndex === 0 && (
                <motion.div
                  key="slide-0"
                  custom={slideDir}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.32 }}
                  className="w-full max-w-2xl grid grid-cols-1 md:grid-cols-2 items-center gap-6 px-2"
                >
                  {/* Left: Polaroid Frame — 시작할 때의 나 */}
                  <motion.div
                    initial={{ rotate: -5, scale: 0.9, opacity: 0 }}
                    animate={{ rotate: -2.5, scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 200, damping: 18 }}
                    className="mx-auto w-56 sm:w-64 rounded-2xl bg-white p-3 pb-4 text-slate-900 shadow-2xl"
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-slate-100">
                      {profile.start_photo_url ? (
                        <img
                          src={profile.start_photo_url}
                          alt="시작할 때의 나"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center p-4 text-center text-slate-400">
                          <Camera className="h-9 w-9 mb-2 text-slate-300" />
                          <p className="text-xs font-bold text-slate-600">
                            시작할 때의 나
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            연초의 내 모습을 담아두세요
                          </p>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => startPhotoRef.current?.click()}
                        disabled={uploadingPhotoType === "start"}
                        className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-slate-900/85 px-2.5 py-1.5 text-[10px] font-extrabold text-white backdrop-blur-xs hover:bg-indigo-600 cursor-pointer"
                      >
                        <Camera className="h-3 w-3" />
                        {uploadingPhotoType === "start"
                          ? "저장 중..."
                          : profile.start_photo_url
                          ? "변경"
                          : "사진 찍기"}
                      </button>
                      <input
                        ref={startPhotoRef}
                        type="file"
                        accept="image/*"
                        capture="user"
                        className="hidden"
                        onChange={(e) => handleYearPhotoChange("start", e)}
                      />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between px-1">
                      <span className="font-mono text-[10px] font-bold text-slate-400">
                        {profile.target_year}.01
                      </span>
                      <span className="text-xs font-black text-slate-800">
                        시작할 때의 {profile.nickname}
                      </span>
                    </div>
                  </motion.div>

                  {/* Right: Opening Title */}
                  <div className="text-center md:text-left space-y-4">
                    <p className="font-mono text-xs font-bold tracking-[0.25em] text-indigo-300 uppercase">
                      ANNUAL TIME CAPSULE UNSEALED
                    </p>
                    <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                      {profile.target_year}년,<br />
                      당신이 봉인했던 약속을<br />
                      열어봅니다
                    </h2>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      <strong className="text-white">{profile.nickname}</strong>님이 연초에 남겼던
                      다짐과 1년의 기록 브리핑이 지금 시작됩니다.
                    </p>
                  </div>
                </motion.div>
              )}

              {/* SLIDE 2: Summary Count-Up */}
              {slideIndex === 1 && (
                <motion.div
                  key="slide-1"
                  custom={slideDir}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.32 }}
                  className="text-center max-w-md space-y-5 w-full"
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-3.5 py-1 text-xs font-extrabold text-emerald-300">
                    <Award className="h-4 w-4" /> 실행력 등급 {analytics.grade} · 상위{" "}
                    {analytics.topPercentile}%
                  </span>

                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-7xl sm:text-8xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-white via-indigo-200 to-emerald-300">
                      <CountUpNumber target={overallProgress} />
                    </span>
                    <span className="text-3xl font-black text-emerald-400">%</span>
                  </div>

                  <p className="text-lg sm:text-xl font-extrabold leading-snug">
                    총 <span className="text-indigo-300">{analytics.activeGoals.length}개</span>의 목표 중{" "}
                    <span className="text-emerald-300">{analytics.completedGoals.length}개</span>를 완주했어요!
                  </p>

                  <div className="grid grid-cols-3 gap-2.5 pt-2">
                    <div className="rounded-2xl bg-white/10 p-3">
                      <p className="text-[11px] text-slate-300">총 인증샷</p>
                      <p className="mt-1 text-xl font-black">{verifications.length}장</p>
                    </div>
                    <div className="rounded-2xl bg-white/10 p-3">
                      <p className="text-[11px] text-slate-300">참여 분야</p>
                      <p className="mt-1 text-xl font-black">
                        {analytics.categoryStats.length}개
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/10 p-3">
                      <p className="text-[11px] text-slate-300">완수율</p>
                      <p className="mt-1 text-xl font-black text-emerald-300">
                        {overallProgress}%
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* SLIDE 3: Best Habit (Most Verified) */}
              {slideIndex === 2 && (
                <motion.div
                  key="slide-2"
                  custom={slideDir}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.32 }}
                  className="text-center max-w-md w-full space-y-4"
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 border border-orange-400/30 px-3.5 py-1 text-xs font-extrabold text-orange-300">
                    <Flame className="h-4 w-4" /> 가장 뜨거웠던 순간 · 최다 인증
                  </span>

                  {analytics.mostVerifiedGoal ? (
                    <>
                      <h2 className="text-2xl sm:text-3xl font-black leading-tight">
                        {analytics.mostVerifiedGoal.title}
                      </h2>
                      <p className="text-sm text-orange-200 font-bold">
                        무려 {analytics.mostVerifiedGoal.count}번의 인증샷을 남기며 꾸준히 증명했어요!
                      </p>

                      {analytics.mostVerifiedGoal.photoUrl && (
                        <motion.div
                          initial={{ scale: 0.92, rotate: -2 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: "spring", stiffness: 200, damping: 18 }}
                          className="mx-auto max-w-xs overflow-hidden rounded-3xl border-2 border-white/20 bg-white/10 p-2 shadow-2xl"
                        >
                          <img
                            src={analytics.mostVerifiedGoal.photoUrl}
                            alt="대표 인증샷"
                            className="aspect-[4/3] w-full rounded-2xl object-cover"
                          />
                          {analytics.mostVerifiedGoal.memo && (
                            <p className="mt-2 px-2 pb-1 text-xs font-semibold text-slate-200">
                              &ldquo;{analytics.mostVerifiedGoal.memo}&rdquo;
                            </p>
                          )}
                        </motion.div>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-slate-300 py-10">
                      아직 인증 사진이 업로드되지 않았어요. 첫 인증샷을 남겨보세요!
                    </p>
                  )}
                </motion.div>
              )}

              {/* SLIDE 4: Fastest Win */}
              {slideIndex === 3 && (
                <motion.div
                  key="slide-3"
                  custom={slideDir}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.32 }}
                  className="text-center max-w-md w-full space-y-5"
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-3.5 py-1 text-xs font-extrabold text-emerald-300">
                    <Zap className="h-4 w-4" /> 가장 빠른 성취 · 최단기 달성
                  </span>

                  {analytics.fastestGoal ? (
                    <>
                      <motion.div
                        initial={{ scale: 2.2, rotate: -18, opacity: 0 }}
                        animate={{ scale: 1, rotate: -8, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 300, damping: 18 }}
                        className="mx-auto flex h-32 w-32 flex-col items-center justify-center rounded-full border-4 border-emerald-400 bg-emerald-500/15 text-emerald-300 shadow-2xl"
                      >
                        <CheckCircle2 className="h-9 w-9" />
                        <span className="mt-1 text-lg font-black">
                          D+{analytics.fastestGoal.days}일
                        </span>
                      </motion.div>

                      <h2 className="text-2xl sm:text-3xl font-black leading-tight">
                        {CATEGORY_MAP[analytics.fastestGoal.category].emoji}{" "}
                        {analytics.fastestGoal.title}
                      </h2>
                      <p className="text-sm text-slate-300">
                        서약 후 단 <strong className="text-emerald-300">{analytics.fastestGoal.days}일</strong> 만에
                        첫 완료 도장을 받아냈어요!
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-slate-300 py-10">
                      아직 100% 완료된 목표가 없어요. 남은 기간 첫 완료 도장에 도전해 보세요!
                    </p>
                  )}
                </motion.div>
              )}

              {/* SLIDE 5: 1-Year Photo Mosaic Collage */}
              {slideIndex === 4 && (
                <motion.div
                  key="slide-4"
                  custom={slideDir}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.32 }}
                  className="w-full max-w-2xl space-y-4 text-center"
                >
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/20 border border-violet-400/30 px-3 py-1 text-xs font-extrabold text-violet-200">
                      <Camera className="h-3.5 w-3.5" /> 1년의 타임라인 콜라주
                    </span>
                    <h2 className="mt-2 text-xl sm:text-2xl font-black">
                      사진으로 채운 {profile.target_year}년의 순간들 ({verifications.length}장)
                    </h2>
                  </div>

                  {verifications.length === 0 ? (
                    <p className="text-xs text-slate-400 py-12">
                      아직 업로드된 인증 사진이 없습니다.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto px-1">
                      {verifications.map((ver, idx) => (
                        <motion.div
                          key={ver.id}
                          initial={{ opacity: 0, scale: 0.85, rotate: idx % 2 === 0 ? -2 : 2 }}
                          animate={{ opacity: 1, scale: 1, rotate: idx % 2 === 0 ? -1 : 1 }}
                          transition={{ delay: Math.min(idx * 0.06, 0.35) }}
                          className="rounded-2xl bg-white p-1.5 text-slate-900 shadow-lg"
                        >
                          <img
                            src={ver.image_url}
                            alt={ver.memo}
                            loading="lazy"
                            decoding="async"
                            className="aspect-[4/3] w-full rounded-xl object-cover"
                          />
                          <p className="mt-1.5 px-1 text-[10px] font-bold text-slate-700 truncate">
                            {ver.memo}
                          </p>
                          <p className="px-1 pb-0.5 text-[9px] text-slate-400">
                            {formatKoreanDate(ver.verified_at)}
                          </p>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}

              {/* SLIDE 6: Unfinished / Dropped -> Carry Over to 2028 */}
              {slideIndex === 5 && (
                <motion.div
                  key="slide-5"
                  custom={slideDir}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.32 }}
                  className="w-full max-w-md space-y-4 text-center"
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold text-indigo-200">
                    <Flag className="h-3.5 w-3.5" /> 아쉬웠던 기록 & 내일의 약속
                  </span>
                  <h2 className="text-2xl font-black leading-snug">
                    이 목표는 {profile.target_year + 1}년의<br />숙제로 남겨둘까요?
                  </h2>
                  <p className="text-xs text-slate-300">
                    완벽하지 않아도 괜찮아요. 올해의 경험이 내년의 발판이 됩니다.
                  </p>

                  {analytics.unfinishedGoals.length === 0 ? (
                    <div className="rounded-2xl bg-emerald-500/20 border border-emerald-400/30 p-5 text-sm font-bold text-emerald-200">
                      미달성이나 포기한 목표가 하나도 없어요! 완벽한 1년이었습니다 👏
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[250px] overflow-y-auto text-left pr-1">
                      {analytics.unfinishedGoals.map((g) => {
                        const carried = g.carried_over_to === profile.target_year + 1;
                        return (
                          <div
                            key={g.id}
                            className="flex items-center justify-between gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-extrabold text-white truncate">
                                {CATEGORY_MAP[g.category].emoji} {g.title}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-300">
                                {g.is_dropped
                                  ? `포기 회고: ${g.drop_reason || "다음 기회에"}`
                                  : `현재 ${g.current_count}/${g.target_count}${g.unit} 달성`}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => carryOverGoal(g.id, profile.target_year + 1)}
                              className={`shrink-0 inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
                                carried
                                  ? "bg-emerald-400 text-slate-950"
                                  : "bg-white text-slate-900 hover:bg-indigo-100"
                              }`}
                            >
                              {carried ? (
                                <>
                                  <Check className="h-3 w-3" /> {profile.target_year + 1} 이월됨
                                </>
                              ) : (
                                <>
                                  <CalendarPlus className="h-3 w-3" /> {profile.target_year + 1} 이월
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}

              {/* SLIDE 7: Final Summary Card (Left: End-of-Year Me Polaroid, Right: Finale Card) */}
              {slideIndex === 6 && (
                <motion.div
                  key="slide-6"
                  custom={slideDir}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.32 }}
                  className="w-full max-w-3xl grid grid-cols-1 md:grid-cols-12 items-center gap-5 px-1"
                >
                  {/* Left: End-of-Year Polaroid — 끝날 때의 나 (+ Mini Start Photo Before/After) */}
                  <motion.div
                    initial={{ rotate: 4, scale: 0.92, opacity: 0 }}
                    animate={{ rotate: -2, scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 200, damping: 18 }}
                    className="md:col-span-5 mx-auto w-56 sm:w-64 rounded-2xl bg-white p-3 pb-4 text-slate-900 shadow-2xl"
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-slate-100">
                      {profile.end_photo_url ? (
                        <img
                          src={profile.end_photo_url}
                          alt="끝날 때의 나"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center p-4 text-center text-slate-400">
                          <Camera className="h-9 w-9 mb-2 text-indigo-400" />
                          <p className="text-xs font-extrabold text-slate-800">
                            끝날 때의 나 찍기
                          </p>
                          <p className="mt-1 text-[10px] text-slate-500 leading-snug">
                            1년을 완주한 지금 내 모습으로<br />{profile.target_year} 엔딩을 완성하세요!
                          </p>
                        </div>
                      )}

                      {/* Mini Before Thumbnail if Start Photo exists */}
                      {profile.start_photo_url && (
                        <div className="absolute top-2 left-2 overflow-hidden rounded-lg border-2 border-white shadow-md">
                          <img
                            src={profile.start_photo_url}
                            alt="시작할 때의 나"
                            className="h-12 w-12 object-cover"
                          />
                          <span className="block bg-slate-900/85 text-center text-[8px] font-bold text-white py-0.5">
                            1월의 나
                          </span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => endPhotoRef.current?.click()}
                        disabled={uploadingPhotoType === "end"}
                        className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-slate-900/90 px-2.5 py-1.5 text-[10px] font-extrabold text-white backdrop-blur-xs hover:bg-indigo-600 cursor-pointer"
                      >
                        <Camera className="h-3 w-3" />
                        {uploadingPhotoType === "end"
                          ? "저장 중..."
                          : profile.end_photo_url
                          ? "다시 찍기"
                          : "지금 찍기"}
                      </button>
                      <input
                        ref={endPhotoRef}
                        type="file"
                        accept="image/*"
                        capture="user"
                        className="hidden"
                        onChange={(e) => handleYearPhotoChange("end", e)}
                      />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between px-1">
                      <span className="font-mono text-[10px] font-bold text-emerald-600">
                        {profile.target_year}.12
                      </span>
                      <span className="text-xs font-black text-slate-800">
                        끝날 때의 {profile.nickname}
                      </span>
                    </div>
                  </motion.div>

                  {/* Right: Finale Banner + Report Card + Export Buttons */}
                  <div className="md:col-span-7 space-y-3.5 text-center">
                    <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-slate-950/60 backdrop-blur-md p-3 text-left shadow-lg">
                      <img
                        src={assistant.avatarPath}
                        alt={assistant.name}
                        className="h-12 w-12 rounded-2xl object-cover ring-2 ring-white/30 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-black text-white">
                          {assistant.finaleTitle}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-200 leading-snug">
                          {assistant.finaleSubtitle}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-3xl border border-white/20 bg-slate-950/65 backdrop-blur-md p-5 shadow-2xl space-y-3">
                      <p className="font-mono text-[10px] font-bold tracking-[0.2em] text-emerald-300 uppercase">
                        {profile.target_year} FINAL REPORT CARD
                      </p>
                      <h2 className="text-xl font-black">
                        {profile.nickname}의 {profile.target_year} 성적표
                      </h2>
                      <div className="flex items-center justify-center gap-6 py-1">
                        <div>
                          <p className="text-[11px] text-slate-300">총 달성률</p>
                          <p className="text-4xl font-black text-emerald-400">
                            {overallProgress}%
                          </p>
                        </div>
                        <div className="h-10 w-px bg-white/20" />
                        <div>
                          <p className="text-[11px] text-slate-300">실행 등급</p>
                          <p className="text-4xl font-black text-indigo-300">
                            {analytics.grade}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-center gap-3 text-xs text-slate-200">
                        <span>완수 {analytics.completedGoals.length}개</span>
                        <span>·</span>
                        <span>인증 {verifications.length}장</span>
                        <span>·</span>
                        <span>
                          {profile.target_year + 1} 이월{" "}
                          {goals.filter((g) => g.carried_over_to === profile.target_year + 1).length}개
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setStoryModalOpen(true)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-400 py-3 text-xs font-black text-slate-950 shadow-lg hover:bg-emerald-300 cursor-pointer"
                      >
                        <Share2 className="h-4 w-4" />
                        스토리 이미지 저장
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode("print")}
                        className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white py-3 text-xs font-black text-slate-900 shadow-lg hover:bg-indigo-50 cursor-pointer"
                      >
                        <Printer className="h-4 w-4" />
                        PC 인쇄용 전체 리포트
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom Controls */}
          <div className="relative z-20 flex items-center justify-between gap-3 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => goSlide(slideIndex - 1)}
              disabled={slideIndex === 0}
              className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" /> 이전
            </button>

            {slideIndex < TOTAL_SLIDES - 1 ? (
              <button
                type="button"
                onClick={() => goSlide(slideIndex + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-5 py-2.5 text-xs font-extrabold text-slate-900 hover:bg-indigo-50 cursor-pointer"
              >
                다음 브리핑
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goSlide(0)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/25 cursor-pointer"
              >
                처음부터 다시 보기
              </button>
            )}
          </div>
        </section>
      ) : (
        /* ===================================================================
           PC A4 PRINTABLE FULL REPORT VIEW
           =================================================================== */
        <div className="space-y-5">
          <div className="no-print flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setStoryModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" /> 9:16 스토리 카드 저장
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" /> A4 PDF 인쇄하기
            </button>
          </div>

          <section className="print-card rounded-3xl bg-slate-900 p-6 md:p-8 text-white shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-indigo-300">
                  LOCK-IN {profile.target_year} · ANNUAL EDITION
                </p>
                <h2 className="mt-2 text-2xl md:text-3xl font-black tracking-tight">
                  {profile.nickname}의 {profile.target_year}년 결산 리포트
                </h2>
                <p className="mt-1.5 text-xs text-slate-300">
                  실행력 등급 {analytics.grade} · 상위 {analytics.topPercentile}%
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[11px] font-semibold text-slate-400">연간 총 달성률</p>
                <p className="text-4xl md:text-5xl font-black text-emerald-400 leading-none mt-1">
                  {overallProgress}%
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white/10 p-3.5">
                <p className="text-[11px] text-slate-300">완수한 목표</p>
                <p className="mt-1 text-xl font-black">
                  {analytics.completedGoals.length} / {analytics.activeGoals.length}개
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3.5">
                <p className="text-[11px] text-slate-300">총 인증 기록</p>
                <p className="mt-1 text-xl font-black">{verifications.length}장</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3.5">
                <p className="text-[11px] text-slate-300">참여 카테고리</p>
                <p className="mt-1 text-xl font-black">{analytics.categoryStats.length}분야</p>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="print-card rounded-3xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-extrabold text-indigo-600 flex items-center gap-1.5">
                <Zap className="h-4 w-4" /> 최단기간 달성 목표
              </p>
              <p className="mt-2 text-base font-extrabold text-slate-900">
                {analytics.fastestGoal
                  ? `${analytics.fastestGoal.title} (${analytics.fastestGoal.days}일)`
                  : "완료된 목표 없음"}
              </p>
            </div>
            <div className="print-card rounded-3xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-extrabold text-orange-600 flex items-center gap-1.5">
                <Flame className="h-4 w-4" /> 최다 인증 목표
              </p>
              <p className="mt-2 text-base font-extrabold text-slate-900">
                {analytics.mostVerifiedGoal
                  ? `${analytics.mostVerifiedGoal.title} (${analytics.mostVerifiedGoal.count}회)`
                  : "인증 기록 없음"}
              </p>
            </div>
          </section>

          <section className="print-card rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">
              {profile.target_year} 인증 사진 모자이크 갤러리 ({verifications.length})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {verifications.map((ver) => (
                <figure
                  key={ver.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"
                >
                  <img
                    src={ver.image_url}
                    alt={ver.memo}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <figcaption className="p-2.5">
                    <p className="text-[11px] font-bold text-slate-800 line-clamp-1">
                      {ver.memo}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {formatKoreanDate(ver.verified_at)}
                    </p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 9:16 Instagram Story Card Modal */}
      {storyModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
          onClick={() => setStoryModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  9:16 인스타 스토리 결산 카드
                </h3>
                <p className="text-[11px] text-slate-500">
                  저장 후 인스타그램 스토리에 바로 공유하세요
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStoryModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex justify-center">
              <div
                ref={storyCardRef}
                className={`relative overflow-hidden w-[270px] aspect-[9/16] rounded-3xl bg-gradient-to-b ${assistant.heroGradientClass} p-5 text-white flex flex-col justify-between shadow-xl`}
              >
                <img
                  src={`/assets/scene-${assistant.id}-4.jpg`}
                  alt={assistant.finaleTitle}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/45 to-slate-950/90" />

                <div className="relative z-10">
                  <p className="text-[10px] font-black tracking-[0.2em] text-indigo-200 uppercase">
                    LOCK-IN {profile.target_year} WRAPPED
                  </p>
                  <h4 className="mt-2 text-xl font-black leading-tight">
                    {profile.nickname}의<br />{profile.target_year} 타임캡슐 결산
                  </h4>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-5xl font-black text-emerald-400">
                      {overallProgress}%
                    </span>
                    <span className="text-xs font-bold text-indigo-200">
                      등급 {analytics.grade}
                    </span>
                  </div>
                </div>

                <div className="relative z-10 grid grid-cols-2 gap-1.5 my-2">
                  {verifications.slice(0, 4).map((v) => (
                    <img
                      key={v.id}
                      src={v.image_url}
                      alt={v.memo}
                      className="aspect-[4/3] w-full rounded-xl object-cover border border-white/15"
                    />
                  ))}
                </div>

                <div className="relative z-10 space-y-1.5 text-[11px]">
                  <div className="rounded-xl bg-slate-950/55 border border-white/15 px-3 py-2 flex justify-between">
                    <span className="text-slate-300">완수 목표</span>
                    <span className="font-bold">
                      {analytics.completedGoals.length} / {analytics.activeGoals.length}개
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-950/55 border border-white/15 px-3 py-2 flex justify-between">
                    <span className="text-slate-300">총 인증샷</span>
                    <span className="font-bold">{verifications.length}장</span>
                  </div>
                </div>

                <p className="relative z-10 text-center text-[10px] font-bold tracking-widest text-slate-300">
                  {assistant.finaleTitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadStory}
              disabled={downloadingStory}
              className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-xs font-bold text-white hover:bg-indigo-600 disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              {downloadingStory ? "이미지 생성 중..." : "스토리 카드 PNG 다운로드"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
