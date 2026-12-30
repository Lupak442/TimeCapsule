using LockIn2027Wpf.Models;

namespace LockIn2027Wpf.Services;

public static class BoardFactory
{
    public static readonly (string Name, string Color, string[] Tasks)[] DefaultPillars =
    [
        ("건강 · 체력", "#10B981", [
            "헬스 주 3회 출석", "체중 5kg 감량", "하프 마라톤 완주", "아침 스트레칭 100일",
            "물 2L 마시기 60일", "야식 끊기 30일", "건강검진 올클리어", "만보 걷기 50회"
        ]),
        ("커리어 · 개발", "#4F46E5", [
            "사이드 프로젝트 배포", "기술 블로그 24편", "정보처리기사 취득", "오픈소스 PR 3회",
            "영어 회화 50회", "포트폴리오 리뉴얼", "알고리즘 100문제", "컨퍼런스 2회 참석"
        ]),
        ("독서 · 인문", "#F59E0B", [
            "연간 책 12권 완독", "벽돌책 1권 완독", "독서 노트 12편", "고전 문학 2권",
            "경제서 3권 완독", "서점 나들이 6회", "독서 모임 참여", "인생 책 1권 추천"
        ]),
        ("재테크 · 자산", "#06B6D4", [
            "시드머니 1500만원", "무지출 데이 50일", "가계부 12개월 작성", "비상금 통장 채우기",
            "고정지출 15% 절감", "ETF 적립식 투자", "연말정산 완벽 대비", "부수입 첫 정산"
        ]),
        ("취미 · 스포츠", "#F97316", [
            "풋살 20경기 참여", "클라이밍 파랑 완등", "기타 3곡 완주", "국내 숨은 명소 4곳",
            "요리 레시피 10개", "사진 전시회 3회", "등산 5회 완등", "새 취미 원데이클래스"
        ]),
        ("인간관계", "#EC4899", [
            "부모님 식사 12회", "오랜 친구 안부 10명", "감사 일기 50일", "생일 손편지 쓰기",
            "가족 여행 1회", "좋은 인연 3명 사귀기", "먼저 칭찬하기 습관", "친구 목표 응원 30회"
        ]),
        ("마음 · 루틴", "#8B5CF6", [
            "아침 7시 기상 100일", "명상 10분 60회", "디지털 디톡스 12회", "주간 회고 30회",
            "방 정리 미니멀리즘", "하루 3줄 일기 100일", "카페인 줄이기", "충분한 수면 7시간"
        ]),
        ("버킷리스트", "#14B8A6", [
            "해외 자유여행 1회", "스카이다이빙/서핑", "나만의 굿즈 제작", "헌혈 또는 기부 2회",
            "악기/공연 직관 2회", "일출 보러 가기", "가족사진 스튜디오", "2027 연말 결산 출력"
        ])
    ];

    // Maps outer 3x3 block position (excluding center 1,1) to pillar index 0..7
    private static readonly (int Br, int Bc)[] PillarBlockCoords =
    [
        (0, 0), (0, 1), (0, 2),
        (1, 0),         (1, 2),
        (2, 0), (2, 1), (2, 2)
    ];

