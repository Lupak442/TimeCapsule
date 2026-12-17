"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Lock, Sparkles } from "lucide-react";
import { useTimeCapsule } from "@/lib/store";
import { CATEGORY_MAP } from "@/data/goalTemplates";
import { CHEER_EMOJIS } from "@/types";
import { formatKoreanDate } from "@/lib/format";

export default function FriendDetailPage() {
  const params = useParams<{ id: string }>();
  const { friends, cheers, profile: me, toggleCheer } = useTimeCapsule();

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
          <p className="text-xs text-slate-500">공개 목표를 구경하고 이모지로 응원해 보세요</p>
        </div>
      </div>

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

      {/* Public Goals List with Cheer Toggles */}
      <section className="space-y-3">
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

          return (
            <article
              key={goal.id}
              className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cat.badgeClass}`}
                >
                  {cat.emoji} {cat.shortLabel}
                </span>
                {goal.is_completed && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" /> 달성 완료
                  </span>
                )}
              </div>

              <h4 className="text-base font-extrabold text-slate-900">{goal.title}</h4>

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
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-400">응원하기</span>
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
                      <p className="text-[11px] font-bold text-indigo-600 truncate">
                        {CATEGORY_MAP[goal.category].emoji} {goal.title}
                      </p>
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
