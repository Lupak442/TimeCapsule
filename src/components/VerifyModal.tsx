"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Camera, CheckCircle2, Image as ImageIcon, Sparkles, Upload, X } from "lucide-react";
import { useTimeCapsule } from "@/lib/store";
import { CATEGORY_MAP } from "@/data/goalTemplates";
import { SAMPLE_UPLOAD_PHOTOS } from "@/lib/mockData";
import { uploadVerificationImage, UploadedImageResult } from "@/lib/supabase";
import { formatBytes } from "@/lib/imageCompress";
import { VisibilityPicker } from "@/components/VisibilityPicker";
import { getAssistant } from "@/data/assistants";
import { Visibility } from "@/types";

interface VerifyFormProps {
  initialGoalId?: string | null;
  onSuccess?: () => void;
}

export function VerifyForm({ initialGoalId, onSuccess }: VerifyFormProps) {
  const { goals, profile, addVerification } = useTimeCapsule();
  const activeGoals = useMemo(() => goals.filter((g) => !g.is_dropped), [goals]);

  const [selectedGoalId, setSelectedGoalId] = useState<string>("");
  const [imageUrl, setImageUrl] = useState<string>(SAMPLE_UPLOAD_PHOTOS[0].url);
  const [compressInfo, setCompressInfo] = useState<UploadedImageResult | null>(null);
  const [memo, setMemo] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("friends");
  const assistant = getAssistant(profile.assistant_id);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stampState, setStampState] = useState<{
    visible: boolean;
    justCompleted: boolean;
    goalTitle: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialGoalId && activeGoals.some((g) => g.id === initialGoalId)) {
      setSelectedGoalId(initialGoalId);
    } else if (activeGoals.length > 0 && !selectedGoalId) {
      const firstIncomplete = activeGoals.find((g) => !g.is_completed) ?? activeGoals[0];
      setSelectedGoalId(firstIncomplete.id);
    }
  }, [initialGoalId, activeGoals, selectedGoalId]);

  const selectedGoal = activeGoals.find((g) => g.id === selectedGoalId);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const result = await uploadVerificationImage(file, profile.id);
      setImageUrl(result.url);
      setCompressInfo(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "사진 업로드에 실패했습니다.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoal) {
      setError("인증할 목표를 선택해 주세요.");
      return;
    }
    if (!imageUrl) {
      setError("인증 사진을 선택하거나 촬영해 주세요.");
      return;
    }

    const { justCompleted } = addVerification(
      selectedGoal.id,
      imageUrl,
      memo.trim() || `${selectedGoal.title} 인증 완료!`,
      visibility
    );

    setStampState({
      visible: true,
      justCompleted,
      goalTitle: selectedGoal.title,
    });

    window.setTimeout(() => {
      setStampState(null);
      setMemo("");
      onSuccess?.();
    }, 1500);
  };

  if (stampState?.visible) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div
          className={`animate-stamp flex h-28 w-28 flex-col items-center justify-center rounded-full border-4 ${
            stampState.justCompleted
              ? "border-emerald-500 bg-emerald-50 text-emerald-600"
              : "border-indigo-500 bg-indigo-50 text-indigo-600"
          }`}
        >
          <CheckCircle2 className="h-10 w-10" />
          <span className="mt-1 text-xs font-black tracking-widest uppercase">
            {stampState.justCompleted ? "COMPLETE!" : "VERIFIED"}
          </span>
        </div>
        <h3 className="mt-5 text-lg font-bold text-slate-900">
          {stampState.justCompleted ? "목표를 100% 달성했어요! 🎉" : "인증샷이 기록되었어요!"}
        </h3>
        <p className="mt-1 text-sm text-slate-500 max-w-xs">{stampState.goalTitle}</p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700">
          <img
            src={assistant.avatarPath}
            alt={assistant.name}
            className="h-6 w-6 rounded-full object-cover"
          />
          <span>{assistant.verifyCheer}</span>
        </div>
      </div>
    );
  }

  if (activeGoals.length === 0) {
    return (
      <div className="py-10 text-center">
        <p className="text-sm text-slate-500">
          인증할 수 있는 진행 중 목표가 없습니다. 먼저 목표를 추가해 주세요.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* 1. Goal Selector */}
      <div>
        <label className="block text-xs font-bold text-slate-600 mb-1.5">
          인증할 목표 선택
        </label>
        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
          {activeGoals.map((goal) => {
            const cat = CATEGORY_MAP[goal.category];
            const selected = goal.id === selectedGoalId;
            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => setSelectedGoalId(goal.id)}
                className={`w-full flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                  selected
                    ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-base shrink-0">{cat.emoji}</span>
                  <span className="text-sm font-semibold text-slate-800 truncate">
                    {goal.title}
                  </span>
                </div>
                <span className="ml-2 shrink-0 text-xs font-bold text-indigo-600">
                  {goal.current_count}/{goal.target_count}
                  {goal.unit}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Photo Upload / Preview */}
      <div>
        <label className="block text-xs font-bold text-slate-600 mb-1.5">
          인증 사진
        </label>
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 aspect-[4/3]">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt="인증 사진 미리보기"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-slate-400">
              <ImageIcon className="h-8 w-8 mb-1" />
              <span className="text-xs">사진을 선택해 주세요</span>
            </div>
          )}
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/45 text-white text-xs font-semibold">
              고화질 WebP 압축 & 업로드 중...
            </div>
          )}
        </div>

        {compressInfo && (
          <div className="mt-2 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
            <span>
              ✨ WebP 고화질 압축 ({compressInfo.width}×{compressInfo.height})
            </span>
            <span>
              {formatBytes(compressInfo.originalBytes)} →{" "}
              {formatBytes(compressInfo.compressedBytes)}
              {compressInfo.originalBytes > compressInfo.compressedBytes && (
                <>
                  {" "}
                  (
                  {Math.round(
                    (1 - compressInfo.compressedBytes / compressInfo.originalBytes) *
                      100
                  )}
                  % 절감)
                </>
              )}
            </span>
          </div>
        )}

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Camera className="h-4 w-4 text-indigo-600" />
            카메라 촬영
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-indigo-600" />
            갤러리에서 선택
          </button>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        {/* Sample quick pick for instant testing */}
        <div className="mt-2.5">
          <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400 mb-1.5">
            <Sparkles className="h-3 w-3" /> 빠른 테스트용 샘플 인증샷
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {SAMPLE_UPLOAD_PHOTOS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setImageUrl(sample.url);
                  setCompressInfo(null);
                }}
                className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  imageUrl === sample.url
                    ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. One-line Memo */}
      <div>
        <label className="block text-xs font-bold text-slate-600 mb-1.5">
          한 줄 코멘트
        </label>
        <input
          type="text"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          maxLength={120}
          placeholder="오늘의 달성 소감을 한 줄로 남겨보세요!"
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
      </div>

      {/* 4. 3-Tier Photo Visibility */}
      <div>
        <label className="block text-xs font-bold text-slate-600 mb-1.5">
          인증 사진 공개 범위
        </label>
        <VisibilityPicker value={visibility} onChange={setVisibility} compact />
      </div>

      {error && (
        <p className="text-xs font-medium text-rose-600">{error}</p>
      )}

      <button
        type="submit"
        disabled={uploading}
        className="w-full rounded-xl bg-slate-900 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-600 disabled:opacity-50 transition-colors cursor-pointer"
      >
        인증 완료 & 달성률 반영하기
      </button>
    </form>
  );
}

export function VerifyModal() {
  const { verifyModalOpen, verifyTargetGoalId, closeVerifyModal } = useTimeCapsule();

  if (!verifyModalOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={closeVerifyModal}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">목표 인증샷 올리기</h2>
            <p className="text-xs text-slate-500">사진과 한 줄 기록으로 달성률을 채워요</p>
          </div>
          <button
            type="button"
            onClick={closeVerifyModal}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <VerifyForm initialGoalId={verifyTargetGoalId} onSuccess={closeVerifyModal} />
      </div>
    </div>
  );
}
