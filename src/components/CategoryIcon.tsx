"use client";

import React from "react";
import { CATEGORY_MAP } from "@/data/goalTemplates";
import { GoalCategory } from "@/types";

interface CategoryIconProps {
  category: GoalCategory;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  xs: "h-4 w-4 rounded-md",
  sm: "h-6 w-6 rounded-lg",
  md: "h-10 w-10 rounded-xl",
  lg: "h-14 w-14 rounded-2xl",
};

export function CategoryIcon({
  category,
  size = "sm",
  className = "",
}: CategoryIconProps) {
  const meta = CATEGORY_MAP[category];
  return (
    <img
      src={meta.iconPath}
      alt={meta.label}
      className={`${SIZE_CLASSES[size]} object-cover shrink-0 shadow-xs ring-1 ring-slate-900/5 bg-white ${className}`}
    />
  );
}
