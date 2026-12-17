"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { VerifyForm } from "@/components/VerifyModal";

export default function VerifyPage() {
  const router = useRouter();

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link
          href="/"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">인증샷 업로드</h1>
          <p className="text-xs text-slate-500">사진으로 오늘의 성취를 타임캡슐에 봉인하세요</p>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <VerifyForm onSuccess={() => router.push("/")} />
      </div>
    </div>
  );
}
