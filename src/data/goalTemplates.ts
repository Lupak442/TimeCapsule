import { GoalCategory, GoalType } from "@/types";

export interface CategoryMeta {
  id: GoalCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  iconPath: string;
  description: string;
  badgeClass: string;
  accentHex: string;
}

export const GOAL_CATEGORIES: CategoryMeta[] = [
  {
    id: "health",
    label: "건강",
    shortLabel: "건강",
    emoji: "💪",
    iconPath: "/assets/cat-health.jpg",
    description: "체중, 혈압, 운동 루틴 등 몸을 돌보는 목표",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    accentHex: "#10b981",
  },
  {
    id: "hobby",
    label: "취미 · 스포츠 · 게임",
    shortLabel: "취미/게임",
    emoji: "🏃",
    iconPath: "/assets/cat-hobby.jpg",
    description: "마라톤, 팀 스포츠, 게임 티어 등 즐거운 도전",
    badgeClass: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/25",
    accentHex: "#f97316",
  },
  {
    id: "reading",
    label: "독서",
    shortLabel: "독서",
    emoji: "📚",
    iconPath: "/assets/cat-reading.jpg",
    description: "연간 독서 권수 채우기 및 필독서 완독",
    badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
    accentHex: "#f59e0b",
  },
  {
    id: "growth",
    label: "자기계발",
    shortLabel: "자기계발",
    emoji: "🚀",
    iconPath: "/assets/cat-growth.jpg",
    description: "자격증, 어학 점수, 사이드 프로젝트 배포",
    badgeClass: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
    accentHex: "#6366f1",
  },
  {
    id: "finance",
    label: "재테크",
    shortLabel: "재테크",
    emoji: "💰",
    iconPath: "/assets/cat-finance.jpg",
    description: "시드머니 목돈 모으기 및 소비 습관 챌린지",
    badgeClass: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/25",
    accentHex: "#06b6d4",
  },
  {
    id: "custom",
    label: "자유 목표",
    shortLabel: "자유",
    emoji: "✨",
    iconPath: "/assets/cat-custom.jpg",
    description: "나만의 단발성 또는 누적형 목표 직접 입력",
    badgeClass: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/25",
    accentHex: "#d946ef",
  },
];

export const CATEGORY_MAP: Record<GoalCategory, CategoryMeta> = GOAL_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<GoalCategory, CategoryMeta>
);

export interface TemplateField {
  key: string;
  label: string;
  type: "text" | "number" | "select";
  placeholder?: string;
  defaultValue: string;
  options?: string[];
  suffix?: string;
  min?: number;
  max?: number;
  isTargetCount?: boolean;
  isUnit?: boolean;
}

export interface GoalTemplate {
  id: string;
  category: GoalCategory;
  name: string;
  description: string;
  goalType: GoalType;
  titleTemplate: string;
  defaultTargetCount: number;
  defaultUnit: string;
  fields: TemplateField[];
}

