"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  AssistantId,
  CheckInCycle,
  Cheer,
  CheerEmoji,
  FriendBundle,
  Friendship,
  Goal,
  GoalCategory,
  GoalComment,
  GoalType,
  LockState,
  Profile,
  Verification,
  Visibility,
} from "@/types";
import {
  CURRENT_USER_ID,
  DIRECTORY_PROFILES,
  INITIAL_CHEERS,
  INITIAL_COMMENTS,
  INITIAL_FRIENDS,
  INITIAL_GOALS,
  INITIAL_PROFILE,
  INITIAL_VERIFICATIONS,
} from "./mockData";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";

const STORAGE_KEY = "lockin_2027_state_v2";
const GRACE_PERIOD_MS = 24 * 60 * 60 * 1000; // 24 hours

interface PersistedState {
  profile: Profile;
  goals: Goal[];
  verifications: Verification[];
  friends: FriendBundle[];
  cheers: Cheer[];
  comments: GoalComment[];
  previewReportUnlocked: boolean;
}

export interface AuthUserInfo {
  id: string;
  email?: string;
}

export interface CreateGoalInput {
  category: GoalCategory;
  title: string;
  pledge?: string;
  goal_type: GoalType;
  target_count: number;
  unit: string;
  is_public: boolean;
  visibility?: Visibility;
  sealImmediately?: boolean;
}

interface TimeCapsuleContextValue {
  hydrated: boolean;
  isSupabaseMode: boolean;
  authUser: AuthUserInfo | null;
  authLoading: boolean;
  demoBrowsing: boolean;
  enterDemoBrowsing: () => void;
  signOut: () => Promise<void>;
  refreshFromCloud: () => Promise<void>;

  profile: Profile;
  goals: Goal[];
  verifications: Verification[];
  friends: FriendBundle[];
  cheers: Cheer[];
  comments: GoalComment[];
  lockState: LockState;
  getGoalLockState: (goal: Goal) => LockState;
  canEditGoal: (goal: Goal) => boolean;
  hasDraftGoals: boolean;
  overallProgress: number;
  previewReportUnlocked: boolean;
  setPreviewReportUnlocked: (val: boolean) => void;

  // Verify modal state
  verifyModalOpen: boolean;
  verifyTargetGoalId: string | null;
  openVerifyModal: (goalId?: string) => void;
  closeVerifyModal: () => void;

  // Mutations
  addGoal: (input: CreateGoalInput) => { ok: boolean; goal: Goal };
  updateGoal: (
    goalId: string,
    patch: Partial<Pick<Goal, "title" | "pledge" | "category" | "target_count" | "unit" | "is_public">>
  ) => { ok: boolean; error?: string };
  deleteGoal: (goalId: string) => { ok: boolean; error?: string };
  toggleGoalPublic: (goalId: string) => void;
  setGoalVisibility: (goalId: string, visibility: Visibility) => void;
  dropGoal: (goalId: string, reason: string) => void;
  carryOverGoal: (goalId: string, nextYear?: number) => void;
  lockGoals: () => void;
  setCheckInCycle: (cycle: CheckInCycle) => void;
  setAssistant: (assistantId: AssistantId) => void;
  updateNickname: (nickname: string) => void;
  updateAvatar: (avatarUrl: string | null) => void;
  updateYearPhotos: (patch: {
    start_photo_url?: string | null;
    end_photo_url?: string | null;
  }) => void;
  addVerification: (
    goalId: string,
    imageUrl: string,
    memo: string,
    visibility?: Visibility
  ) => {
    verification: Verification;
    justCompleted: boolean;
  };
  deleteVerification: (verificationId: string) => void;
  addFriendByCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  acceptFriend: (friendUserId: string) => void;
  removeFriend: (friendUserId: string) => void;
  toggleCheer: (goalId: string, emoji: CheerEmoji) => void;
  addComment: (goalId: string, content: string) => { ok: boolean; error?: string };
  deleteComment: (commentId: string) => void;
  cloneFriendGoal: (
    friendGoal: Goal,
    friendNickname: string
  ) => { ok: boolean; alreadyExists?: boolean; message: string };

  // Demo helpers
  simulateLockExpired: () => void;
  simulateDraftMode: () => void;
  resetDemoData: () => void;
}

