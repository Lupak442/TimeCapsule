"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, BellRing, Check, Sparkles, Users, X } from "lucide-react";
import { ASSISTANTS, getAssistant, getEvolutionStage } from "@/data/assistants";
import { useTimeCapsule } from "@/lib/store";
import { AssistantBackdrop } from "@/components/AssistantBackdrop";

export function AssistantStageCard() {
  const { profile, overallProgress, setAssistant, openVerifyModal } = useTimeCapsule();
  const assistant = getAssistant(profile.assistant_id);
  const actualStage = getEvolutionStage(assistant, overallProgress);

  const [previewLevel, setPreviewLevel] = useState<1 | 2 | 3 | 4 | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [notifToast, setNotifToast] = useState<string | null>(null);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const stage =
    previewLevel !== null ? assistant.stages[previewLevel - 1] : actualStage;
  const stageSceneSrc = `/assets/scene-${assistant.id}-${stage.level}.jpg`;
  const activeSceneSrc = !failedSrcs[stageSceneSrc]
    ? stageSceneSrc
    : !failedSrcs[assistant.scenePath]
    ? assistant.scenePath
    : null;

  const handleTestNotification = async () => {
    const title = `${assistant.name} (${assistant.role}) · 정기 점검 알림`;
    const body = assistant.checkInCopy[profile.check_in_cycle];

    if (typeof window !== "undefined" && "Notification" in window) {
      let perm = Notification.permission;
      if (perm === "default") {
        perm = await Notification.requestPermission();
      }
      if (perm === "granted") {
        new Notification(title, {
          body,
          icon: assistant.avatarPath,
        });
        setNotifToast("브라우저 점검 알림을 보냈어요! (매주/정기 점검 시 이 말투로 안내합니다)");
        window.setTimeout(() => setNotifToast(null), 3500);
        return;
      }
    }

    setNotifToast(`[알림 미리보기] ${body}`);
    window.setTimeout(() => setNotifToast(null), 4000);
  };

  return (
    <>
      <motion.section
        key={assistant.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${assistant.heroGradientClass} p-5 text-white shadow-md space-y-4`}
      >
        {/* Full-Bleed AI Action Scene Image (auto-activates scene-{id}-{1..4}.jpg or scene-{id}.jpg) */}
        {activeSceneSrc ? (
          <>
            <img
              key={activeSceneSrc}
              src={activeSceneSrc}
              alt={`${assistant.name} ${stage.label} 작업실`}
              onError={() =>
                setFailedSrcs((prev) => ({ ...prev, [activeSceneSrc]: true }))
              }
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-75 transition-opacity duration-500"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/55 to-slate-950/15" />
          </>
        ) : (
          <AssistantBackdrop assistantId={assistant.id} progress={overallProgress} />
        )}

        {/* Top Row: Assistant Portrait + Name + Switch Button */}
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <img
                src={assistant.avatarPath}
                alt={assistant.name}
                className="h-16 w-16 rounded-2xl object-cover ring-2 ring-white/30 shadow-lg"
              />
              <span className="absolute -bottom-1.5 -right-1.5 rounded-lg bg-slate-950/90 border border-white/20 px-1.5 py-0.5 text-[10px] font-black text-emerald-300">
                Lv.{stage.level}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${assistant.accentPillClass}`}
                >
                  {assistant.role}
                </span>
                <span className="text-[11px] font-bold text-slate-300">
                  {stage.label}
                </span>
              </div>
              <h2 className="mt-1 text-base font-black tracking-tight truncate">
                전담 비서 {assistant.name} · {stage.workshopTitle}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/25 transition-colors cursor-pointer"
          >
            <Users className="h-3.5 w-3.5" /> 비서 변경
          </button>
        </div>

        {/* Speech Bubble: Check-in Briefing */}
        <div className="relative z-10 rounded-2xl bg-slate-950/35 backdrop-blur-xs border border-white/15 p-3.5 text-xs leading-relaxed text-slate-100">
          <p className="font-semibold">&ldquo;{assistant.checkInCopy[profile.check_in_cycle]}&rdquo;</p>
        </div>

        {/* Evolution Stage Props & Milestone Progress */}
        <div className="relative z-10 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-300 flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              {stage.statusLine}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {stage.props.map((prop) => (
              <span
                key={prop}
                className="inline-flex items-center rounded-xl bg-white/10 border border-white/10 px-2.5 py-1 text-[11px] font-bold text-white"
              >
                {prop}
              </span>
            ))}
          </div>

          {/* 4-Stage Interactive Milestone Preview Bar */}
          <div className="pt-1 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] text-slate-300">
              <span>단계 클릭해 성장 배경 미리보기</span>
              {previewLevel !== null && (
                <button
                  type="button"
                  onClick={() => setPreviewLevel(null)}
                  className="font-extrabold text-amber-300 hover:underline cursor-pointer"
                >
                  내 달성률(Lv.{actualStage.level})로 복귀
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {assistant.stages.map((st) => {
                const reached = overallProgress >= st.minProgress;
                const isViewing = stage.level === st.level;
                return (
                  <button
                    key={st.level}
                    type="button"
                    onClick={() =>
                      setPreviewLevel(
                        st.level === actualStage.level ? null : st.level
                      )
                    }
                    className={`rounded-xl px-2 py-1.5 text-left transition-all cursor-pointer border ${
                      isViewing
                        ? "bg-white/20 border-white/40"
                        : "bg-slate-950/30 border-white/10 hover:bg-white/10"
                    }`}
                  >
                    <div className="h-1 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${assistant.barGradientClass} transition-all duration-500`}
                        style={{ width: reached || isViewing ? "100%" : "0%" }}
                      />
                    </div>
                    <p
                      className={`mt-1 text-[10px] font-bold truncate ${
                        isViewing || reached ? "text-white" : "text-slate-400"
                      }`}
                    >
                      Lv.{st.level} ({st.minProgress}%) {st.level === 4 ? assistant.finaleEmoji : ""}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Notification & Quick Check-in Actions */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={handleTestNotification}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-[11px] font-bold text-white hover:bg-white/25 transition-colors cursor-pointer"
          >
            <BellRing className="h-3.5 w-3.5 text-amber-300" />
            정기 점검 알림 켜기 · 테스트
          </button>

          <button
            type="button"
            onClick={() => openVerifyModal()}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition-colors cursor-pointer ${assistant.buttonBgClass}`}
          >
            <Bell className="h-3.5 w-3.5" />
            오늘 인증하고 업그레이드
          </button>
        </div>

        {notifToast && (
          <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/30 px-3 py-2 text-[11px] font-bold text-emerald-200">
            {notifToast}
          </div>
        )}
      </motion.section>

      {/* 6-Character Assistant Picker Modal */}
      <AnimatePresence>
        {pickerOpen && (
          <div
            className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-xs p-0 sm:p-4"
            onClick={() => setPickerOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    전담 AI 비서 캐릭터 선택 (6종)
                  </h3>
                  <p className="text-xs text-slate-500">
                    선택한 비서에 따라 테마·점검 알림 말투·연말 피날레가 바뀌어요!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ASSISTANTS.map((item) => {
                  const selected = item.id === assistant.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setAssistant(item.id);
                        setPickerOpen(false);
                      }}
                      className={`flex items-start gap-3 rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                        selected
                          ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <img
                        src={item.avatarPath}
                        alt={item.name}
                        className="h-14 w-14 rounded-2xl object-cover shrink-0 shadow-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-sm font-extrabold text-slate-900">
                            {item.name} {item.finaleEmoji}
                          </span>
                          {selected && (
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-bold text-indigo-600">
                          {item.role}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 leading-snug line-clamp-2">
                          {item.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
