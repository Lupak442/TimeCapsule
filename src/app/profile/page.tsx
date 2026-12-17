"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Check,
  Copy,
  LogIn,
  LogOut,
  RotateCcw,
  Smartphone,
  User,
} from "lucide-react";
import { useTimeCapsule } from "@/lib/store";
import { CHECK_IN_CYCLES } from "@/data/goalTemplates";
import { ASSISTANTS, getAssistant } from "@/data/assistants";
import { uploadVerificationImage } from "@/lib/supabase";

export default function ProfilePage() {
  const {
    profile,
    authUser,
    isSupabaseMode,
    updateNickname,
    updateAvatar,
    setCheckInCycle,
    setAssistant,
    signOut,
  } = useTimeCapsule();

  const currentAssistant = getAssistant(profile.assistant_id);

  const [nicknameInput, setNicknameInput] = useState(profile.nickname);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNicknameInput(profile.nickname);
  }, [profile.nickname]);

  const showToast = (msg: string) => {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast(null), 2200);
  };

  const handleSaveNickname = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nicknameInput.trim()) return;
    updateNickname(nicknameInput);
    showToast("닉네임이 저장되었습니다!");
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const res = await uploadVerificationImage(file, profile.id);
      updateAvatar(res.url);
      showToast("프로필 사진이 업데이트되었습니다!");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(profile.invite_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-black tracking-tight text-slate-900">
          내 프로필 & 앱 설정
        </h1>
        <p className="text-xs text-slate-500">
          닉네임, 프로필 사진, 정기 점검 주기를 관리하고 홈 화면에 앱으로 설치하세요
        </p>
      </div>

      {savedToast && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0" />
          {savedToast}
        </div>
      )}

      {/* Avatar & Nickname Card */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
        <div className="flex items-center gap-4">
          <div className="relative">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.nickname}
                className="h-20 w-20 rounded-3xl object-cover border border-slate-200 shadow-xs"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-900 to-emerald-700 text-2xl font-black text-white shadow-xs">
                {profile.nickname.slice(0, 1)}
              </div>
            )}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploadingAvatar}
              title="프로필 사진 변경"
              className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white shadow-md hover:bg-indigo-600 cursor-pointer"
            >
              <Camera className="h-4 w-4" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-base font-extrabold text-slate-900">
              {profile.nickname}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploadingAvatar}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {uploadingAvatar ? "압축 중..." : "사진 변경"}
              </button>
              {profile.avatar_url && (
                <button
                  type="button"
                  onClick={() => {
                    updateAvatar(null);
                    showToast("기본 아바타로 변경되었습니다.");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" /> 기본 이미지
                </button>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveNickname} className="space-y-2">
          <label className="block text-xs font-bold text-slate-600">
            닉네임
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                maxLength={20}
                value={nicknameInput}
                onChange={(e) => setNicknameInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-600 transition-colors cursor-pointer"
            >
              저장
            </button>
          </div>
        </form>

        {/* Invite Code */}
        <div className="flex items-center justify-between rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              내 초대 코드
            </p>
            <p className="font-mono text-base font-black tracking-widest text-slate-900">
              {profile.invite_code}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" /> 복사됨
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> 복사
              </>
            )}
          </button>
        </div>
      </section>

      {/* 6-Assistant Character Selector */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">
            전담 AI 비서 캐릭터 (6종)
          </h2>
          <p className="text-[11px] text-slate-500">
            선택한 캐릭터에 맞게 앱 테마·점검 알림 말투·연말정산 피날레가 바뀌어요
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ASSISTANTS.map((item) => {
            const active = item.id === currentAssistant.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setAssistant(item.id);
                  showToast(`전담 비서가 '${item.name} (${item.role})'으로 변경되었어요!`);
                }}
                className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                  active
                    ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <img
                  src={item.avatarPath}
                  alt={item.name}
                  className="h-12 w-12 rounded-2xl object-cover shrink-0 shadow-xs"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-slate-900">
                    {item.name} {item.finaleEmoji} ·{" "}
                    <span className="text-indigo-600">{item.role}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                    {item.tagline}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Check-in Cycle */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <h2 className="text-sm font-extrabold text-slate-900">정기 점검 주기</h2>
        <div className="grid grid-cols-2 gap-2">
          {CHECK_IN_CYCLES.map((cycle) => {
            const active = profile.check_in_cycle === cycle.id;
            return (
              <button
                key={cycle.id}
                type="button"
                onClick={() => {
                  setCheckInCycle(cycle.id);
                  showToast(`'${cycle.label}'으로 변경되었습니다.`);
                }}
                className={`rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                <p className="text-xs font-extrabold">{cycle.label}</p>
                <p
                  className={`mt-0.5 text-[11px] ${
                    active ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {cycle.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* PWA Install Guide */}
      <section className="rounded-3xl bg-slate-900 p-5 text-white shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-emerald-300 text-xs font-extrabold">
          <Smartphone className="h-4 w-4" /> 스마트폰 홈 화면에 앱으로 설치하기 (PWA)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-300">
          <div className="rounded-2xl bg-white/10 p-3.5 space-y-1">
            <p className="font-extrabold text-white">🍎 iPhone (Safari)</p>
            <p className="leading-relaxed">
              하단 <strong>공유 버튼(□↑)</strong> 탭 →{" "}
              <strong className="text-emerald-300">홈 화면에 추가</strong> 선택
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5 space-y-1">
            <p className="font-extrabold text-white">🤖 Android (Chrome)</p>
            <p className="leading-relaxed">
              우측 상단 <strong>메뉴(⋮)</strong> 탭 →{" "}
              <strong className="text-emerald-300">앱 설치 / 홈 화면에 추가</strong> 선택
            </p>
          </div>
        </div>
      </section>

      {/* Account Status */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold text-slate-900">
            {authUser ? "클라우드 계정 연결됨" : isSupabaseMode ? "로그인 전 (로컬 모드)" : "로컬 데모 모드"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {authUser?.email || "로그인하면 PC·모바일 간 데이터가 클라우드로 동기화됩니다."}
          </p>
        </div>
        {authUser ? (
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> 로그아웃
          </button>
        ) : (
          <Link
            href="/login"
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-600"
          >
            <LogIn className="h-3.5 w-3.5" /> 로그인
          </Link>
        )}
      </section>
    </div>
  );
}
