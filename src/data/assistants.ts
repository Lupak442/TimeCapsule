import { AssistantId, CheckInCycle } from "@/types";

export interface EvolutionStage {
  level: 1 | 2 | 3 | 4;
  minProgress: number;
  label: string;
  workshopTitle: string;
  statusLine: string;
  props: string[];
}

export interface AssistantConfig {
  id: AssistantId;
  name: string;
  gender: "male" | "female";
  role: string;
  tagline: string;
  avatarPath: string;
  scenePath: string;
  // Theme tokens
  primaryHex: string;
  heroGradientClass: string;
  barGradientClass: string;
  accentPillClass: string;
  buttonBgClass: string;
  // Check-in notification copy
  checkInCopy: Record<CheckInCycle, string>;
  verifyCheer: string;
  // 4-step growth evolution
  stages: [EvolutionStage, EvolutionStage, EvolutionStage, EvolutionStage];
  // Year-end finale celebration
  finaleTitle: string;
  finaleSubtitle: string;
  finaleEmoji: string;
  particleEmojis: string[];
}

export const ASSISTANTS: AssistantConfig[] = [
  {
    id: "minhyuk",
    name: "민혁",
    gender: "male",
    role: "공대 발명가",
    tagline: "목표를 달성할수록 초대형 폭죽 발사대를 뚝딱뚝딱 조립해요!",
    avatarPath: "/assets/char-minhyuk.jpg",
    scenePath: "/assets/scene-minhyuk.jpg",
    primaryHex: "#2563EB",
    heroGradientClass: "from-slate-950 via-blue-950 to-slate-900",
    barGradientClass: "from-sky-400 to-blue-500",
    accentPillClass: "bg-blue-500/20 text-blue-200 border-blue-400/30",
    buttonBgClass: "bg-blue-600 hover:bg-blue-500",
    checkInCopy: {
      weekly:
        "일요일 아침이에요! 오늘 일일점검을 해봅시다 🔧 목표 부품 하나만 더 조립하면 발사대가 한 단계 업그레이드돼요!",
      monthly:
        "이달의 정기 점검 타임! 설계도대로 잘 조립되고 있는지 이번 달 진행률을 체크해 볼까요? ⚙️",
      quarterly:
        "분기 중간 점검일이에요! 지금까지 쌓은 부품들이 제법 묵직해졌네요. 같이 점검해 봅시다!",
      free: "언제든 편할 때 들러서 부품(인증샷) 하나씩 챙겨주세요! 작업대에서 기다리고 있을게요 🔧",
    },
    verifyCheer: "나이스! 부품 하나 완벽 장착 완료! 발사대 출력이 올라갔어요 ⚡",
    stages: [
      {
        level: 1,
        minProgress: 0,
        label: "Lv.1 설계도 작성",
        workshopTitle: "평범한 공대 작업대",
        statusLine: "아직 빈 작업대예요. 첫 인증을 올리면 조립을 시작할게요!",
        props: ["📐 설계도", "🔧 렌치", "📦 빈 공구함"],
      },
      {
        level: 2,
        minProgress: 30,
        label: "Lv.2 뚝딱뚝딱 조립 중",
        workshopTitle: "불꽃 튀는 용접 작업실",
        statusLine: "고글 쓰고 용접 중! 목표가 쌓일수록 발사대 프레임이 커지고 있어요!",
        props: ["🥽 보안경", "⚡ 용접기", "🔩 프레임 50%"],
      },
      {
        level: 3,
        minProgress: 70,
        label: "Lv.3 네온 발사대 구축",
        workshopTitle: "하이테크 폭죽 발사 기지",
        statusLine: "거의 다 왔어요! 초대형 폭죽 발사대 점화 회로만 연결하면 끝!",
        props: ["🚀 발사대 골격", "🔋 에너지 코어", "💡 네온 제어반"],
      },
      {
        level: 4,
        minProgress: 100,
        label: "Lv.4 폭죽 발사대 완성!",
        workshopTitle: "웅장한 2027 그랜드 폭죽 발사대",
        statusLine: "완벽해요!! 12월 연말정산에서 밤하늘을 수놓을 초대형 폭죽을 쏘아 올려요!",
        props: ["🎆 그랜드 발사대", "💥 100% 풀파워", "🏆 마스터 엔지니어"],
      },
    ],
    finaleTitle: "초대형 폭죽 발사대 점화!",
    finaleSubtitle: "1년간 뚝딱뚝딱 조립한 당신의 노력이 밤하늘의 불꽃으로 터집니다!",
    finaleEmoji: "🎆",
    particleEmojis: ["🎆", "🎇", "✨", "💥", "⚡"],
  },
  {
    id: "taeo",
    name: "태오",
    gender: "male",
    role: "열혈 스포츠 코치",
    tagline: "지칠 때마다 옆에서 같이 뛰어주는 든든한 페이스메이커!",
    avatarPath: "/assets/char-taeo.jpg",
    scenePath: "/assets/scene-taeo.jpg",
    primaryHex: "#EA580C",
    heroGradientClass: "from-slate-950 via-orange-950 to-slate-900",
    barGradientClass: "from-amber-400 to-orange-500",
    accentPillClass: "bg-orange-500/20 text-orange-200 border-orange-400/30",
    buttonBgClass: "bg-orange-600 hover:bg-orange-500",
    checkInCopy: {
      weekly:
        "일요일 모닝 체크인! 오늘 일일점검 해봅시다 🔥 딱 10분만 움직여도 이번 주 승리는 우리 겁니다!",
      monthly:
        "한 달 페이스 체크 타임! 지금까지 정말 잘 달리고 있어요. 이달의 기록을 남겨볼까요? 🏃",
      quarterly:
        "분기 하프타임 점검! 숨 한 번 고르고 다음 쿼터 스퍼트 준비합시다!",
      free: "컨디션 좋은 날 가볍게 한 걸음! 언제든 인증샷 들고 트랙으로 오세요 🔥",
    },
    verifyCheer: "오예! 완벽한 페이스! 오늘도 어제의 나를 이겼습니다 🏆",
    stages: [
      {
        level: 1,
        minProgress: 0,
        label: "Lv.1 워밍업 스타트",
        workshopTitle: "새벽 러닝 트랙",
        statusLine: "운동화 끈 꽉 묶고 출발선에 섰어요! 첫 인증으로 스타트 끊어봅시다!",
        props: ["👟 운동화", "⏱️ 스톱워치", "🏁 출발선"],
      },
      {
        level: 2,
        minProgress: 30,
        label: "Lv.2 리듬 타는 중",
        workshopTitle: "열기 가득한 트레이닝 존",
        statusLine: "호흡이 딱 맞기 시작했어요! 이 페이스 그대로 밀고 나갑시다!",
        props: ["🔥 페이스 상승", "💧 수분 보충", "📈 기록 갱신"],
      },
      {
        level: 3,
        minProgress: 70,
        label: "Lv.3 라스트 스퍼트",
        workshopTitle: "조명 켜진 메인 스타디움",
        statusLine: "결승선이 눈앞이에요! 관중석 함성이 들리기 시작합니다!",
        props: ["🏟️ 스타디움 조명", "📣 응원 함성", "🎀 결승선 테이프"],
      },
      {
        level: 4,
        minProgress: 100,
        label: "Lv.4 챔피언 등극!",
        workshopTitle: "2027 황금 트로피 시상대",
        statusLine: "완주 성공!! 올해의 MVP는 바로 당신입니다. 시상대로 올라오세요!",
        props: ["🏆 황금 트로피", "🥇 챔피언 메달", "🎉 컨페티 샤워"],
      },
    ],
    finaleTitle: "스타디움 황금 트로피 수여식!",
    finaleSubtitle: "끝까지 완주한 당신을 위해 스타디움 가득 축하 컨페티가 쏟아집니다!",
    finaleEmoji: "🏆",
    particleEmojis: ["🏆", "🥇", "🔥", "🎉", "⭐"],
  },
  {
    id: "doyun",
    name: "도윤",
    gender: "male",
    role: "서재 큐레이터 집사",
    tagline: "당신의 1년을 품격 있는 하드커버 연대기로 정성껏 엮어드려요.",
    avatarPath: "/assets/char-doyun.jpg",
    scenePath: "/assets/scene-doyun.jpg",
    primaryHex: "#059669",
    heroGradientClass: "from-slate-950 via-emerald-950 to-slate-900",
    barGradientClass: "from-emerald-400 to-teal-400",
    accentPillClass: "bg-emerald-500/20 text-emerald-200 border-emerald-400/30",
    buttonBgClass: "bg-emerald-600 hover:bg-emerald-500",
    checkInCopy: {
      weekly:
        "편안한 일요일 아침입니다. 따뜻한 커피 한 잔과 함께 오늘의 일일점검을 시작해 보실까요? ☕",
      monthly:
        "이달의 마지막 페이지를 정리할 시간입니다. 차분히 한 달의 성취를 기록해 두시죠.",
      quarterly:
        "한 계절이 지나갔습니다. 서재에 쌓인 소중한 기록들을 함께 돌아보겠습니다.",
      free: "서두르지 않으셔도 됩니다. 마음이 동할 때 기록 한 줄 남겨주시면 정성껏 보관하겠습니다.",
    },
    verifyCheer: "훌륭합니다. 오늘의 성취를 2027년 연대기에 고이 수록해 두었습니다 📖",
    stages: [
      {
        level: 1,
        minProgress: 0,
        label: "Lv.1 첫 페이지 오픈",
        workshopTitle: "고요한 빈 원목 서재",
        statusLine: "새하얀 2027년 양장본이 펼쳐져 있습니다. 첫 기록을 기다립니다.",
        props: ["✒️ 만년필", "📓 빈 양장본", "☕ 모닝 티"],
      },
      {
        level: 2,
        minProgress: 30,
        label: "Lv.2 기록이 쌓이는 서재",
        workshopTitle: "따스한 햇살의 아카이브",
        statusLine: "서재 책장에 당신의 인증 사진 액자들이 하나둘 채워지고 있습니다.",
        props: ["📚 채워지는 책장", "🖼️ 인증 액자", "🕯️ 아로마 캔들"],
      },
      {
        level: 3,
        minProgress: 70,
        label: "Lv.3 황금빛 라이브러리",
        workshopTitle: "클래식 프라이빗 서재",
        statusLine: "거의 한 권의 걸작이 완성되어 갑니다. 마지막 장까지 함께하겠습니다.",
        props: ["💡 황금 스탠드", "📜 금박 장정", "🎻 잔잔한 선율"],
      },
      {
        level: 4,
        minProgress: 100,
        label: "Lv.4 인생 연대기 완성!",
        workshopTitle: "2027 마스터피스 라이브러리",
        statusLine: "경의를 표합니다. 평생 소장할 만한 2027년 연대기가 완성되었습니다.",
        props: ["📖 금박 연대기", "🥂 촛불 만찬", "✨ 명예의 서가"],
      },
    ],
    finaleTitle: "금박 장정 '2027 인생 연대기' 공개",
    finaleSubtitle: "차곡차곡 쌓아 올린 당신의 한 해가 빛나는 한 권의 책이 되었습니다.",
    finaleEmoji: "📖",
    particleEmojis: ["📖", "✨", "🕯️", "🌟", "🥂"],
  },
  {
    id: "harin",
    name: "하린",
    gender: "female",
    role: "우주 천문학자",
    tagline: "인증할 때마다 밤하늘에 별을 찍어 나만의 별자리를 완성해요!",
    avatarPath: "/assets/char-harin.jpg",
    scenePath: "/assets/scene-harin.jpg",
    primaryHex: "#6366F1",
    heroGradientClass: "from-slate-950 via-indigo-950 to-violet-950",
    barGradientClass: "from-indigo-400 to-violet-400",
    accentPillClass: "bg-indigo-500/20 text-indigo-200 border-indigo-400/30",
    buttonBgClass: "bg-indigo-600 hover:bg-indigo-500",
    checkInCopy: {
      weekly:
        "일요일 아침이에요 ✨ 오늘 일일점검으로 별 하나만 더 찍으면 우리만의 별자리가 이어질 것 같아요!",
      monthly:
        "보름달이 차오르는 월간 점검일이에요! 이번 달 밤하늘에 몇 개의 별이 떴는지 같이 볼까요? 🔭",
      quarterly:
        "계절 별자리가 바뀌는 분기 점검이에요! 지금까지 그린 궤도가 정말 아름다워요.",
      free: "언제든 밤하늘을 올려다보고 싶을 때 오세요. 작은 별 하나가 큰 은하수가 될 거예요 ✨",
    },
    verifyCheer: "반짝! 새로운 별 하나가 밤하늘에 등록되었어요 🌠",
    stages: [
      {
        level: 1,
        minProgress: 0,
        label: "Lv.1 첫 번째 별 관측",
        workshopTitle: "고요한 옥상 관측소",
        statusLine: "망원경 초점을 맞췄어요. 첫 인증으로 올해의 첫 별을 띄워볼까요?",
        props: ["🔭 작은 망원경", "🗺️ 빈 성도", "🌙 초승달"],
      },
      {
        level: 2,
        minProgress: 30,
        label: "Lv.2 별자리 선 연결",
        workshopTitle: "반짝이는 천문 돔",
        statusLine: "별들이 하나둘 이어지면서 당신만의 2027 별자리가 모습을 드러내고 있어요!",
        props: ["✨ 이어진 별자리", "🪐 행성 궤도", "💫 별빛 가루"],
      },
      {
        level: 3,
        minProgress: 70,
        label: "Lv.3 은하수 항해 중",
        workshopTitle: "오로라 우주 천문대",
        statusLine: "밤하늘 가득 은하수가 펼쳐졌어요! 마지막 별만 찍으면 대장정 완성!",
        props: ["🌌 은하수", "🌠 유성우 예고", "🛸 우주 궤도"],
      },
      {
        level: 4,
        minProgress: 100,
        label: "Lv.4 나만의 우주 완성!",
        workshopTitle: "2027 그랜드 코스모스",
        statusLine: "황홀해요!! 연말정산에서 당신의 별자리와 유성우 쇼를 함께 감상해요!",
        props: ["🌠 유성우 쇼", "👑 2027 별자리", "🌌 찬란한 우주"],
      },
    ],
    finaleTitle: "2027 나만의 별자리 & 유성우 쇼!",
    finaleSubtitle: "당신이 찍어 올린 모든 순간들이 밤하늘의 눈부신 별자리가 되었습니다.",
    finaleEmoji: "🌌",
    particleEmojis: ["🌠", "✨", "⭐", "🪐", "💫"],
  },
  {
    id: "seoa",
    name: "서아",
    gender: "female",
    role: "감성 플로리스트",
    tagline: "작은 새싹부터 꽃이 만개하는 비밀 온실까지 함께 가꿔요 🌷",
    avatarPath: "/assets/char-seoa.jpg",
    scenePath: "/assets/scene-seoa.jpg",
    primaryHex: "#10B981",
    heroGradientClass: "from-slate-950 via-teal-950 to-emerald-950",
    barGradientClass: "from-emerald-400 to-rose-400",
    accentPillClass: "bg-teal-500/20 text-teal-200 border-teal-400/30",
    buttonBgClass: "bg-teal-600 hover:bg-teal-500",
    checkInCopy: {
      weekly:
        "좋은 일요일 아침이에요 🌷 오늘 일일점검으로 물 한 번 줄까요? 천천히 자라도 괜찮아요!",
      monthly:
        "이달의 정원 점검 시간이에요 🌿 지난 한 달 동안 잎이 얼마나 자랐는지 함께 살펴봐요!",
      quarterly:
        "계절이 바뀌는 분기 점검이에요! 정원에 새로운 꽃봉오리가 맺히고 있어요 🌸",
      free: "지칠 땐 쉬어가도 괜찮아요. 생각날 때 들러서 작은 물방울 하나 보태주세요 💧",
    },
    verifyCheer: "우와, 방금 햇살을 받아서 새 꽃봉오리가 활짝 피었어요! 🌸",
    stages: [
      {
        level: 1,
        minProgress: 0,
        label: "Lv.1 씨앗 심기",
        workshopTitle: "창가 작은 토분",
        statusLine: "포근한 흙에 2027년 씨앗을 심었어요. 첫 인증으로 물을 주세요!",
        props: ["🌱 작은 새싹", "🪴 토분 화분", "💧 물뿌리개"],
      },
      {
        level: 2,
        minProgress: 30,
        label: "Lv.2 쑥쑥 자라는 중",
        workshopTitle: "햇살 가득한 베란다 정원",
        statusLine: "초록 잎이 풍성해지고 예쁜 꽃봉오리가 맺히기 시작했어요!",
        props: ["🌿 푸른 잎사귀", "🌷 꽃봉오리", "☀️ 따스한 햇살"],
      },
      {
        level: 3,
        minProgress: 70,
        label: "Lv.3 유리 온실 개장",
        workshopTitle: "향기로운 보타닉 유리 온실",
        statusLine: "온실 가득 꽃향기가 퍼지고 있어요! 만개까지 딱 한 걸음 남았어요!",
        props: ["🏡 유리 온실", "💐 다채로운 꽃", "🦋 나비 날갯짓"],
      },
      {
        level: 4,
        minProgress: 100,
        label: "Lv.4 비밀 정원 만개!",
        workshopTitle: "2027 만개한 가든 파티",
        statusLine: "정말 아름다워요!! 연말정산에서 꽃잎이 흩날리는 가든 파티를 열어요!",
        props: ["🌸 만개한 정원", "🎀 플라워 아치", "✨ 꽃잎 샤워"],
      },
    ],
    finaleTitle: "만개한 비밀 온실 & 꽃잎 가든 파티!",
    finaleSubtitle: "정성껏 물을 준 당신의 하루하루가 화사한 꽃밭으로 피어났어요.",
    finaleEmoji: "🌸",
    particleEmojis: ["🌸", "🌷", "🌼", "✨", "🦋"],
  },
  {
    id: "yuna",
    name: "유나",
    gender: "female",
    role: "트렌디 아트 디렉터",
    tagline: "인증샷을 모아 12월에 나만의 단독 개인전 & 매거진을 오픈해요!",
    avatarPath: "/assets/char-yuna.jpg",
    scenePath: "/assets/scene-yuna.jpg",
    primaryHex: "#D946EF",
    heroGradientClass: "from-slate-950 via-fuchsia-950 to-slate-900",
    barGradientClass: "from-fuchsia-400 to-pink-400",
    accentPillClass: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/30",
    buttonBgClass: "bg-fuchsia-600 hover:bg-fuchsia-500",
    checkInCopy: {
      weekly:
        "일요일 체크인 타임 📸 오늘 일일점검 인증샷 한 장이면 이번 주 커버 스토리 완성인데, 가볼까요?",
      monthly:
        "이달의 매거진 마감일! 이번 달 베스트 컷이 꽤 멋진데요? 같이 레이아웃 점검해요 🎨",
      quarterly:
        "분기 전시 큐레이션 시간! 벌써 갤러리 한쪽 벽이 꽉 차고 있어요 ✨",
      free: "영감 떠오를 때 찰칵! 당신의 일상 자체가 최고의 포트폴리오예요 📸",
    },
    verifyCheer: "완전 A컷!! 바로 이번 달 하이라이트 프레임에 걸어둘게요 🖼️",
    stages: [
      {
        level: 1,
        minProgress: 0,
        label: "Lv.1 빈 캔버스 오픈",
        workshopTitle: "미니멀 화이트 스튜디오",
        statusLine: "새하얀 캔버스가 준비됐어요. 첫 인증샷으로 첫 붓터치를 남겨봐요!",
        props: ["🎨 팔레트", "📷 필름 카메라", "⬜ 빈 캔버스"],
      },
      {
        level: 2,
        minProgress: 30,
        label: "Lv.2 힙한 콜라주 작업",
        workshopTitle: "컬러풀 에디토리얼 룸",
        statusLine: "인증 사진들이 모이면서 벌써 트렌디한 무드보드가 완성되고 있어요!",
        props: ["🖼️ 무드보드", "✂️ 매거진 레이아웃", "✨ 컬러 포인트"],
      },
      {
        level: 3,
        minProgress: 70,
        label: "Lv.3 프라이빗 전시 준비",
        workshopTitle: "스포트라이트 아트 갤러리",
        statusLine: "전시장 조명 세팅 완료! 이제 헤드라인 작품만 채우면 오픈이에요!",
        props: ["💡 스포트라이트", "🏛️ 갤러리 월", "🎟️ VIP 초대장"],
      },
      {
        level: 4,
        minProgress: 100,
        label: "Lv.4 단독 개인전 오픈!",
        workshopTitle: "2027 레드카펫 솔로 전시회",
        statusLine: "대박!! 올해의 아이콘 등극! 연말정산에서 화려한 단독 전시를 공개해요!",
        props: ["🌟 레드카펫", "📰 매거진 커버", "📸 플래시 세례"],
      },
    ],
    finaleTitle: "2027 단독 개인전 & 매거진 커버 공개!",
    finaleSubtitle: "당신이 찍은 모든 순간이 스포트라이트 받는 작품이 되었습니다.",
    finaleEmoji: "🖼️",
    particleEmojis: ["📸", "🎨", "✨", "💖", "🌟"],
  },
];

export const ASSISTANT_MAP: Record<AssistantId, AssistantConfig> = ASSISTANTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AssistantId, AssistantConfig>
);

export function getAssistant(id?: AssistantId | null): AssistantConfig {
  if (id && ASSISTANT_MAP[id]) return ASSISTANT_MAP[id];
  return ASSISTANT_MAP.minhyuk;
}

export function getEvolutionStage(
  assistant: AssistantConfig,
  progressPercent: number
): EvolutionStage {
  if (progressPercent >= 100) return assistant.stages[3];
  if (progressPercent >= 70) return assistant.stages[2];
  if (progressPercent >= 30) return assistant.stages[1];
  return assistant.stages[0];
}
