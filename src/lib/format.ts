export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((v) => String(v).padStart(2, "0")).join(":");
}

export function getYearDDay(targetYear = 2027): {
  daysLeft: number;
  label: string;
  progressOfYear: number;
} {
  const now = new Date();
  const startOfYear = new Date(targetYear, 0, 1);
  const endOfYear = new Date(targetYear, 11, 31, 23, 59, 59);

  if (now < startOfYear) {
    const diff = Math.ceil((startOfYear.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return {
      daysLeft: 365,
      label: `2027 시작까지 D-${diff}`,
      progressOfYear: 0,
    };
  }
  if (now > endOfYear) {
    return {
      daysLeft: 0,
      label: `${targetYear} 완료`,
      progressOfYear: 100,
    };
  }
  const daysLeft = Math.ceil((endOfYear.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const totalMs = endOfYear.getTime() - startOfYear.getTime();
  const elapsedMs = now.getTime() - startOfYear.getTime();
  const progressOfYear = Math.min(100, Math.max(0, Math.round((elapsedMs / totalMs) * 100)));
  return {
    daysLeft,
    label: `D-${daysLeft}`,
    progressOfYear,
  };
}

export function getReportDDay(targetYear = 2027): {
  isNaturallyUnlocked: boolean;
  daysUntilUnlock: number;
} {
  const now = new Date();
  const unlockDate = new Date(targetYear, 11, 25, 0, 0, 0); // Dec 25
  if (now >= unlockDate) {
    return { isNaturallyUnlocked: true, daysUntilUnlock: 0 };
  }
  const daysUntilUnlock = Math.ceil(
    (unlockDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );
  return { isNaturallyUnlocked: false, daysUntilUnlock };
}

export function formatKoreanDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(
    d.getDate()
  ).padStart(2, "0")}`;
}
