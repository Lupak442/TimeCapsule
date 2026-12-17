"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  User,
} from "lucide-react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Supabase 환경변수가 아직 설정되지 않았습니다.");
      return;
    }

    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      if (mode === "reset") {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/reset-password`,
          }
        );
        if (resetErr) throw resetErr;
        setInfo(
          "비밀번호 재설정 메일을 보냈어요! 메일함의 링크를 클릭해 새 비밀번호를 설정해 주세요."
        );
      } else if (mode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              nickname: nickname.trim() || email.split("@")[0] || "2027 도전자",
            },
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.session) {
          router.push("/");
        } else {
          setInfo(
            "가입 확인 메일을 보냈어요! 이메일의 인증 링크를 클릭한 뒤 로그인해 주세요."
          );
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        router.push("/");
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "인증 처리 중 오류가 발생했습니다.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: "google" | "kakao") => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setError(null);
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    if (oauthErr) setError(oauthErr.message);
  };

  return (
    <div className="mx-auto max-w-md py-4 space-y-5">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl bg-slate-900 p-6 text-white shadow-lg"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500 text-white">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <p className="font-mono text-[10px] tracking-[0.2em] text-indigo-300 uppercase">
              LOCK-IN 2027 · ACCOUNT
            </p>
            <h1 className="text-lg font-black tracking-tight">
              내 타임캡슐 로그인
            </h1>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-300 leading-relaxed">
          로그인하면 모든 목표, 인증샷, 친구 응원 기록이 클라우드(Supabase)에 안전하게 저장되고 PC·모바일 어디서든 동기화됩니다.
        </p>
      </motion.section>

      {!configured ? (
        <section className="rounded-3xl border border-amber-200 bg-amber-50 p-5 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-extrabold text-amber-900">
                현재 로컬 데모 모드로 실행 중입니다
              </h2>
              <p className="text-xs text-amber-800 leading-relaxed">
                실제 로그인과 클라우드 DB를 사용하려면 프로젝트 루트에{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-bold">
                  .env.local
                </code>{" "}
                파일을 만들고 Supabase URL과 Anon Key를 입력한 뒤 개발 서버를 재시작해 주세요.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 p-3.5 font-mono text-[11px] text-slate-200 overflow-x-auto">
            <p className="text-slate-400"># .env.local</p>
            <p>NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co</p>
            <p>NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...</p>
          </div>

          <Link
            href="/"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl bg-slate-900 py-3 text-xs font-extrabold text-white hover:bg-indigo-600 transition-colors"
          >
            로컬 데모 모드로 계속 사용하기
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      ) : (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setInfo(null);
              }}
              className={`rounded-xl py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                mode === "signin"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
                setInfo(null);
              }}
              className={`rounded-xl py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                mode === "signup"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              회원가입
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "signup" && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  닉네임
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="친구들에게 보일 닉네임"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                이메일
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {mode !== "reset" && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-600">
                    비밀번호
                  </label>
                  {mode === "signin" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("reset");
                        setError(null);
                        setInfo(null);
                      }}
                      className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      비밀번호를 잊으셨나요?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6자 이상 입력"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            {info && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-slate-900 py-3.5 text-sm font-extrabold text-white hover:bg-indigo-600 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loading
                ? "처리 중..."
                : mode === "reset"
                ? "비밀번호 재설정 메일 보내기"
                : mode === "signin"
                ? "이메일로 로그인"
                : "2027 타임캡슐 시작하기"}
            </button>
          </form>

          {/* OAuth Divider */}
          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-[11px] font-semibold text-slate-400">
                또는 소셜 계정으로 간편 시작
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleOAuth("google")}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Google 로그인
            </button>
            <button
              type="button"
              onClick={() => handleOAuth("kakao")}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#FEE500] py-2.5 text-xs font-extrabold text-[#191919] hover:brightness-95 cursor-pointer"
            >
              카카오 로그인
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