    public static List<GoalCell> CreateDefaultMandalart(string coreTitle = "2027 최고의 나", bool withSampleProgress = true)
    {
        var cells = new List<GoalCell>(81);

        // Build lookup from (blockRow, blockCol) -> pillarIndex
        var blockToPillar = new Dictionary<(int, int), int>();
        for (int p = 0; p < 8; p++) blockToPillar[PillarBlockCoords[p]] = p;

        // Track task counter per pillar
        var taskIdx = new int[8];
        int[] sampleCompletedGlobalIndices = [0, 1, 3, 10, 12, 18, 20, 29, 36, 48, 55, 63, 72, 79];

        for (int row = 0; row < 9; row++)
        {
            for (int col = 0; col < 9; col++)
            {
                int idx = row * 9 + col;
                int br = row / 3;
                int bc = col / 3;
                int ir = row % 3;
                int ic = col % 3;

                if (br == 1 && bc == 1)
                {
                    if (ir == 1 && ic == 1)
                    {
                        cells.Add(new GoalCell
                        {
                            Index = idx,
                            PillarIndex = -1,
                            PillarName = "핵심 목표",
                            AccentHex = "#0F172A",
                            IsCore = true,
                            Title = coreTitle
                        });
                    }
                    else
                    {
                        int p = blockToPillar[(ir, ic)];
                        cells.Add(new GoalCell
                        {
                            Index = idx,
                            PillarIndex = p,
                            PillarName = DefaultPillars[p].Name,
                            AccentHex = DefaultPillars[p].Color,
                            IsPillarHeader = true,
                            Title = DefaultPillars[p].Name
                        });
                    }
                }
                else
                {
                    int p = blockToPillar[(br, bc)];
                    if (ir == 1 && ic == 1)
                    {
                        cells.Add(new GoalCell
                        {
                            Index = idx,
                            PillarIndex = p,
                            PillarName = DefaultPillars[p].Name,
                            AccentHex = DefaultPillars[p].Color,
                            IsPillarHeader = true,
                            Title = DefaultPillars[p].Name
                        });
                    }
                    else
                    {
                        int t = taskIdx[p]++;
                        bool done = withSampleProgress && sampleCompletedGlobalIndices.Contains(idx);
                        cells.Add(new GoalCell
                        {
                            Index = idx,
                            PillarIndex = p,
                            PillarName = DefaultPillars[p].Name,
                            AccentHex = DefaultPillars[p].Color,
                            Title = DefaultPillars[p].Tasks[t],
                            IsCompleted = done,
                            Memo = done ? "꾸준히 실천 완료!" : string.Empty,
                            VerifiedAt = done ? DateTime.Now.AddDays(-(idx % 20 + 1)) : null,
                            Visibility = p == 3 ? CellVisibility.Private : CellVisibility.Friends
                        });
                    }
                }
            }
        }

        return cells;
    }

    public static List<GoalCell> CreateDefaultRoadmap(bool withSampleProgress = true)
    {
        string[] months =
        [
            "1월: 신년 계획 봉인 & 헬스장 등록",
            "2월: 사이드 프로젝트 v1.0 배포",
            "3월: 10km 마라톤 완주 도전",
            "4월: 봄맞이 독서 4권 달성",
            "5월: 가족 여행 & 부모님 식사",
            "6월: 상반기 회고 & 체중 3kg 감량",
            "7월: 여름 서핑/수영 원데이 클래스",
            "8월: 자격증 필기 합격",
            "9월: 무지출 데이 30일 돌파",
            "10월: 가을 단풍 등산 완등",
            "11월: 시드머니 목표액 달성",
            "12월: 2027 연말정산 리포트 출력"
        ];
        string[] colors = ["#10B981", "#4F46E5", "#F97316", "#F59E0B", "#EC4899", "#06B6D4"];

        var list = new List<GoalCell>(12);
        for (int i = 0; i < 12; i++)
        {
            bool done = withSampleProgress && i < 3;
            list.Add(new GoalCell
            {
                Index = i,
                PillarIndex = i / 3,
                PillarName = $"{i / 3 + 1}분기",
                AccentHex = colors[i % colors.Length],
                Title = months[i],
                IsCompleted = done,
                Memo = done ? $"{i + 1}월 목표 달성 완료!" : string.Empty,
                VerifiedAt = done ? DateTime.Now.AddDays(-(30 - i * 5)) : null
            });
        }
        return list;
    }

    public static List<GoalCell> CreateDefaultBingo(bool withSampleProgress = true)
    {
        string[] items =
        [
            "헬스 100회", "책 12권 완독", "마라톤 완주", "무지출 50일", "사이드 프로젝트",
            "체중 5kg 감량", "자격증 취득", "부모님 식사 12회", "아침 7시 기상", "영어 회화 50회",
            "풋살 20경기", "가계부 1년", "★ 2027 갓생 ★", "해외여행 1회", "기술 블로그 24편",
            "등산 5회", "요리 10개", "명상 60회", "시드머니 1500만", "전시회 3회",
            "감사일기 50일", "클라이밍 완등", "기부/헌혈", "방 미니멀리즘", "연말결산 완성"
        ];
        string[] colors = ["#10B981", "#4F46E5", "#F59E0B", "#06B6D4", "#F97316"];
        int[] doneIdx = [0, 1, 2, 3, 4, 6, 12, 18];

        var list = new List<GoalCell>(25);
        for (int i = 0; i < 25; i++)
        {
            bool done = withSampleProgress && doneIdx.Contains(i);
            list.Add(new GoalCell
            {
                Index = i,
                PillarIndex = i / 5,
                PillarName = $"라인 {i / 5 + 1}",
                AccentHex = colors[i % colors.Length],
                Title = items[i],
                IsCompleted = done,
                Memo = done ? "빙고 칸 달성!" : string.Empty,
                VerifiedAt = done ? DateTime.Now.AddDays(-(i + 2)) : null
            });
        }
        return list;
    }

