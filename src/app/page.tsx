"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Bell,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Flag,
  ImageDown,
  Lock,
  MessageCircleHeart,
  Plus,
  Trash2,
} from "lucide-react";
import { useTimeCapsule } from "@/lib/store";
import { CATEGORY_MAP, CHECK_IN_CYCLES } from "@/data/goalTemplates";
import { formatCountdown, formatKoreanDate, getYearDDay } from "@/lib/format";
import { WidgetGeneratorModal } from "@/components/WidgetGeneratorModal";
import { CategoryIcon } from "@/components/CategoryIcon";
import { GoalCommentsBox } from "@/components/GoalCommentsBox";
import { Goal } from "@/types";

export default function DashboardPage() {
  const {
    profile,
    goals,
    verifications,
    cheers,
    comments,
    getGoalLockState,
    canEditGoal,
    overallProgress,
    openVerifyModal,
    toggleGoalPublic,
    dropGoal,
    deleteGoal,
    deleteVerification,
  } = useTimeCapsule();

  const [widgetOpen, setWidgetOpen] = useState(false);
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);
  const [expandedCommentsId, setExpandedCommentsId] = useState<string | null>(null);
  const [droppingGoal, setDroppingGoal] = useState<Goal | null>(null);
  const [dropReason, setDropReason] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "completed" | "dropped">("all");

  const dday = getYearDDay(profile.target_year);
  const cycleMeta = CHECK_IN_CYCLES.find((c) => c.id === profile.check_in_cycle);

  const stats = useMemo(() => {
    const active = goals.filter((g) => !g.is_dropped);
    const completed = active.filter((g) => g.is_completed);
    const dropped = goals.filter((g) => g.is_dropped);
    const lockedCount = goals.filter((g) => getGoalLockState(g).status === "locked").length;
    return {
      total: active.length,
      completed: completed.length,
      dropped: dropped.length,
      lockedCount,
      verificationsCount: verifications.length,
    };
  }, [goals, verifications, getGoalLockState]);

  const filteredGoals = useMemo(() => {
    if (filter === "active") return goals.filter((g) => !g.is_dropped && !g.is_completed);
    if (filter === "completed") return goals.filter((g) => !g.is_dropped && g.is_completed);
    if (filter === "dropped") return goals.filter((g) => g.is_dropped);
    return goals;
  }, [goals, filter]);

  const handleConfirmDrop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!droppingGoal) return;
    dropGoal(droppingGoal.id, dropReason);
    setDroppingGoal(null);
    setDropReason("");
  };

  return (
    <div className="space-y-5">
      {/* Top Hero Summary Card */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-3xl bg-slate-900 p-5 md:p-6 text-white shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/capsule-hero.jpg"
              alt="2027 타임캡슐"
              className="h-14 w-14 md:h-16 md:w-16 rounded-2xl object-cover ring-1 ring-white/20 shadow-lg shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/25 border border-indigo-400/30 px-2.5 py-0.5 text-[11px] font-bold text-indigo-200">
                  {dday.label}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200">
                  <Lock className="h-3 w-3 text-emerald-400" /> 봉인됨 {stats.lockedCount}/{goals.length}
                </span>
              </div>

              <h1 className="mt-2 text-xl md:text-2xl font-black tracking-tight">
                {profile.nickname}님의 {profile.target_year} 타임캡슐
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/setup"
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-indigo-500 transition-colors"
            >
              <Plus className="h-4 w-4" /> 새 목표 추가
            </Link>
            <button
              type="button"
              onClick={() => setWidgetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-slate-900 shadow-xs hover:bg-indigo-50 transition-colors cursor-pointer"
            >
              <ImageDown className="h-4 w-4 text-indigo-600" />
              위젯 이미지 저장
            </button>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-5">
          <div className="flex items-end justify-between">
            <span className="text-xs font-medium text-slate-300">전체 목표 달성률</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black tracking-tight">{overallProgress}%</span>
              <span className="text-xs text-slate-400">
                (완료 {stats.completed}/{stats.total} · 인증 {stats.verificationsCount}건)
              </span>
            </div>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${overallProgress}%` }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-emerald-400"
            />
          </div>
        </div>

        {/* Check-in Reminder Banner */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4 w-4 text-amber-300 shrink-0" />
            <span className="truncate text-slate-200">
              <strong className="text-white">{cycleMeta?.label ?? "정기 점검"}</strong> ·{" "}
              {cycleMeta?.desc}
            </span>
          </div>
          <button
            type="button"
            onClick={() => openVerifyModal()}
            className="shrink-0 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            오늘 인증
          </button>
        </div>
      </motion.section>

      {/* Filter Tabs */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: "all", label: `전체 (${goals.length})` },
              { id: "active", label: `진행 중 (${stats.total - stats.completed})` },
              { id: "completed", label: `달성 완료 (${stats.completed})` },
              { id: "dropped", label: `중도 포기 (${stats.dropped})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                filter === tab.id
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Link
          href="/setup"
          className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-700 hover:bg-indigo-100"
        >
          <Plus className="h-3.5 w-3.5" /> 새 목표 추가
        </Link>
      </div>

      {/* Goals Grid */}
      {filteredGoals.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-bold text-slate-700">표시할 목표가 없습니다.</p>
          <p className="mt-1 text-xs text-slate-500">
            언제든지 새 목표를 서약서에 추가하고 24시간 뒤 봉인할 수 있어요.
          </p>
          <Link
            href="/setup"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-600"
          >
            <Plus className="h-3.5 w-3.5" /> 새 목표 추가하기
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredGoals.map((goal, idx) => {
            const cat = CATEGORY_MAP[goal.category];
            const pct = Math.min(
              100,
              Math.round((goal.current_count / Math.max(1, goal.target_count)) * 100)
            );
            const goalVers = verifications.filter((v) => v.goal_id === goal.id);
            const goalCheers = cheers.filter((c) => c.goal_id === goal.id);
            const goalComments = comments.filter((c) => c.goal_id === goal.id);
            const expanded = expandedGoalId === goal.id;
            const commentsExpanded = expandedCommentsId === goal.id;
            const gLock = getGoalLockState(goal);
            const editable = canEditGoal(goal);

            return (
              <motion.article
                key={goal.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.2) }}
                className={`rounded-3xl border bg-white p-4 shadow-xs transition-all flex flex-col justify-between ${
                  goal.is_dropped
                    ? "border-slate-200 opacity-75 bg-slate-50"
                    : goal.is_completed
                    ? "border-emerald-200 ring-1 ring-emerald-500/20"
                    : "border-slate-200"
                }`}
              >
                <div>
                  {/* Top Row: 3D Category Icon + Badge + Per-goal Lock + Visibility */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CategoryIcon category={goal.category} size="md" />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${cat.badgeClass}`}
                        >
                          {cat.shortLabel}
                        </span>

                        {gLock.status === "locked" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            <Lock className="h-2.5 w-2.5" /> 봉인됨
                          </span>
                        ) : gLock.status === "grace" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            <Clock className="h-2.5 w-2.5" /> {formatCountdown(gLock.remainingMs)}
                          </span>
                        ) : (
                          <Link
                            href="/setup"
                            className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700 hover:bg-indigo-200"
                          >
                            서약 대기
                          </Link>
                        )}

                        {goal.is_completed && !goal.is_dropped && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> 완료
                          </span>
                        )}
                        {goal.is_dropped && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-extrabold text-slate-600">
                            <Flag className="h-3 w-3" /> 중도 포기
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleGoalPublic(goal.id)}
                      title={goal.is_public ? "친구에게 공개 중" : "나만 보기"}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                        goal.is_public
                          ? "bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                      }`}
                    >
                      {goal.is_public ? (
                        <>
                          <Eye className="h-3 w-3" /> 공개
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" /> 비공개
                        </>
                      )}
                    </button>
                  </div>

                  {/* Title & Pledge */}
                  <h3
                    className={`mt-2.5 text-base font-extrabold leading-snug ${
                      goal.is_dropped ? "line-through text-slate-500" : "text-slate-900"
                    }`}
                  >
                    {goal.title}
                  </h3>

                  {goal.pledge && !goal.is_dropped && (
                    <p className="mt-1 text-xs text-slate-500 italic line-clamp-1">
                      &ldquo;{goal.pledge}&rdquo;
                    </p>
                  )}

                  {goal.is_dropped && goal.drop_reason && (
                    <p className="mt-1.5 rounded-xl bg-slate-200/70 px-3 py-2 text-xs text-slate-600">
                      포기 사유: {goal.drop_reason}
                    </p>
                  )}

                  {/* Progress Gauge */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-500">
                        {goal.current_count} / {goal.target_count}
                        {goal.unit}
                      </span>
                      <span
                        className={
                          goal.is_completed ? "text-emerald-600" : "text-indigo-600"
                        }
                      >
                        {pct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.5, ease: "easeOut" }}
                        className={`h-full rounded-full ${
                          goal.is_dropped
                            ? "bg-slate-400"
                            : goal.is_completed
                            ? "bg-emerald-500"
                            : "bg-indigo-600"
                        }`}
                      />
                    </div>
                  </div>

                  {/* Received Cheers */}
                  {goalCheers.length > 0 && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span>친구 응원:</span>
                      <div className="flex items-center gap-1">
                        {Array.from(new Set(goalCheers.map((c) => c.emoji))).map((em) => (
                          <span
                            key={em}
                            className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2 py-0.5 font-bold text-slate-700"
                          >
                            {em} {goalCheers.filter((c) => c.emoji === em).length}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedGoalId(expanded ? null : goal.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      인증 ({goalVers.length})
                      {expanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCommentsId(commentsExpanded ? null : goal.id)
                      }
                      className={`inline-flex items-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
                        goalComments.length > 0
                          ? "text-indigo-600 hover:text-indigo-700"
                          : "text-slate-400 hover:text-slate-700"
                      }`}
                    >
                      <MessageCircleHeart className="h-3.5 w-3.5" />
                      응원 ({goalComments.length})
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!goal.is_dropped && (
                      <>
                        {editable ? (
                          <button
                            type="button"
                            onClick={() => deleteGoal(goal.id)}
                            title="24시간 유예 중이므로 삭제 가능"
                            className="rounded-xl px-2 py-1.5 text-[11px] font-semibold text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            삭제
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDroppingGoal(goal)}
                            className="rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                          >
                            포기 기록
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openVerifyModal(goal.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-600 transition-colors cursor-pointer"
                        >
                          <Camera className="h-3.5 w-3.5" />
                          인증하기
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Expanded Comments Section */}
                {commentsExpanded && (
                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <GoalCommentsBox
                      goalId={goal.id}
                      placeholder="나에게 또는 친구에게 답글을 남겨보세요!"
                      compact
                    />
                  </div>
                )}

                {/* Expanded Verification Timeline */}
                {expanded && (
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                    {goalVers.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-3">
                        아직 업로드된 인증샷이 없습니다.
                      </p>
                    ) : (
                      goalVers.map((ver) => (
                        <div
                          key={ver.id}
                          className="flex items-center gap-3 rounded-2xl bg-slate-50 p-2"
                        >
                          <img
                            src={ver.image_url}
                            alt={ver.memo}
                            loading="lazy"
                            decoding="async"
                            className="h-14 w-14 rounded-xl object-cover shrink-0 border border-slate-200"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-800 line-clamp-2">
                              {ver.memo}
                            </p>
                            <p className="mt-0.5 text-[10px] text-slate-400">
                              {formatKoreanDate(ver.verified_at)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteVerification(ver.id)}
                            title="인증 기록 삭제"
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Widget Generator Modal */}
      <WidgetGeneratorModal open={widgetOpen} onClose={() => setWidgetOpen(false)} />

      {/* Drop Goal Modal */}
      {droppingGoal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setDroppingGoal(null)}
        >
          <form
            onSubmit={handleConfirmDrop}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl space-y-4"
          >
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                중도 포기 기록 남기기
              </h3>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                봉인된 목표는 삭제되지 않지만, 불가피한 상황을 기록해 연말 결산 회고에 남길 수 있어요.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-xs font-bold text-slate-800">
              {droppingGoal.title}
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                포기 사유 / 회고 메모
              </label>
              <textarea
                rows={3}
                value={dropReason}
                onChange={(e) => setDropReason(e.target.value)}
                placeholder="예: 무릎 부상으로 인해 하프 마라톤은 내년으로 연기합니다."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDroppingGoal(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
              >
                중도 포기 기록
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
