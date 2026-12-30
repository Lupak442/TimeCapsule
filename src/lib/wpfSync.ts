import { getSupabaseClient } from "./supabase";
import { compressImageToWebP } from "./imageCompress";

export type WpfBoardMode = 0 | 1 | 2; // 0: Mandalart, 1: Roadmap, 2: Bingo

export interface WpfGoalCell {
  Id: string;
  Index: number;
  PillarIndex: number;
  PillarName: string;
  AccentHex: string;
  IsCore: boolean;
  IsPillarHeader: boolean;
  Title: string;
  IsCompleted: boolean;
  PhotoPath?: string | null;
  Memo: string;
  VerifiedAt?: string | null;
  Visibility: number; // 0: Private, 1: Friends, 2: Public
}

export interface WpfUserBoardState {
  UserId: string;
  Nickname: string;
  Email: string;
  InviteCode: string;
  TargetYear: number;
  Mode: WpfBoardMode;
  EnabledModes: WpfBoardMode[];
  IsLocked: boolean;
  LockedAt?: string | null;
  CoreGoalTitle: string;
  MandalartCells: WpfGoalCell[];
  RoadmapCells: WpfGoalCell[];
  BingoCells: WpfGoalCell[];
}

export interface WpfAccountRow {
  user_id: string;
  name: string;
  invite_code: string;
  is_admin: boolean;
  board_json: WpfUserBoardState;
  updated_at: string;
}

export interface WpfCheerRow {
  id: string;
  owner_id: string;
  goal_id?: string | null;
  goal_title?: string | null;
  sender_nickname: string;
  emoji: string;
  message: string;
  created_at: string;
}

/**
 * Matches C# SupabaseSyncService.HashPin byte-for-byte:
 * SHA256("lockin2027:" + pin.trim()) -> lowercase hex
 */
export async function hashWpfPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`lockin2027:${pin.trim()}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function loginWpfAccount(
  name: string,
  pin: string
): Promise<{ ok: boolean; error?: string; account?: WpfAccountRow }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase 환경변수가 설정되지 않았습니다." };
  }

  const cleanName = name.trim();
  const cleanPin = pin.trim();
  if (!cleanName || cleanPin.length !== 6) {
    return { ok: false, error: "이름과 6자리 숫자 PIN을 입력해 주세요." };
  }

  const pinHash = await hashWpfPin(cleanPin);
  const { data, error } = await supabase
    .from("wpf_accounts")
    .select("*")
    .eq("name", cleanName)
    .eq("pin_hash", pinHash)
    .maybeSingle();

  if (error) {
    return { ok: false, error: `조회 오류: ${error.message}` };
  }
  if (!data) {
    return {
      ok: false,
      error:
        "계정을 찾을 수 없습니다. 먼저 PC WPF 앱에서 로그인 후 상단 [🔄 동기화]를 한 번 눌러주세요!",
    };
  }

  return { ok: true, account: data as WpfAccountRow };
}

export async function pullWpfAccount(userId: string): Promise<WpfAccountRow | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("wpf_accounts")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  return (data as WpfAccountRow | null) ?? null;
}

export async function pushWpfBoard(
  userId: string,
  board: WpfUserBoardState
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  const { error } = await supabase
    .from("wpf_accounts")
    .update({
      board_json: board,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  return !error;
}

export async function uploadWpfMobilePhoto(
  file: File,
  userId: string
): Promise<{
  url: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}> {
  // Compress to 720px (matching WPF PhotoCompressor!)
  const compressed = await compressImageToWebP(file, {
    maxDimension: 720,
    quality: 0.78,
  });

  const supabase = getSupabaseClient();
  if (supabase) {
    const ext = compressed.mimeType === "image/webp" ? "webp" : "jpg";
    const filePath = `${userId}/mob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
    const { error } = await supabase.storage
      .from("verifications")
      .upload(filePath, compressed.file, {
        cacheControl: "31536000",
        contentType: compressed.mimeType,
        upsert: true,
      });

    if (!error) {
      const { data } = supabase.storage
        .from("verifications")
        .getPublicUrl(filePath);
      if (data?.publicUrl) {
        return {
          url: data.publicUrl,
          originalBytes: compressed.originalBytes,
          compressedBytes: compressed.compressedBytes,
          width: compressed.width,
          height: compressed.height,
        };
      }
    }
  }

  return {
    url: compressed.dataUrl,
    originalBytes: compressed.originalBytes,
    compressedBytes: compressed.compressedBytes,
    width: compressed.width,
    height: compressed.height,
  };
}

export async function pullWpfCheers(ownerId: string): Promise<WpfCheerRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("wpf_cheers")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false })
    .limit(50);
  return (data as WpfCheerRow[] | null) ?? [];
}

export async function findWpfFriendByCode(code: string): Promise<WpfAccountRow | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("wpf_accounts")
    .select("*")
    .eq("invite_code", code.trim().toUpperCase())
    .maybeSingle();
  return (data as WpfAccountRow | null) ?? null;
}

export async function sendWpfCheer(cheer: {
  owner_id: string;
  goal_id?: string | null;
  goal_title?: string | null;
  sender_nickname: string;
  emoji: string;
  message: string;
}): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  const { error } = await supabase.from("wpf_cheers").insert({
    id: `mob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ...cheer,
    created_at: new Date().toISOString(),
  });
  return !error;
}
