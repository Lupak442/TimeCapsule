"use client";

import React from "react";
import { Globe, Lock, Users } from "lucide-react";
import { Visibility } from "@/types";

export const VISIBILITY_META: Record<
  Visibility,
  { label: string; shortLabel: string; desc: string; badgeClass: string }
> = {
  private: {
    label: "나만 보기",
    shortLabel: "비공개",
    desc: "남 몰래 혼자만의 비밀 목표로 간직해요",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
  friends: {
    label: "친구만 공개",
    shortLabel: "친구 공개",
    desc: "초대한 친구에게만 보여주고 응원받아요",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  public: {
    label: "전체 공개",
    shortLabel: "전체 공개",
    desc: "누구에게나 공개해 강한 동기부여를 얻어요",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

export function resolveVisibility(
  visibility?: Visibility,
  isPublic?: boolean
): Visibility {
  if (visibility) return visibility;
  return isPublic === false ? "private" : "friends";
}

export function VisibilityIcon({
  visibility,
  className = "h-3.5 w-3.5",
}: {
  visibility: Visibility;
  className?: string;
}) {
  if (visibility === "private") return <Lock className={className} />;
  if (visibility === "friends") return <Users className={className} />;
  return <Globe className={className} />;
}

interface VisibilityPickerProps {
  value: Visibility;
  onChange: (next: Visibility) => void;
  compact?: boolean;
}

export function VisibilityPicker({
  value,
  onChange,
  compact = false,
}: VisibilityPickerProps) {
  const options: Visibility[] = ["private", "friends", "public"];

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1">
        {options.map((opt) => {
          const meta = VISIBILITY_META[opt];
          const active = value === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              className={`flex items-center justify-center gap-1 rounded-xl font-bold transition-all cursor-pointer ${
                compact ? "py-1.5 text-[11px]" : "py-2 text-xs"
              } ${
                active
                  ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-900/5"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <VisibilityIcon visibility={opt} className="h-3.5 w-3.5 shrink-0" />
              <span>{meta.label}</span>
            </button>
          );
        })}
      </div>
      {!compact && (
        <p className="text-[11px] text-slate-500 px-1">
          {VISIBILITY_META[value].desc}
        </p>
      )}
    </div>
  );
}
