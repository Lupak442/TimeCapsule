"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Clock,
  Eye,
  EyeOff,
  FileSignature,
  Fingerprint,
  Lock,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  CATEGORY_MAP,
  CHECK_IN_CYCLES,
  GOAL_CATEGORIES,
  GoalTemplate,
  extractTargetCount,
  extractUnit,
  getDefaultFieldValues,
  getTemplatesByCategory,
  renderGoalTitle,
  validateTemplateValues,
} from "@/data/goalTemplates";
import { GoalCategory, Visibility } from "@/types";
import { useTimeCapsule } from "@/lib/store";
import { formatCountdown } from "@/lib/format";
import { CategoryIcon } from "@/components/CategoryIcon";
import { VisibilityPicker } from "@/components/VisibilityPicker";
import { uploadVerificationImage } from "@/lib/supabase";

type WizardStep = 1 | 2 | 3 | 4;

const STEP_LABELS = [
  { step: 1 as const, label: "카테고리" },
  { step: 2 as const, label: "목표 수치" },
  { step: 3 as const, label: "다짐 한 줄" },
  { step: 4 as const, label: "서약서 봉인" },
];

const HOLD_DURATION_MS = 1100;

export default function SetupPage() {
  const {
    profile,
    goals,
    getGoalLockState,
    canEditGoal,
    hasDraftGoals,
    addGoal,
    deleteGoal,
    toggleGoalPublic,
    setCheckInCycle,
    lockGoals,
    updateYearPhotos,
    simulateLockExpired,
    simulateDraftMode,
    resetDemoData,
  } = useTimeCapsule();

  const [step, setStep] = useState<WizardStep>(1);
  const [direction, setDirection] = useState<1 | -1>(1);

  const [activeCategory, setActiveCategory] = useState<GoalCategory>("health");
  const templates = useMemo(
    () => getTemplatesByCategory(activeCategory),
    [activeCategory]
  );
  const [selectedTemplate, setSelectedTemplate] = useState<GoalTemplate>(
    () => getTemplatesByCategory("health")[0]
  );
  const [fieldValues, setFieldValues] = useState<Record<string, string>>(() =>
    getDefaultFieldValues(getTemplatesByCategory("health")[0])
  );
  const [pledge, setPledge] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("friends");
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [uploadingStartPhoto, setUploadingStartPhoto] = useState(false);
  const startPhotoInputRef = useRef<HTMLInputElement>(null);

  const handleStartPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingStartPhoto(true);
    try {
      const res = await uploadVerificationImage(file, profile.id);
      updateYearPhotos({ start_photo_url: res.url });
      setToast("시작할 때의 내 사진이 서약서에 담겼어요! 연말정산 오프닝에 등장합니다 📸");
      window.setTimeout(() => setToast(null), 3000);
    } finally {
      setUploadingStartPhoto(false);
    }
  };

  // Long-press Seal state
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [sealPhase, setSealPhase] = useState<"idle" | "stamped" | "enveloped">("idle");
  const rafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  const goStep = (next: WizardStep) => {
    setDirection(next >= step ? 1 : -1);
    setStep(next);
    setFormError(null);
  };

  const handleSelectCategory = (cat: GoalCategory) => {
    setActiveCategory(cat);
    const list = getTemplatesByCategory(cat);
    if (list[0]) {
      setSelectedTemplate(list[0]);
      setFieldValues(getDefaultFieldValues(list[0]));
      setVisibility(cat === "finance" ? "private" : "friends");
    }
    goStep(2);
  };

  const handleSelectTemplate = (tpl: GoalTemplate) => {
    setSelectedTemplate(tpl);
    setFieldValues(getDefaultFieldValues(tpl));
    setFormError(null);
  };

  const previewTitle = useMemo(
    () => renderGoalTitle(selectedTemplate, fieldValues),
    [selectedTemplate, fieldValues]
  );

  const handleNextToPledge = () => {
    const err = validateTemplateValues(selectedTemplate, fieldValues);
    if (err) {
      setFormError(err);
      return;
    }
    goStep(3);
  };

  const handleSaveGoal = (goToContract: boolean) => {
    const err = validateTemplateValues(selectedTemplate, fieldValues);
    if (err) {
      setFormError(err);
      return;
    }

    addGoal({
      category: selectedTemplate.category,
      title: previewTitle,
      pledge: pledge.trim(),
      goal_type: selectedTemplate.goalType,
      target_count: extractTargetCount(selectedTemplate, fieldValues),
      unit: extractUnit(selectedTemplate, fieldValues),
      is_public: visibility !== "private",
      visibility,
      sealImmediately: false, // Sealed formally on Contract step (or gets 24h grace upon seal)
    });

    setPledge("");
    setToast(`'${previewTitle}' 목표가 서약서에 담겼어요!`);
    window.setTimeout(() => setToast(null), 2600);

    if (goToContract) {
      setSealPhase("idle");
      goStep(4);
    } else {
      goStep(1);
    }
  };

  // Long-press animation loop
  const stopHold = () => {
    setIsHolding(false);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHoldProgress(0);
  };

  const startHold = () => {
    if (goals.length === 0 || sealPhase !== "idle") return;
    setIsHolding(true);
    holdStartRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setHoldProgress(pct);

      if (pct >= 100) {
        setIsHolding(false);
        lockGoals();
        setSealPhase("stamped");
        window.setTimeout(() => {
          setSealPhase("enveloped");
        }, 950);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const cardVariants = {
    enter: (dir: number) => ({ opacity: 0, x: dir > 0 ? 36 : -36, scale: 0.98 }),
    center: { opacity: 1, x: 0, scale: 1 },
    exit: (dir: number) => ({ opacity: 0, x: dir > 0 ? -36 : 36, scale: 0.98 }),
  };

  return (
    <div className="space-y-5">
      {/* Top Progress Stepper */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">
            <FileSignature className="h-3.5 w-3.5" /> 2027 LOCK-IN CONTRACT
          </span>
          <h1 className="text-xl font-black tracking-tight text-slate-900">
            나와의 1년 서약서
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setSealPhase("idle");
            goStep(step === 4 ? 1 : 4);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          {step === 4 ? (
            <>
              <Plus className="h-3.5 w-3.5 text-indigo-600" /> 새 목표 담기
            </>
          ) : (
            <>
              서약서 보기 ({goals.length})
              {hasDraftGoals && (
                <span className="h-2 w-2 rounded-full bg-indigo-600" />
              )}
            </>
          )}
        </button>
      </div>

      {/* 4-Step Segmented Bar */}
      <div className="grid grid-cols-4 gap-1.5">
        {STEP_LABELS.map((item) => {
          const active = step === item.step;
          const passed = step > item.step;
          return (
            <button
              key={item.step}
              type="button"
              onClick={() => goStep(item.step)}
              className="text-left group cursor-pointer"
            >
              <div
                className={`h-1.5 w-full rounded-full transition-colors ${
                  active
                    ? "bg-indigo-600"
                    : passed
                    ? "bg-slate-900"
                    : "bg-slate-200 group-hover:bg-slate-300"
                }`}
              />
              <p
                className={`mt-1.5 text-[11px] font-bold ${
                  active ? "text-indigo-600" : passed ? "text-slate-800" : "text-slate-400"
                }`}
              >
                {item.step}. {item.label}
              </p>
            </button>
          );
        })}
      </div>

      {toast && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 flex items-center gap-2"
        >
          <Check className="h-4 w-4 shrink-0" />
          {toast}
        </motion.div>
      )}

      {/* Stacked Card Wizard Body */}
      <div className="relative overflow-hidden">
        <AnimatePresence mode="wait" custom={direction}>
          {/* STEP 1: Category Selection */}
          {step === 1 && (
            <motion.section
              key="step-1"
              custom={direction}
              variants={cardVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5"
            >
              <div>
                <p className="text-xs font-bold text-indigo-600">STEP 1</p>
                <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                  어떤 영역의 약속을 세워볼까요?
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  연중 언제든지 새 목표를 추가할 수 있으며, 각 목표는 봉인 후 24시간 뒤 잠깁니다.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {GOAL_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className="group flex flex-col items-start rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-left hover:border-indigo-400 hover:bg-indigo-50/40 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <CategoryIcon
                      category={cat.id}
                      size="lg"
                      className="group-hover:scale-105 transition-transform"
                    />
                    <span className="mt-3 text-sm font-extrabold text-slate-900 group-hover:text-indigo-700">
                      {cat.label}
                    </span>
                    <span className="mt-1 text-[11px] text-slate-500 leading-snug line-clamp-2">
                      {cat.description}
                    </span>
                  </button>
                ))}
              </div>
            </motion.section>
          )}

          {/* STEP 2: Template & Numeric Value Adjustment */}
          {step === 2 && (
            <motion.section
              key="step-2"
              custom={direction}
              variants={cardVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-indigo-600">
                    STEP 2 · {CATEGORY_MAP[activeCategory].emoji} {CATEGORY_MAP[activeCategory].label}
                  </p>
                  <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                    구체적인 목표와 수치를 정해주세요
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => goStep(1)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> 이전
                </button>
              </div>

              {/* Templates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {templates.map((tpl) => {
                  const selected = tpl.id === selectedTemplate.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl)}
                      className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                        selected
                          ? "border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900">
                          {tpl.name}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            tpl.goalType === "single"
                              ? "bg-slate-100 text-slate-600"
                              : "bg-indigo-100 text-indigo-700"
                          }`}
                        >
                          {tpl.goalType === "single" ? "단발성" : "누적형"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 leading-snug">
                        {tpl.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Live Contract Preview */}
              <div className="rounded-2xl bg-slate-900 p-4 text-white">
                <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-300">
                  서약 조항 미리보기
                </span>
                <p className="mt-1.5 text-base font-extrabold leading-snug">
                  &ldquo;{previewTitle}&rdquo;
                </p>
              </div>

              {/* Dynamic Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedTemplate.fields.map((field) => (
                  <div key={field.key}>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      {field.label}
                    </label>
                    {field.type === "select" && field.options ? (
                      <select
                        value={fieldValues[field.key] ?? field.defaultValue}
                        onChange={(e) =>
                          setFieldValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                      >
                        {field.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="relative">
                        <input
                          type={field.type === "number" ? "number" : "text"}
                          min={field.min}
                          max={field.max}
                          placeholder={field.placeholder}
                          value={fieldValues[field.key] ?? ""}
                          onChange={(e) =>
                            setFieldValues((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                        />
                        {field.suffix && (
                          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                            {field.suffix}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {formError && (
                <p className="text-xs font-bold text-rose-600">{formError}</p>
              )}

              <button
                type="button"
                onClick={handleNextToPledge}
                className="w-full flex items-center justify-center gap-1.5 rounded-2xl bg-slate-900 py-3.5 text-sm font-extrabold text-white hover:bg-indigo-600 transition-colors cursor-pointer"
              >
                다음: 다짐 한 줄 남기기
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.section>
          )}

          {/* STEP 3: One-line Pledge & Visibility + Motivational Nudge */}
          {step === 3 && (
            <motion.section
              key="step-3"
              custom={direction}
              variants={cardVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-indigo-600">STEP 3</p>
                  <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                    미래의 나에게 남기는 다짐 한 줄
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => goStep(2)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> 이전
                </button>
              </div>

              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 flex items-center gap-3">
                <CategoryIcon category={selectedTemplate.category} size="md" />
                <div>
                  <p className="text-[11px] font-bold text-indigo-600">선택한 목표</p>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900">
                    {previewTitle}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  다짐 한 줄 (선택)
                </label>
                <textarea
                  rows={3}
                  maxLength={100}
                  value={pledge}
                  onChange={(e) => setPledge(e.target.value)}
                  placeholder="예: 작심삼일이 와도 다시 운동화 끈을 묶는 2027년의 내가 되자!"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                {/* Motivational Nudge */}
                <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>이 목표를 달성한 12월의 내 모습은 어떤 표정일까요?</span>
                </div>
              </div>

              {/* 3-Tier Visibility */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  공개 범위 설정 (나만 보기 · 친구만 공개 · 전체 공개)
                </label>
                <VisibilityPicker value={visibility} onChange={setVisibility} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSaveGoal(false)}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white py-3 text-xs font-extrabold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  담고 하나 더 추가하기
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveGoal(true)}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-indigo-600 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-indigo-700 cursor-pointer"
                >
                  서약서에 담고 봉인하기
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </motion.section>
          )}

          {/* STEP 4: Formal Contract Card & Long-Press Seal Ceremony */}
          {step === 4 && (
            <motion.section
              key="step-4"
              custom={direction}
              variants={cardVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="space-y-4"
            >
              {/* Sealed Envelope Finale State */}
              {sealPhase === "enveloped" ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="rounded-3xl bg-slate-900 p-8 text-center text-white shadow-xl space-y-5"
                >
                  <motion.div
                    initial={{ y: -24, rotate: -6, opacity: 0 }}
                    animate={{ y: 0, rotate: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 220, damping: 16 }}
                    className="mx-auto h-28 w-28 overflow-hidden rounded-3xl ring-2 ring-emerald-400/50 shadow-2xl shadow-indigo-500/30"
                  >
                    <img
                      src="/assets/capsule-hero.jpg"
                      alt="2027 타임캡슐 봉인"
                      className="h-full w-full object-cover"
                    />
                  </motion.div>

                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-extrabold text-emerald-300">
                      SEALED · 24H GRACE PERIOD STARTED
                    </span>
                    <h2 className="mt-3 text-2xl font-black tracking-tight">
                      2027 서약서가 봉인되었습니다!
                    </h2>
                    <p className="mt-2 text-xs text-slate-300 leading-relaxed max-w-sm mx-auto">
                      방금 서명한 목표들은 지금부터 24시간 유예 기간 후 수정·삭제가 잠깁니다.
                      연중 언제든지 새로운 목표를 추가로 서약할 수 있어요.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                    <Link
                      href="/"
                      className="flex-1 rounded-2xl bg-white py-3.5 text-sm font-extrabold text-slate-900 hover:bg-indigo-50 transition-colors"
                    >
                      메인 대시보드로 이동
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setSealPhase("idle");
                        goStep(1);
                      }}
                      className="flex-1 rounded-2xl border border-white/20 bg-white/10 py-3.5 text-sm font-bold text-white hover:bg-white/15 cursor-pointer"
                    >
                      + 새 목표 더 추가하기
                    </button>
                  </div>
                </motion.div>
              ) : (
                /* Formal Contract Document Card */
                <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-6 text-white shadow-xl space-y-5">
                  {/* Stamp Slam Overlay */}
                  <AnimatePresence>
                    {sealPhase === "stamped" && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs"
                      >
                        <motion.div
                          initial={{ scale: 2.8, rotate: -22, opacity: 0 }}
                          animate={{ scale: 1, rotate: -10, opacity: 1 }}
                          transition={{ type: "spring", stiffness: 360, damping: 18 }}
                          className="flex h-40 w-40 flex-col items-center justify-center rounded-full border-4 border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-2xl"
                        >
                          <Lock className="h-10 w-10" />
                          <span className="mt-1 text-base font-black tracking-widest">
                            LOCKED IN
                          </span>
                          <span className="text-[11px] font-mono font-bold">
                            2027 SEALED
                          </span>
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Contract Header */}
                  <div className="border-b border-white/15 pb-4 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[10px] tracking-[0.2em] text-indigo-300 uppercase">
                        OFFICIAL PLEDGE · NO. {profile.invite_code}
                      </p>
                      <h2 className="mt-1 text-xl font-black tracking-tight">
                        2027 나와의 서약서
                      </h2>
                      <p className="mt-1 text-xs text-slate-300">
                        서약자 <strong className="text-white">{profile.nickname}</strong> · 총{" "}
                        {goals.length}개의 약속
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goStep(1)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> 추가
                    </button>
                  </div>

                  {/* Goals Clauses List */}
                  {goals.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/20 py-10 text-center text-xs text-slate-400">
                      아직 서약서에 담긴 목표가 없습니다. 목표를 먼저 추가해 주세요.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {goals.map((goal, idx) => {
                        const cat = CATEGORY_MAP[goal.category];
                        const gLock = getGoalLockState(goal);
                        const editable = canEditGoal(goal);

                        return (
                          <div
                            key={goal.id}
                            className="rounded-2xl border border-white/10 bg-white/5 p-3.5 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[10px] font-bold text-indigo-300">
                                  제 {idx + 1}조
                                </span>
                                <span className="text-[11px] text-slate-300">
                                  {cat.emoji} {cat.shortLabel}
                                </span>
                                {gLock.status === "draft" && (
                                  <span className="rounded-full bg-indigo-500/30 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                                    봉인 대기
                                  </span>
                                )}
                                {gLock.status === "grace" && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                    <Clock className="h-2.5 w-2.5" /> 유예{" "}
                                    {formatCountdown(gLock.remainingMs)}
                                  </span>
                                )}
                                {gLock.status === "locked" && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                                    <Lock className="h-2.5 w-2.5" /> 개별 봉인됨
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-sm font-extrabold text-white">
                                {goal.title}
                              </p>
                              {goal.pledge && (
                                <p className="mt-1 text-[11px] italic text-slate-300">
                                  &ldquo;{goal.pledge}&rdquo;
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleGoalPublic(goal.id)}
                                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/20 cursor-pointer"
                                title={goal.is_public ? "공개 중" : "비공개"}
                              >
                                {goal.is_public ? (
                                  <Eye className="h-3.5 w-3.5" />
                                ) : (
                                  <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={!editable}
                                onClick={() => deleteGoal(goal.id)}
                                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-slate-300 hover:bg-rose-500/30 hover:text-rose-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                title={
                                  editable
                                    ? "목표 삭제"
                                    : "개별 봉인 후 24시간이 지나 삭제할 수 없습니다"
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Start-of-Year Selfie Capture (for Year-End Slide 1) */}
                  <div className="pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/5 p-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {profile.start_photo_url ? (
                          <img
                            src={profile.start_photo_url}
                            alt="시작할 때의 나"
                            className="h-14 w-14 rounded-xl object-cover ring-2 ring-emerald-400/50 shrink-0"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-white/25 bg-white/5 text-slate-300">
                            <Camera className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-white">
                            📸 {profile.target_year} 시작할 때의 나
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-300 leading-snug">
                            {profile.start_photo_url
                              ? "저장 완료! 연말정산 1번 슬라이드에 등장해요."
                              : "지금 내 모습을 남겨두면 12월 결산 오프닝에 비교해 볼 수 있어요!"}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={uploadingStartPhoto}
                        onClick={() => startPhotoInputRef.current?.click()}
                        className="shrink-0 rounded-xl bg-white/15 px-3 py-2 text-[11px] font-extrabold text-white hover:bg-white/25 cursor-pointer"
                      >
                        {uploadingStartPhoto
                          ? "압축 중..."
                          : profile.start_photo_url
                          ? "다시 찍기"
                          : "사진 찍기"}
                      </button>
                      <input
                        ref={startPhotoInputRef}
                        type="file"
                        accept="image/*"
                        capture="user"
                        className="hidden"
                        onChange={handleStartPhotoUpload}
                      />
                    </div>
                  </div>

                  {/* Check-in Cycle Compact Selector */}
                  <div className="pt-2 border-t border-white/10">
                    <p className="text-[11px] font-bold text-slate-400 mb-2">
                      정기 점검 주기
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {CHECK_IN_CYCLES.map((cycle) => {
                        const active = profile.check_in_cycle === cycle.id;
                        return (
                          <button
                            key={cycle.id}
                            type="button"
                            onClick={() => setCheckInCycle(cycle.id)}
                            className={`rounded-xl py-2 text-[11px] font-bold transition-colors cursor-pointer ${
                              active
                                ? "bg-indigo-500 text-white"
                                : "bg-white/10 text-slate-300 hover:bg-white/15"
                            }`}
                          >
                            {cycle.label.replace(" 점검", "")}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Long-Press Fingerprint Seal Button */}
                  <div className="pt-3 flex flex-col items-center text-center">
                    <p className="text-xs text-slate-300 mb-4">
                      아래 지문 버튼을 <strong className="text-emerald-300">1초간 꾹 눌러</strong>{" "}
                      2027 서약서를 봉인하세요
                    </p>

                    <button
                      type="button"
                      disabled={goals.length === 0}
                      onPointerDown={startHold}
                      onPointerUp={stopHold}
                      onPointerLeave={stopHold}
                      onPointerCancel={stopHold}
                      className={`relative flex h-24 w-24 items-center justify-center rounded-full select-none touch-none transition-transform cursor-pointer disabled:opacity-40 ${
                        isHolding ? "scale-95" : "hover:scale-105"
                      }`}
                    >
                      {/* Circular Progress Ring */}
                      <svg
                        className="absolute inset-0 h-full w-full -rotate-90"
                        viewBox="0 0 100 100"
                      >
                        <circle
                          cx="50"
                          cy="50"
                          r="45"
                          fill="rgba(255,255,255,0.06)"
                          stroke="rgba(255,255,255,0.18)"
                          strokeWidth="5"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="45"
                          fill="none"
                          stroke="#34d399"
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 45}
                          strokeDashoffset={
                            2 * Math.PI * 45 * (1 - holdProgress / 100)
                          }
                        />
                      </svg>
                      <div className="relative z-10 flex flex-col items-center">
                        <Fingerprint
                          className={`h-9 w-9 transition-colors ${
                            isHolding ? "text-emerald-300" : "text-white"
                          }`}
                        />
                        <span className="mt-1 text-[10px] font-black tracking-wider text-slate-200">
                          {isHolding ? `${Math.round(holdProgress)}%` : "서약 확정"}
                        </span>
                      </div>
                    </button>

                    <p className="mt-3 text-[11px] text-slate-400">
                      확정 후 각 목표는 24시간 유예 뒤 수정·삭제가 잠깁니다.
                    </p>
                  </div>
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      {/* Demo / QA Simulation Controls */}
      <section className="rounded-3xl border border-dashed border-slate-300 bg-slate-100/70 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-700">
            🧪 로컬 데모 상태 시뮬레이션
          </span>
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" /> 초기화
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={simulateDraftMode}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            전체 봉인 대기 상태로
          </button>
          <button
            type="button"
            onClick={simulateLockExpired}
            className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
          >
            전체 24시간 경과(개별 봉인 완료)
          </button>
        </div>
      </section>
    </div>
  );
}
