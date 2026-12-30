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
  is_read?: boolean;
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
}): Promise<{ ok: boolean; duplicate?: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: "Supabase 연결이 설정되지 않았습니다." };

  // 1목표당 1인 1댓글/응원 중복 체크 (댓글 테러 방지)
  let checkQuery = supabase
    .from("wpf_cheers")
    .select("id")
    .eq("owner_id", cheer.owner_id)
    .eq("sender_nickname", cheer.sender_nickname);

  if (cheer.goal_id) {
    checkQuery = checkQuery.eq("goal_id", cheer.goal_id);
  } else {
    checkQuery = checkQuery.is("goal_id", null);
  }

  const { data: existing } = await checkQuery.limit(1);
  if (existing && existing.length > 0) {
    return {
      ok: false,
      duplicate: true,
      error: "이미 이 목표에 응원을 남겼어요! (목표당 1인 1회만 작성 가능)",
    };
  }

  const row = {
    id: `mob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ...cheer,
    is_read: false,
    created_at: new Date().toISOString(),
  };

  let { error } = await supabase.from("wpf_cheers").insert(row);

  // Fallback if DB hasn't added is_read column yet
  if (error && error.message?.includes("is_read")) {
    const { is_read: _unused, ...legacyRow } = row;
    void _unused;
    const retry = await supabase.from("wpf_cheers").insert(legacyRow);
    error = retry.error;
  }

  if (error) {
    if (error.code === "23505" || error.message?.toLowerCase().includes("duplicate")) {
      return {
        ok: false,
        duplicate: true,
        error: "이미 이 목표에 응원을 남겼어요! (목표당 1인 1회만 작성 가능)",
      };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function markWpfCheersRead(
  ownerId: string,
  cheerIds?: string[]
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  let query = supabase
    .from("wpf_cheers")
    .update({ is_read: true })
    .eq("owner_id", ownerId);

  if (cheerIds && cheerIds.length > 0) {
    query = query.in("id", cheerIds);
  }
  await query;
}

const DEFAULT_PILLARS: { name: string; color: string; tasks: string[] }[] = [
  {
    name: "건강 · 체력",
    color: "#10B981",
    tasks: ["헬스 주 3회 출석", "체중 5kg 감량", "하프 마라톤 완주", "아침 스트레칭 100일", "물 2L 마시기 60일", "야식 끊기 30일", "건강검진 올클리어", "만보 걷기 50회"],
  },
  {
    name: "커리어 · 개발",
    color: "#4F46E5",
    tasks: ["사이드 프로젝트 배포", "기술 블로그 24편", "정보처리기사 취득", "오픈소스 PR 3회", "영어 회화 50회", "포트폴리오 리뉴얼", "알고리즘 100문제", "컨퍼런스 2회 참석"],
  },
  {
    name: "독서 · 인문",
    color: "#F59E0B",
    tasks: ["연간 책 12권 완독", "벽돌책 1권 완독", "독서 노트 12편", "고전 문학 2권", "경제서 3권 완독", "서점 나들이 6회", "독서 모임 참여", "인생 책 1권 추천"],
  },
  {
    name: "재테크 · 자산",
    color: "#06B6D4",
    tasks: ["시드머니 1500만원", "무지출 데이 50일", "가계부 12개월 작성", "비상금 통장 채우기", "고정지출 15% 절감", "ETF 적립식 투자", "연말정산 완벽 대비", "부수입 첫 정산"],
  },
  {
    name: "취미 · 스포츠",
    color: "#F97316",
    tasks: ["풋살 20경기 참여", "클라이밍 파랑 완등", "기타 3곡 완주", "국내 숨은 명소 4곳", "요리 레시피 10개", "사진 전시회 3회", "등산 5회 완등", "새 취미 원데이클래스"],
  },
  {
    name: "인간관계",
    color: "#EC4899",
    tasks: ["부모님 식사 12회", "오랜 친구 안부 10명", "감사 일기 50일", "생일 손편지 쓰기", "가족 여행 1회", "좋은 인연 3명 사귀기", "먼저 칭찬하기 습관", "친구 목표 응원 30회"],
  },
  {
    name: "마음 · 루틴",
    color: "#8B5CF6",
    tasks: ["아침 7시 기상 100일", "명상 10분 60회", "디지털 디톡스 12회", "주간 회고 30회", "방 정리 미니멀리즘", "하루 3줄 일기 100일", "카페인 줄이기", "충분한 수면 7시간"],
  },
  {
    name: "버킷리스트",
    color: "#14B8A6",
    tasks: ["해외 자유여행 1회", "스카이다이빙/서핑", "나만의 굿즈 제작", "헌혈 또는 기부 2회", "악기/공연 직관 2회", "일출 보러 가기", "가족사진 스튜디오", "2027 연말 결산 출력"],
  },
];

const PILLAR_COORDS: [number, number][] = [
  [0, 0], [0, 1], [0, 2],
  [1, 0],         [1, 2],
  [2, 0], [2, 1], [2, 2],
];

export function createDefaultWpfBoard(userId: string, name: string, inviteCode: string): WpfUserBoardState {
  const blockMap = new Map<string, number>();
  PILLAR_COORDS.forEach(([br, bc], idx) => blockMap.set(`${br},${bc}`, idx));
  const taskCounters = Array(8).fill(0);
  const mandalart: WpfGoalCell[] = [];

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const idx = r * 9 + c;
      const br = Math.floor(r / 3);
      const bc = Math.floor(c / 3);
      const ir = r % 3;
      const ic = c % 3;
      if (br === 1 && bc === 1) {
        if (ir === 1 && ic === 1) {
          mandalart.push({
            Id: `m_${idx}_${Date.now()}`,
            Index: idx,
            PillarIndex: -1,
            PillarName: "핵심 목표",
            AccentHex: "#0F172A",
            IsCore: true,
            IsPillarHeader: false,
            Title: "27년 최고의 나",
            IsCompleted: false,
            Memo: "",
            Visibility: 1,
          });
        } else {
          const p = blockMap.get(`${ir},${ic}`) ?? 0;
          mandalart.push({
            Id: `m_${idx}_${Date.now()}`,
            Index: idx,
            PillarIndex: p,
            PillarName: DEFAULT_PILLARS[p].name,
            AccentHex: DEFAULT_PILLARS[p].color,
            IsCore: false,
            IsPillarHeader: true,
            Title: DEFAULT_PILLARS[p].name,
            IsCompleted: false,
            Memo: "",
            Visibility: 1,
          });
        }
      } else {
        const p = blockMap.get(`${br},${bc}`) ?? 0;
        if (ir === 1 && ic === 1) {
          mandalart.push({
            Id: `m_${idx}_${Date.now()}`,
            Index: idx,
            PillarIndex: p,
            PillarName: DEFAULT_PILLARS[p].name,
            AccentHex: DEFAULT_PILLARS[p].color,
            IsCore: false,
            IsPillarHeader: true,
            Title: DEFAULT_PILLARS[p].name,
            IsCompleted: false,
            Memo: "",
            Visibility: 1,
          });
        } else {
          const t = taskCounters[p]++;
          mandalart.push({
            Id: `m_${idx}_${Date.now()}`,
            Index: idx,
            PillarIndex: p,
            PillarName: DEFAULT_PILLARS[p].name,
            AccentHex: DEFAULT_PILLARS[p].color,
            IsCore: false,
            IsPillarHeader: false,
            Title: DEFAULT_PILLARS[p].tasks[t] ?? "",
            IsCompleted: false,
            Memo: "",
            Visibility: p === 3 ? 0 : 1,
          });
        }
      }
    }
  }

  const roadmap: WpfGoalCell[] = Array.from({ length: 12 }, (_, i) => ({
    Id: `r_${i}_${Date.now()}`,
    Index: i,
    PillarIndex: Math.floor(i / 3),
    PillarName: `${Math.floor(i / 3) + 1}분기`,
    AccentHex: DEFAULT_PILLARS[i % 8].color,
    IsCore: false,
    IsPillarHeader: false,
    Title: `${i + 1}월 목표를 입력해 주세요`,
    IsCompleted: false,
    Memo: "",
    Visibility: 1,
  }));

  const bingo: WpfGoalCell[] = Array.from({ length: 25 }, (_, i) => ({
    Id: `b_${i}_${Date.now()}`,
    Index: i,
    PillarIndex: Math.floor(i / 5),
    PillarName: `라인 ${Math.floor(i / 5) + 1}`,
    AccentHex: DEFAULT_PILLARS[i % 5].color,
    IsCore: false,
    IsPillarHeader: false,
    Title: i === 12 ? "★ 27년 갓생 ★" : `빙고 목표 ${i + 1}`,
    IsCompleted: false,
    Memo: "",
    Visibility: 1,
  }));

  return {
    UserId: userId,
    Nickname: name,
    Email: "",
    InviteCode: inviteCode,
    TargetYear: 2027,
    Mode: 0,
    EnabledModes: [0, 1],
    IsLocked: false,
    CoreGoalTitle: "27년 최고의 나",
    MandalartCells: mandalart,
    RoadmapCells: roadmap,
    BingoCells: bingo,
  };
}

export async function registerWpfAccount(
  name: string,
  pin: string
): Promise<{ ok: boolean; error?: string; account?: WpfAccountRow }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: "Supabase 환경변수가 설정되지 않았습니다." };

  const cleanName = name.trim();
  const cleanPin = pin.trim();
  if (!cleanName || cleanPin.length !== 6 || !/^\d{6}$/.test(cleanPin)) {
    return { ok: false, error: "이름과 숫자 6자리 PIN을 입력해 주세요." };
  }

  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const inviteCode = Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  const userId = `u_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const pinHash = await hashWpfPin(cleanPin);
  const board = createDefaultWpfBoard(userId, cleanName, inviteCode);

  const { data, error } = await supabase
    .from("wpf_accounts")
    .insert({
      user_id: userId,
      name: cleanName,
      pin_hash: pinHash,
      invite_code: inviteCode,
      is_admin: false,
      board_json: board,
      updated_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (error) {
    if (error.message.toLowerCase().includes("duplicate") || error.code === "23505") {
      return { ok: false, error: `'${cleanName}' 이름은 이미 등록되어 있습니다. 로그인 탭을 이용해 주세요.` };
    }
    return { ok: false, error: `가입 오류: ${error.message}` };
  }

  return { ok: true, account: data as WpfAccountRow };
}
