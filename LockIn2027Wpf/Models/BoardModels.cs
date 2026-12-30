using System.ComponentModel;
using System.Runtime.CompilerServices;

namespace LockIn2027Wpf.Models;

public enum BoardMode
{
    Mandalart,  // 9x9 (1 core + 8 pillars + 64 tasks)
    Roadmap,    // 12-Month Roadmap
    Bingo       // 5x5 (25 goals)
}

public enum CellVisibility
{
    Private,
    Friends,
    Public
}

public class GoalCell : INotifyPropertyChanged
{
    private string _title = string.Empty;
    private bool _isCompleted;
    private string? _photoPath;
    private string _memo = string.Empty;
    private DateTime? _verifiedAt;
    private CellVisibility _visibility = CellVisibility.Friends;

    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public int Index { get; set; }              // 0..80 (Mandalart), 0..11 (Roadmap), 0..24 (Bingo)
    public int PillarIndex { get; set; }        // 0..7 for Mandalart pillars, -1 for core
    public string PillarName { get; set; } = string.Empty;
    public string AccentHex { get; set; } = "#4F46E5";
    public bool IsCore { get; set; }            // Center cell of 9x9
    public bool IsPillarHeader { get; set; }    // 8 surrounding centers (or center of each 3x3 block)
    public bool IsActionable => !IsCore && !IsPillarHeader;

    public string Title
    {
        get => _title;
        set { _title = value; OnPropertyChanged(); }
    }

    public bool IsCompleted
    {
        get => _isCompleted;
        set { _isCompleted = value; OnPropertyChanged(); }
    }

    public string? PhotoPath
    {
        get => _photoPath;
        set { _photoPath = value; OnPropertyChanged(); OnPropertyChanged(nameof(HasPhoto)); }
    }

    public bool HasPhoto => !string.IsNullOrWhiteSpace(_photoPath);

    public string Memo
    {
        get => _memo;
        set { _memo = value; OnPropertyChanged(); }
    }

    public DateTime? VerifiedAt
    {
        get => _verifiedAt;
        set { _verifiedAt = value; OnPropertyChanged(); }
    }

    public CellVisibility Visibility
    {
        get => _visibility;
        set { _visibility = value; OnPropertyChanged(); }
    }

    public event PropertyChangedEventHandler? PropertyChanged;
    protected void OnPropertyChanged([CallerMemberName] string? name = null) =>
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(name));
}

public class GoalCheer
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string OwnerId { get; set; } = string.Empty;
    public string? GoalId { get; set; }
    public string? GoalTitle { get; set; }
    public string SenderNickname { get; set; } = string.Empty;
    public string Emoji { get; set; } = "🔥";
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.Now;
    public System.Windows.Visibility UnreadVisibility =>
        IsRead ? System.Windows.Visibility.Collapsed : System.Windows.Visibility.Visible;
    public string HeaderLabel => string.IsNullOrWhiteSpace(GoalTitle)
        ? $"{SenderNickname} · 전체 응원"
        : $"{SenderNickname} · [{GoalTitle}]";
}

public class UserBoardState
{
    public string UserId { get; set; } = "admin-taesoo";
    public string Nickname { get; set; } = "박태수";
    public string? AvatarPath { get; set; }
    public string Email { get; set; } = string.Empty;
    public string InviteCode { get; set; } = "TAESOO27";
    public int TargetYear { get; set; } = 2027;
    public BoardMode Mode { get; set; } = BoardMode.Mandalart;
    public List<BoardMode> EnabledModes { get; set; } = [BoardMode.Mandalart, BoardMode.Roadmap];
    public bool IsLocked { get; set; } = true;
    public DateTime? LockedAt { get; set; } = DateTime.Now.AddDays(-2);
    public string CoreGoalTitle { get; set; } = "2027 최고의 나 만들기";
    public List<GoalCell> MandalartCells { get; set; } = [];
    public List<GoalCell> RoadmapCells { get; set; } = [];
    public List<GoalCell> BingoCells { get; set; } = [];
}

public class FriendProfile
{
    public string UserId { get; set; } = string.Empty;
    public string Nickname { get; set; } = string.Empty;
    public string InviteCode { get; set; } = string.Empty;
    public BoardMode Mode { get; set; } = BoardMode.Mandalart;
    public List<BoardMode> EnabledModes { get; set; } = [BoardMode.Mandalart];
    public string CoreGoalTitle { get; set; } = string.Empty;
    public List<GoalCell> Cells { get; set; } = [];
    public List<GoalCell> RoadmapCells { get; set; } = [];
    public List<GoalCell> BingoCells { get; set; } = [];
    public string EnabledModesSummary => string.Join(" · ", EnabledModes.Select(m => m switch
    {
        BoardMode.Mandalart => "만다라트",
        BoardMode.Roadmap => "월별 로드맵",
        _ => "5×5 빙고"
    }));
}

public class PillarStat
{
    public string Name { get; set; } = string.Empty;
    public string AccentHex { get; set; } = "#4F46E5";
    public int Completed { get; set; }
    public int Total { get; set; }
    public double Ratio => Total == 0 ? 0 : (double)Completed / Total;
    public int Percent => (int)Math.Round(Ratio * 100);
    public string CountText => $"{Completed}/{Total}";
}

public class AppDataBundle
{
    public UserBoardState Me { get; set; } = new();
    public List<FriendProfile> Friends { get; set; } = [];
    public List<GoalCheer> Cheers { get; set; } = [];
}
