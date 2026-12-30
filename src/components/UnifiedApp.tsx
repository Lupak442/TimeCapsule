"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  HelpCircle,
  KeyRound,
  LayoutGrid,
  Lock,
  LogOut,
  MessageCircleHeart,
  Pause,
  Play,
  RefreshCw,
  Send,
  Upload,
  User,
  Users,
  X,
} from "lucide-react";
import {
  WpfAccountRow,
  WpfBoardMode,
  WpfCheerRow,
  WpfGoalCell,
  WpfUserBoardState,
  createDefaultWpfBoard,
  findWpfFriendByCode,
  loginWpfAccount,
  markWpfCheersRead,
  pullWpfAccount,
  pullWpfCheers,
  pushWpfBoard,
  registerWpfAccount,
  sendWpfCheer,
  uploadWpfMobilePhoto,
} from "@/lib/wpfSync";
import { formatBytes } from "@/lib/imageCompress";

const SESSION_KEY = "lockin_wpf_mobile_uid_v1";
const TOTAL_SLIDES = 4;

type MainTab = "board" | "setup" | "friends" | "report";

function getModeLabel(mode: WpfBoardMode): string {
  if (mode === 1) return "📅 월별 로드맵";
  if (mode === 2) return "🎲 5×5 빙고";
  return "🎯 만다라트";
}