const TimeCapsuleContext = createContext<TimeCapsuleContextValue | null>(null);

function computeLockState(lockedAt: string | null | undefined, nowMs: number): LockState {
  if (!lockedAt) return { status: "draft" };
  if (nowMs === 0) return { status: "locked", lockedAt };
  const lockedMs = new Date(lockedAt).getTime();
  if (Number.isNaN(lockedMs)) return { status: "draft" };
  const elapsed = nowMs - lockedMs;
  if (elapsed < GRACE_PERIOD_MS) {
    return {
      status: "grace",
      remainingMs: Math.max(0, GRACE_PERIOD_MS - elapsed),
      lockedAt,
    };
  }
  return { status: "locked", lockedAt };
}

function getDefaultState(): PersistedState {
  return {
    profile: INITIAL_PROFILE,
    goals: INITIAL_GOALS,
    verifications: INITIAL_VERIFICATIONS,
    friends: INITIAL_FRIENDS,
    cheers: INITIAL_CHEERS,
    comments: INITIAL_COMMENTS,
    previewReportUnlocked: false,
  };
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function TimeCapsuleProvider({ children }: { children: React.ReactNode }) {
  const supabaseMode = isSupabaseConfigured();
  const [state, setState] = useState<PersistedState>(getDefaultState);
  const [hydrated, setHydrated] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(supabaseMode);
  const [demoBrowsing, setDemoBrowsing] = useState<boolean>(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verifyTargetGoalId, setVerifyTargetGoalId] = useState<string | null>(null);

  const loadFromSupabase = useCallback(async (userId: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const [profileRes, goalsRes, versRes, fsRes, cheersRes, commentsRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase
        .from("goals")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("verifications")
        .select("*")
        .eq("user_id", userId)
        .order("verified_at", { ascending: false }),
      supabase
        .from("friendships")
        .select("*")
        .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
      supabase.from("cheers").select("*"),
      supabase
        .from("goal_comments")
        .select("*")
        .order("created_at", { ascending: true }),
    ]);

    const myProfile: Profile = (profileRes.data as Profile | null) ?? {
      id: userId,
      nickname: "2027 도전자",
      avatar_url: null,
      invite_code: userId.slice(0, 8).toUpperCase(),
      check_in_cycle: "weekly",
      target_year: 2027,
      locked_at: null,
    };

    const friendships = (fsRes.data ?? []) as Friendship[];
    const otherIds = Array.from(
      new Set(
        friendships.map((f) =>
          f.requester_id === userId ? f.addressee_id : f.requester_id
        )
      )
    );

    let friendBundles: FriendBundle[] = [];
    if (otherIds.length > 0) {
      const [fProfilesRes, fGoalsRes, fVersRes] = await Promise.all([
        supabase.from("profiles").select("*").in("id", otherIds),
        supabase.from("goals").select("*").in("user_id", otherIds).eq("is_public", true),
        supabase
          .from("verifications")
          .select("*")
          .in("user_id", otherIds)
          .order("verified_at", { ascending: false }),
      ]);

      const fProfiles = (fProfilesRes.data ?? []) as Profile[];
      const fGoals = (fGoalsRes.data ?? []) as Goal[];
      const fVers = (fVersRes.data ?? []) as Verification[];

      friendBundles = friendships
        .map((fs) => {
          const fid = fs.requester_id === userId ? fs.addressee_id : fs.requester_id;
          const prof = fProfiles.find((p) => p.id === fid);
          if (!prof) return null;
          return {
            profile: prof,
            friendship: fs,
            goals: fGoals.filter((g) => g.user_id === fid),
            verifications: fVers.filter((v) => v.user_id === fid),
          };
        })
        .filter(Boolean) as FriendBundle[];
    }

    setState((prev) => ({
      ...prev,
      profile: myProfile,
      goals: (goalsRes.data ?? []) as Goal[],
      verifications: (versRes.data ?? []) as Verification[],
      friends: friendBundles,
      cheers: (cheersRes.data ?? []) as Cheer[],
      comments: (commentsRes.data ?? []) as GoalComment[],
    }));
  }, []);

  // Hydrate LocalStorage (demo mode) OR Supabase Auth session (cloud mode)
  useEffect(() => {
    const now = Date.now();
    setNowMs(now);

    if (supabaseMode) {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setAuthLoading(false);
        setHydrated(true);
        return;
      }

      supabase.auth.getSession().then(async ({ data }) => {
        const u = data.session?.user;
        if (u) {
          setAuthUser({ id: u.id, email: u.email });
          await loadFromSupabase(u.id);
        } else {
          setAuthUser(null);
        }
        setAuthLoading(false);
        setHydrated(true);
      });

      const { data: listener } = supabase.auth.onAuthStateChange(
        async (_event, session) => {
          const u = session?.user;
          if (u) {
            setAuthUser({ id: u.id, email: u.email });
            await loadFromSupabase(u.id);
          } else {
            setAuthUser(null);
            setState(getDefaultState());
          }
        }
      );

      return () => {
        listener.subscription.unsubscribe();
      };
    }

    // Local Demo Mode hydration
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed && parsed.profile && Array.isArray(parsed.goals)) {
          setState({
            ...parsed,
            comments: Array.isArray(parsed.comments) ? parsed.comments : INITIAL_COMMENTS,
          });
          setHydrated(true);
          return;
        }
      }
      const threeHoursAgo = new Date(now - 1000 * 60 * 60 * 3).toISOString();
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === "goal-4" ? { ...g, locked_at: threeHoursAgo } : g
        ),
      }));
    } catch {
      // ignore corrupted storage
    } finally {
      setHydrated(true);
    }
  }, [supabaseMode, loadFromSupabase]);

  // Persist to localStorage only in demo mode
  useEffect(() => {
    if (!hydrated || (supabaseMode && authUser)) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }, [state, hydrated, supabaseMode, authUser]);

  // Live 1-second ticker for per-goal 24h grace period countdowns
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const isCloudActive = Boolean(supabaseMode && authUser);

  const enterDemoBrowsing = () => {
    setDemoBrowsing(true);
  };

  const signOut = async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setAuthUser(null);
  };

  const refreshFromCloud = async () => {
    if (isCloudActive && authUser) {
      await loadFromSupabase(authUser.id);
    }
  };

  const getGoalLockState = (goal: Goal): LockState => {
    return computeLockState(goal.locked_at, nowMs);
  };

  const canEditGoal = (goal: Goal): boolean => {
    return getGoalLockState(goal).status !== "locked";
  };

  const lockState = useMemo(
    () => computeLockState(state.profile.locked_at, nowMs),
    [state.profile.locked_at, nowMs]
  );

  const hasDraftGoals = useMemo(
    () => state.goals.some((g) => !g.locked_at),
    [state.goals]
  );

  const overallProgress = useMemo(() => {
    const activeGoals = state.goals.filter((g) => !g.is_dropped);
    if (activeGoals.length === 0) return 0;
    const sum = activeGoals.reduce((acc, g) => {
      const ratio = Math.min(1, g.current_count / Math.max(1, g.target_count));
      return acc + ratio;
    }, 0);
    return Math.round((sum / activeGoals.length) * 100);
  }, [state.goals]);

  const openVerifyModal = (goalId?: string) => {
    setVerifyTargetGoalId(goalId ?? null);
    setVerifyModalOpen(true);
  };

  const closeVerifyModal = () => {
    setVerifyModalOpen(false);
    setVerifyTargetGoalId(null);
  };

  const addGoal = (input: CreateGoalInput) => {
    const nowIso = new Date().toISOString();
    const resolvedVisibility: Visibility =
      input.visibility ?? (input.is_public ? "friends" : "private");
    const newGoal: Goal = {
      id: isCloudActive ? makeUuid() : `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: state.profile.id,
      target_year: state.profile.target_year,
      category: input.category,
      title: input.title.trim(),
      pledge: input.pledge?.trim() || null,
      goal_type: input.goal_type,
      target_count: input.goal_type === "single" ? 1 : Math.max(1, input.target_count),
      current_count: 0,
      unit: input.unit.trim() || "회",
      is_public: resolvedVisibility !== "private",
      visibility: resolvedVisibility,
      is_completed: false,
      is_dropped: false,
      drop_reason: null,
      locked_at: input.sealImmediately ? nowIso : null,
      carried_over_to: null,
      created_at: nowIso,
      completed_at: null,
    };

    setState((prev) => ({ ...prev, goals: [newGoal, ...prev.goals] }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase?.from("goals").insert(newGoal).then(() => {});
    }

    return { ok: true, goal: newGoal };
  };

  const updateGoal = (
    goalId: string,
    patch: Partial<Pick<Goal, "title" | "pledge" | "category" | "target_count" | "unit" | "is_public">>
  ) => {
    const target = state.goals.find((g) => g.id === goalId);
    if (!target) return { ok: false, error: "목표를 찾을 수 없습니다." };

    const modifyingImmutable =
      patch.title !== undefined ||
      patch.category !== undefined ||
      patch.target_count !== undefined ||
      patch.unit !== undefined;

    if (!canEditGoal(target) && modifyingImmutable) {
      return {
        ok: false,
        error: "이 목표는 봉인 후 24시간이 경과해 내용을 수정할 수 없습니다.",
      };
    }

    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const nextTarget = patch.target_count ?? g.target_count;
        return {
          ...g,
          ...patch,
          is_completed: g.current_count >= nextTarget,
        };
      }),
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase?.from("goals").update(patch).eq("id", goalId).then(() => {});
    }

    return { ok: true };
  };

  const deleteGoal = (goalId: string) => {
    const target = state.goals.find((g) => g.id === goalId);
    if (!target) return { ok: false, error: "목표를 찾을 수 없습니다." };

    if (!canEditGoal(target)) {
      return {
        ok: false,
        error: "이 목표는 봉인 후 24시간이 경과해 삭제할 수 없습니다. 중도 포기 기록을 이용해 주세요.",
      };
    }

    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
      verifications: prev.verifications.filter((v) => v.goal_id !== goalId),
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase?.from("goals").delete().eq("id", goalId).then(() => {});
    }

    return { ok: true };
  };

  const setGoalVisibility = (goalId: string, visibility: Visibility) => {
    const isPublic = visibility !== "private";
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, visibility, is_public: isPublic } : g
      ),
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase
        ?.from("goals")
        .update({ visibility, is_public: isPublic })
        .eq("id", goalId)
        .then(() => {});
    }
  };

  const toggleGoalPublic = (goalId: string) => {
    const target = state.goals.find((g) => g.id === goalId);
    const current: Visibility =
      target?.visibility ?? (target?.is_public ? "friends" : "private");
    const next: Visibility =
      current === "private" ? "friends" : current === "friends" ? "public" : "private";
    setGoalVisibility(goalId, next);
  };

  const dropGoal = (goalId: string, reason: string) => {
    const cleanReason = reason.trim() || "불가피한 사정으로 중도 포기";
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? { ...g, is_dropped: true, drop_reason: cleanReason }
          : g
      ),
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase
        ?.from("goals")
        .update({ is_dropped: true, drop_reason: cleanReason })
        .eq("id", goalId)
        .then(() => {});
    }
  };

  const carryOverGoal = (goalId: string, nextYear = 2028) => {
    const target = state.goals.find((g) => g.id === goalId);
    const nextVal = target?.carried_over_to === nextYear ? null : nextYear;

    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, carried_over_to: nextVal } : g
      ),
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase
        ?.from("goals")
        .update({ carried_over_to: nextVal })
        .eq("id", goalId)
        .then(() => {});
    }
  };

  const lockGoals = () => {
    const nowIso = new Date().toISOString();
    const unsealedIds = state.goals.filter((g) => !g.locked_at).map((g) => g.id);
    setNowMs(Date.now());

    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, locked_at: nowIso },
      goals: prev.goals.map((g) =>
        g.locked_at ? g : { ...g, locked_at: nowIso }
      ),
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase
        ?.from("profiles")
        .update({ locked_at: nowIso })
        .eq("id", state.profile.id)
        .then(() => {});
      if (unsealedIds.length > 0) {
        supabase
          ?.from("goals")
          .update({ locked_at: nowIso })
          .in("id", unsealedIds)
          .then(() => {});
      }
    }
  };

  const setCheckInCycle = (cycle: CheckInCycle) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, check_in_cycle: cycle },
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase
        ?.from("profiles")
        .update({ check_in_cycle: cycle })
        .eq("id", state.profile.id)
        .then(() => {});
    }
  };

  const setAssistant = (assistantId: AssistantId) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, assistant_id: assistantId },
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase
        ?.from("profiles")
        .update({ assistant_id: assistantId })
        .eq("id", state.profile.id)
        .then(() => {});
    }
  };

  const updateNickname = (nickname: string) => {
    const trimmed = nickname.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, nickname: trimmed },
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase
        ?.from("profiles")
        .update({ nickname: trimmed })
        .eq("id", state.profile.id)
        .then(() => {});
    }
  };

  const updateAvatar = (avatarUrl: string | null) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, avatar_url: avatarUrl },
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase
        ?.from("profiles")
        .update({ avatar_url: avatarUrl })
        .eq("id", state.profile.id)
        .then(() => {});
    }
  };

  const updateYearPhotos = (patch: {
    start_photo_url?: string | null;
    end_photo_url?: string | null;
  }) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase
        ?.from("profiles")
        .update(patch)
        .eq("id", state.profile.id)
        .then(() => {});
    }
  };

  const addVerification = (
    goalId: string,
    imageUrl: string,
    memo: string,
    visibility: Visibility = "friends"
  ) => {
    const newVer: Verification = {
      id: isCloudActive ? makeUuid() : `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      goal_id: goalId,
      user_id: state.profile.id,
      image_url: imageUrl,
      memo: memo.trim(),
      visibility,
      verified_at: new Date().toISOString(),
    };

    const targetGoal = state.goals.find((g) => g.id === goalId);
    const justCompleted = Boolean(
      targetGoal &&
        !targetGoal.is_completed &&
        targetGoal.current_count + 1 >= targetGoal.target_count
    );

    setState((prev) => {
      const nextVers = [newVer, ...prev.verifications];
      const nextGoals = prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const count = nextVers.filter((v) => v.goal_id === goalId).length;
        const completed = count >= g.target_count;
        return {
          ...g,
          current_count: count,
          is_completed: completed,
          completed_at: completed && !g.completed_at ? newVer.verified_at : g.completed_at,
        };
      });
      return { ...prev, verifications: nextVers, goals: nextGoals };
    });

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      // DB trigger `on_verification_changed` automatically updates goals.current_count & is_completed!
      supabase?.from("verifications").insert(newVer).then(() => {});
    }

    return { verification: newVer, justCompleted };
  };

  const deleteVerification = (verificationId: string) => {
    setState((prev) => {
      const target = prev.verifications.find((v) => v.id === verificationId);
      if (!target) return prev;
      const nextVers = prev.verifications.filter((v) => v.id !== verificationId);
      const nextGoals = prev.goals.map((g) => {
        if (g.id !== target.goal_id) return g;
        const count = nextVers.filter((v) => v.goal_id === g.id).length;
        const completed = count >= g.target_count;
        return {
          ...g,
          current_count: count,
          is_completed: completed,
          completed_at: completed ? g.completed_at : null,
        };
      });
      return { ...prev, verifications: nextVers, goals: nextGoals };
    });

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase?.from("verifications").delete().eq("id", verificationId).then(() => {});
    }
  };

  const addFriendByCode = async (rawCode: string): Promise<{ ok: boolean; message: string }> => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return { ok: false, message: "초대 코드를 입력해 주세요." };
    if (code === state.profile.invite_code.toUpperCase()) {
      return { ok: false, message: "본인의 초대 코드는 등록할 수 없어요." };
    }
    if (state.friends.some((f) => f.profile.invite_code.toUpperCase() === code)) {
      return { ok: false, message: "이미 친구 목록이나 요청에 있는 사용자입니다." };
    }

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      if (!supabase) return { ok: false, message: "Supabase 클라이언트를 초기화할 수 없습니다." };

      const { data, error } = await supabase.rpc("find_profile_by_invite_code", {
        p_code: code,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        return { ok: false, message: "해당 초대 코드를 가진 사용자를 찾을 수 없습니다." };
      }

      const found = data[0] as Profile;
      const { error: insertErr } = await supabase.from("friendships").insert({
        requester_id: state.profile.id,
        addressee_id: found.id,
        status: "pending",
      });

      if (insertErr) {
        return { ok: false, message: "이미 요청을 보냈거나 친구 등록 중 오류가 발생했습니다." };
      }

      await loadFromSupabase(state.profile.id);
      return { ok: true, message: `${found.nickname}님에게 친구 요청을 보냈어요!` };
    }

    // Local Demo Mode
    const match = DIRECTORY_PROFILES[code];
    if (match) {
      const bundle: FriendBundle = {
        ...match,
        friendship: {
          id: `fs-${Date.now()}`,
          requester_id: CURRENT_USER_ID,
          addressee_id: match.profile.id,
          status: "accepted",
          created_at: new Date().toISOString(),
        },
      };
      setState((prev) => ({ ...prev, friends: [bundle, ...prev.friends] }));
      return { ok: true, message: `${match.profile.nickname}님과 친구가 되었어요!` };
    }

    if (code.length >= 6 && code.length <= 10) {
      const id = `friend-${code.toLowerCase()}`;
      const generated: FriendBundle = {
        profile: {
          id,
          nickname: `도전자_${code.slice(0, 4)}`,
          avatar_url: null,
          invite_code: code,
          check_in_cycle: "monthly",
          target_year: 2027,
          locked_at: new Date().toISOString(),
        },
        friendship: {
          id: `fs-${Date.now()}`,
          requester_id: CURRENT_USER_ID,
          addressee_id: id,
          status: "accepted",
          created_at: new Date().toISOString(),
        },
        goals: [
          {
            id: `fg-${code}-1`,
            user_id: id,
            target_year: 2027,
            category: "health",
            title: "러닝 연간 50회 출석하기",
            goal_type: "count",
            target_count: 50,
            current_count: 7,
            unit: "회",
            is_public: true,
            is_completed: false,
            is_dropped: false,
            drop_reason: null,
            locked_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
          },
        ],
        verifications: [],
      };
      setState((prev) => ({ ...prev, friends: [generated, ...prev.friends] }));
      return { ok: true, message: `${generated.profile.nickname}님과 친구가 되었어요!` };
    }

    return {
      ok: false,
      message: "유효한 8자리 초대 코드를 입력해 주세요. (테스트 코드: MINJI27)",
    };
  };

  const acceptFriend = (friendUserId: string) => {
    const target = state.friends.find((f) => f.profile.id === friendUserId);
    setState((prev) => ({
      ...prev,
      friends: prev.friends.map((f) =>
        f.profile.id === friendUserId
          ? { ...f, friendship: { ...f.friendship, status: "accepted" } }
          : f
      ),
    }));

    if (isCloudActive && target) {
      const supabase = getSupabaseClient();
      supabase
        ?.from("friendships")
        .update({ status: "accepted" })
        .eq("id", target.friendship.id)
        .then(() => {
          loadFromSupabase(state.profile.id);
        });
    }
  };

  const removeFriend = (friendUserId: string) => {
    const target = state.friends.find((f) => f.profile.id === friendUserId);
    setState((prev) => ({
      ...prev,
      friends: prev.friends.filter((f) => f.profile.id !== friendUserId),
    }));

    if (isCloudActive && target) {
      const supabase = getSupabaseClient();
      supabase?.from("friendships").delete().eq("id", target.friendship.id).then(() => {});
    }
  };

  const toggleCheer = (goalId: string, emoji: CheerEmoji) => {
    const existing = state.cheers.find(
      (c) =>
        c.goal_id === goalId &&
        c.sender_id === state.profile.id &&
        c.emoji === emoji
    );

    if (existing) {
      setState((prev) => ({
        ...prev,
        cheers: prev.cheers.filter((c) => c.id !== existing.id),
      }));
      if (isCloudActive) {
        const supabase = getSupabaseClient();
        supabase?.from("cheers").delete().eq("id", existing.id).then(() => {});
      }
      return;
    }

    const nextCheer: Cheer = {
      id: isCloudActive ? makeUuid() : `cheer-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      goal_id: goalId,
      sender_id: state.profile.id,
      emoji,
      created_at: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      cheers: [...prev.cheers, nextCheer],
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase?.from("cheers").insert(nextCheer).then(() => {});
    }
  };

  const addComment = (goalId: string, rawContent: string) => {
    const content = rawContent.trim();
    if (!content) return { ok: false, error: "응원 메시지를 입력해 주세요." };

    const newComment: GoalComment = {
      id: isCloudActive
        ? makeUuid()
        : `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      goal_id: goalId,
      author_id: state.profile.id,
      author_nickname: state.profile.nickname,
      content,
      created_at: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      comments: [...prev.comments, newComment],
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase?.from("goal_comments").insert(newComment).then(() => {});
    }

    return { ok: true };
  };

  const deleteComment = (commentId: string) => {
    setState((prev) => ({
      ...prev,
      comments: prev.comments.filter((c) => c.id !== commentId),
    }));

    if (isCloudActive) {
      const supabase = getSupabaseClient();
      supabase?.from("goal_comments").delete().eq("id", commentId).then(() => {});
    }
  };

  const cloneFriendGoal = (friendGoal: Goal, friendNickname: string) => {
    const normalized = friendGoal.title.trim().toLowerCase();
    const exists = state.goals.some(
      (g) => g.title.trim().toLowerCase() === normalized && !g.is_dropped
    );
    if (exists) {
      return {
        ok: false,
        alreadyExists: true,
        message: "이미 내 2027 목표에 동일한 목표가 담겨 있어요!",
      };
    }

    addGoal({
      category: friendGoal.category,
      title: friendGoal.title,
      pledge: `${friendNickname}님의 목표에 영감을 받아 나도 함께 도전!`,
      goal_type: friendGoal.goal_type,
      target_count: friendGoal.target_count,
      unit: friendGoal.unit,
      is_public: true,
      sealImmediately: true, // Starts its own 24-hour grace period right away
    });

    return {
      ok: true,
      message: `'${friendGoal.title}' 목표가 내 2027 타임캡슐에 추가되었어요! (24시간 유예 적용)`,
    };
  };

  const setPreviewReportUnlocked = (val: boolean) => {
    setState((prev) => ({ ...prev, previewReportUnlocked: val }));
  };

  const simulateLockExpired = () => {
    const expiredIso = new Date(Date.now() - GRACE_PERIOD_MS - 60_000).toISOString();
    setNowMs(Date.now());
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, locked_at: expiredIso },
      goals: prev.goals.map((g) => ({ ...g, locked_at: expiredIso })),
    }));
  };

  const simulateDraftMode = () => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, locked_at: null },
      goals: prev.goals.map((g) => ({ ...g, locked_at: null })),
    }));
  };

  const resetDemoData = () => {
    const fresh = getDefaultState();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <TimeCapsuleContext.Provider
      value={{
        hydrated,
        isSupabaseMode: supabaseMode,
        authUser,
        authLoading,
        demoBrowsing,
        enterDemoBrowsing,
        signOut,
        refreshFromCloud,
        profile: state.profile,
        goals: state.goals,
        verifications: state.verifications,
        friends: state.friends,
        cheers: state.cheers,
        comments: state.comments,
        lockState,
        getGoalLockState,
        canEditGoal,
        hasDraftGoals,
        overallProgress,
        previewReportUnlocked: state.previewReportUnlocked,
        setPreviewReportUnlocked,
        verifyModalOpen,
        verifyTargetGoalId,
        openVerifyModal,
        closeVerifyModal,
        addGoal,
        updateGoal,
        deleteGoal,
        toggleGoalPublic,
        setGoalVisibility,
        dropGoal,
        carryOverGoal,
        lockGoals,
        setCheckInCycle,
        setAssistant,
        updateNickname,
        updateAvatar,
        updateYearPhotos,
        addVerification,
        deleteVerification,
        addFriendByCode,
        acceptFriend,
        removeFriend,
        toggleCheer,
        addComment,
        deleteComment,
        cloneFriendGoal,
        simulateLockExpired,
        simulateDraftMode,
        resetDemoData,
      }}
    >
      {children}
    </TimeCapsuleContext.Provider>
  );
}

export function useTimeCapsule() {
  const ctx = useContext(TimeCapsuleContext);
  if (!ctx) {
    throw new Error("useTimeCapsule must be used within TimeCapsuleProvider");
  }
  return ctx;
}
