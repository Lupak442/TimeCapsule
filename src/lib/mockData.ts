import { Cheer, FriendBundle, Goal, GoalComment, Profile, Verification } from "@/types";

function makeCardPhoto(
  title: string,
  subtitle: string,
  emoji: string,
  fromHex: string,
  toHex: string
): string {
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${fromHex}"/>
        <stop offset="100%" stop-color="${toHex}"/>
      </linearGradient>
    </defs>
    <rect width="800" height="600" fill="url(#g)"/>
    <circle cx="660" cy="110" r="160" fill="rgba(255,255,255,0.08)"/>
    <circle cx="140" cy="520" r="190" fill="rgba(255,255,255,0.07)"/>
    <rect x="48" y="48" width="704" height="504" rx="32" fill="rgba(0,0,0,0.22)" stroke="rgba(255,255,255,0.18)" stroke-width="2"/>
    <text x="400" y="245" font-size="108" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
    <text x="400" y="365" font-family="system-ui, -apple-system, sans-serif" font-size="36" font-weight="700" fill="#ffffff" text-anchor="middle">${title}</text>
    <text x="400" y="420" font-family="system-ui, -apple-system, sans-serif" font-size="22" fill="rgba(255,255,255,0.82)" text-anchor="middle">${subtitle}</text>
    <text x="400" y="510" font-family="monospace" font-size="16" fill="rgba(255,255,255,0.55)" text-anchor="middle">LOCK-IN 2027 · VERIFIED SNAPSHOT</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const SAMPLE_UPLOAD_PHOTOS = [
  {
    label: "헬스장 오운완",
    url: makeCardPhoto("헬스장 오운완", "하체 + 유산소 50분 완료", "🏋️", "#065f46", "#10b981"),
  },
  {
    label: "독서 완독 인증",
    url: makeCardPhoto("완독 기록", "오늘의 밑줄과 한 줄 서평", "📚", "#92400e", "#f59e0b"),
  },
  {
    label: "러닝 / 마라톤",
    url: makeCardPhoto("10km 러닝 완주", "페이스 5'42\" · 기록 갱신", "🏃", "#9a3412", "#f97316"),
  },
  {
    label: "사이드 프로젝트",
    url: makeCardPhoto("프로덕션 배포", "v1.0 첫 사용자 오픈!", "🚀", "#312e81", "#6366f1"),
  },
  {
    label: "무지출 데이",
    url: makeCardPhoto("오늘 지출 0원", "도시락 + 텀블러 성공", "💰", "#155e75", "#06b6d4"),
  },
];

export const CURRENT_USER_ID = "user-me-2027";

export const INITIAL_PROFILE: Profile = {
  id: CURRENT_USER_ID,
  nickname: "민수",
  avatar_url: null,
  invite_code: "LOCK2027",
  check_in_cycle: "weekly",
  assistant_id: "minhyuk",
  target_year: 2027,
  locked_at: "2027-01-01T09:00:00Z",
};

export const INITIAL_GOALS: Goal[] = [
  {
    id: "goal-1",
    user_id: CURRENT_USER_ID,
    target_year: 2027,
    category: "health",
    title: "헬스장 연간 100회 출석하기",
    pledge: "12월의 내가 체력 걱정 없이 연말을 즐길 수 있도록!",
    goal_type: "count",
    target_count: 100,
    current_count: 3,
    unit: "회",
    is_public: true,
    visibility: "public",
    is_completed: false,
    is_dropped: false,
    drop_reason: null,
    locked_at: "2027-01-01T09:00:00Z", // 24h 경과 (개별 봉인 완료)
    created_at: "2027-01-01T09:00:00Z",
    completed_at: null,
  },
  {
    id: "goal-2",
    user_id: CURRENT_USER_ID,
    target_year: 2027,
    category: "reading",
    title: "2027년 책 12권 완독하기",
    pledge: "한 달에 한 권, 스마트폰 대신 책장을 넘기는 밤 만들기",
    goal_type: "count",
    target_count: 12,
    current_count: 2,
    unit: "권",
    is_public: true,
    visibility: "public",
    is_completed: false,
    is_dropped: false,
    drop_reason: null,
    locked_at: "2027-01-01T09:05:00Z",
    created_at: "2027-01-01T09:05:00Z",
    completed_at: null,
  },
  {
    id: "goal-3",
    user_id: CURRENT_USER_ID,
    target_year: 2027,
    category: "growth",
    title: "사이드 프로젝트 'LOCK-IN 2027' 정식 배포하기",
    pledge: "기획만 하다 끝내지 않고 세상에 내 이름의 서비스 런칭하기",
    goal_type: "single",
    target_count: 1,
    current_count: 1,
    unit: "회",
    is_public: true,
    is_completed: true,
    is_dropped: false,
    drop_reason: null,
    locked_at: "2027-01-01T09:10:00Z",
    created_at: "2027-01-01T09:10:00Z",
    completed_at: "2027-02-14T14:20:00Z",
  },
  {
    id: "goal-4",
    user_id: CURRENT_USER_ID,
    target_year: 2027,
    category: "hobby",
    title: "하프(21.1km) 마라톤 완주하기",
    pledge: "결승선을 통과하는 짜릿한 순간을 사진으로 남기기",
    goal_type: "single",
    target_count: 1,
    current_count: 0,
    unit: "회",
    is_public: true,
    visibility: "public",
    is_completed: false,
    is_dropped: false,
    drop_reason: null,
    locked_at: "2027-01-01T09:15:00Z",
    created_at: "2027-01-01T09:15:00Z",
    completed_at: null,
  },
  {
    id: "goal-5",
    user_id: CURRENT_USER_ID,
    target_year: 2027,
    category: "finance",
    title: "시드머니 1500만원 모으기",
    pledge: "미래의 나를 위한 든든한 안전망 만들기",
    goal_type: "single",
    target_count: 1,
    current_count: 0,
    unit: "회",
    is_public: false,
    visibility: "private",
    is_completed: false,
    is_dropped: false,
    drop_reason: null,
    locked_at: "2027-01-01T09:20:00Z",
    created_at: "2027-01-01T09:20:00Z",
    completed_at: null,
  },
];

export const INITIAL_VERIFICATIONS: Verification[] = [
  {
    id: "ver-1",
    goal_id: "goal-1",
    user_id: CURRENT_USER_ID,
    image_url: makeCardPhoto("헬스장 출석 #1", "새해 첫 등 운동 완료!", "💪", "#065f46", "#10b981"),
    memo: "새해 첫 운동! 작심삼일 넘겨보자.",
    verified_at: "2027-01-03T19:30:00Z",
  },
  {
    id: "ver-2",
    goal_id: "goal-1",
    user_id: CURRENT_USER_ID,
    image_url: makeCardPhoto("헬스장 출석 #2", "하체 데이 스쿼트 PR", "🏋️", "#047857", "#34d399"),
    memo: "하체 운동 후 계단 내려가기 힘들지만 뿌듯!",
    verified_at: "2027-01-08T20:10:00Z",
  },
  {
    id: "ver-3",
    goal_id: "goal-1",
    user_id: CURRENT_USER_ID,
    image_url: makeCardPhoto("헬스장 출석 #3", "아침 공복 유산소 40분", "🔥", "#064e3b", "#059669"),
    memo: "출근 전 모닝 헬스 성공.",
    verified_at: "2027-01-14T07:45:00Z",
  },
  {
    id: "ver-4",
    goal_id: "goal-2",
    user_id: CURRENT_USER_ID,
    image_url: makeCardPhoto("독서 완독 #1", "《아주 작은 습관의 힘》", "📚", "#92400e", "#f59e0b"),
    memo: "시스템을 만들면 의지력에 기대지 않아도 된다.",
    verified_at: "2027-01-22T22:15:00Z",
  },
  {
    id: "ver-5",
    goal_id: "goal-2",
    user_id: CURRENT_USER_ID,
    image_url: makeCardPhoto("독서 완독 #2", "《사피엔스》 완독!", "📖", "#78350f", "#d97706"),
    memo: "벽돌책 드디어 끝! 인류사를 보는 시야가 넓어졌다.",
    verified_at: "2027-02-09T21:40:00Z",
  },
  {
    id: "ver-6",
    goal_id: "goal-3",
    user_id: CURRENT_USER_ID,
    image_url: makeCardPhoto("LOCK-IN 2027 배포", "Vercel 프로덕션 오픈 완료!", "🚀", "#312e81", "#6366f1"),
    memo: "드디어 첫 배포 완료! 친구들에게 링크 공유했다.",
    verified_at: "2027-02-14T14:20:00Z",
  },
];

export const INITIAL_FRIENDS: FriendBundle[] = [
  {
    profile: {
      id: "friend-jiyeon",
      nickname: "지연",
      avatar_url: null,
      invite_code: "JIYEON27",
      check_in_cycle: "weekly",
      target_year: 2027,
      locked_at: "2027-01-01T00:10:00Z",
    },
    friendship: {
      id: "fs-1",
      requester_id: CURRENT_USER_ID,
      addressee_id: "friend-jiyeon",
      status: "accepted",
      created_at: "2027-01-02T10:00:00Z",
    },
    goals: [
      {
        id: "fg-1",
        user_id: "friend-jiyeon",
        target_year: 2027,
        category: "hobby",
        title: "10km 마라톤 완주하기",
        goal_type: "single",
        target_count: 1,
        current_count: 1,
        unit: "회",
        is_public: true,
        is_completed: true,
        is_dropped: false,
        drop_reason: null,
        created_at: "2027-01-01T00:05:00Z",
        completed_at: "2027-03-19T11:00:00Z",
      },
      {
        id: "fg-2",
        user_id: "friend-jiyeon",
        target_year: 2027,
        category: "reading",
        title: "2027년 책 24권 완독하기",
        goal_type: "count",
        target_count: 24,
        current_count: 9,
        unit: "권",
        is_public: true,
        is_completed: false,
        is_dropped: false,
        drop_reason: null,
        created_at: "2027-01-01T00:06:00Z",
      },
      {
        id: "fg-3",
        user_id: "friend-jiyeon",
        target_year: 2027,
        category: "finance",
        title: "무지출 데이 60일 달성하기",
        goal_type: "count",
        target_count: 60,
        current_count: 22,
        unit: "일",
        is_public: true,
        is_completed: false,
        is_dropped: false,
        drop_reason: null,
        created_at: "2027-01-01T00:07:00Z",
      },
    ],
    verifications: [
      {
        id: "fv-1",
        goal_id: "fg-1",
        user_id: "friend-jiyeon",
        image_url: makeCardPhoto("10km 완주 메달", "54분 12초 개인 최고 기록!", "🏅", "#9a3412", "#f97316"),
        memo: "생애 첫 마라톤 완주! 다리는 후들거리지만 최고였다.",
        verified_at: "2027-03-19T11:00:00Z",
      },
      {
        id: "fv-2",
        goal_id: "fg-2",
        user_id: "friend-jiyeon",
        image_url: makeCardPhoto("9번째 완독", "《도둑맞은 집중력》", "📚", "#b45309", "#fbbf24"),
        memo: "스마트폰 알림 끄기 바로 실천 중!",
        verified_at: "2027-04-02T20:30:00Z",
      },
    ],
  },
  {
    profile: {
      id: "friend-junho",
      nickname: "준호",
      avatar_url: null,
      invite_code: "JUNHO999",
      check_in_cycle: "monthly",
      target_year: 2027,
      locked_at: "2027-01-01T01:00:00Z",
    },
    friendship: {
      id: "fs-2",
      requester_id: "friend-junho",
      addressee_id: CURRENT_USER_ID,
      status: "accepted",
      created_at: "2027-01-04T15:00:00Z",
    },
    goals: [
      {
        id: "fg-4",
        user_id: "friend-junho",
        target_year: 2027,
        category: "hobby",
        title: "풋살 경기 30회 참여하기",
        goal_type: "count",
        target_count: 30,
        current_count: 14,
        unit: "경기",
        is_public: true,
        is_completed: false,
        is_dropped: false,
        drop_reason: null,
        created_at: "2027-01-01T00:30:00Z",
      },
      {
        id: "fg-5",
        user_id: "friend-junho",
        target_year: 2027,
        category: "growth",
        title: "정보처리기사 취득하기",
        goal_type: "single",
        target_count: 1,
        current_count: 0,
        unit: "회",
        is_public: true,
        is_completed: false,
        is_dropped: false,
        drop_reason: null,
        created_at: "2027-01-01T00:35:00Z",
      },
    ],
    verifications: [
      {
        id: "fv-3",
        goal_id: "fg-4",
        user_id: "friend-junho",
        image_url: makeCardPhoto("목요 야간 풋살", "2골 1어시스트!", "⚽", "#1e3a8a", "#3b82f6"),
        memo: "비 살짝 왔지만 꿀잼 경기였다.",
        verified_at: "2027-04-10T22:45:00Z",
      },
    ],
  },
  {
    profile: {
      id: "friend-seoyeon",
      nickname: "서연",
      avatar_url: null,
      invite_code: "SY2027GO",
      check_in_cycle: "quarterly",
      target_year: 2027,
      locked_at: "2027-01-02T12:00:00Z",
    },
    friendship: {
      id: "fs-3",
      requester_id: "friend-seoyeon",
      addressee_id: CURRENT_USER_ID,
      status: "pending",
      created_at: "2027-04-12T08:00:00Z",
    },
    goals: [
      {
        id: "fg-6",
        user_id: "friend-seoyeon",
        target_year: 2027,
        category: "health",
        title: "필라테스 연간 60회 출석하기",
        goal_type: "count",
        target_count: 60,
        current_count: 18,
        unit: "회",
        is_public: true,
        is_completed: false,
        is_dropped: false,
        drop_reason: null,
        created_at: "2027-01-02T11:30:00Z",
      },
    ],
    verifications: [],
  },
];

// Additional discoverable demo profiles when user enters an invite code
export const DIRECTORY_PROFILES: Record<string, Omit<FriendBundle, "friendship">> = {
  MINJI27: {
    profile: {
      id: "friend-minji",
      nickname: "민지",
      avatar_url: null,
      invite_code: "MINJI27",
      check_in_cycle: "weekly",
      target_year: 2027,
      locked_at: "2027-01-01T09:00:00Z",
    },
    goals: [
      {
        id: "fg-minji-1",
        user_id: "friend-minji",
        target_year: 2027,
        category: "hobby",
        title: "발로란트 다이아몬드 티어 달성하기",
        goal_type: "single",
        target_count: 1,
        current_count: 1,
        unit: "회",
        is_public: true,
        is_completed: true,
        is_dropped: false,
        drop_reason: null,
        created_at: "2027-01-01T08:50:00Z",
        completed_at: "2027-03-04T23:10:00Z",
      },
      {
        id: "fg-minji-2",
        user_id: "friend-minji",
        target_year: 2027,
        category: "health",
        title: "목표 혈압(120/80 이하) 측정 24회 인증하기",
        goal_type: "count",
        target_count: 24,
        current_count: 8,
        unit: "회",
        is_public: true,
        is_completed: false,
        is_dropped: false,
        drop_reason: null,
        created_at: "2027-01-01T08:55:00Z",
      },
    ],
    verifications: [
      {
        id: "fv-minji-1",
        goal_id: "fg-minji-1",
        user_id: "friend-minji",
        image_url: makeCardPhoto("다이아몬드 승급!", "드디어 목표 티어 달성", "🎮", "#4c1d95", "#a855f7"),
        memo: "연승으로 다이아 안착! 올해 첫 목표 완료!",
        verified_at: "2027-03-04T23:10:00Z",
      },
    ],
  },
};

export const INITIAL_CHEERS: Cheer[] = [
  {
    id: "cheer-1",
    goal_id: "fg-1",
    sender_id: CURRENT_USER_ID,
    emoji: "🎉",
    created_at: "2027-03-19T12:00:00Z",
  },
  {
    id: "cheer-2",
    goal_id: "goal-3",
    sender_id: "friend-jiyeon",
    emoji: "🔥",
    created_at: "2027-02-14T15:00:00Z",
  },
  {
    id: "cheer-3",
    goal_id: "goal-1",
    sender_id: "friend-junho",
    emoji: "💪",
    created_at: "2027-01-15T09:00:00Z",
  },
];

export const INITIAL_COMMENTS: GoalComment[] = [
  {
    id: "cmt-1",
    goal_id: "goal-1",
    author_id: "friend-jiyeon",
    author_nickname: "지연",
    content: "아침 공복 유산소 진짜 대단하다!! 100회 꼭 채우자 🔥",
    created_at: "2027-01-14T09:10:00Z",
  },
  {
    id: "cmt-2",
    goal_id: "goal-3",
    author_id: "friend-junho",
    author_nickname: "준호",
    content: "정식 배포 축하해!! 나도 링크 들어가서 써봤는데 너무 깔끔하다 👏",
    created_at: "2027-02-14T16:30:00Z",
  },
  {
    id: "cmt-3",
    goal_id: "fg-1",
    author_id: CURRENT_USER_ID,
    author_nickname: "민수",
    content: "생애 첫 10km 완주 진심으로 축하해!! 메달 너무 멋지다 🎉",
    created_at: "2027-03-19T12:15:00Z",
  },
  {
    id: "cmt-4",
    goal_id: "fg-3",
    author_id: CURRENT_USER_ID,
    author_nickname: "민수",
    content: "무지출 60일 챌린지 너무 재밌어 보인다! 나도 따라 해볼까 👀",
    created_at: "2027-03-22T18:00:00Z",
  },
];
