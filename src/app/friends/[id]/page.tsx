"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CopyPlus,
  Lock,
  Sparkles,
} from "lucide-react";
import { useTimeCapsule } from "@/lib/store";
import { CATEGORY_MAP } from "@/data/goalTemplates";
import { CHEER_EMOJIS, Goal } from "@/types";
import { formatKoreanDate } from "@/lib/format";
import { CategoryIcon } from "@/components/CategoryIcon";
import { GoalCommentsBox } from "@/components/GoalCommentsBox";

export default function FriendDetailPage() {
  const params = useParams<{ id: string }>();
  const {
    friends,
    goals: myGoals,
    cheers,
    profile: me,
    toggleCheer,
    cloneFriendGoal,
  } = useTimeCapsule();

  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const friend = friends.find(
    (f) => f.profile.id === params.id && f.friendship.status === "accepted"
  );

  if (!friend) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center space-y-3">
        <p className="text-sm font-bold text-slate-800">
          친구 타임캡슐을 찾을 수 없습니다.
        </p>
        <Link
          href="/friends"
          className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> 친구 목록으로 돌아가기
        </Link>
      </div>
    );
  }

  const publicGoals = friend.goals.filter((g) => g.is_public);
  const overallPct =
    publicGoals.length === 0
      ? 0
      : Math.round(
          (publicGoals.reduce(
            (sum, g) =>
              sum + Math.min(1, g.current_count / Math.max(1, g.target_count)),
            0
          ) /
            publicGoals.length) *
            100
        );

  const handleClone = (goal: Goal) => {
    const res = cloneFriendGoal(goal, friend.profile.nickname);
    setToast({ ok: res.ok, text: res.message });
    window.setTimeout(() => setToast(null), 3500);
  };

  return (
    <div className="space-y-5">
      {/* Back Header */}
      <div className="flex items-center gap-2">
        <Link
          href="/friends"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-base font-extrabold text-slate-900">
            {friend.profile.nickname}님의 타임캡슐
          </h1>
          <p className="text-xs text-slate-500">
            응원 이모지와 댓글을 남기고, 멋진 목표는 바로 내 목표로 따라 해보세요!
          </p>
        </div>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-2xl border px-4 py-3 text-xs font-bold flex items-center justify-between gap-2 ${
            toast.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          <span>{toast.text}</span>
          {toast.ok && (
            <Link href="/" className="shrink-0 underline font-extrabold">
              내 홈 보기 →
            </Link>
          )}
        </motion.div>
      )}

      {/* Mini-Homepy Profile Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-5 text-white shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-xl font-black text-white">
            {friend.profile.nickname.slice(0, 1)}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold">{friend.profile.nickname}</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                <Lock className="h-2.5 w-2.5" /> 2027 봉인됨
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-300">
              공개 목표 {publicGoals.length}개 · 인증샷 {friend.verifications.length}장
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-400">공개 달성률</p>
            <p className="text-2xl font-black text-emerald-400">{overallPct}%</p>
          </div>
        </div>
      </section>

      {/* Public Goals List with Clone Goal + Cheer Toggles + Comments */}
      <section className="space-y-3.5">
        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          공개 목표 리스트
        </h3>

        {publicGoals.map((goal) => {
          const cat = CATEGORY_MAP[goal.category];
          const pct = Math.min(
            100,
            Math.round((goal.current_count / Math.max(1, goal.target_count)) * 100)
          );
          const goalCheers = cheers.filter((c) => c.goal_id === goal.id);
          const alreadyCloned = myGoals.some(
            (mg) =>
              mg.title.trim().toLowerCase() === goal.title.trim().toLowerCase() &&
              !mg.is_dropped
          );

          return (
            <article
              key={goal.id}
              className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3.5"
            >
              {/* Top Row: 3D Category Icon + Badge + Clone Goal CTA */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CategoryIcon category={goal.category} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${cat.badgeClass}`}
                      >
                        {cat.shortLabel}
                      </span>
                      {goal.is_completed && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> 달성 완료
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1 text-base font-extrabold text-slate-900 leading-snug">
                      {goal.title}
                    </h4>
                  </div>
                </div>

                {/* Clone Goal ("나도 도전하기") Button */}
                <button
                  type="button"
                  onClick={() => handleClone(goal)}
                  disabled={alreadyCloned}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-extrabold transition-all cursor-pointer ${
                    alreadyCloned
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                      : "bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 active:scale-95"
                  }`}
                >
                  {alreadyCloned ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> 내 목표에 담김
                    </>
                  ) : (
                    <>
                      <CopyPlus className="h-3.5 w-3.5" /> 나도 도전하기
                    </>
                  )}
                </button>
              </div>

              {/* Progress */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-500">
                    {goal.current_count} / {goal.target_count}
                    {goal.unit}
                  </span>
                  <span className="text-indigo-600">{pct}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      goal.is_completed ? "bg-emerald-500" : "bg-indigo-600"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Cheer Emoji Toggle Bar */}
              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-400">이모지 응원</span>
                <div className="flex items-center gap-1.5">
                  {CHEER_EMOJIS.map((emoji) => {
                    const count = goalCheers.filter((c) => c.emoji === emoji).length;
                    const active = goalCheers.some(
                      (c) => c.emoji === emoji && c.sender_id === me.id
                    );
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => toggleCheer(goal.id, emoji)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                          active
                            ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span>{emoji}</span>
                        {count > 0 && <span className="text-[11px]">{count}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Comments Section */}
              <div className="pt-2.5 border-t border-slate-100">
                <GoalCommentsBox
                  goalId={goal.id}
                  placeholder={`${friend.profile.nickname}님에게 힘이 되는 응원 댓글을 남겨보세요!`}
                />
              </div>
            </article>
          );
        })}
      </section>

      {/* Verification Photo Timeline */}
      <section className="space-y-3">
        <h3 className="text-sm font-extrabold text-slate-900">
          인증 사진 타임라인 ({friend.verifications.length})
        </h3>

        {friend.verifications.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
            아직 올라온 인증 사진이 없어요.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {friend.verifications.map((ver) => {
              const goal = friend.goals.find((g) => g.id === ver.goal_id);
              return (
                <div
                  key={ver.id}
                  className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
                >
                  <img
                    src={ver.image_url}
                    alt={ver.memo}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <div className="p-3.5">
                    {goal && (
                      <div className="flex items-center gap-1.5">
                        <CategoryIcon category={goal.category} size="xs" />
                        <p className="text-[11px] font-bold text-indigo-600 truncate">
                          {goal.title}
                        </p>
                      </div>
                    )}
                    <p className="mt-1 text-xs font-semibold text-slate-800">
                      {ver.memo}
                    </p>
                    <p className="mt-1.5 text-[10px] text-slate-400">
                      {formatKoreanDate(ver.verified_at)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