    public static int CountCompletedBingoLines(List<GoalCell> bingoCells)
    {
        if (bingoCells.Count < 25) return 0;
        int lines = 0;
        // 5 rows & 5 cols
        for (int i = 0; i < 5; i++)
        {
            if (Enumerable.Range(0, 5).All(c => bingoCells[i * 5 + c].IsCompleted)) lines++;
            if (Enumerable.Range(0, 5).All(r => bingoCells[r * 5 + i].IsCompleted)) lines++;
        }
        // 2 diagonals
        if (Enumerable.Range(0, 5).All(i => bingoCells[i * 5 + i].IsCompleted)) lines++;
        if (Enumerable.Range(0, 5).All(i => bingoCells[i * 5 + (4 - i)].IsCompleted)) lines++;
        return lines;
    }

    public static AppDataBundle CreateSeedBundle()
    {
        var me = new UserBoardState
        {
            UserId = "admin-taesoo",
            Nickname = "박태수",
            InviteCode = "TAESOO27",
            TargetYear = 2027,
            Mode = BoardMode.Mandalart,
            EnabledModes = [BoardMode.Mandalart, BoardMode.Roadmap],
            IsLocked = true,
            LockedAt = DateTime.Now.AddDays(-3),
            CoreGoalTitle = "2027 최고의 나",
            MandalartCells = CreateDefaultMandalart("2027 최고의 나", withSampleProgress: true),
            RoadmapCells = CreateDefaultRoadmap(withSampleProgress: true),
            BingoCells = CreateDefaultBingo(withSampleProgress: true)
        };

        var friend1Cells = CreateDefaultMandalart("지연의 2027 갓생", withSampleProgress: false);
        foreach (int idx in new[] { 0, 1, 2, 3, 9, 10, 11, 18, 19, 20, 27, 36, 45, 54, 63, 72, 73, 74, 80 })
        {
            if (friend1Cells[idx].IsActionable)
            {
                friend1Cells[idx].IsCompleted = true;
                friend1Cells[idx].Memo = "지연이 오늘도 인증 완료!";
                friend1Cells[idx].VerifiedAt = DateTime.Now.AddDays(-(idx % 12 + 1));
            }
        }

        var friend2Cells = CreateDefaultBingo(withSampleProgress: false);
        foreach (int idx in new[] { 0, 6, 12, 18, 24, 1, 2, 7, 13 })
        {
            friend2Cells[idx].IsCompleted = true;
            friend2Cells[idx].Memo = "준호 빙고 1줄 완성!";
            friend2Cells[idx].VerifiedAt = DateTime.Now.AddDays(-(idx % 9 + 1));
        }

        return new AppDataBundle
        {
            Me = me,
            Friends =
            [
                new FriendProfile
                {
                    UserId = "friend-jiyeon",
                    Nickname = "지연",
                    InviteCode = "JIYEON27",
                    Mode = BoardMode.Mandalart,
                    EnabledModes = [BoardMode.Mandalart, BoardMode.Roadmap],
                    CoreGoalTitle = "지연의 2027 갓생",
                    Cells = friend1Cells,
                    RoadmapCells = CreateDefaultRoadmap(withSampleProgress: true),
                    BingoCells = CreateDefaultBingo(withSampleProgress: false)
                },
                new FriendProfile
                {
                    UserId = "friend-junho",
                    Nickname = "준호",
                    InviteCode = "JUNHO999",
                    Mode = BoardMode.Bingo,
                    EnabledModes = [BoardMode.Bingo, BoardMode.Roadmap],
                    CoreGoalTitle = "준호의 5×5 빙고",
                    Cells = CreateDefaultMandalart("준호의 2027", withSampleProgress: false),
                    RoadmapCells = CreateDefaultRoadmap(withSampleProgress: true),
                    BingoCells = friend2Cells
                }
            ],
            Cheers =
            [
                new GoalCheer
                {
                    OwnerId = "admin-taesoo",
                    SenderNickname = "지연",
                    Emoji = "🔥",
                    Message = "만다라트 14칸 벌써 채웠네!! 대박이다 👏",
                    CreatedAt = DateTime.Now.AddHours(-5)
                },
                new GoalCheer
                {
                    OwnerId = "friend-jiyeon",
                    SenderNickname = "박태수",
                    Emoji = "🎉",
                    Message = "지연이 19칸 달성 축하해! 나도 얼른 따라갈게!",
                    CreatedAt = DateTime.Now.AddHours(-2)
                }
            ]
        };
    }
}
