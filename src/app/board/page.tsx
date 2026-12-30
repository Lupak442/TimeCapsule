"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  Grid3X3,
  KeyRound,
  Lock,
  LogOut,
  MessageCircleHeart,
  RefreshCw,
  Send,
  Upload,
  User,
  X,
} from "lucide-react";
import {
  WpfAccountRow,
  WpfBoardMode,
  WpfCheerRow,
  WpfGoalCell,
  WpfUserBoardState,
  findWpfFriendByCode,
  loginWpfAccount,
  pullWpfAccount,
  pullWpfCheers,
  pushWpfBoard,
  sendWpfCheer,
  uploadWpfMobilePhoto,
} from "@/lib/wpfSync";
import { formatBytes } from "@/lib/imageCompress";

const SESSION_KEY = "lockin_wpf_mobile_uid_v1";

function getModeLabel(mode: WpfBoardMode): string {
  if (mode === 1) return "📅 월별 로드맵";
  if (mode === 2) return "🎲 5×5 빙고";
  return "🎯 만다라트";
}

export default function MobileBoardPage() {
  const [account, setAccount] = useState<WpfAccountRow | null>(null);
  const [board, setBoard] = useState<WpfUserBoardState | null>(null);
  const [activeMode, setActiveMode] = useState<WpfBoardMode>(0);
  const [cheers, setCheers] = useState<WpfCheerRow[]>([]);
  const [loadingSession, setLoadingSession] = useState(true);

  // Login form state
  const [nameInput, setNameInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submittingLogin, setSubmittingLogin] = useState(false);

  // Sync & UI state
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [selectedPillar, setSelectedPillar] = useState<number>(0);
  const [subTab, setSubTab] = useState<"board" | "cheers" | "friend">("board");

  // Cell verify modal state
  const [editingCell, setEditingCell] = useState<WpfGoalCell | null>(null);
  const [cellTitle, setCellTitle] = useState("");
  const [cellMemo, setCellMemo] = useState("");
  const [cellPhotoUrl, setCellPhotoUrl] = useState<string | null>(null);
  const [cellVisibility, setCellVisibility] = useState<number>(1);
  const [compressBadge, setCompressBadge] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  // Friend lookup state
  const [friendCode, setFriendCode] = useState("");
  const [foundFriend, setFoundFriend] = useState<WpfAccountRow | null>(null);
  const [selectedFriendCell, setSelectedFriendCell] = useState<WpfGoalCell | null>(null);
  const [friendCheerMsg, setFriendCheerMsg] = useState("");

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
    const list = await pullWpfCheers(row.user_id);
    setCheers(list);
  };

  // Auto-restore remembered session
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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setSubmittingLogin(true);
    try {
      const res = await loginWpfAccount(nameInput, pinInput);
      if (!res.ok || !res.account) {
        setLoginError(res.error ?? "로그인에 실패했습니다.");
        return;
      }
      window.localStorage.setItem(SESSION_KEY, res.account.user_id);
      await applyAccount(res.account);
      showToast(`${res.account.name}님의 PC 보드를 불러왔어요!`);
    } finally {
      setSubmittingLogin(false);
    }
  };

  const handleLogout = () => {
    window.localStorage.removeItem(SESSION_KEY);
    setAccount(null);
    setBoard(null);
    setPinInput("");
  };

  const handleRefresh = async () => {
    if (!account) return;
    setSyncing(true);
    try {
      const latest = await pullWpfAccount(account.user_id);
      if (latest) {
        await applyAccount(latest);
        showToast("클라우드 최신 데이터로 동기화되었습니다!");
      }
    } finally {
      setSyncing(false);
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
    return { done, total, pct };
  }, [activeCells]);

  const mandalartPillars = useMemo(() => {
    if (!board) return [];
    const list: { index: number; name: string; color: string; tasks: WpfGoalCell[] }[] = [];
    for (let p = 0; p < 8; p++) {
      const header = board.MandalartCells.find((c) => c.IsPillarHeader && c.PillarIndex === p);
      const tasks = board.MandalartCells.filter(
        (c) => !c.IsCore && !c.IsPillarHeader && c.PillarIndex === p
      );
      list.push({
        index: p,
        name: header?.Title ?? `영역 ${p + 1}`,
        color: header?.AccentHex ?? "#4F46E5",
        tasks,
      });
    }
    return list;
  }, [board]);

  const openCellModal = (cell: WpfGoalCell) => {
    setEditingCell(cell);
    setCellTitle(cell.Title);
    setCellMemo(cell.Memo ?? "");
    setCellPhotoUrl(cell.PhotoPath ?? null);
    setCellVisibility(cell.Visibility ?? 1);
    setCompressBadge(null);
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
    if (!board || !account || !editingCell) return;

    const patchList = (list: WpfGoalCell[]) =>
      list.map((c) => {
        if (c.Id !== editingCell.Id) return c;
        return {
          ...c,
          Title: board.IsLocked ? c.Title : cellTitle.trim() || c.Title,
          Memo: cellMemo.trim(),
          PhotoPath: cellPhotoUrl,
          Visibility: cellVisibility,
          IsCompleted: markCompleted,
          VerifiedAt: markCompleted ? new Date().toISOString() : null,
        };
      });

    const nextBoard: WpfUserBoardState = {
      ...board,
      MandalartCells: activeMode === 0 ? patchList(board.MandalartCells) : board.MandalartCells,
      RoadmapCells: activeMode === 1 ? patchList(board.RoadmapCells) : board.RoadmapCells,
      BingoCells: activeMode === 2 ? patchList(board.BingoCells) : board.BingoCells,
    };

    setBoard(nextBoard);
    setEditingCell(null);

    const ok = await pushWpfBoard(account.user_id, nextBoard);
    showToast(
      ok
        ? "클라우드 저장 완료! PC 바탕화면 앱에도 바로 동기화돼요 ✨"
        : "저장 중 오류가 발생했습니다."
    );
  };

  const handleSearchFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendCode.trim()) return;
    const found = await findWpfFriendByCode(friendCode);
    if (!found) {
      showToast("해당 초대 코드를 가진 친구를 찾을 수 없습니다.");
      return;
    }
    setFoundFriend(found);
  };

  const handleSendFriendCheer = async (emoji: string, customMsg?: string) => {
    if (!foundFriend || !account) return;
    const msg = (customMsg ?? friendCheerMsg).trim() || `${emoji} 응원 보냄!`;
    const ok = await sendWpfCheer({
      owner_id: foundFriend.user_id,
      goal_id: selectedFriendCell?.Id ?? null,
      goal_title: selectedFriendCell?.Title ?? null,
      sender_nickname: account.name,
      emoji,
      message: msg,
    });
    if (ok) {
      setFriendCheerMsg("");
      const targetLabel = selectedFriendCell ? `[${selectedFriendCell.Title}]에 ` : "";
      showToast(`${foundFriend.name}님의 ${targetLabel}${emoji} 응원을 보냈어요! (PC 앱에 바로 표시됩니다)`);
    }
  };

  if (loadingSession) {
    return (
      <div className="py-16 text-center text-xs font-bold text-slate-400">
        PC 연동 보드를 불러오는 중...
      </div>
    );
  }

  // LOGIN SCREEN (Name + 6-Digit PIN)
  if (!account || !board) {
    return (
      <div className="mx-auto max-w-md py-4 space-y-5">
        <section className="rounded-3xl bg-slate-900 p-6 text-white shadow-lg">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/25 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-indigo-200 uppercase">
            <Grid3X3 className="h-3 w-3" /> PC WPF ↔ MOBILE SYNC
          </span>
          <h1 className="mt-2.5 text-xl font-black tracking-tight">
            모바일 만다라트 · 사진 인증
          </h1>
          <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
            PC 바탕화면 앱과 동일한 <strong>이름 + 6자리 PIN</strong>으로 로그인하면,
            밖에서 폰으로 찍은 인증샷이 PC 만다라트에 그대로 동기화됩니다!
          </p>
        </section>

        <form
          onSubmit={handleLogin}
          className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              이름 (닉네임)
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="PC 앱에서 가입한 이름"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              6자리 숫자 PIN 번호
            </label>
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

          {loginError && (
            <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
              {loginError}
            </p>
          )}

          <button
            type="submit"
            disabled={submittingLogin}
            className="w-full rounded-2xl bg-slate-900 py-3.5 text-sm font-extrabold text-white hover:bg-indigo-600 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submittingLogin ? "연결 중..." : "내 만다라트 보드 열기"}
          </button>
        </form>
      </div>
    );
  }

  const enabledModes: WpfBoardMode[] =
    board.EnabledModes?.length > 0 ? board.EnabledModes : [board.Mode ?? 0];

  return (
    <div className="space-y-4">
      {toast && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {/* Top Sync Hero Card */}
      <section className="rounded-3xl bg-slate-900 p-5 text-white shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
              ☁️ PC WPF 실시간 연동 · #{account.invite_code}
            </span>
            <h1 className="mt-2 text-lg font-black tracking-tight">
              {account.name}님의 {board.TargetYear} 보드
            </h1>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={syncing}
              className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/25 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              동기화
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="로그아웃"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-slate-300 hover:bg-rose-500/30 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Overall Gauge */}
        <div>
          <div className="flex items-end justify-between text-xs">
            <span className="text-slate-300 font-semibold">{getModeLabel(activeMode)}</span>
            <span className="font-black text-emerald-400 text-lg">
              {stats.pct}%{" "}
              <span className="text-xs font-semibold text-slate-300">
                ({stats.done}/{stats.total}칸)
              </span>
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-emerald-400 transition-all duration-500"
              style={{ width: `${stats.pct}%` }}
            />
          </div>
        </div>

        {/* Enabled Multi-Board Mode Switcher */}
        {enabledModes.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {enabledModes.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setActiveMode(m)}
                className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                  activeMode === m
                    ? "bg-white text-slate-900"
                    : "bg-white/10 text-slate-300 hover:bg-white/20"
                }`}
              >
                {getModeLabel(m)}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Sub-navigation: My Board / Received Cheers / Cheer Friend */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setSubTab("board")}
          className={`rounded-xl py-2 text-xs font-extrabold cursor-pointer ${
            subTab === "board" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
          }`}
        >
          📊 내 보드
        </button>
        <button
          type="button"
          onClick={() => setSubTab("cheers")}
          className={`rounded-xl py-2 text-xs font-extrabold cursor-pointer ${
            subTab === "cheers" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
          }`}
        >
          💌 받은 응원 ({cheers.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("friend")}
          className={`rounded-xl py-2 text-xs font-extrabold cursor-pointer ${
            subTab === "friend" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
          }`}
        >
          👥 친구 응원
        </button>
      </div>

      {/* TAB 1: MOBILE BOARD VIEW */}
      {subTab === "board" && (
        <>
          {activeMode === 0 && (
            <div className="space-y-3">
              {/* 8-Pillar Selector Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {mandalartPillars.map((p) => {
                  const doneCnt = p.tasks.filter((t) => t.IsCompleted).length;
                  const active = selectedPillar === p.index;
                  return (
                    <button
                      key={p.index}
                      type="button"
                      onClick={() => setSelectedPillar(p.index)}
                      style={{
                        borderColor: active ? p.color : undefined,
                      }}
                      className={`rounded-2xl border-2 p-3 text-left transition-all cursor-pointer ${
                        active
                          ? "bg-white shadow-sm"
                          : "border-slate-200 bg-white/70 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="text-[11px] font-black text-slate-500">
                          {doneCnt}/8
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-extrabold text-slate-900 truncate">
                        {p.name}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Selected Pillar's 8 Actionable Tasks */}
              {mandalartPillars[selectedPillar] && (
                <div className="rounded-3xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-black text-slate-900">
                      {mandalartPillars[selectedPillar].name} (8개 실천 과제)
                    </h2>
                    <span className="text-[11px] font-bold text-indigo-600">
                      칸 터치 → 사진 인증
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {mandalartPillars[selectedPillar].tasks.map((cell) => (
                      <button
                        key={cell.Id}
                        type="button"
                        onClick={() => openCellModal(cell)}
                        className={`relative overflow-hidden rounded-2xl border p-3.5 text-left min-h-[88px] flex flex-col justify-between transition-all active:scale-[0.98] cursor-pointer ${
                          cell.IsCompleted
                            ? "border-emerald-400 bg-emerald-50/70"
                            : "border-slate-200 bg-slate-50/50 hover:bg-white"
                        }`}
                      >
                        {cell.PhotoPath && cell.PhotoPath.startsWith("http") && (
                          <>
                            <img
                              src={cell.PhotoPath}
                              alt={cell.Title}
                              loading="lazy"
                              className="absolute inset-0 h-full w-full object-cover opacity-80"
                            />
                            <div className="absolute inset-0 bg-slate-950/55" />
                          </>
                        )}
                        <div className="relative z-10 flex items-center justify-between">
                          {cell.Visibility === 0 ? (
                            <Lock className="h-3 w-3 text-slate-400" />
                          ) : (
                            <span />
                          )}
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
                          {cell.Title}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeMode === 1 && (
            <div className="grid grid-cols-2 gap-2.5">
              {activeCells.map((cell) => (
                <button
                  key={cell.Id}
                  type="button"
                  onClick={() => openCellModal(cell)}
                  className={`relative overflow-hidden rounded-2xl border p-4 text-left min-h-[96px] flex flex-col justify-between cursor-pointer ${
                    cell.IsCompleted
                      ? "border-emerald-400 bg-emerald-50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  {cell.PhotoPath?.startsWith("http") && (
                    <>
                      <img
                        src={cell.PhotoPath}
                        alt={cell.Title}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover opacity-80"
                      />
                      <div className="absolute inset-0 bg-slate-950/55" />
                    </>
                  )}
                  <span
                    className={`relative z-10 text-[10px] font-black ${
                      cell.PhotoPath?.startsWith("http") ? "text-emerald-300" : "text-indigo-600"
                    }`}
                  >
                    {cell.Index + 1}월 {cell.IsCompleted ? "✓" : ""}
                  </span>
                  <p
                    className={`relative z-10 text-xs font-extrabold leading-snug ${
                      cell.PhotoPath?.startsWith("http") ? "text-white" : "text-slate-900"
                    }`}
                  >
                    {cell.Title}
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
                  <span
                    className={`relative z-10 text-[10px] font-extrabold leading-tight line-clamp-3 ${
                      cell.PhotoPath?.startsWith("http") ? "text-white" : ""
                    }`}
                  >
                    {cell.Title}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 2: RECEIVED CHEERS */}
      {subTab === "cheers" && (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 space-y-2.5">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
            <MessageCircleHeart className="h-4 w-4 text-indigo-600" />
            친구들이 보낸 응원 ({cheers.length})
          </h2>
          {cheers.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              아직 도착한 응원이 없습니다. 초대 코드({account.invite_code})를 친구에게 공유해 보세요!
            </p>
          ) : (
            cheers.map((c) => (
              <div
                key={c.id}
                className="flex items-start gap-2.5 rounded-2xl bg-slate-50 border border-slate-100 p-3"
              >
                <span className="text-xl">{c.emoji}</span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-indigo-600">
                    {c.sender_nickname}
                    {c.goal_title ? ` · [${c.goal_title}]` : ""}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-700">{c.message}</p>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* TAB 3: CHEER FRIEND BY INVITE CODE */}
      {subTab === "friend" && (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 space-y-4">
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
              찾기
            </button>
          </form>

          {foundFriend && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
              <div>
                <p className="text-sm font-black text-slate-900">
                  {foundFriend.name}님의 2027 보드
                </p>
                <p className="text-[11px] text-slate-500">
                  초대 코드 #{foundFriend.invite_code} · 아래 목표를 눌러 특정 목표에 댓글 달기
                </p>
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
                {(foundFriend.board_json?.MandalartCells ?? [])
                  .filter((c) => !c.IsCore && !c.IsPillarHeader && c.Visibility !== 0 && c.Title)
                  .slice(0, 16)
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
                  placeholder="응원 댓글 남기기..."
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
            </div>
          )}
        </section>
      )}

      {/* CELL PHOTO VERIFICATION MODAL */}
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
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900"
            />

            {/* Photo Preview */}
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 aspect-[4/3] flex items-center justify-center">
              {cellPhotoUrl && (cellPhotoUrl.startsWith("http") || cellPhotoUrl.startsWith("data:")) ? (
                <img
                  src={cellPhotoUrl}
                  alt="인증 사진"
                  className="h-full w-full object-contain"
                />
              ) : (
                <p className="text-xs text-slate-400">
                  카메라로 찍거나 갤러리에서 사진을 선택하세요
                </p>
              )}
              {uploadingPhoto && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs font-bold text-white">
                  720px 압축 & 클라우드 업로드 중...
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
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Camera className="h-4 w-4 text-indigo-600" /> 카메라 촬영
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Upload className="h-4 w-4 text-indigo-600" /> 갤러리 선택
              </button>
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handlePhotoFile}
              />
              <input
                ref={galleryRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoFile}
              />
            </div>

            {/* 3-Tier Visibility */}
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
                    cellVisibility === opt.v
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500"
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
                ✅ 인증 완료 & PC 보드 동기화
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