export function UnifiedApp() {
  const [account, setAccount] = useState<WpfAccountRow | null>(null);
  const [board, setBoard] = useState<WpfUserBoardState | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>("board");
  const [activeMode, setActiveMode] = useState<WpfBoardMode>(0);
  const [cheers, setCheers] = useState<WpfCheerRow[]>([]);
  const [loadingSession, setLoadingSession] = useState(true);

  // Auth form
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [nameInput, setNameInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // UI state
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [selectedPillar, setSelectedPillar] = useState(0);
  const [cheerInboxOpen, setCheerInboxOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [localReadIds, setLocalReadIds] = useState<string[]>([]);
  const [modalGoalCheers, setModalGoalCheers] = useState<WpfCheerRow[]>([]);

  // Setup pillar names draft
  const [pillarNames, setPillarNames] = useState<string[]>(Array(8).fill(""));

  // Cell verify modal
  const [editingCell, setEditingCell] = useState<WpfGoalCell | null>(null);
  const [cellTitle, setCellTitle] = useState("");
  const [cellMemo, setCellMemo] = useState("");
  const [cellPhotoUrl, setCellPhotoUrl] = useState<string | null>(null);
  const [cellVisibility, setCellVisibility] = useState<number>(1);
  const [compressBadge, setCompressBadge] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  // Friends Hub
  const [friendCode, setFriendCode] = useState("");
  const [foundFriend, setFoundFriend] = useState<WpfAccountRow | null>(null);
  const [friendMode, setFriendMode] = useState<WpfBoardMode>(0);
  const [selectedFriendCell, setSelectedFriendCell] = useState<WpfGoalCell | null>(null);
  const [friendCheers, setFriendCheers] = useState<WpfCheerRow[]>([]);
  const [friendCheerMsg, setFriendCheerMsg] = useState("");

  // Year-end Report Auto-Play
  const [slideIndex, setSlideIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [slideTick, setSlideTick] = useState(0);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const applyAccount = async (row: WpfAccountRow) => {
    setAccount(row);
    setBoard(row.board_json);
    const modes =
      row.board_json.EnabledModes?.length > 0
        ? row.board_json.EnabledModes
        : [row.board_json.Mode ?? 0];
    setActiveMode(modes.includes(row.board_json.Mode) ? row.board_json.Mode : modes[0]);

    const pNames = Array.from({ length: 8 }, (_, p) => {
      const h = row.board_json.MandalartCells?.find(
        (c) => c.IsPillarHeader && c.PillarIndex === p
      );
      return h?.Title ?? `영역 ${p + 1}`;
    });
    setPillarNames(pNames);

    const list = await pullWpfCheers(row.user_id);
    setCheers(list);
    try {
      const saved = window.localStorage.getItem(`wpf_read_cheers_${row.user_id}`);
      if (saved) setLocalReadIds(JSON.parse(saved));
    } catch {}
  };

  const isCheerUnread = (c: WpfCheerRow) =>
    c.is_read !== true && !localReadIds.includes(c.id);

  const unreadCheers = useMemo(
    () => cheers.filter((c) => c.is_read !== true && !localReadIds.includes(c.id)),
    [cheers, localReadIds]
  );

  const unreadGoalIds = useMemo(() => {
    const s = new Set<string>();
    for (const c of unreadCheers) {
      if (c.goal_id) s.add(c.goal_id);
    }
    return s;
  }, [unreadCheers]);

  const markCheersAsRead = async (ids?: string[]) => {
    if (!account) return;
    const targetIds = ids ?? unreadCheers.map((c) => c.id);
    if (targetIds.length === 0) return;

    const merged = Array.from(new Set([...localReadIds, ...targetIds]));
    setLocalReadIds(merged);
    try {
      window.localStorage.setItem(`wpf_read_cheers_${account.user_id}`, JSON.stringify(merged));
    } catch {}
    setCheers((prev) =>
      prev.map((c) => (targetIds.includes(c.id) ? { ...c, is_read: true } : c))
    );
    await markWpfCheersRead(account.user_id, targetIds);
  };

  useEffect(() => {
    const savedUid = window.localStorage.getItem(SESSION_KEY);
    if (!savedUid) {
      setLoadingSession(false);
      return;
    }
    pullWpfAccount(savedUid)
      .then(async (row) => {
        if (row && row.board_json?.MandalartCells?.length === 81) {
          await applyAccount(row);
        }
      })
      .finally(() => setLoadingSession(false));
  }, []);

  // Auto-play timer on Report tab (matches WPF 4.5s per slide)
  useEffect(() => {
    if (activeTab !== "report" || !autoPlay) return;
    const id = window.setInterval(() => {
      setSlideTick((prev) => {
        const next = prev + (50 / 4500) * 100;
        if (next >= 100) {
          setSlideIndex((s) => (s + 1) % TOTAL_SLIDES);
          return 0;
        }
        return next;
      });
    }, 50);
    return () => window.clearInterval(id);
  }, [activeTab, autoPlay]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (authMode === "signup" && pinInput !== pinConfirm) {
      setAuthError("PIN 번호 확인이 서로 일치하지 않습니다.");
      return;
    }
    setSubmittingAuth(true);
    try {
      const res =
        authMode === "signup"
          ? await registerWpfAccount(nameInput, pinInput)
          : await loginWpfAccount(nameInput, pinInput);

      if (!res.ok || !res.account) {
        setAuthError(res.error ?? "인증에 실패했습니다.");
        return;
      }
      if (rememberMe) {
        window.localStorage.setItem(SESSION_KEY, res.account.user_id);
      }
      await applyAccount(res.account);
      showToast(`${res.account.name}님 환영합니다! PC 앱과 실시간 동기화됩니다.`);
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLogout = () => {
    window.localStorage.removeItem(SESSION_KEY);
    setAccount(null);
    setBoard(null);
    setPinInput("");
    setPinConfirm("");
    setActiveTab("board");
  };

  const handleSync = async () => {
    if (!account) return;
    setSyncing(true);
    try {
      const latest = await pullWpfAccount(account.user_id);
      if (latest) {
        await applyAccount(latest);
        showToast("☁️ 클라우드 최신 데이터로 동기화되었습니다!");
      }
    } finally {
      setSyncing(false);
    }
  };

  const saveBoardCloud = async (nextBoard: WpfUserBoardState, msg?: string) => {
    if (!account) return;
    setBoard(nextBoard);
    const ok = await pushWpfBoard(account.user_id, nextBoard);
    if (msg) {
      showToast(ok ? msg : "저장 중 네트워크 오류가 발생했습니다.");
    }
  };

  const activeCells = useMemo(() => {
    if (!board) return [];
    if (activeMode === 1) return board.RoadmapCells ?? [];
    if (activeMode === 2) return board.BingoCells ?? [];
    return board.MandalartCells ?? [];
  }, [board, activeMode]);

  const stats = useMemo(() => {
    const actionable = activeCells.filter((c) => !c.IsCore && !c.IsPillarHeader);
    const done = actionable.filter((c) => c.IsCompleted).length;
    const total = Math.max(1, actionable.length);
    const pct = Math.round((done / total) * 100);
    return { done, total, pct, actionable };
  }, [activeCells]);

  const mandalartPillars = useMemo(() => {
    if (!board) return [];
    return Array.from({ length: 8 }, (_, p) => {
      const header = board.MandalartCells.find((c) => c.IsPillarHeader && c.PillarIndex === p);
      const tasks = board.MandalartCells.filter(
        (c) => !c.IsCore && !c.IsPillarHeader && c.PillarIndex === p
      );
      const done = tasks.filter((t) => t.IsCompleted).length;
      return {
        index: p,
        name: header?.Title ?? `영역 ${p + 1}`,
        color: header?.AccentHex ?? "#4F46E5",
        tasks,
        done,
        pct: Math.round((done / Math.max(1, tasks.length)) * 100),
      };
    });
  }, [board]);

  // Cell edit/verify handlers
  const openCellModal = (cell: WpfGoalCell) => {
    setEditingCell(cell);
    setCellTitle(cell.Title);
    setCellMemo(cell.Memo ?? "");
    setCellPhotoUrl(cell.PhotoPath ?? null);
    setCellVisibility(cell.Visibility ?? 1);
    setCompressBadge(null);

    const cellCheers = cheers.filter((c) => c.goal_id === cell.Id);
    setModalGoalCheers(cellCheers);
    const unreadIds = cellCheers.filter(isCheerUnread).map((c) => c.id);
    if (unreadIds.length > 0) {
      void markCheersAsRead(unreadIds);
    }
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !account) return;
    setUploadingPhoto(true);
    try {
      const res = await uploadWpfMobilePhoto(file, account.user_id);
      setCellPhotoUrl(res.url);
      const savedPct =
        res.originalBytes > res.compressedBytes
          ? Math.round((1 - res.compressedBytes / res.originalBytes) * 100)
          : 0;
      setCompressBadge(
        `✨ 720px 압축 (${res.width}×${res.height}) · ${formatBytes(
          res.originalBytes
        )} → ${formatBytes(res.compressedBytes)} (${savedPct}% 절감)`
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveCell = async (markCompleted: boolean) => {
    if (!board || !editingCell) return;
    const patchList = (list: WpfGoalCell[]) =>
      list.map((c) => {
        if (c.Id !== editingCell.Id) return c;
        const shouldComplete =
          markCompleted && (board.IsLocked || Boolean(cellPhotoUrl) || c.IsCompleted);
        return {
          ...c,
          Title: board.IsLocked ? c.Title : cellTitle.trim(),
          Memo: cellMemo.trim(),
          PhotoPath: cellPhotoUrl,
          Visibility: cellVisibility,
          IsCompleted: shouldComplete,
          VerifiedAt: shouldComplete ? new Date().toISOString() : null,
        };
      });

    const nextBoard: WpfUserBoardState = {
      ...board,
      MandalartCells: activeMode === 0 ? patchList(board.MandalartCells) : board.MandalartCells,
      RoadmapCells: activeMode === 1 ? patchList(board.RoadmapCells) : board.RoadmapCells,
      BingoCells: activeMode === 2 ? patchList(board.BingoCells) : board.BingoCells,
    };

    setEditingCell(null);
    await saveBoardCloud(nextBoard, "☁️ 저장 완료! PC '27년 목표' 앱에도 즉시 반영됩니다.");
  };

  // Setup handlers
  const handleToggleEnabledMode = async (mode: WpfBoardMode) => {
    if (!board) return;
    const current = board.EnabledModes?.length > 0 ? [...board.EnabledModes] : [board.Mode ?? 0];
    let nextModes: WpfBoardMode[];
    if (current.includes(mode)) {
      if (current.length <= 1) {
        showToast("최소 1개 이상의 보드 방식은 선택되어 있어야 합니다.");
        return;
      }
      nextModes = current.filter((m) => m !== mode);
    } else {
      nextModes = [...current, mode];
    }
    const nextActive = nextModes.includes(activeMode) ? activeMode : nextModes[0];
    setActiveMode(nextActive);
    await saveBoardCloud({ ...board, EnabledModes: nextModes, Mode: nextActive });
  };

  const handleSavePillarNames = async () => {
    if (!board) return;
    const nextMandalart = board.MandalartCells.map((c) => {
      if (c.PillarIndex >= 0 && c.PillarIndex < 8) {
        const updated = pillarNames[c.PillarIndex]?.trim();
        if (updated) {
          return { ...c, PillarName: updated, Title: c.IsPillarHeader ? updated : c.Title };
        }
      }
      return c;
    });
    await saveBoardCloud({ ...board, MandalartCells: nextMandalart }, "8대 영역 이름이 PC와 동기화되었습니다!");
  };

  const handleClearAllGoals = async () => {
    if (!board) return;
    if (!window.confirm("모든 실천 목표와 인증 기록을 비울까요?")) return;
    const clear = (list: WpfGoalCell[]) =>
      list.map((c) =>
        !c.IsCore && !c.IsPillarHeader
          ? { ...c, Title: "", IsCompleted: false, PhotoPath: null, Memo: "", VerifiedAt: null }
          : c
      );
    await saveBoardCloud(
      {
        ...board,
        IsLocked: false,
        MandalartCells: clear(board.MandalartCells),
        RoadmapCells: clear(board.RoadmapCells),
        BingoCells: clear(board.BingoCells),
      },
      "모든 목표를 비웠습니다. 내 보드에서 직접 입력해 보세요!"
    );
    setActiveTab("board");
  };

  const handleResetPreset = async () => {
    if (!board || !account) return;
    if (!window.confirm("27년 기본 예시 목표로 다시 채울까요?")) return;
    const fresh = createDefaultWpfBoard(account.user_id, account.name, account.invite_code);
    fresh.EnabledModes = board.EnabledModes;
    await saveBoardCloud(fresh, "기본 예시 목표로 채워졌습니다!");
    setActiveTab("board");
  };

  const handleToggleLock = async () => {
    if (!board || !account) return;
    if (board.IsLocked && !account.is_admin) return;
    const nextLocked = !board.IsLocked;
    await saveBoardCloud(
      { ...board, IsLocked: nextLocked, LockedAt: nextLocked ? new Date().toISOString() : null },
      nextLocked ? "🔒 27년 계획이 봉인되었습니다!" : "🔓 [관리자] 잠금이 해제되었습니다."
    );
  };

  // Friends handlers
  const handleSearchFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendCode.trim()) return;
    const found = await findWpfFriendByCode(friendCode);
    if (!found) {
      showToast("해당 초대 코드를 가진 친구를 찾을 수 없습니다.");
      return;
    }
    setFoundFriend(found);
    setFriendMode(found.board_json?.EnabledModes?.[0] ?? 0);
    setSelectedFriendCell(null);
    const list = await pullWpfCheers(found.user_id);
    setFriendCheers(list);
  };

  const alreadyCommentedOnTarget = useMemo(() => {
    if (!account || !foundFriend) return false;
    const targetGoalId = selectedFriendCell?.Id ?? null;
    return friendCheers.some(
      (c) =>
        c.sender_nickname.trim().toLowerCase() === account.name.trim().toLowerCase() &&
        (c.goal_id ?? null) === targetGoalId
    );
  }, [account, foundFriend, friendCheers, selectedFriendCell]);

  const handleSendFriendCheer = async (emoji: string, customMsg?: string) => {
    if (!foundFriend || !account) return;
    if (alreadyCommentedOnTarget) {
      showToast("이미 이 목표에 응원을 남겼어요! (목표당 1인 1회만 가능)");
      return;
    }
    const msg = (customMsg ?? friendCheerMsg).trim() || `${emoji} 응원 보냄!`;
    const res = await sendWpfCheer({
      owner_id: foundFriend.user_id,
      goal_id: selectedFriendCell?.Id ?? null,
      goal_title: selectedFriendCell?.Title ?? null,
      sender_nickname: account.name,
      emoji,
      message: msg,
    });
    if (res.ok) {
      setFriendCheerMsg("");
      const updated = await pullWpfCheers(foundFriend.user_id);
      setFriendCheers(updated);
      showToast(`${foundFriend.name}님에게 ${emoji} 응원을 보냈어요!`);
    } else {
      showToast(res.error ?? "응원 전송에 실패했습니다.");
    }
  };

  const handleCopyInviteCode = async () => {
    if (!account) return;
    try {
      await navigator.clipboard.writeText(account.invite_code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {}
  };

  if (loadingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-xs font-bold text-slate-400">
        27년 목표 불러오는 중...
      </div>
    );
  }

  // ===========================================================================
  // AUTH SCREEN (Matches WPF AuthWindow 1:1 — Name + 6-Digit PIN)
  // ===========================================================================
  if (!account || !board) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
          <div className="bg-slate-900 p-6 text-white flex items-center gap-3.5">
            <img
              src="/app-icon.png"
              alt="27년 목표"
              className="h-12 w-12 rounded-2xl shadow-md shrink-0"
            />
            <div>
              <p className="text-[10px] font-black tracking-wider text-indigo-300">
                27년 목표 · PC &amp; 모바일 연동
              </p>
              <h1 className="text-lg font-black tracking-tight">나만의 27년 목표 시작하기</h1>
              <p className="text-[11px] text-slate-400">
                이름과 6자리 숫자 PIN으로 간편 로그인
              </p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError(null);
                }}
                className={`rounded-lg py-2 text-xs font-black cursor-pointer ${
                  authMode === "login" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
                }`}
              >
                로그인
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signup");
                  setAuthError(null);
                }}
                className={`rounded-lg py-2 text-xs font-black cursor-pointer ${
                  authMode === "signup" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
                }`}
              >
                회원가입
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">이름 (닉네임)</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="이름 입력"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">6자리 숫자 PIN 번호</label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="숫자 6자리"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm font-bold tracking-widest text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {authMode === "signup" && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">PIN 번호 확인</label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={pinConfirm}
                    onChange={(e) => setPinConfirm(e.target.value)}
                    placeholder="한 번 더 입력"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm font-bold tracking-widest text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-300"
              />
              로그인 상태 유지 (자동 로그인)
            </label>

            {authError && (
              <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={submittingAuth}
              className="w-full rounded-2xl bg-slate-900 py-3.5 text-sm font-black text-white hover:bg-indigo-600 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submittingAuth
                ? "연결 중..."
                : authMode === "signup"
                ? "회원가입 완료 & 시작하기"
                : "로그인하고 보드 열기"}
            </button>

            <div className="text-center pt-1">
              <Link href="/help" className="text-xs font-bold text-slate-400 hover:text-indigo-600">
                📱 핸드폰 바탕화면 앱 설치 가이드 보기
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const enabledModes: WpfBoardMode[] =
    board.EnabledModes?.length > 0 ? board.EnabledModes : [board.Mode ?? 0];
  const donutCircumference = 2 * Math.PI * 36;
  const donutOffset = donutCircumference * (1 - stats.pct / 100);

  const TABS: { id: MainTab; label: string; icon: React.ElementType }[] = [
    { id: "board", label: "내 보드", icon: LayoutGrid },
    { id: "setup", label: "계획 셋업", icon: Compass },
    { id: "friends", label: "친구 허브", icon: Users },
    { id: "report", label: "연말 결산", icon: Award },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar (Exact WPF Twin!) */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white shadow-sm">
        <div className="mx-auto max-w-4xl flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <img src="/app-icon.png" alt="27년 목표" className="h-8 w-8 rounded-xl shadow-xs" />
            <div className="leading-tight">
              <p className="text-sm font-black tracking-tight">27년 목표</p>
              <p className="text-[10px] text-slate-400">
                {account.name} · ☁️ PC 실시간 연동
              </p>
            </div>
          </div>

          {/* Desktop 4 Tabs */}
          <nav className="hidden md:flex items-center gap-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    active ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-slate-700 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">동기화</span>
            </button>
            <Link
              href="/help"
              title="앱 설치 도움말"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              <HelpCircle className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="로그아웃"
              className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-slate-700 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">로그아웃</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full mx-auto max-w-4xl px-4 pt-4 pb-24 md:pb-10 space-y-4">
        {toast && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" />
            {toast}
          </div>
        )}

        {/* =================================================================
            TAB 1: 📊 내 보드 · 차트
           ================================================================= */}
        {activeTab === "board" && (
          <div className="space-y-4">
            {/* Top Analytics Strip (Donut + KPI + Multi-Board Tabs + Cheer Inbox) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <section className="md:col-span-5 rounded-3xl bg-slate-900 p-5 text-white flex items-center gap-4 shadow-sm">
                {/* Donut Progress Ring */}
                <div className="relative h-24 w-24 shrink-0">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 88 88">
                    <circle cx="44" cy="44" r="36" fill="none" stroke="#1e293b" strokeWidth="9" />
                    <circle
                      cx="44"
                      cy="44"
                      r="36"
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={donutCircumference}
                      strokeDashoffset={donutOffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-black leading-none">{stats.pct}%</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">달성률</span>
                  </div>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                    {getModeLabel(activeMode)} · {board.IsLocked ? "🔒 봉인됨" : "✏️ 작성 중"}
                  </span>
                  <h2 className="text-base font-black truncate">{board.CoreGoalTitle}</h2>
                  <p className="text-sm font-extrabold text-emerald-400">
                    {stats.done} / {stats.total}칸 달성
                  </p>
                  <button
                    type="button"
                    onClick={() => setCheerInboxOpen((v) => !v)}
                    className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/25 px-2.5 py-1 text-[11px] font-bold text-indigo-200 hover:bg-indigo-500/40 cursor-pointer"
                  >
                    <MessageCircleHeart className="h-3.5 w-3.5" />
                    받은 응원 ({cheers.length})
                    {unreadCheers.length > 0 && (
                      <span className="inline-flex items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-black leading-none text-white">
                        N {unreadCheers.length}
                      </span>
                    )}
                  </button>
                </div>
              </section>

              {/* Pillar Progress Bars + Multi-Board Mode Switcher */}
              <section className="md:col-span-7 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-black text-slate-900">영역별 달성률 차트</h3>
                  <div className="flex flex-wrap gap-1">
                    {enabledModes.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setActiveMode(m)}
                        className={`rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer ${
                          activeMode === m
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {getModeLabel(m)}
                      </button>
                    ))}
                  </div>
                </div>

                {activeMode === 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {mandalartPillars.map((p) => {
                      const hasUnreadInPillar = p.tasks.some((t) => unreadGoalIds.has(t.Id));
                      return (
                        <button
                          key={p.index}
                          type="button"
                          onClick={() => setSelectedPillar(p.index)}
                          className={`relative rounded-xl border p-2 text-left transition-all cursor-pointer ${
                            selectedPillar === p.index
                              ? "border-indigo-500 bg-indigo-50/50"
                              : "border-slate-100 bg-slate-50 hover:bg-slate-100"
                          }`}
                        >
                          {hasUnreadInPillar && (
                            <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-xs">
                              N
                            </span>
                          )}
                          <div className="flex items-center justify-between text-[10px] font-bold">
                            <span className="truncate text-slate-800">{p.name}</span>
                            <span className="text-slate-500 shrink-0 ml-1">{p.done}/8</span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${p.pct}%`, backgroundColor: p.color }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    아래 칸을 터치해 720px 자동 압축 사진 인증을 진행하세요!
                  </p>
                )}
              </section>
            </div>

            {/* Received Cheers Expandable Panel */}
            {cheerInboxOpen && (
              <section className="rounded-3xl border border-indigo-200 bg-white p-4 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-slate-900">💌 친구들이 보낸 응원함</h3>
                    {unreadCheers.length > 0 && (
                      <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white">
                        NEW {unreadCheers.length}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadCheers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void markCheersAsRead()}
                        className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-extrabold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                      >
                        ✓ 모두 읽음
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCheerInboxOpen(false)}
                      className="text-xs font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      닫기 ✕
                    </button>
                  </div>
                </div>
                {cheers.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    아직 도착한 응원이 없습니다. 초대 코드({account.invite_code})를 공유해 보세요!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {cheers.map((c) => {
                      const unread = isCheerUnread(c);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => unread && void markCheersAsRead([c.id])}
                          className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                            unread
                              ? "border-rose-200 bg-rose-50/60 hover:bg-rose-50"
                              : "border-slate-100 bg-slate-50"
                          }`}
                        >
                          <span className="text-xl">{c.emoji}</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="text-[11px] font-extrabold text-indigo-600 truncate">
                                {c.sender_nickname}
                                {c.goal_title ? ` · [${c.goal_title}]` : ""}
                              </p>
                              {unread && (
                                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white">
                                  N
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-700">{c.message}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Board Area */}
            {activeMode === 0 && mandalartPillars[selectedPillar] && (
              <section
                className="rounded-3xl border-2 bg-white p-4 shadow-xs space-y-3"
                style={{ borderColor: mandalartPillars[selectedPillar].color }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: mandalartPillars[selectedPillar].color }}
                    />
                    <h3 className="text-sm font-black text-slate-900">
                      {mandalartPillars[selectedPillar].name} (8개 실천 과제)
                    </h3>
                  </div>
                  <span className="text-[11px] font-bold text-indigo-600">
                    칸 터치 → 사진 인증
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {mandalartPillars[selectedPillar].tasks.map((cell) => (
                    <button
                      key={cell.Id}
                      type="button"
                      onClick={() => openCellModal(cell)}
                      className={`relative overflow-hidden rounded-2xl border p-3.5 text-left min-h-[92px] flex flex-col justify-between transition-all active:scale-[0.98] cursor-pointer ${
                        cell.IsCompleted
                          ? "border-emerald-400 bg-emerald-50/70"
                          : "border-slate-200 bg-slate-50/60 hover:bg-white"
                      }`}
                    >
                      {cell.PhotoPath?.startsWith("http") && (
                        <>
                          <img
                            src={cell.PhotoPath}
                            alt={cell.Title}
                            loading="lazy"
                            className="absolute inset-0 h-full w-full object-cover opacity-85"
                          />
                          <div className="absolute inset-0 bg-slate-950/55" />
                        </>
                      )}
                      <div className="relative z-10 flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          {cell.Visibility === 0 && (
                            <Lock className="h-3 w-3 text-slate-400" />
                          )}
                          {unreadGoalIds.has(cell.Id) && (
                            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-xs">
                              N
                            </span>
                          )}
                        </div>
                        {cell.IsCompleted && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        )}
                      </div>
                      <p
                        className={`relative z-10 text-xs font-extrabold leading-snug ${
                          cell.PhotoPath?.startsWith("http")
                            ? "text-white"
                            : cell.IsCompleted
                            ? "text-emerald-900"
                            : "text-slate-800"
                        }`}
                      >
                        {cell.Title || "빈 목표 (눌러서 입력)"}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {activeMode === 1 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {activeCells.map((cell) => (
                  <button
                    key={cell.Id}
                    type="button"
                    onClick={() => openCellModal(cell)}
                    className={`relative overflow-hidden rounded-2xl border p-4 text-left min-h-[100px] flex flex-col justify-between cursor-pointer ${
                      cell.IsCompleted ? "border-emerald-400 bg-emerald-50" : "border-slate-200 bg-white"
                    }`}
                  >
                    {cell.PhotoPath?.startsWith("http") && (
                      <>
                        <img
                          src={cell.PhotoPath}
                          alt={cell.Title}
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover opacity-85"
                        />
                        <div className="absolute inset-0 bg-slate-950/55" />
                      </>
                    )}
                    <div className="relative z-10 flex items-center justify-between">
                      <span
                        className={`text-[11px] font-black ${
                          cell.PhotoPath?.startsWith("http") ? "text-emerald-300" : "text-indigo-600"
                        }`}
                      >
                        {cell.Index + 1}월 {cell.IsCompleted ? "✓" : ""}
                      </span>
                      {unreadGoalIds.has(cell.Id) && (
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-xs">
                          N
                        </span>
                      )}
                    </div>
                    <p
                      className={`relative z-10 text-xs font-extrabold leading-snug ${
                        cell.PhotoPath?.startsWith("http") ? "text-white" : "text-slate-900"
                      }`}
                    >
                      {cell.Title || `${cell.Index + 1}월 목표 입력`}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {activeMode === 2 && (
              <div className="grid grid-cols-5 gap-1.5 rounded-3xl border border-slate-200 bg-white p-2.5">
                {activeCells.map((cell) => (
                  <button
                    key={cell.Id}
                    type="button"
                    onClick={() => openCellModal(cell)}
                    className={`relative overflow-hidden aspect-square rounded-xl border p-1.5 flex items-center justify-center text-center cursor-pointer ${
                      cell.IsCompleted
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    {cell.PhotoPath?.startsWith("http") && (
                      <>
                        <img
                          src={cell.PhotoPath}
                          alt={cell.Title}
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-slate-950/55" />
                      </>
                    )}
                    {unreadGoalIds.has(cell.Id) && (
                      <span className="absolute top-1 right-1 z-20 inline-flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-xs">
                        N
                      </span>
                    )}
                    <span
                      className={`relative z-10 text-[10px] font-extrabold leading-tight line-clamp-3 ${
                        cell.PhotoPath?.startsWith("http") ? "text-white" : ""
                      }`}
                    >
                      {cell.Title || "빈 칸"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =================================================================
            TAB 2: 🧭 계획 셋업 (Multi-Board + 8-Pillar Editor + Lock)
           ================================================================= */}
        {activeTab === "setup" && (
          <div className="space-y-4">
            <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-sm font-black text-slate-900">
                1. 올해 목표 보드 방식 선택 (복수 선택 가능)
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {([0, 1, 2] as WpfBoardMode[]).map((m) => {
                  const selected = enabledModes.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleToggleEnabledMode(m)}
                      className={`rounded-2xl border-2 p-3 text-center transition-all cursor-pointer ${
                        selected
                          ? "border-indigo-500 bg-indigo-50/70 text-indigo-900"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      <p className="text-xs font-black">
                        {selected ? "✓ " : ""}
                        {getModeLabel(m)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-slate-900">
                  2. 만다라트 8대 영역 이름 직접 수정
                </h2>
                <button
                  type="button"
                  onClick={handleSavePillarNames}
                  className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-indigo-600 cursor-pointer"
                >
                  저장
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {pillarNames.map((val, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={val}
                    onChange={(e) => {
                      const copy = [...pillarNames];
                      copy[idx] = e.target.value;
                      setPillarNames(copy);
                    }}
                    placeholder={`영역 ${idx + 1}`}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleClearAllGoals}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 cursor-pointer"
                >
                  🧹 전체 목표 한 번에 비우기
                </button>
                <button
                  type="button"
                  onClick={handleResetPreset}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ✨ 기본 예시 목표 다시 채우기
                </button>
              </div>
            </section>

            <section className="rounded-3xl bg-slate-900 p-5 text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-black">
                  3. {board.IsLocked ? "계획 봉인 완료됨" : "계획 확정 및 봉인"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  봉인하면 목표 수정이 잠기고 사진 인증 모드로 전환됩니다.
                </p>
              </div>
              <button
                type="button"
                disabled={board.IsLocked && !account.is_admin}
                onClick={handleToggleLock}
                className="rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-300 disabled:opacity-50 cursor-pointer"
              >
                {board.IsLocked
                  ? account.is_admin
                    ? "🔓 [관리자] 잠금 해제"
                    : "🔒 27년 계획 봉인 완료"
                  : "🔒 계획 확정 및 봉인하기"}
              </button>
            </section>
          </div>
        )}

        {/* =================================================================
            TAB 3: 👥 친구 허브 (Invite Code + Multi-Board + Goal Comments)
           ================================================================= */}
        {activeTab === "friends" && (
          <div className="space-y-4">
            <section className="rounded-3xl bg-slate-900 p-5 text-white flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold text-slate-400">내 초대 코드</p>
                <p className="font-mono text-xl font-black tracking-widest text-emerald-400">
                  {account.invite_code}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyInviteCode}
                className="inline-flex items-center gap-1 rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-slate-900 cursor-pointer"
              >
                {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCode ? "복사됨" : "코드 복사"}
              </button>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-4 space-y-3">
              <form onSubmit={handleSearchFriend} className="flex gap-2">
                <input
                  type="text"
                  value={friendCode}
                  onChange={(e) => setFriendCode(e.target.value.toUpperCase())}
                  placeholder="친구 8자리 초대 코드 입력"
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs font-bold uppercase text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-600 cursor-pointer"
                >
                  놀러가기
                </button>
              </form>

              {foundFriend && (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-black text-slate-900">
                        {foundFriend.name}님의 27년 보드
                      </p>
                      <p className="text-[11px] text-slate-500">
                        목표를 선택하면 해당 목표에 댓글을 남길 수 있어요
                      </p>
                    </div>
                    <div className="flex gap-1">
                      {(foundFriend.board_json?.EnabledModes ?? [0]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setFriendMode(m);
                            setSelectedFriendCell(null);
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold cursor-pointer ${
                            friendMode === m ? "bg-indigo-600 text-white" : "bg-white text-slate-600"
                          }`}
                        >
                          {getModeLabel(m)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Selectable Friend Public Goals */}
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setSelectedFriendCell(null)}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                        !selectedFriendCell
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      전체 응원
                    </button>
                    {(friendMode === 1
                      ? foundFriend.board_json?.RoadmapCells
                      : friendMode === 2
                      ? foundFriend.board_json?.BingoCells
                      : foundFriend.board_json?.MandalartCells ?? []
                    )
                      ?.filter((c) => !c.IsCore && !c.IsPillarHeader && c.Visibility !== 0 && c.Title)
                      .slice(0, 20)
                      .map((cell) => (
                        <button
                          key={cell.Id}
                          type="button"
                          onClick={() => setSelectedFriendCell(cell)}
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                            selectedFriendCell?.Id === cell.Id
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white text-slate-700 border-slate-200"
                          }`}
                        >
                          {cell.IsCompleted ? "✓ " : ""}
                          {cell.Title}
                        </button>
                      ))}
                  </div>

                  {/* Cheer & Comment Bar (1 per person per goal) */}
                  {alreadyCommentedOnTarget ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
                      ✓ 이미 {selectedFriendCell ? `[${selectedFriendCell.Title}]에` : "전체 응원에"} 응원을 남겼어요! (목표당 1인 1회 제한 · 다른 목표를 선택해 응원해 보세요)
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-1.5">
                        {["👏", "🔥", "💪", "🎉"].map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => handleSendFriendCheer(em, `${em} 응원해요!`)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm hover:bg-indigo-50 cursor-pointer"
                          >
                            {em}
                          </button>
                        ))}
                      </div>

                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={friendCheerMsg}
                          onChange={(e) => setFriendCheerMsg(e.target.value)}
                          placeholder={
                            selectedFriendCell
                              ? `[${selectedFriendCell.Title}]에 댓글 남기기... (1인 1회)`
                              : `${foundFriend.name}님에게 응원 남기기... (1인 1회)`
                          }
                          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSendFriendCheer("💬")}
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white hover:bg-indigo-600 cursor-pointer"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}

                  {/* Filtered Friend Comments */}
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pt-1">
                    {friendCheers
                      .filter((c) => !selectedFriendCell || c.goal_id === selectedFriendCell.Id)
                      .map((c) => (
                        <div
                          key={c.id}
                          className="flex items-start gap-2 rounded-xl bg-white border border-slate-100 p-2.5 text-xs"
                        >
                          <span>{c.emoji}</span>
                          <div>
                            <p className="font-extrabold text-indigo-600 text-[11px]">
                              {c.sender_nickname}
                              {c.goal_title ? ` · [${c.goal_title}]` : ""}
                            </p>
                            <p className="text-slate-700">{c.message}</p>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* =================================================================
            TAB 4: 🎬 연말 결산 (Auto-Play Segmented Slideshow!)
           ================================================================= */}
        {activeTab === "report" && (
          <section className="rounded-3xl bg-slate-900 p-5 sm:p-7 text-white shadow-xl min-h-[460px] flex flex-col justify-between space-y-5">
            {/* Segmented Story Progress Bars */}
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-1.5">
                {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSlideIndex(idx);
                      setSlideTick(0);
                    }}
                    className="h-1.5 rounded-full bg-slate-700 overflow-hidden cursor-pointer"
                  >
                    <div
                      className="h-full bg-emerald-400 transition-all duration-75"
                      style={{
                        width:
                          idx < slideIndex
                            ? "100%"
                            : idx === slideIndex
                            ? `${slideTick}%`
                            : "0%",
                      }}
                    />
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-indigo-300">27년 목표 · 연말 결산 브리핑</span>
                <button
                  type="button"
                  onClick={() => setAutoPlay((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-emerald-300 cursor-pointer"
                >
                  {autoPlay ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {autoPlay ? "자동 재생 중" : "일시정지"}
                </button>
              </div>
            </div>

            {/* Slide Body */}
            <div className="flex-1 flex items-center justify-center py-4 text-center">
              {slideIndex === 0 && (
                <div className="space-y-3">
                  <img src="/app-icon.png" alt="27년 목표" className="mx-auto h-20 w-20 rounded-3xl shadow-xl" />
                  <p className="text-xs font-black tracking-widest text-emerald-300">2027 ANNUAL REPORT</p>
                  <h2 className="text-2xl sm:text-3xl font-black leading-tight">
                    {account.name}님의 27년 목표<br />연말 결산 브리핑
                  </h2>
                  <p className="text-xs text-slate-300">{board.CoreGoalTitle}</p>
                </div>
              )}

              {slideIndex === 1 && (
                <div className="w-full max-w-md space-y-4">
                  <p className="text-6xl font-black text-emerald-400">{stats.pct}%</p>
                  <p className="text-base font-extrabold">
                    총 {stats.total}개의 목표 중 {stats.done}개를 완수했어요!
                  </p>
                  <div className="space-y-2 text-left">
                    {mandalartPillars
                      .slice()
                      .sort((a, b) => b.pct - a.pct)
                      .slice(0, 4)
                      .map((p) => (
                        <div key={p.index}>
                          <div className="flex justify-between text-xs font-bold mb-1">
                            <span>{p.name}</span>
                            <span className="text-emerald-300">{p.done}/8 ({p.pct}%)</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${p.pct}%`, backgroundColor: p.color }}
                            />
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {slideIndex === 2 && (
                <div className="w-full space-y-3">
                  <h3 className="text-base font-black">1년의 인증 사진 모자이크</h3>
                  {stats.actionable.filter((c) => c.PhotoPath?.startsWith("http")).length === 0 ? (
                    <p className="text-xs text-slate-400 py-8">
                      아직 업로드된 인증 사진이 없습니다.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {stats.actionable
                        .filter((c) => c.PhotoPath?.startsWith("http"))
                        .slice(0, 9)
                        .map((c) => (
                          <div key={c.Id} className="rounded-xl bg-white p-1 text-slate-900">
                            <img
                              src={c.PhotoPath!}
                              alt={c.Title}
                              className="aspect-square w-full rounded-lg object-cover"
                            />
                            <p className="mt-1 text-[10px] font-bold truncate">{c.Title}</p>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {slideIndex === 3 && (
                <div className="space-y-3">
                  <p className="text-xs font-black tracking-widest text-indigo-300">FINAL REPORT CARD</p>
                  <h2 className="text-3xl font-black">
                    {account.name} · 등급{" "}
                    {stats.pct >= 80 ? "S" : stats.pct >= 50 ? "A+" : stats.pct >= 25 ? "A" : "B+"}
                  </h2>
                  <p className="text-sm font-bold text-emerald-400">
                    완료 {stats.done}/{stats.total}칸 ({stats.pct}%)
                  </p>
                  <p className="text-xs text-slate-400">
                    PC `27년 목표.exe`에서 PNG 이미지로 저장할 수 있어요!
                  </p>
                </div>
              )}
            </div>

            {/* Bottom Controls */}
            <div className="flex items-center justify-between pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setSlideTick(0);
                  setSlideIndex((s) => Math.max(0, s - 1));
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" /> 이전
              </button>
              <button
                type="button"
                onClick={() => {
                  setSlideTick(0);
                  setSlideIndex((s) => (s + 1) % TOTAL_SLIDES);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-slate-900 cursor-pointer"
              >
                다음 <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Mobile Bottom Navigation (Exact 4 WPF Tabs!) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-md grid-cols-4 h-16">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-bold cursor-pointer ${
                  active ? "text-indigo-600" : "text-slate-400"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Cell Photo Verification Modal */}
      {editingCell && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setEditingCell(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-2xl max-h-[92vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-indigo-600">
                  {editingCell.PillarName} · 720px 자동 압축
                </p>
                <h3 className="text-base font-black text-slate-900">목표 인증하기</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              value={cellTitle}
              readOnly={board.IsLocked}
              onChange={(e) => setCellTitle(e.target.value)}
              placeholder="목표 내용 입력"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900"
            />

            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 aspect-[4/3] flex items-center justify-center">
              {cellPhotoUrl && (cellPhotoUrl.startsWith("http") || cellPhotoUrl.startsWith("data:")) ? (
                <img src={cellPhotoUrl} alt="인증 사진" className="h-full w-full object-contain" />
              ) : (
                <p className="text-xs text-slate-400">카메라 촬영 또는 갤러리 선택</p>
              )}
              {uploadingPhoto && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/55 text-xs font-bold text-white">
                  720px 압축 &amp; 클라우드 업로드 중...
                </div>
              )}
            </div>

            {compressBadge && (
              <p className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
                {compressBadge}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <Camera className="h-4 w-4 text-indigo-600" /> 카메라 촬영
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <Upload className="h-4 w-4 text-indigo-600" /> 갤러리 선택
              </button>
              <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoFile} />
              <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoFile} />
            </div>

            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-bold">
              {[
                { v: 0, label: "🔒 나만 보기" },
                { v: 1, label: "👥 친구 공개" },
                { v: 2, label: "🌍 전체 공개" },
              ].map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setCellVisibility(opt.v)}
                  className={`rounded-lg py-1.5 cursor-pointer ${
                    cellVisibility === opt.v ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={cellMemo}
              onChange={(e) => setCellMemo(e.target.value)}
              placeholder="한 줄 회고 메모"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
            />

            {/* Goal-specific received comments (auto-marked read when modal opens) */}
            {modalGoalCheers.length > 0 && (
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3 space-y-2">
                <p className="text-[11px] font-black text-indigo-700">
                  💌 이 목표에 도착한 친구 응원 ({modalGoalCheers.length})
                </p>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {modalGoalCheers.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start gap-2 rounded-xl bg-white border border-indigo-100 p-2 text-xs"
                    >
                      <span>{c.emoji}</span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-indigo-600">
                          {c.sender_nickname}
                        </p>
                        <p className="text-slate-700">{c.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              {editingCell.IsCompleted && (
                <button
                  type="button"
                  onClick={() => handleSaveCell(false)}
                  className="rounded-xl border border-rose-200 px-3 py-3 text-xs font-bold text-rose-600 cursor-pointer"
                >
                  미완료로
                </button>
              )}
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => handleSaveCell(true)}
                className="flex-1 rounded-xl bg-slate-900 py-3 text-xs font-extrabold text-white hover:bg-indigo-600 disabled:opacity-50 cursor-pointer"
              >
                ✅ 저장 &amp; PC 보드 동기화
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