export const GOAL_TEMPLATES: GoalTemplate[] = [
  // 1. 건강 (health)
  {
    id: "health-weight",
    category: "health",
    name: "체중 감량 / 증량",
    description: "목표 체중 변화량을 정하고 인바디·체중계 사진으로 최종 인증",
    goalType: "single",
    titleTemplate: "체중 {amount}kg {direction} 성공하기",
    defaultTargetCount: 1,
    defaultUnit: "회",
    fields: [
      {
        key: "amount",
        label: "목표 변화량",
        type: "number",
        placeholder: "5",
        defaultValue: "5",
        suffix: "kg",
        min: 1,
        max: 50,
      },
      {
        key: "direction",
        label: "방향",
        type: "select",
        defaultValue: "감량",
        options: ["감량", "증량"],
      },
    ],
  },
  {
    id: "health-bp",
    category: "health",
    name: "목표 혈압 측정 인증",
    description: "정기적으로 정상 혈압을 측정하고 기록을 누적 인증",
    goalType: "count",
    titleTemplate: "목표 혈압({targetBp}) 측정 {count}회 인증하기",
    defaultTargetCount: 24,
    defaultUnit: "회",
    fields: [
      {
        key: "targetBp",
        label: "목표 혈압 기준",
        type: "text",
        placeholder: "120/80 이하",
        defaultValue: "120/80 이하",
      },
      {
        key: "count",
        label: "목표 인증 횟수",
        type: "number",
        placeholder: "24",
        defaultValue: "24",
        suffix: "회",
        min: 1,
        max: 365,
        isTargetCount: true,
      },
    ],
  },
  {
    id: "health-workout",
    category: "health",
    name: "헬스 / 홈트 출석",
    description: "1년간 꾸준히 운동 출석 도장을 채워나가는 누적 목표",
    goalType: "count",
    titleTemplate: "{workoutType} 연간 {count}회 출석하기",
    defaultTargetCount: 100,
    defaultUnit: "회",
    fields: [
      {
        key: "workoutType",
        label: "운동 종류",
        type: "select",
        defaultValue: "헬스장",
        options: ["헬스장", "홈트레이닝", "필라테스", "수영", "러닝"],
      },
      {
        key: "count",
        label: "목표 출석 횟수",
        type: "number",
        placeholder: "100",
        defaultValue: "100",
        suffix: "회",
        min: 1,
        max: 365,
        isTargetCount: true,
      },
    ],
  },

  // 2. 취미/스포츠/게임 (hobby)
  {
    id: "hobby-marathon",
    category: "hobby",
    name: "마라톤 완주",
    description: "목표 코스의 마라톤 대회 참가 및 완주 메달 인증",
    goalType: "single",
    titleTemplate: "{distance} 마라톤 완주하기",
    defaultTargetCount: 1,
    defaultUnit: "회",
    fields: [
      {
        key: "distance",
        label: "완주 코스",
        type: "select",
        defaultValue: "하프(21.1km)",
        options: ["10km", "하프(21.1km)", "풀코스(42.195km)"],
      },
    ],
  },
  {
    id: "hobby-team-sport",
    category: "hobby",
    name: "풋살 / 축구 등 경기 참여",
    description: "좋아하는 스포츠 경기에 정기적으로 참여하고 인증샷 기록",
    goalType: "count",
    titleTemplate: "{sport} 경기 {count}회 참여하기",
    defaultTargetCount: 20,
    defaultUnit: "경기",
    fields: [
      {
        key: "sport",
        label: "종목",
        type: "select",
        defaultValue: "풋살",
        options: ["풋살", "축구", "농구", "테니스", "배드민턴", "클라이밍"],
      },
      {
        key: "count",
        label: "목표 경기 수",
        type: "number",
        placeholder: "20",
        defaultValue: "20",
        suffix: "경기",
        min: 1,
        max: 200,
        isTargetCount: true,
      },
    ],
  },
  {
    id: "hobby-game-tier",
    category: "hobby",
    name: "게임 목표 티어 / 랭크 달성",
    description: "목표 게임의 원하는 랭크나 티어에 도달하고 스크린샷 인증",
    goalType: "single",
    titleTemplate: "{game} {tier} 티어 달성하기",
    defaultTargetCount: 1,
    defaultUnit: "회",
    fields: [
      {
        key: "game",
        label: "게임명",
        type: "text",
        placeholder: "리그 오브 레전드",
        defaultValue: "리그 오브 레전드",
      },
      {
        key: "tier",
        label: "목표 티어/랭크",
        type: "text",
        placeholder: "다이아몬드",
        defaultValue: "다이아몬드",
      },
    ],
  },

  // 3. 독서 (reading)
  {
    id: "reading-count",
    category: "reading",
    name: "연간 독서 권수 채우기",
    description: "한 해 동안 완독한 책 표지와 한 줄 서평을 누적 기록",
    goalType: "count",
    titleTemplate: "2027년 책 {count}권 완독하기",
    defaultTargetCount: 12,
    defaultUnit: "권",
    fields: [
      {
        key: "count",
        label: "목표 권수",
        type: "number",
        placeholder: "12",
        defaultValue: "12",
        suffix: "권",
        min: 1,
        max: 200,
        isTargetCount: true,
      },
    ],
  },
  {
    id: "reading-must-read",
    category: "reading",
    name: "필독서 1권 완독",
    description: "올해 꼭 끝까지 읽고 싶은 벽돌책이나 인생 필독서 1권",
    goalType: "single",
    titleTemplate: "필독서 《{bookTitle}》 완독하기",
    defaultTargetCount: 1,
    defaultUnit: "권",
    fields: [
      {
        key: "bookTitle",
        label: "책 제목",
        type: "text",
        placeholder: "사피엔스",
        defaultValue: "사피엔스",
      },
    ],
  },

  // 4. 자기계발 (growth)
  {
    id: "growth-cert",
    category: "growth",
    name: "자격증 / 어학 취득",
    description: "목표 자격증 합격증 또는 어학 성적표로 성취 인증",
    goalType: "single",
    titleTemplate: "{certName} 취득하기",
    defaultTargetCount: 1,
    defaultUnit: "회",
    fields: [
      {
        key: "certName",
        label: "자격증 / 어학 목표",
        type: "text",
        placeholder: "정보처리기사 / OPIc IH",
        defaultValue: "정보처리기사",
      },
    ],
  },
  {
    id: "growth-side-project",
    category: "growth",
    name: "사이드 프로젝트 배포",
    description: "기획부터 실제 서비스 런칭까지 완주하고 배포 화면 인증",
    goalType: "single",
    titleTemplate: "사이드 프로젝트 '{projectName}' 정식 배포하기",
    defaultTargetCount: 1,
    defaultUnit: "회",
    fields: [
      {
        key: "projectName",
        label: "프로젝트 이름",
        type: "text",
        placeholder: "나만의 웹 서비스",
        defaultValue: "LOCK-IN 앱",
      },
    ],
  },

  // 5. 재테크 (finance)
  {
    id: "finance-seed",
    category: "finance",
    name: "시드머니 목돈 모으기",
    description: "연말까지 목표 저축·투자 금액 달성 (나만 보기 추천)",
    goalType: "single",
    titleTemplate: "시드머니 {amount}만원 모으기",
    defaultTargetCount: 1,
    defaultUnit: "회",
    fields: [
      {
        key: "amount",
        label: "목표 금액",
        type: "number",
        placeholder: "1000",
        defaultValue: "1000",
        suffix: "만원",
        min: 10,
        max: 100000,
      },
    ],
  },
  {
    id: "finance-no-spend",
    category: "finance",
    name: "무지출 데이 챌린지",
    description: "하루 0원 지출에 성공한 날을 가계부 캡처로 누적 인증",
    goalType: "count",
    titleTemplate: "무지출 데이 {count}일 달성하기",
    defaultTargetCount: 50,
    defaultUnit: "일",
    fields: [
      {
        key: "count",
        label: "목표 일수",
        type: "number",
        placeholder: "50",
        defaultValue: "50",
        suffix: "일",
        min: 1,
        max: 365,
        isTargetCount: true,
      },
    ],
  },

  // 6. 자유 목표 (custom)
  {
    id: "custom-single",
    category: "custom",
    name: "단발성 자유 목표",
    description: "1회 완료하면 달성되는 나만의 버킷리스트 목표",
    goalType: "single",
    titleTemplate: "{title}",
    defaultTargetCount: 1,
    defaultUnit: "회",
    fields: [
      {
        key: "title",
        label: "목표 내용",
        type: "text",
        placeholder: "예: 제주도 한 달 살기 다녀오기",
        defaultValue: "",
      },
    ],
  },
  {
    id: "custom-count",
    category: "custom",
    name: "누적형 자유 목표",
    description: "목표 횟수와 단위를 직접 정해서 채워가는 습관·도전 목표",
    goalType: "count",
    titleTemplate: "{title} ({count}{unit})",
    defaultTargetCount: 12,
    defaultUnit: "회",
    fields: [
      {
        key: "title",
        label: "목표 내용",
        type: "text",
        placeholder: "예: 매달 부모님과 식사하기",
        defaultValue: "",
      },
      {
        key: "count",
        label: "목표 횟수",
        type: "number",
        placeholder: "12",
        defaultValue: "12",
        min: 1,
        max: 365,
        isTargetCount: true,
      },
      {
        key: "unit",
        label: "단위",
        type: "text",
        placeholder: "회, 일, 권, km 등",
        defaultValue: "회",
        isUnit: true,
      },
    ],
  },
];

