export type GoalCategory =
  | "health"
  | "hobby"
  | "reading"
  | "growth"
  | "finance"
  | "custom";

export type GoalType = "single" | "count";

export type CheckInCycle = "weekly" | "monthly" | "quarterly" | "free";

export type Visibility = "private" | "friends" | "public";

export type AssistantId = "minhyuk" | "taeo" | "doyun" | "harin" | "seoa" | "yuna";

export type FriendshipStatus = "pending" | "accepted";

export type CheerEmoji = "👏" | "🔥" | "💪" | "🎉";

export const CHEER_EMOJIS: CheerEmoji[] = ["👏", "🔥", "💪", "🎉"];

export interface Profile {
  id: string;
  nickname: string;
  avatar_url: string | null;
  invite_code: string;
  check_in_cycle: CheckInCycle;
  assistant_id?: AssistantId;
  start_photo_url?: string | null; // 연초 시작할 때의 나
  end_photo_url?: string | null; // 연말 끝날 때의 나
  target_year: number;
  locked_at: string | null; // ISO timestamp of latest contract seal
}

export interface Goal {
  id: string;
  user_id: string;
  target_year: number;
  category: GoalCategory;
  title: string;
  pledge?: string | null; // 다짐 한 줄
  goal_type: GoalType;
  target_count: number;
  current_count: number;
  unit: string;
  is_public: boolean;
  visibility?: Visibility; // 'private' | 'friends' | 'public'
  is_completed: boolean;
  is_dropped: boolean;
  drop_reason: string | null;
  locked_at?: string | null; // 개별 목표 잠금 기준 시각 (등록/서약 시점 + 24h 후 영구 잠금)
  carried_over_to?: number | null; // 2028년 이월 여부
  created_at: string;
  completed_at?: string | null;
}

export interface Verification {
  id: string;
  goal_id: string;
  user_id: string;
  image_url: string;
  memo: string;
  visibility?: Visibility;
  verified_at: string;
}

export interface Friendship {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendshipStatus;
  created_at: string;
}

export interface Cheer {
  id: string;
  goal_id: string;
  sender_id: string;
  emoji: CheerEmoji;
  created_at: string;
}

export interface GoalComment {
  id: string;
  goal_id: string;
  author_id: string;
  author_nickname: string;
  content: string;
  created_at: string;
}

export interface FriendBundle {
  profile: Profile;
  friendship: Friendship;
  goals: Goal[];
  verifications: Verification[];
}

export type LockState =
  | { status: "draft" }
  | { status: "grace"; remainingMs: number; lockedAt: string }
  | { status: "locked"; lockedAt: string };
