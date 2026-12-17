"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  Copy,
  Link2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useTimeCapsule } from "@/lib/store";

export default function FriendsPage() {
  const { profile, friends, addFriendByCode, acceptFriend, removeFriend } =
    useTimeCapsule();

  const [codeInput, setCodeInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const invite = params.get("invite");
    if (invite) {
      setCodeInput(invite.trim().toUpperCase());
    }
  }, []);

  const acceptedFriends = friends.filter((f) => f.friendship.status === "accepted");
  const pendingFriends = friends.filter((f) => f.friendship.status === "pending");

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(profile.invite_code);
      setCopiedType("code");
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  const handleCopyLink = async () => {
    try {
      const url = `${window.location.origin}/friends?invite=${profile.invite_code}`;
      await navigator.clipboard.writeText(url);
      setCopiedType("link");
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await addFriendByCode(codeInput);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) setCodeInput("");
      window.setTimeout(() => setFeedback(null), 3500);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* My Invite Card */}
      <section className="rounded-3xl bg-slate-900 p-5 text-white shadow-sm">
        <div className="flex items-center gap-2 text-indigo-300 text-xs font-bold">
          <Users className="h-4 w-4" /> 친구 놀러가기 · 타임캡슐 초대
        </div>
        <h1 className="mt-1.5 text-lg font-extrabold">
          초대 코드로 친구의 2027 캡슐에 놀러가세요
        </h1>
        <p className="mt-1 text-xs text-slate-300">
          서로 친구가 되면 공개 설정된 목표와 인증샷을 구경하고 이모지로 응원할 수 있어요.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/10 px-4 py-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              내 초대 코드
            </p>
            <p className="font-mono text-lg font-black tracking-widest text-white">
              {profile.invite_code}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-900 hover:bg-indigo-50 cursor-pointer"
            >
              {copiedType === "code" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> 복사됨
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> 코드 복사
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-500 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-400 cursor-pointer"
            >
              {copiedType === "link" ? (
                <>
                  <Check className="h-3.5 w-3.5" /> 링크 복사됨
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" /> 링크 공유
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Add Friend by Code */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
          <UserPlus className="h-4 w-4 text-indigo-600" />
          초대 코드로 친구 추가
        </h2>
        <form onSubmit={handleAddFriend} className="flex gap-2">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            placeholder="8자리 초대 코드 (예: MINJI27)"
            maxLength={10}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-bold uppercase tracking-wider text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-600 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting ? "조회 중..." : "추가"}
          </button>
        </form>
        <p className="text-[11px] text-slate-400">
          💡 데모 테스트 코드: <button type="button" onClick={() => setCodeInput("MINJI27")} className="font-mono font-bold text-indigo-600 underline cursor-pointer">MINJI27</button> 을 입력해 보세요!
        </p>
        {feedback && (
          <p
            className={`text-xs font-bold ${
              feedback.ok ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {feedback.text}
          </p>
        )}
      </section>

      {/* Pending Requests */}
      {pendingFriends.length > 0 && (
        <section className="rounded-3xl border border-amber-200 bg-amber-50/60 p-4 space-y-2.5">
          <h2 className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
            <UserCheck className="h-4 w-4 text-amber-600" />
            받은 친구 요청 ({pendingFriends.length})
          </h2>
          {pendingFriends.map((item) => (
            <div
              key={item.profile.id}
              className="flex items-center justify-between rounded-2xl bg-white border border-amber-200/70 px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-sm font-black text-amber-800">
                  {item.profile.nickname.slice(0, 1)}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {item.profile.nickname}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    공개 목표 {item.goals.filter((g) => g.is_public).length}개
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => acceptFriend(item.profile.id)}
                  className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  수락
                </button>
                <button
                  type="button"
                  onClick={() => removeFriend(item.profile.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Accepted Friends List */}
      <section className="space-y-3">
        <h2 className="text-sm font-extrabold text-slate-900">
          내 친구 타임캡슐 ({acceptedFriends.length})
        </h2>

        {acceptedFriends.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
            아직 연결된 친구가 없습니다. 초대 코드를 공유해 친구를 추가해 보세요!
          </div>
        ) : (
          <div className="space-y-2.5">
            {acceptedFriends.map((item) => {
              const publicGoals = item.goals.filter((g) => g.is_public && !g.is_dropped);
              const avgPct =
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
                <Link
                  key={item.profile.id}
                  href={`/friends/${item.profile.id}`}
                  className="group flex items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs hover:border-indigo-300 hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-base font-black text-white shadow-xs">
                      {item.profile.nickname.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-extrabold text-slate-900">
                          {item.profile.nickname}
                        </p>
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600">
                          달성률 {avgPct}%
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        공개 목표 {publicGoals.length}개 · 인증샷 {item.verifications.length}장
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-xs font-bold text-slate-400 group-hover:text-indigo-600 shrink-0">
                    놀러가기
                    <ChevronRight className="h-4 w-4" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
