"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Eye, Lock, Sparkles } from "lucide-react";
import { ASSISTANTS } from "@/data/assistants";

interface WelcomeGateProps {
  onEnterDemo: () => void;
}

export function WelcomeGate({ onEnterDemo }: WelcomeGateProps) {
  return (
    <div className="mx-auto max-w-lg py-4 space-y-5">
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 sm:p-8 text-white shadow-2xl text-center space-y-5"
      >
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 18 }}
          className="mx-auto h-28 w-28 overflow-hidden rounded-3xl ring-2 ring-emerald-400/40 shadow-2xl"
        >
          <img
            src="/assets/capsule-hero.jpg"
            alt="LOCK-IN 2027 타임캡슐"
            className="h-full w-full object-cover"
          />
        </motion.div>

        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-black tracking-widest uppercase text-emerald-300">
            <Lock className="h-3 w-3" /> LOCK-IN 2027 TIME CAPSULE
          </span>
          <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight leading-tight">
            봉인하고, 증명하고,<br />12월에 화려하게 결산하세요
          </h1>
          <p className="mt-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
            목표는 24시간 뒤 수정 불가능하게 봉인됩니다.<br />
            나만의 전담 AI 비서와 함께 1년을 채우고 연말정산 피날레를 열어보세요!
          </p>
        </div>

        {/* 6 Assistant Portraits Preview Strip */}
        <div className="pt-1">
          <div className="flex items-center justify-center -space-x-2">
            {ASSISTANTS.map((a) => (
              <img
                key={a.id}
                src={a.avatarPath}
                alt={a.name}
                title={`${a.name} (${a.role})`}
                className="h-11 w-11 rounded-full object-cover ring-2 ring-slate-900 shadow-md"
              />
            ))}
          </div>
          <p className="mt-2 text-[11px] font-semibold text-indigo-200">
            6명의 전담 비서 캐릭터 · 3단계 공개 범위 · 연말 랩드 브리핑
          </p>
        </div>

        <div className="space-y-2.5 pt-2">
          <Link
            href="/login"
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-black text-slate-900 shadow-lg hover:bg-indigo-50 transition-colors"
          >
            <Sparkles className="h-4 w-4 text-indigo-600" />
            내 2027 타임캡슐 시작하기 (로그인 / 가입)
            <ArrowRight className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={onEnterDemo}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 py-3 text-xs font-bold text-slate-200 hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            로그인 없이 먼저 체험해 보기 (데모 모드)
          </button>
        </div>
      </motion.section>
    </div>
  );
}
