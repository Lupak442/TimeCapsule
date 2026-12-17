"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, KeyRound, Lock } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError("비밀번호는 6자 이상 입력해 주세요.");
      return;
    }
    if (password !== confirm) {
      setError("비밀번호가 서로 일치하지 않습니다.");
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Supabase 연결이 설정되어 있지 않습니다.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) throw updateErr;
      setDone(true);
      window.setTimeout(() => router.push("/"), 1600);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "비밀번호 변경에 실패했습니다. 재설정 메일 링크를 다시 열어주세요."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-6 space-y-5">
      <section className="rounded-3xl bg-slate-900 p-6 text-white shadow-lg">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500 text-white">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <p className="font-mono text-[10px] tracking-[0.2em] text-indigo-300 uppercase">
              PASSWORD RECOVERY
            </p>
            <h1 className="text-lg font-black">새 비밀번호 설정</h1>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        {done ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <h2 className="text-base font-extrabold text-slate-900">
              비밀번호가 안전하게 변경되었어요!
            </h2>
            <p className="text-xs text-slate-500">잠시 후 메인 화면으로 이동합니다...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                새 비밀번호 (6자 이상)
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="새 비밀번호 입력"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                새 비밀번호 확인
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="한 번 더 입력"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-slate-900 py-3.5 text-sm font-extrabold text-white hover:bg-indigo-600 disabled:opacity-50 cursor-pointer"
            >
              {loading ? "변경 중..." : "새 비밀번호로 저장하기"}
            </button>

            <div className="text-center">
              <Link href="/login" className="text-xs font-bold text-slate-500 hover:underline">
                로그인 화면으로 돌아가기
              </Link>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