export function getTemplatesByCategory(category: GoalCategory): GoalTemplate[] {
  return GOAL_TEMPLATES.filter((t) => t.category === category);
}

export function getDefaultFieldValues(template: GoalTemplate): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of template.fields) {
    values[field.key] = field.defaultValue;
  }
  return values;
}

export function renderGoalTitle(
  template: GoalTemplate,
  values: Record<string, string>
): string {
  return template.titleTemplate.replace(/\{(\w+)\}/g, (_, key: string) => {
    const val = values[key]?.trim();
    if (val) return val;
    const field = template.fields.find((f) => f.key === key);
    return field?.placeholder || "___";
  });
}

export function extractTargetCount(
  template: GoalTemplate,
  values: Record<string, string>
): number {
  if (template.goalType === "single") return 1;
  const countField = template.fields.find((f) => f.isTargetCount);
  if (!countField) return template.defaultTargetCount;
  const parsed = Number.parseInt(values[countField.key] ?? "", 10);
  if (Number.isNaN(parsed) || parsed < 1) return template.defaultTargetCount;
  return parsed;
}

export function extractUnit(
  template: GoalTemplate,
  values: Record<string, string>
): string {
  const unitField = template.fields.find((f) => f.isUnit);
  if (!unitField) return template.defaultUnit;
  return values[unitField.key]?.trim() || template.defaultUnit;
}

export function validateTemplateValues(
  template: GoalTemplate,
  values: Record<string, string>
): string | null {
  for (const field of template.fields) {
    const raw = (values[field.key] ?? "").trim();
    if (!raw) {
      return `'${field.label}' 항목을 입력해 주세요.`;
    }
    if (field.type === "number") {
      const n = Number(raw);
      if (Number.isNaN(n) || n <= 0) {
        return `'${field.label}'에는 1 이상의 숫자를 입력해 주세요.`;
      }
      if (field.min !== undefined && n < field.min) {
        return `'${field.label}'은(는) 최소 ${field.min} 이상이어야 합니다.`;
      }
      if (field.max !== undefined && n > field.max) {
        return `'${field.label}'은(는) 최대 ${field.max} 이하여야 합니다.`;
      }
    }
  }
  return null;
}

export const CHECK_IN_CYCLES = [
  {
    id: "weekly" as const,
    label: "매주 점검",
    desc: "매주 일요일 저녁, 한 주의 인증 현황을 돌아봐요",
  },
  {
    id: "monthly" as const,
    label: "매월 점검",
    desc: "매월 말일, 이달의 달성률과 페이스를 체크해요",
  },
  {
    id: "quarterly" as const,
    label: "분기별 점검",
    desc: "3·6·9·12월, 분기마다 큰 흐름을 점검해요",
  },
  {
    id: "free" as const,
    label: "자유 점검",
    desc: "알림 부담 없이 내 페이스대로 기록해요",
  },
];
