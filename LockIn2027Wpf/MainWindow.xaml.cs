using System.Drawing;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using LockIn2027Wpf.Dialogs;
using LockIn2027Wpf.Models;
using LockIn2027Wpf.Services;
using Forms = System.Windows.Forms;
using MediaColor = System.Windows.Media.Color;
using MediaColorConverter = System.Windows.Media.ColorConverter;
using WpfBrush = System.Windows.Media.Brush;
using WpfPoint = System.Windows.Point;
using WpfSize = System.Windows.Size;

namespace LockIn2027Wpf;

public partial class MainWindow : Window
{
    private const int TotalReportSlides = 4; // Segmented progress bar scales cleanly up to 10 slides!
    private readonly AppDataService _dataService = new();
    private readonly AuthService _authService;
    private readonly LocalAccount _account;
    private AppDataBundle _bundle = new();
    private Forms.NotifyIcon? _trayIcon;
    private int _reportSlideIndex;
    private bool _reportAutoPlaying = true;
    private double _reportAutoTick;
    private readonly DispatcherTimer _reportTimer = new() { Interval = TimeSpan.FromMilliseconds(50) };
    private readonly List<System.Windows.Controls.TextBox> _pillarEditorBoxes = [];
    private readonly List<System.Windows.Controls.ProgressBar> _reportSegmentBars = [];
    private BoardMode _selectedFriendMode = BoardMode.Mandalart;
    private GoalCell? _selectedFriendGoal;
    private UpdateInfo? _latestUpdate;
    private (string FriendUserId, string FriendName, string GoalId, string GoalTitle)? _pendingCongrats;
    private bool _isClosingExplicitly;
    private bool _isLoggingOut;

    public MainWindow(LocalAccount account, AuthService authService)
    {
        InitializeComponent();
        _account = account;
        _authService = authService;
        InitSystemTray();
        InitReportSegments();
        InitReportAutoTimer();
        _bundle = _dataService.LoadState();

        // Apply logged-in account identity & ensure EnabledModes is initialized
        _bundle.Me.UserId = account.UserId;
        _bundle.Me.Nickname = account.Name;
        _bundle.Me.InviteCode = account.InviteCode;
        if (_bundle.Me.EnabledModes == null || _bundle.Me.EnabledModes.Count == 0)
            _bundle.Me.EnabledModes = [BoardMode.Mandalart, BoardMode.Roadmap];
        if (!_bundle.Me.EnabledModes.Contains(_bundle.Me.Mode))
            _bundle.Me.Mode = _bundle.Me.EnabledModes[0];
        _dataService.SaveState(_bundle);

        // Admin-only test controls
        BtnSimulateCheer.Visibility = _account.IsAdmin ? Visibility.Visible : Visibility.Collapsed;
        BtnSimulateFriendWin.Visibility = _account.IsAdmin ? Visibility.Visible : Visibility.Collapsed;

        RefreshAllViews();
        SwitchTab("Board");
        Loaded += async (_, _) =>
        {
            await SyncWithCloudAsync(pullFirst: true);
            await CheckAppUpdateAsync();
        };
    }

    private async Task CheckAppUpdateAsync()
    {
        var info = await UpdateCheckerService.CheckForUpdateAsync();
        if (info != null)
        {
            _latestUpdate = info;
            BtnUpdateAvailable.Content = $"⬆️ {info.LatestVersion} 업데이트";
            BtnUpdateAvailable.Visibility = Visibility.Visible;
        }
    }

    private void BtnUpdateAvailable_Click(object sender, RoutedEventArgs e)
    {
        if (_latestUpdate == null) return;
        System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo
        {
            FileName = _latestUpdate.DownloadUrl,
            UseShellExecute = true
        });
    }

    private async void Avatar_MouseLeftButtonUp(object sender, MouseButtonEventArgs e)
    {
        e.Handled = true;
        var ofd = new Microsoft.Win32.OpenFileDialog
        {
            Title = "프로필 사진 선택 (256px 초경량 자동 압축)",
            Filter = "이미지 파일|*.jpg;*.jpeg;*.png;*.webp;*.bmp"
        };
        if (ofd.ShowDialog() != true) return;

        var cropDlg = new ImageCropDialog(ofd.FileName, "✂️ 프로필 사진 영역 선택 (1:1)", defaultRatio: "1:1", lockSquare: true)
        {
            Owner = this
        };
        if (cropDlg.ShowDialog() != true) return;

        try
        {
            var compressed = PhotoCompressor.CompressAndSave(
                ofd.FileName,
                _dataService.PhotosDirectory,
                maxDimension: 256,
                jpegQuality: 78,
                normalizedCrop: cropDlg.NormalizedCropRect);
            string finalPath = compressed.SavedPath;
            if (_dataService.Cloud.IsConfigured)
            {
                string? cloudUrl = await _dataService.Cloud.UploadCompressedPhotoAsync(compressed.SavedPath, _account.UserId);
                if (!string.IsNullOrWhiteSpace(cloudUrl)) finalPath = cloudUrl;
            }
            _bundle.Me.AvatarPath = finalPath;
            SaveAndSync();
            RefreshAllViews();
            System.Windows.MessageBox.Show(
                $"프로필 사진이 저장되었습니다! ({CompressedPhotoResult.FormatBytes(compressed.CompressedBytes)})",
                "프로필 변경 완료");
        }
        catch (Exception ex)
        {
            System.Windows.MessageBox.Show($"프로필 사진 변경 오류: {ex.Message}", "오류");
        }
    }

    private async Task SyncWithCloudAsync(bool pullFirst)
    {
        if (!_dataService.Cloud.IsConfigured) return;

        if (pullFirst)
        {
            var remoteBoard = await _dataService.Cloud.PullBoardStateAsync(_account.UserId);
            if (remoteBoard != null && remoteBoard.MandalartCells.Count == 81)
            {
                _bundle.Me = remoteBoard;
                _bundle.Me.UserId = _account.UserId;
                _bundle.Me.Nickname = _account.Name;
                _bundle.Me.InviteCode = _account.InviteCode;
                _dataService.SaveState(_bundle);
            }
            else
            {
                await _dataService.Cloud.UpsertAccountAndBoardAsync(_account, _bundle.Me);
            }

            var remoteCheers = await _dataService.Cloud.PullCheersForOwnerAsync(_account.UserId);
            if (remoteCheers.Count > 0)
            {
                foreach (var rc in remoteCheers)
                {
                    var localExisting = _bundle.Cheers.FirstOrDefault(c => c.Id == rc.Id);
                    if (localExisting == null)
                        _bundle.Cheers.Add(rc);
                    else if (rc.IsRead)
                        localExisting.IsRead = true;
                }
                _dataService.SaveState(_bundle);
            }

            // Refresh friends from cloud and detect newly completed goals for celebration!
            for (int i = 0; i < _bundle.Friends.Count; i++)
            {
                var localFriend = _bundle.Friends[i];
                var cloudFriend = await _dataService.Cloud.FindFriendByInviteCodeAsync(localFriend.InviteCode);
                if (cloudFriend == null) continue;

                var prevCompletedIds = localFriend.Cells
                    .Concat(localFriend.RoadmapCells)
                    .Concat(localFriend.BingoCells)
                    .Where(c => c.IsCompleted)
                    .Select(c => c.Id)
                    .ToHashSet();

                var newlyCompleted = cloudFriend.Cells
                    .Concat(cloudFriend.RoadmapCells)
                    .Concat(cloudFriend.BingoCells)
                    .FirstOrDefault(c => c.IsActionable && c.IsCompleted && c.Visibility != CellVisibility.Private && !prevCompletedIds.Contains(c.Id));

                _bundle.Friends[i] = cloudFriend;

                if (newlyCompleted != null)
                {
                    ShowFriendAchievementCongrats(cloudFriend.UserId, cloudFriend.Nickname, newlyCompleted.Id, newlyCompleted.Title);
                }
            }
            _dataService.SaveState(_bundle);
        }
        else
        {
            await _dataService.Cloud.UpsertAccountAndBoardAsync(_account, _bundle.Me);
        }

        RefreshAllViews();
    }

    private void SaveAndSync()
    {
        _dataService.SaveState(_bundle);
        _ = SyncWithCloudAsync(pullFirst: false);
    }

    private async void BtnCloudSync_Click(object sender, RoutedEventArgs e)
    {
        if (!_dataService.Cloud.IsConfigured)
        {
            System.Windows.MessageBox.Show("Supabase 키(.env.local 또는 appsettings.json)가 설정되지 않았습니다.", "클라우드 동기화");
            return;
        }
        BtnCloudSync.Content = "⏳ 동기화 중...";
        BtnCloudSync.IsEnabled = false;
        try
        {
            await _dataService.Cloud.UpsertAccountAndBoardAsync(_account, _bundle.Me);
            await SyncWithCloudAsync(pullFirst: true);
        }
        finally
        {
            BtnCloudSync.Content = "🔄 동기화";
            BtnCloudSync.IsEnabled = true;
        }
    }

    private void InitReportSegments()
    {
        GridReportSegments.Children.Clear();
        _reportSegmentBars.Clear();
        int count = Math.Clamp(TotalReportSlides, 1, 10);
        GridReportSegments.Columns = count;

        for (int i = 0; i < count; i++)
        {
            int targetIdx = i;
            var seg = new System.Windows.Controls.ProgressBar
            {
                Minimum = 0,
                Maximum = 100,
                Value = 0,
                Height = 6,
                Margin = new Thickness(3, 0, 3, 0),
                Background = new SolidColorBrush(MediaColor.FromRgb(30, 41, 59)),
                Foreground = new SolidColorBrush(MediaColor.FromRgb(16, 185, 129)),
                BorderThickness = new Thickness(0),
                Cursor = System.Windows.Input.Cursors.Hand
            };
            seg.MouseLeftButtonUp += (_, _) =>
            {
                _reportSlideIndex = targetIdx;
                _reportAutoTick = 0;
                RenderReportSlide();
                UpdateReportSegmentBars();
            };
            _reportSegmentBars.Add(seg);
            GridReportSegments.Children.Add(seg);
        }
    }

    private void UpdateReportSegmentBars()
    {
        for (int i = 0; i < _reportSegmentBars.Count; i++)
        {
            if (i < _reportSlideIndex) _reportSegmentBars[i].Value = 100;
            else if (i == _reportSlideIndex) _reportSegmentBars[i].Value = _reportAutoTick;
            else _reportSegmentBars[i].Value = 0;
        }
    }

    private void InitReportAutoTimer()
    {
        _reportTimer.Tick += (_, _) =>
        {
            if (!_reportAutoPlaying || PanelReport.Visibility != Visibility.Visible) return;
            _reportAutoTick += 50.0 / 4500.0 * 100.0; // 4.5s per slide
            if (_reportAutoTick >= 100)
            {
                _reportAutoTick = 0;
                _reportSlideIndex = (_reportSlideIndex + 1) % TotalReportSlides;
                RenderReportSlide();
            }
            UpdateReportSegmentBars();
        };
    }

    // =========================================================================
    // SYSTEM TRAY & DESKTOP WIDGET CONTROLS
    // =========================================================================
    private void InitSystemTray()
    {
        Icon trayIco = SystemIcons.Application;
        try
        {
            var res = System.Windows.Application.GetResourceStream(new Uri("pack://application:,,,/Assets/app-icon.ico"));
            if (res != null) trayIco = new Icon(res.Stream);
        }
        catch { }

        _trayIcon = new Forms.NotifyIcon
        {
            Text = "27년 목표 — 바탕화면 신년계획",
            Icon = trayIco,
            Visible = true
        };
        _trayIcon.DoubleClick += (_, _) => RestoreFromTray();

        var menu = new Forms.ContextMenuStrip();
        menu.Items.Add("열기 (27년 목표)", null, (_, _) => RestoreFromTray());
        menu.Items.Add("항상 위 고정 전환", null, (_, _) => Dispatcher.Invoke(() => BtnPinTop_Click(this, new RoutedEventArgs())));
        menu.Items.Add("-");
        menu.Items.Add("종료", null, (_, _) =>
        {
            _isClosingExplicitly = true;
            _trayIcon.Visible = false;
            Dispatcher.Invoke(Close);
        });
        _trayIcon.ContextMenuStrip = menu;
    }

    private void RestoreFromTray()
    {
        Dispatcher.Invoke(() =>
        {
            Show();
            WindowState = WindowState.Normal;
            Activate();
        });
    }

    protected override void OnClosed(EventArgs e)
    {
        _reportTimer.Stop();
        if (_trayIcon != null)
        {
            _trayIcon.Visible = false;
            _trayIcon.Dispose();
        }
        base.OnClosed(e);
        if (_isClosingExplicitly && !_isLoggingOut)
        {
            System.Windows.Application.Current.Shutdown();
        }
    }

    private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ClickCount == 2)
        {
            WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
            return;
        }
        DragMove();
    }

    private void SliderOpacity_ValueChanged(object sender, RoutedPropertyChangedEventArgs<double> e)
    {
        if (IsLoaded) Opacity = e.NewValue;
    }

    private void BtnPinTop_Click(object sender, RoutedEventArgs e)
    {
        Topmost = !Topmost;
        BtnPinTop.Background = new SolidColorBrush(Topmost ? MediaColor.FromRgb(16, 185, 129) : MediaColor.FromRgb(30, 41, 59));
        BtnPinTop.Foreground = new SolidColorBrush(Topmost ? MediaColor.FromRgb(15, 23, 42) : MediaColor.FromRgb(226, 232, 240));
        BtnPinTop.Content = Topmost ? "📌 고정됨 ON" : "📌 항상 위";
    }

    private void BtnMinimizeTray_Click(object sender, RoutedEventArgs e)
    {
        Hide();
        _trayIcon?.ShowBalloonTip(1800, "27년 목표", "트레이에서 실행 중입니다. 아이콘을 더블클릭하면 바로 열립니다!", Forms.ToolTipIcon.Info);
    }

    private void BtnClose_Click(object sender, RoutedEventArgs e)
    {
        _isClosingExplicitly = true;
        Close();
    }

    protected override void OnClosing(System.ComponentModel.CancelEventArgs e)
    {
        if (!_isClosingExplicitly)
        {
            e.Cancel = true;
            Hide();
        }
        base.OnClosing(e);
    }

    // =========================================================================
    // NAVIGATION TABS
    // =========================================================================
    private void NavTab_Click(object sender, RoutedEventArgs e)
    {
        if (sender is System.Windows.Controls.Button btn && btn.Tag is string tab)
            SwitchTab(tab);
    }

    private void SwitchTab(string tab)
    {
        PanelBoard.Visibility = tab == "Board" ? Visibility.Visible : Visibility.Collapsed;
        PanelSetup.Visibility = tab == "Setup" ? Visibility.Visible : Visibility.Collapsed;
        PanelFriends.Visibility = tab == "Friends" ? Visibility.Visible : Visibility.Collapsed;
        PanelReport.Visibility = tab == "Report" ? Visibility.Visible : Visibility.Collapsed;

        HighlightNav(NavBoard, tab == "Board");
        HighlightNav(NavSetup, tab == "Setup");
        HighlightNav(NavFriends, tab == "Friends");
        HighlightNav(NavReport, tab == "Report");

        if (tab == "Report")
        {
            _reportAutoTick = 0;
            RenderReportSlide();
            UpdateReportSegmentBars();
            if (_reportAutoPlaying) _reportTimer.Start();
        }
        else
        {
            _reportTimer.Stop();
        }
    }

    private static void HighlightNav(System.Windows.Controls.Button btn, bool active)
    {
        btn.Background = new SolidColorBrush(active ? MediaColor.FromRgb(79, 70, 229) : MediaColor.FromRgb(30, 41, 59));
        btn.Foreground = System.Windows.Media.Brushes.White;
        btn.BorderThickness = new Thickness(0);
    }

    // =========================================================================
    // REFRESH ALL VIEWS & ANALYTICS CHARTS
    // =========================================================================
    private List<GoalCell> GetActiveCells(UserBoardState state) => state.Mode switch
    {
        BoardMode.Roadmap => state.RoadmapCells,
        BoardMode.Bingo => state.BingoCells,
        _ => state.MandalartCells
    };

    private void RefreshAllViews()
    {
        var me = _bundle.Me;
        var cells = GetActiveCells(me);
        var actionable = cells.Where(c => c.IsActionable).ToList();
        int completed = actionable.Count(c => c.IsCompleted);
        int total = Math.Max(1, actionable.Count);
        int percent = (int)Math.Round((double)completed / total * 100);

        // Header status & 256px Avatar
        string backendTag = _dataService.Cloud.IsConfigured
            ? _dataService.Cloud.LastSyncStatus
            : "로컬 저장 모드";
        TxtSubStatus.Text = $"{me.Nickname} · {backendTag}";

        if (!string.IsNullOrWhiteSpace(me.AvatarPath) &&
            (me.AvatarPath.StartsWith("http", StringComparison.OrdinalIgnoreCase) || File.Exists(me.AvatarPath)))
        {
            try
            {
                var abmp = new BitmapImage();
                abmp.BeginInit();
                abmp.CacheOption = BitmapCacheOption.OnLoad;
                abmp.UriSource = new Uri(me.AvatarPath, UriKind.Absolute);
                abmp.EndInit();
                ImgTopAvatar.Source = abmp;
                ImgTopAvatar.Visibility = Visibility.Visible;
                TxtAvatarInitial.Visibility = Visibility.Collapsed;
            }
            catch
            {
                ImgTopAvatar.Visibility = Visibility.Collapsed;
                TxtAvatarInitial.Visibility = Visibility.Visible;
            }
        }
        else
        {
            ImgTopAvatar.Visibility = Visibility.Collapsed;
            TxtAvatarInitial.Visibility = Visibility.Visible;
            TxtAvatarInitial.Text = string.IsNullOrWhiteSpace(me.Nickname) ? "27" : me.Nickname[..1];
        }

        // Donut Chart & KPI
        TxtOverallPercent.Text = $"{percent}%";
        UpdateDonutArc(percent);

        string modeName = me.Mode switch
        {
            BoardMode.Roadmap => "월별 로드맵",
            BoardMode.Bingo => "5×5 빙고판",
            _ => "만다라트 9×9"
        };
        TxtBoardModeBadge.Text = $"{modeName} · {(me.IsLocked ? "🔒 봉인됨" : "✏️ 작성 중")}";
        TxtCoreGoalTitle.Text = me.CoreGoalTitle;

        if (me.Mode == BoardMode.Bingo)
        {
            int lines = BoardFactory.CountCompletedBingoLines(me.BingoCells);
            TxtCompletedCount.Text = $"{completed} / {total}칸 · {lines} BINGO!";
        }
        else
        {
            TxtCompletedCount.Text = $"{completed} / {total}칸 달성";
        }

        // Photo storage usage counter
        int photoCount = actionable.Count(c => c.HasPhoto);
        long photoBytes = 0;
        if (Directory.Exists(_dataService.PhotosDirectory))
        {
            photoBytes = Directory.GetFiles(_dataService.PhotosDirectory, "*.jpg")
                .Sum(f => new FileInfo(f).Length);
        }
        TxtPhotoStorageStat.Text = $"압축 사진 {photoCount}장 · {CompressedPhotoResult.FormatBytes(photoBytes)}";

        // Pillar / Area Bar Chart
        var stats = ComputePillarStats(me.Mode, actionable);
        ListPillarBars.ItemsSource = stats;

        // Sync Multi-Board Mode Switch Pills on Dashboard
        BuildMyBoardModeTabs();

        // Render Main Board Grid
        RenderBoardIntoHost(BoardGridHost, me.Mode, cells, isReadOnly: false);

        // Sync Setup Controls & Multi-Mode Cards & 8-Pillar Name Editors
        UpdateSetupModeCards();
        BuildPillarEditorGrid();
        TxtSetupLockTitle.Text = me.IsLocked ? "3. 계획 봉인 완료됨 (IsLocked = true)" : "3. 계획 확정 및 봉인";
        TxtSetupLockDesc.Text = me.IsLocked
            ? "목표 수정이 잠겨 있으며, 칸 클릭 시 720px 자동 압축 사진 인증 모드로 동작합니다."
            : "봉인 전 상태입니다. 내 보드에서 각 칸을 눌러 목표를 수정한 뒤 봉인해 주세요.";

        if (me.IsLocked && !_account.IsAdmin)
        {
            BtnToggleLock.Content = "🔒 2027 계획 봉인 완료";
            BtnToggleLock.IsEnabled = false;
        }
        else
        {
            BtnToggleLock.IsEnabled = true;
            BtnToggleLock.Content = me.IsLocked ? "🔓 [관리자] 잠금 해제" : "🔒 계획 확정 및 봉인하기";
        }

        // Sync Received Cheers Inbox (with Unread N Badge!)
        var myCheers = _bundle.Cheers
            .Where(c => c.OwnerId == me.UserId)
            .OrderByDescending(c => c.CreatedAt)
            .ToList();
        int unreadCount = myCheers.Count(c => !c.IsRead);
        BtnOpenCheerInbox.Content = unreadCount > 0
            ? $"💌 받은 응원 ({myCheers.Count}) · N {unreadCount}"
            : $"💌 받은 응원 ({myCheers.Count})";
        BtnOpenCheerInbox.Background = new SolidColorBrush(unreadCount > 0
            ? MediaColor.FromRgb(254, 226, 226)
            : MediaColor.FromRgb(238, 242, 255));
        BtnOpenCheerInbox.Foreground = new SolidColorBrush(unreadCount > 0
            ? MediaColor.FromRgb(185, 28, 28)
            : MediaColor.FromRgb(67, 56, 202));
        BtnOpenCheerInbox.BorderBrush = new SolidColorBrush(unreadCount > 0
            ? MediaColor.FromRgb(248, 113, 113)
            : MediaColor.FromRgb(199, 210, 254));
        ListReceivedCheers.ItemsSource = null;
        ListReceivedCheers.ItemsSource = myCheers;

        // Sync Friends List
        string adminBadge = _account.IsAdmin ? " [관리자]" : "";
        TxtLoginStatus.Text = $"{me.Nickname}{adminBadge} · 초대코드 {me.InviteCode}";
        ListFriends.ItemsSource = null;
        ListFriends.ItemsSource = _bundle.Friends;
        if (ListFriends.SelectedItem == null && _bundle.Friends.Count > 0)
            ListFriends.SelectedIndex = 0;
        else
            RenderSelectedFriendBoard();
    }

    private static string GetModeLabel(BoardMode mode) => mode switch
    {
        BoardMode.Mandalart => "🎯 만다라트",
        BoardMode.Roadmap => "📅 월별 로드맵",
        _ => "🎲 5×5 빙고"
    };

    private void BuildMyBoardModeTabs()
    {
        PanelMyBoardTabs.Children.Clear();
        var modes = _bundle.Me.EnabledModes.Count > 0 ? _bundle.Me.EnabledModes : [_bundle.Me.Mode];
        foreach (var mode in modes)
        {
            bool active = mode == _bundle.Me.Mode;
            var btn = new System.Windows.Controls.Button
            {
                Content = GetModeLabel(mode),
                Padding = new Thickness(9, 4, 9, 4),
                Margin = new Thickness(3, 0, 0, 0),
                FontSize = 11,
                FontWeight = FontWeights.Bold,
                Cursor = System.Windows.Input.Cursors.Hand,
                Background = new SolidColorBrush(active ? MediaColor.FromRgb(15, 23, 42) : MediaColor.FromRgb(241, 245, 249)),
                Foreground = new SolidColorBrush(active ? Colors.White : MediaColor.FromRgb(71, 85, 105)),
                BorderThickness = new Thickness(0)
            };
            var captured = mode;
            btn.Click += (_, _) =>
            {
                _bundle.Me.Mode = captured;
                _dataService.SaveState(_bundle);
                RefreshAllViews();
            };
            PanelMyBoardTabs.Children.Add(btn);
        }
    }

    private void UpdateSetupModeCards()
    {
        var enabled = _bundle.Me.EnabledModes;
        StyleModeCard(BtnModeMandalart, TxtModeMandalartTitle, "🎯 만다라트 9×9", enabled.Contains(BoardMode.Mandalart));
        StyleModeCard(BtnModeRoadmap, TxtModeRoadmapTitle, "📅 월별 로드맵", enabled.Contains(BoardMode.Roadmap));
        StyleModeCard(BtnModeBingo, TxtModeBingoTitle, "🎲 5×5 빙고판", enabled.Contains(BoardMode.Bingo));
    }

    private static void StyleModeCard(System.Windows.Controls.Button btn, TextBlock title, string baseText, bool selected)
    {
        title.Text = selected ? $"✓ {baseText}" : baseText;
        btn.Background = new SolidColorBrush(selected ? MediaColor.FromRgb(238, 242, 255) : Colors.White);
        btn.BorderBrush = new SolidColorBrush(selected ? MediaColor.FromRgb(79, 70, 229) : MediaColor.FromRgb(226, 232, 240));
        btn.BorderThickness = new Thickness(selected ? 2 : 1);
    }

    private void UpdateDonutArc(int percent)
    {
        double clamped = Math.Clamp(percent, 0, 99.9);
        if (clamped <= 0.1)
        {
            DonutArcPath.Data = null;
            return;
        }

        double radius = 46.5;
        double cx = 52;
        double cy = 52;
        double angleRad = (clamped / 100.0) * 2.0 * Math.PI - Math.PI / 2.0;

        WpfPoint start = new(cx, cy - radius);
        WpfPoint end = new(cx + radius * Math.Cos(angleRad), cy + radius * Math.Sin(angleRad));
        bool isLargeArc = clamped > 50.0;

        var fig = new PathFigure { StartPoint = start, IsClosed = false };
        fig.Segments.Add(new ArcSegment
        {
            Point = end,
            Size = new WpfSize(radius, radius),
            IsLargeArc = isLargeArc,
            SweepDirection = SweepDirection.Clockwise
        });
        DonutArcPath.Data = new PathGeometry([fig]);
    }

    private static List<PillarStat> ComputePillarStats(BoardMode mode, List<GoalCell> actionable)
    {
        return actionable
            .GroupBy(c => new { c.PillarIndex, c.PillarName, c.AccentHex })
            .OrderBy(g => g.Key.PillarIndex)
            .Select(g => new PillarStat
            {
                Name = g.Key.PillarName,
                AccentHex = g.Key.AccentHex,
                Completed = g.Count(c => c.IsCompleted),
                Total = g.Count()
            })
            .ToList();
    }

    // =========================================================================
    // BOARD RENDERER (NESTED 3x3 FRAMED BLOCKS FOR MANDALART + REUSED READ-ONLY!)
    // =========================================================================
    private void RenderBoardIntoHost(Grid host, BoardMode mode, List<GoalCell> cells, bool isReadOnly)
    {
        host.Children.Clear();

        if (mode == BoardMode.Mandalart && cells.Count == 81)
        {
            // Outer 3x3 grid of 9 distinct, color-framed 3x3 block cards
            var outerGrid = new UniformGrid { Columns = 3, Rows = 3 };

            for (int br = 0; br < 3; br++)
            {
                for (int bc = 0; bc < 3; bc++)
                {
                    // Center cell of this 3x3 block determines its pillar accent color
                    int centerIdx = (br * 3 + 1) * 9 + (bc * 3 + 1);
                    var centerCell = cells[centerIdx];
                    bool isCenterBlock = br == 1 && bc == 1;
                    MediaColor blockAccent = isCenterBlock
                        ? MediaColor.FromRgb(15, 23, 42)
                        : ParseColor(centerCell.AccentHex, MediaColor.FromRgb(79, 70, 229));

                    var innerGrid = new UniformGrid { Columns = 3, Rows = 3 };
                    for (int ir = 0; ir < 3; ir++)
                    {
                        for (int ic = 0; ic < 3; ic++)
                        {
                            int globalIdx = (br * 3 + ir) * 9 + (bc * 3 + ic);
                            innerGrid.Children.Add(BuildCellElement(cells[globalIdx], mode, isReadOnly));
                        }
                    }

                    var blockCard = new Border
                    {
                        Margin = new Thickness(4),
                        Padding = new Thickness(4),
                        CornerRadius = new CornerRadius(12),
                        Background = new SolidColorBrush(isCenterBlock
                            ? MediaColor.FromRgb(241, 245, 249)
                            : MediaColor.FromArgb(18, blockAccent.R, blockAccent.G, blockAccent.B)),
                        BorderBrush = new SolidColorBrush(isCenterBlock
                            ? MediaColor.FromRgb(15, 23, 42)
                            : MediaColor.FromArgb(170, blockAccent.R, blockAccent.G, blockAccent.B)),
                        BorderThickness = new Thickness(isCenterBlock ? 2.2 : 1.8),
                        Child = innerGrid
                    };
                    outerGrid.Children.Add(blockCard);
                }
            }

            host.Children.Add(outerGrid);
            return;
        }

        var uniform = new UniformGrid
        {
            Columns = mode == BoardMode.Roadmap ? 4 : 5,
            Rows = mode == BoardMode.Roadmap ? 3 : 5
        };

        foreach (var cell in cells)
        {
            uniform.Children.Add(BuildCellElement(cell, mode, isReadOnly));
        }

        host.Children.Add(uniform);
    }

    private FrameworkElement BuildCellElement(GoalCell cell, BoardMode mode, bool isReadOnly)
    {
        MediaColor accent = ParseColor(cell.AccentHex, MediaColor.FromRgb(79, 70, 229));
        Thickness margin = mode == BoardMode.Mandalart ? new Thickness(2) : new Thickness(4);

        WpfBrush bgBrush;
        WpfBrush fgBrush;
        WpfBrush borderBrush;

        if (cell.IsCore)
        {
            bgBrush = new SolidColorBrush(MediaColor.FromRgb(15, 23, 42));
            fgBrush = System.Windows.Media.Brushes.White;
            borderBrush = new SolidColorBrush(MediaColor.FromRgb(79, 70, 229));
        }
        else if (cell.IsPillarHeader)
        {
            bgBrush = new SolidColorBrush(MediaColor.FromArgb(55, accent.R, accent.G, accent.B));
            fgBrush = new SolidColorBrush(MediaColor.FromRgb(15, 23, 42));
            borderBrush = new SolidColorBrush(MediaColor.FromArgb(200, accent.R, accent.G, accent.B));
        }
        else if (cell.IsCompleted)
        {
            bgBrush = new SolidColorBrush(MediaColor.FromArgb(40, 16, 185, 129));
            fgBrush = new SolidColorBrush(MediaColor.FromRgb(6, 78, 59));
            borderBrush = new SolidColorBrush(MediaColor.FromRgb(16, 185, 129));
        }
        else
        {
            bgBrush = System.Windows.Media.Brushes.White;
            fgBrush = new SolidColorBrush(MediaColor.FromRgb(30, 41, 59));
            borderBrush = new SolidColorBrush(MediaColor.FromRgb(203, 213, 225));
        }

        var container = new Border
        {
            Margin = margin,
            CornerRadius = new CornerRadius(mode == BoardMode.Mandalart ? 7 : 12),
            Background = bgBrush,
            BorderBrush = borderBrush,
            BorderThickness = new Thickness(cell.IsCore || cell.IsPillarHeader || cell.IsCompleted ? 1.5 : 1),
            ClipToBounds = true,
            Cursor = cell.IsActionable && !isReadOnly ? System.Windows.Input.Cursors.Hand : System.Windows.Input.Cursors.Arrow,
            ToolTip = string.IsNullOrWhiteSpace(cell.Memo)
                ? cell.Title
                : $"{cell.Title}\n💬 {cell.Memo}"
        };

        var grid = new Grid();

        // If verified photo exists (local path or https URL), show crisp thumbnail background
        bool hasValidPhoto = cell.HasPhoto &&
            (cell.PhotoPath!.StartsWith("http", StringComparison.OrdinalIgnoreCase) || File.Exists(cell.PhotoPath));
        if (hasValidPhoto)
        {
            try
            {
                var bmp = new BitmapImage();
                bmp.BeginInit();
                bmp.CacheOption = BitmapCacheOption.OnLoad;
                bmp.DecodePixelWidth = 180;
                bmp.UriSource = new Uri(cell.PhotoPath!, UriKind.Absolute);
                bmp.EndInit();

                grid.Children.Add(new System.Windows.Controls.Image
                {
                    Source = bmp,
                    Stretch = Stretch.UniformToFill,
                    Opacity = 0.88
                });
                grid.Children.Add(new Border
                {
                    Background = new SolidColorBrush(MediaColor.FromArgb(125, 15, 23, 42))
                });
                fgBrush = System.Windows.Media.Brushes.White;
            }
            catch
            {
                // ignore broken image
            }
        }

        var titleText = new TextBlock
        {
            Text = cell.Title,
            Foreground = fgBrush,
            FontSize = mode == BoardMode.Mandalart
                ? (cell.IsCore ? 12 : cell.IsPillarHeader ? 11.5 : 10.5)
                : 13,
            FontWeight = cell.IsCore || cell.IsPillarHeader ? FontWeights.Black : FontWeights.Bold,
            TextWrapping = TextWrapping.Wrap,
            TextAlignment = TextAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center,
            HorizontalAlignment = System.Windows.HorizontalAlignment.Center,
            LineHeight = mode == BoardMode.Mandalart ? 13.5 : 17,
            Margin = new Thickness(4, 3, 4, 3)
        };
        grid.Children.Add(titleText);

        // Completed check badge
        if (cell.IsActionable && cell.IsCompleted)
        {
            grid.Children.Add(new TextBlock
            {
                Text = cell.HasPhoto ? "📸" : "✓",
                FontSize = mode == BoardMode.Mandalart ? 9 : 12,
                FontWeight = FontWeights.Black,
                Foreground = new SolidColorBrush(MediaColor.FromRgb(16, 185, 129)),
                HorizontalAlignment = System.Windows.HorizontalAlignment.Right,
                VerticalAlignment = VerticalAlignment.Top,
                Margin = new Thickness(0, 2, 4, 0)
            });
        }

        // Unread comment 'N' badge for goal owner
        if (cell.IsActionable && !isReadOnly)
        {
            bool hasUnread = _bundle.Cheers.Any(c =>
                c.OwnerId == _bundle.Me.UserId &&
                c.GoalId == cell.Id &&
                !c.IsRead);
            if (hasUnread)
            {
                grid.Children.Add(new Border
                {
                    Background = new SolidColorBrush(MediaColor.FromRgb(239, 68, 68)),
                    CornerRadius = new CornerRadius(7),
                    Width = 15,
                    Height = 15,
                    HorizontalAlignment = System.Windows.HorizontalAlignment.Left,
                    VerticalAlignment = VerticalAlignment.Top,
                    Margin = new Thickness(3, 2, 0, 0),
                    Child = new TextBlock
                    {
                        Text = "N",
                        FontSize = 8.5,
                        FontWeight = FontWeights.Black,
                        Foreground = System.Windows.Media.Brushes.White,
                        HorizontalAlignment = System.Windows.HorizontalAlignment.Center,
                        VerticalAlignment = VerticalAlignment.Center
                    }
                });
            }
        }

        // Private lock indicator
        if (cell.IsActionable && cell.Visibility == CellVisibility.Private)
        {
            grid.Children.Add(new TextBlock
            {
                Text = "🔒",
                FontSize = 8,
                HorizontalAlignment = System.Windows.HorizontalAlignment.Left,
                VerticalAlignment = VerticalAlignment.Bottom,
                Margin = new Thickness(3, 0, 0, 2)
            });
        }

        container.Child = grid;

        if (cell.IsActionable && !isReadOnly)
        {
            container.MouseLeftButtonUp += (_, _) =>
            {
                var unreadOnCell = _bundle.Cheers
                    .Where(c => c.OwnerId == _bundle.Me.UserId && c.GoalId == cell.Id && !c.IsRead)
                    .ToList();
                if (unreadOnCell.Count > 0)
                {
                    string summary = string.Join("\n", unreadOnCell.Select(c => $"{c.Emoji} {c.SenderNickname}: {c.Message}"));
                    System.Windows.MessageBox.Show(
                        $"[{cell.Title}] 목표에 새 응원이 도착했어요!\n\n{summary}",
                        "💌 새 응원 도착 (N)");
                    foreach (var uc in unreadOnCell) uc.IsRead = true;
                    _dataService.SaveState(_bundle);
                    _ = _dataService.Cloud.MarkCheersReadAsync(_bundle.Me.UserId, unreadOnCell.Select(c => c.Id));
                    RefreshAllViews();
                    return;
                }

                var dlg = new VerifyPhotoDialog(cell, _dataService, _bundle.Me.IsLocked)
                {
                    Owner = this
                };
                if (dlg.ShowDialog() == true && dlg.Changed)
                {
                    SaveAndSync();
                    RefreshAllViews();
                }
            };
        }
        else if (cell.IsActionable && isReadOnly && cell.Visibility != CellVisibility.Private)
        {
            container.Cursor = System.Windows.Input.Cursors.Hand;
            container.MouseLeftButtonUp += (_, _) =>
            {
                _selectedFriendGoal = cell;
                RefreshFriendCommentsList();
            };
        }

        return container;
    }

    private static MediaColor ParseColor(string hex, MediaColor fallback)
    {
        try { return (MediaColor)MediaColorConverter.ConvertFromString(hex); }
        catch { return fallback; }
    }

    // =========================================================================
    // SETUP WIZARD HANDLERS (MULTI-BOARD SELECTION + 8-PILLAR EDITOR + LOCK)
    // =========================================================================
    private void ToggleBoardMode_Click(object sender, RoutedEventArgs e)
    {
        if (sender is not System.Windows.Controls.Button btn || btn.Tag is not string tag) return;
        if (!Enum.TryParse<BoardMode>(tag, out var mode)) return;

        var list = _bundle.Me.EnabledModes;
        if (list.Contains(mode))
        {
            if (list.Count <= 1)
            {
                System.Windows.MessageBox.Show("최소 1개 이상의 보드 방식은 선택되어 있어야 합니다.", "27년 목표");
                return;
            }
            list.Remove(mode);
            if (_bundle.Me.Mode == mode) _bundle.Me.Mode = list[0];
        }
        else
        {
            list.Add(mode);
            _bundle.Me.Mode = mode;
        }

        SaveAndSync();
        RefreshAllViews();
    }

    private void BuildPillarEditorGrid()
    {
        GridPillarEditors.Children.Clear();
        _pillarEditorBoxes.Clear();

        for (int p = 0; p < 8; p++)
        {
            var header = _bundle.Me.MandalartCells.FirstOrDefault(c => c.IsPillarHeader && c.PillarIndex == p);
            string currentName = header?.Title ?? $"영역 {p + 1}";
            MediaColor accent = ParseColor(header?.AccentHex ?? "#4F46E5", MediaColor.FromRgb(79, 70, 229));

            var wrap = new Border
            {
                Margin = new Thickness(4),
                Padding = new Thickness(8, 6, 8, 6),
                CornerRadius = new CornerRadius(10),
                Background = new SolidColorBrush(MediaColor.FromArgb(20, accent.R, accent.G, accent.B)),
                BorderBrush = new SolidColorBrush(MediaColor.FromArgb(140, accent.R, accent.G, accent.B)),
                BorderThickness = new Thickness(1.2)
            };

            var sp = new StackPanel();
            sp.Children.Add(new TextBlock
            {
                Text = $"영역 {p + 1}",
                FontSize = 10,
                FontWeight = FontWeights.Bold,
                Foreground = new SolidColorBrush(accent),
                Margin = new Thickness(0, 0, 0, 3)
            });

            var tb = new System.Windows.Controls.TextBox
            {
                Text = currentName,
                FontSize = 12,
                FontWeight = FontWeights.Bold,
                Padding = new Thickness(6, 4, 6, 4),
                BorderBrush = new SolidColorBrush(MediaColor.FromRgb(203, 213, 225)),
                Tag = p
            };
            _pillarEditorBoxes.Add(tb);
            sp.Children.Add(tb);
            wrap.Child = sp;
            GridPillarEditors.Children.Add(wrap);
        }
    }

    private void SavePillarNames_Click(object sender, RoutedEventArgs e)
    {
        foreach (var tb in _pillarEditorBoxes)
        {
            if (tb.Tag is not int pillarIdx) continue;
            string newName = tb.Text.Trim();
            if (string.IsNullOrEmpty(newName)) continue;

            foreach (var cell in _bundle.Me.MandalartCells.Where(c => c.PillarIndex == pillarIdx))
            {
                cell.PillarName = newName;
                if (cell.IsPillarHeader) cell.Title = newName;
            }
        }

        SaveAndSync();
        RefreshAllViews();
        System.Windows.MessageBox.Show("8대 영역 이름이 모두 반영되었습니다!", "27년 목표");
    }

    private void BtnLogout_Click(object sender, RoutedEventArgs e)
    {
        _authService.ClearRememberedSession();
        _isLoggingOut = true;
        _isClosingExplicitly = true;
        Close();
        if (System.Windows.Application.Current is App app)
        {
            app.OpenAppFlow();
        }
    }

    private void ClearAllGoals_Click(object sender, RoutedEventArgs e)
    {
        var answer = System.Windows.MessageBox.Show(
            "현재 보드의 모든 실천 목표와 인증 기록을 깨끗하게 비울까요?\n(비운 뒤 내 보드에서 원하는 목표를 직접 입력할 수 있습니다.)",
            "전체 목표 비우기",
            MessageBoxButton.YesNo,
            MessageBoxImage.Question);

        if (answer != MessageBoxResult.Yes) return;

        void ClearList(List<GoalCell> list)
        {
            foreach (var c in list)
            {
                if (c.IsActionable)
                {
                    c.Title = string.Empty;
                    c.IsCompleted = false;
                    c.PhotoPath = null;
                    c.Memo = string.Empty;
                    c.VerifiedAt = null;
                }
            }
        }

        ClearList(_bundle.Me.MandalartCells);
        ClearList(_bundle.Me.RoadmapCells);
        ClearList(_bundle.Me.BingoCells);
        _bundle.Me.IsLocked = false;
        _bundle.Me.LockedAt = null;

        SaveAndSync();
        RefreshAllViews();
        SwitchTab("Board");
        System.Windows.MessageBox.Show("모든 목표 칸을 비웠습니다! 각 칸을 클릭해 나만의 2027 목표를 입력해 보세요.", "초기화 완료");
    }

    private void ResetSamplePreset_Click(object sender, RoutedEventArgs e)
    {
        var answer = System.Windows.MessageBox.Show(
            "2027 기본 예시 목표 프리셋으로 다시 채울까요?",
            "기본 예시 채우기",
            MessageBoxButton.YesNo,
            MessageBoxImage.Question);

        if (answer != MessageBoxResult.Yes) return;

        _bundle.Me.MandalartCells = BoardFactory.CreateDefaultMandalart(_bundle.Me.CoreGoalTitle, withSampleProgress: false);
        _bundle.Me.RoadmapCells = BoardFactory.CreateDefaultRoadmap(withSampleProgress: false);
        _bundle.Me.BingoCells = BoardFactory.CreateDefaultBingo(withSampleProgress: false);
        _bundle.Me.IsLocked = false;

        SaveAndSync();
        RefreshAllViews();
        SwitchTab("Board");
    }

    private void OpenBoardForEdit_Click(object sender, RoutedEventArgs e)
    {
        if (_bundle.Me.IsLocked && !_account.IsAdmin)
        {
            System.Windows.MessageBox.Show("이미 봉인된 계획은 수정할 수 없습니다.", "27년 목표");
            return;
        }
        _bundle.Me.IsLocked = false;
        SaveAndSync();
        RefreshAllViews();
        SwitchTab("Board");
    }

    private void BtnToggleLock_Click(object sender, RoutedEventArgs e)
    {
        if (_bundle.Me.IsLocked && !_account.IsAdmin) return;
        _bundle.Me.IsLocked = !_bundle.Me.IsLocked;
        _bundle.Me.LockedAt = _bundle.Me.IsLocked ? DateTime.Now : null;
        _dataService.SaveState(_bundle);
        RefreshAllViews();
        System.Windows.MessageBox.Show(
            _bundle.Me.IsLocked
                ? "🔒 2027 신년 계획이 봉인되었습니다! 이제 각 칸을 눌러 사진 인증을 진행하세요."
                : "🔓 [관리자] 잠금이 해제되었습니다. 칸을 눌러 목표 제목을 수정할 수 있습니다.",
            "27년 목표");
    }

    // =========================================================================
    // RECEIVED CHEERS INBOX & FRIENDS HUB (MULTI-BOARD + GOAL COMMENTS)
    // =========================================================================
    private void BtnOpenCheerInbox_Click(object sender, RoutedEventArgs e)
    {
        OverlayCheerInbox.Visibility = OverlayCheerInbox.Visibility == Visibility.Visible
            ? Visibility.Collapsed
            : Visibility.Visible;
    }

    private void ShowFriendAchievementCongrats(string friendUserId, string friendName, string goalId, string goalTitle)
    {
        _pendingCongrats = (friendUserId, friendName, goalId, goalTitle);
        TxtFriendCongratsTitle.Text = $"🎉 {friendName}님이 '{goalTitle}' 목표를 달성했어요!";
        TxtFriendCongratsDesc.Text = "축하 메시지를 보내면 친구의 바탕화면과 응원함에 바로 도착합니다.";
        BannerFriendCongrats.Visibility = Visibility.Visible;
        _trayIcon?.ShowBalloonTip(
            2600,
            $"🎉 {friendName}님 목표 달성!",
            $"'{goalTitle}' 목표를 완료했어요! 앱에서 축하를 보내보세요.",
            Forms.ToolTipIcon.Info);
    }

    private void BtnSendQuickCongrats_Click(object sender, RoutedEventArgs e)
    {
        if (_pendingCongrats == null) return;
        var (fid, fname, gid, gtitle) = _pendingCongrats.Value;
        var cheer = new GoalCheer
        {
            OwnerId = fid,
            GoalId = gid,
            GoalTitle = gtitle,
            SenderNickname = _bundle.Me.Nickname,
            Emoji = "🎉",
            Message = $"'{gtitle}' 목표 달성 진심으로 축하해!! 정말 멋지다 🎉👏"
        };
        _bundle.Cheers.Add(cheer);
        _dataService.SaveState(_bundle);
        _ = _dataService.Cloud.PushCheerAsync(cheer);
        BannerFriendCongrats.Visibility = Visibility.Collapsed;
        _pendingCongrats = null;
        System.Windows.MessageBox.Show($"{fname}님에게 목표 달성 축하 메시지를 보냈어요! 🎉", "축하 전송 완료");
    }

    private void BtnDismissCongrats_Click(object sender, RoutedEventArgs e)
    {
        BannerFriendCongrats.Visibility = Visibility.Collapsed;
        _pendingCongrats = null;
    }

    private void BtnSimulateFriendWin_Click(object sender, RoutedEventArgs e)
    {
        if (!_account.IsAdmin) return;
        var friend = _bundle.Friends.FirstOrDefault();
        string fid = friend?.UserId ?? "friend-jiyeon";
        string fname = friend?.Nickname ?? "지연";
        OverlayCheerInbox.Visibility = Visibility.Collapsed;
        ShowFriendAchievementCongrats(fid, fname, "demo-win", "하프 마라톤 완주");
    }

    private void BtnCloseCheerInbox_Click(object sender, RoutedEventArgs e)
    {
        OverlayCheerInbox.Visibility = Visibility.Collapsed;
    }

    private void BtnMarkAllCheersRead_Click(object sender, RoutedEventArgs e)
    {
        var unread = _bundle.Cheers.Where(c => c.OwnerId == _bundle.Me.UserId && !c.IsRead).ToList();
        if (unread.Count == 0) return;
        foreach (var c in unread) c.IsRead = true;
        _dataService.SaveState(_bundle);
        _ = _dataService.Cloud.MarkCheersReadAsync(_bundle.Me.UserId, unread.Select(c => c.Id));
        RefreshAllViews();
    }

    private void BtnSimulateCheer_Click(object sender, RoutedEventArgs e)
    {
        if (!_account.IsAdmin) return;
        string[] samples =
        [
            "오늘도 꾸준히 채워가는 모습 너무 멋있다! 끝까지 화이팅 🔥",
            "건강 · 체력 영역 거의 다 채웠네?! 진짜 자극받고 가요 💪",
            "2027 연말결산 기대된다!! 나도 얼른 인증샷 올려야지 🎉"
        ];
        string[] senders = ["지연", "준호", "민지"];
        string[] emojis = ["🔥", "💪", "🎉"];
        int i = _bundle.Cheers.Count % samples.Length;

        _bundle.Cheers.Add(new GoalCheer
        {
            OwnerId = _bundle.Me.UserId,
            SenderNickname = senders[i],
            Emoji = emojis[i],
            Message = samples[i],
            CreatedAt = DateTime.Now
        });
        _dataService.SaveState(_bundle);
        RefreshAllViews();
        _trayIcon?.ShowBalloonTip(2000, $"💌 {senders[i]}님의 응원 도착!", samples[i], Forms.ToolTipIcon.Info);
    }

    private async void BtnAddFriend_Click(object sender, RoutedEventArgs e)
    {
        string code = TxtFriendCode.Text.Trim().ToUpperInvariant();
        if (string.IsNullOrEmpty(code)) return;

        if (_bundle.Friends.Any(f => f.InviteCode.Equals(code, StringComparison.OrdinalIgnoreCase)))
        {
            System.Windows.MessageBox.Show("이미 친구 목록에 있는 초대 코드입니다.", "친구 추가");
            return;
        }

        // Try real Supabase lookup first
        FriendProfile? cloudFriend = await _dataService.Cloud.FindFriendByInviteCodeAsync(code);
        if (cloudFriend != null)
        {
            _bundle.Friends.Insert(0, cloudFriend);
            _dataService.SaveState(_bundle);
            TxtFriendCode.Clear();
            RefreshAllViews();
            ListFriends.SelectedIndex = 0;
            System.Windows.MessageBox.Show($"{cloudFriend.Nickname}님의 클라우드 보드가 친구 목록에 추가되었습니다!", "친구 추가 완료");
            return;
        }

        string nick = $"친구_{code[..Math.Min(4, code.Length)]}";
        _bundle.Friends.Insert(0, new FriendProfile
        {
            UserId = $"friend-{code.ToLowerInvariant()}",
            Nickname = nick,
            InviteCode = code,
            Mode = BoardMode.Mandalart,
            EnabledModes = [BoardMode.Mandalart, BoardMode.Roadmap],
            CoreGoalTitle = $"{nick}의 2027 계획",
            Cells = BoardFactory.CreateDefaultMandalart($"{nick}의 2027", withSampleProgress: true),
            RoadmapCells = BoardFactory.CreateDefaultRoadmap(withSampleProgress: true),
            BingoCells = BoardFactory.CreateDefaultBingo(withSampleProgress: false)
        });

        _dataService.SaveState(_bundle);
        TxtFriendCode.Clear();
        RefreshAllViews();
        ListFriends.SelectedIndex = 0;
    }

    private async void ListFriends_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ListFriends.SelectedItem is not FriendProfile friend) return;
        _selectedFriendMode = friend.EnabledModes.Count > 0 ? friend.EnabledModes[0] : friend.Mode;
        _selectedFriendGoal = null;
        RenderSelectedFriendBoard();

        if (_dataService.Cloud.IsConfigured)
        {
            var remote = await _dataService.Cloud.PullCheersForOwnerAsync(friend.UserId);
            if (remote.Count > 0)
            {
                foreach (var rc in remote)
                {
                    if (!_bundle.Cheers.Any(c => c.Id == rc.Id))
                        _bundle.Cheers.Add(rc);
                }
                _dataService.SaveState(_bundle);
                RefreshFriendCommentsList();
            }
        }
    }

    private List<GoalCell> GetFriendCellsForMode(FriendProfile friend, BoardMode mode) => mode switch
    {
        BoardMode.Roadmap => friend.RoadmapCells.Count > 0 ? friend.RoadmapCells : BoardFactory.CreateDefaultRoadmap(true),
        BoardMode.Bingo => friend.BingoCells.Count > 0 ? friend.BingoCells : BoardFactory.CreateDefaultBingo(true),
        _ => friend.Cells.Count == 81 ? friend.Cells : BoardFactory.CreateDefaultMandalart(friend.CoreGoalTitle, true)
    };

    private void RenderSelectedFriendBoard()
    {
        if (ListFriends.SelectedItem is not FriendProfile friend) return;

        // Build Friend's Multi-Board Switch Tabs
        PanelFriendBoardTabs.Children.Clear();
        var modes = friend.EnabledModes.Count > 0 ? friend.EnabledModes : [friend.Mode];
        foreach (var mode in modes)
        {
            bool active = mode == _selectedFriendMode;
            var btn = new System.Windows.Controls.Button
            {
                Content = GetModeLabel(mode),
                Padding = new Thickness(9, 4, 9, 4),
                Margin = new Thickness(4, 0, 0, 0),
                FontSize = 11,
                FontWeight = FontWeights.Bold,
                Cursor = System.Windows.Input.Cursors.Hand,
                Background = new SolidColorBrush(active ? MediaColor.FromRgb(79, 70, 229) : MediaColor.FromRgb(241, 245, 249)),
                Foreground = new SolidColorBrush(active ? Colors.White : MediaColor.FromRgb(71, 85, 105)),
                BorderThickness = new Thickness(0)
            };
            var captured = mode;
            btn.Click += (_, _) =>
            {
                _selectedFriendMode = captured;
                _selectedFriendGoal = null;
                RenderSelectedFriendBoard();
            };
            PanelFriendBoardTabs.Children.Add(btn);
        }

        var rawCells = GetFriendCellsForMode(friend, _selectedFriendMode);
        var visibleCells = rawCells
            .Select(c => c.Visibility == CellVisibility.Private
                ? new GoalCell { Index = c.Index, PillarIndex = c.PillarIndex, PillarName = c.PillarName, AccentHex = c.AccentHex, Title = "🔒 비공개 목표", Visibility = CellVisibility.Private }
                : c)
            .ToList();

        var actionable = rawCells.Where(c => c.IsActionable).ToList();
        int done = actionable.Count(c => c.IsCompleted);
        int pct = actionable.Count == 0 ? 0 : (int)Math.Round((double)done / actionable.Count * 100);

        TxtFriendBoardTitle.Text = $"{friend.Nickname}님의 보드 ({friend.EnabledModesSummary})";
        TxtFriendBoardStats.Text = $"{GetModeLabel(_selectedFriendMode)} · {done}/{actionable.Count}칸 ({pct}%) · 목표 칸을 눌러 댓글 보기";

        RenderBoardIntoHost(FriendBoardHost, _selectedFriendMode, visibleCells, isReadOnly: true);
        RefreshFriendCommentsList();
    }

    private void RefreshFriendCommentsList()
    {
        if (ListFriends.SelectedItem is not FriendProfile friend) return;

        IEnumerable<GoalCheer> query = _bundle.Cheers.Where(c => c.OwnerId == friend.UserId);
        if (_selectedFriendGoal != null)
        {
            query = query.Where(c => c.GoalId == _selectedFriendGoal.Id);
            TxtFriendCommentsHeader.Text = $"💬 [{_selectedFriendGoal.Title}] 댓글";
            TxtCheerTargetHint.Text = $"🎯 [{_selectedFriendGoal.Title}] 목표에 응원/댓글 작성 중";
            BtnResetCommentFilter.Visibility = Visibility.Visible;
        }
        else
        {
            TxtFriendCommentsHeader.Text = $"💬 {friend.Nickname}님 전체 응원";
            TxtCheerTargetHint.Text = "💬 전체 응원 작성 중 (친구의 특정 목표 칸을 클릭하면 그 목표에 댓글을 달 수 있어요)";
            BtnResetCommentFilter.Visibility = Visibility.Collapsed;
        }

        ListFriendComments.ItemsSource = null;
        ListFriendComments.ItemsSource = query.OrderByDescending(c => c.CreatedAt).ToList();
    }

    private void BtnResetCommentFilter_Click(object sender, RoutedEventArgs e)
    {
        _selectedFriendGoal = null;
        RefreshFriendCommentsList();
    }

    private bool HasAlreadyCheeredTarget(string ownerId, string? goalId)
    {
        string targetKey = goalId ?? string.Empty;
        return _bundle.Cheers.Any(c =>
            c.OwnerId == ownerId &&
            (c.GoalId ?? string.Empty) == targetKey &&
            c.SenderNickname.Equals(_bundle.Me.Nickname, StringComparison.OrdinalIgnoreCase));
    }

    private async void QuickCheer_Click(object sender, RoutedEventArgs e)
    {
        if (ListFriends.SelectedItem is not FriendProfile friend) return;
        if (sender is System.Windows.Controls.Button btn && btn.Tag is string emoji)
        {
            if (HasAlreadyCheeredTarget(friend.UserId, _selectedFriendGoal?.Id))
            {
                System.Windows.MessageBox.Show(
                    "이미 이 목표에 응원을 남겼어요! (댓글 테러 방지를 위해 목표당 1인 1회만 가능)",
                    "응원 제한");
                return;
            }

            var cheer = new GoalCheer
            {
                OwnerId = friend.UserId,
                GoalId = _selectedFriendGoal?.Id,
                GoalTitle = _selectedFriendGoal?.Title,
                SenderNickname = _bundle.Me.Nickname,
                Emoji = emoji,
                Message = _selectedFriendGoal != null
                    ? $"'{_selectedFriendGoal.Title}' 목표 {emoji} 응원해요!"
                    : $"{emoji} 응원 보냄!",
                IsRead = false
            };
            var (_, dup) = await _dataService.Cloud.PushCheerAsync(cheer);
            if (dup)
            {
                System.Windows.MessageBox.Show(
                    "이미 이 목표에 응원을 남겼어요! (목표당 1인 1회만 가능)",
                    "응원 제한");
                return;
            }
            _bundle.Cheers.Add(cheer);
            _dataService.SaveState(_bundle);
            RefreshFriendCommentsList();
        }
    }

    private async void SendCheerComment_Click(object sender, RoutedEventArgs e)
    {
        if (ListFriends.SelectedItem is not FriendProfile friend) return;
        string msg = TxtCheerMessage.Text.Trim();
        if (string.IsNullOrEmpty(msg)) return;

        if (HasAlreadyCheeredTarget(friend.UserId, _selectedFriendGoal?.Id))
        {
            System.Windows.MessageBox.Show(
                "이미 이 목표에 응원을 남겼어요! (댓글 테러 방지를 위해 목표당 1인 1회만 가능)",
                "응원 제한");
            return;
        }

        var cheer = new GoalCheer
        {
            OwnerId = friend.UserId,
            GoalId = _selectedFriendGoal?.Id,
            GoalTitle = _selectedFriendGoal?.Title,
            SenderNickname = _bundle.Me.Nickname,
            Emoji = "💬",
            Message = msg,
            IsRead = false
        };
        var (_, dup) = await _dataService.Cloud.PushCheerAsync(cheer);
        if (dup)
        {
            System.Windows.MessageBox.Show(
                "이미 이 목표에 응원을 남겼어요! (목표당 1인 1회만 가능)",
                "응원 제한");
            return;
        }
        _bundle.Cheers.Add(cheer);
        _dataService.SaveState(_bundle);
        TxtCheerMessage.Clear();
        RefreshFriendCommentsList();
    }

    // =========================================================================
    // YEAR-END SLIDESHOW BRIEFING (AUTO-PLAY) & PNG EXPORT
    // =========================================================================
    private void BtnToggleAutoPlay_Click(object sender, RoutedEventArgs e)
    {
        _reportAutoPlaying = !_reportAutoPlaying;
        BtnToggleAutoPlay.Content = _reportAutoPlaying ? "⏸ 자동 재생 중" : "▶ 자동 재생";
        BtnToggleAutoPlay.Foreground = new SolidColorBrush(_reportAutoPlaying
            ? MediaColor.FromRgb(52, 211, 153)
            : MediaColor.FromRgb(226, 232, 240));
        if (_reportAutoPlaying) _reportTimer.Start();
        else _reportTimer.Stop();
    }

    private void ReportPrev_Click(object sender, RoutedEventArgs e)
    {
        _reportAutoTick = 0;
        if (_reportSlideIndex > 0)
        {
            _reportSlideIndex--;
            RenderReportSlide();
        }
        UpdateReportSegmentBars();
    }

    private void ReportNext_Click(object sender, RoutedEventArgs e)
    {
        _reportAutoTick = 0;
        _reportSlideIndex = (_reportSlideIndex + 1) % TotalReportSlides;
        RenderReportSlide();
        UpdateReportSegmentBars();
    }

    private void RenderReportSlide()
    {
        TxtSlideCounter.Text = $"SLIDE {_reportSlideIndex + 1} / 4";
        var me = _bundle.Me;
        var cells = GetActiveCells(me).Where(c => c.IsActionable).ToList();
        int done = cells.Count(c => c.IsCompleted);
        int pct = cells.Count == 0 ? 0 : (int)Math.Round((double)done / cells.Count * 100);
        var topPillars = ComputePillarStats(me.Mode, cells).OrderByDescending(p => p.Percent).Take(4).ToList();
        var photoCells = cells.Where(c => c.HasPhoto && File.Exists(c.PhotoPath)).ToList();

        if (_reportSlideIndex == 0)
        {
            ReportSlideHost.Content = new StackPanel
            {
                VerticalAlignment = VerticalAlignment.Center,
                HorizontalAlignment = System.Windows.HorizontalAlignment.Center,
                Children =
                {
                    new TextBlock { Text = $"{me.TargetYear} ANNUAL REPORT", Foreground = new SolidColorBrush(MediaColor.FromRgb(52, 211, 153)), FontSize = 14, FontWeight = FontWeights.Black, HorizontalAlignment = System.Windows.HorizontalAlignment.Center },
                    new TextBlock { Text = $"{me.Nickname}님의 {me.TargetYear}년\n신년계획 연말 결산", Foreground = System.Windows.Media.Brushes.White, FontSize = 36, FontWeight = FontWeights.Black, TextAlignment = TextAlignment.Center, Margin = new Thickness(0, 14, 0, 14) },
                    new TextBlock { Text = $"핵심 목표: {me.CoreGoalTitle}", Foreground = new SolidColorBrush(MediaColor.FromRgb(203, 213, 225)), FontSize = 16, HorizontalAlignment = System.Windows.HorizontalAlignment.Center }
                }
            };
        }
        else if (_reportSlideIndex == 1)
        {
            var sp = new StackPanel { VerticalAlignment = VerticalAlignment.Center, MaxWidth = 640 };
            sp.Children.Add(new TextBlock { Text = $"{pct}%", Foreground = new SolidColorBrush(MediaColor.FromRgb(52, 211, 153)), FontSize = 68, FontWeight = FontWeights.Black, HorizontalAlignment = System.Windows.HorizontalAlignment.Center });
            sp.Children.Add(new TextBlock { Text = $"총 {cells.Count}개의 목표 중 {done}개를 완수했어요!", Foreground = System.Windows.Media.Brushes.White, FontSize = 20, FontWeight = FontWeights.Bold, HorizontalAlignment = System.Windows.HorizontalAlignment.Center, Margin = new Thickness(0, 4, 0, 22) });

            foreach (var p in topPillars)
            {
                var row = new StackPanel { Margin = new Thickness(0, 0, 0, 10) };
                row.Children.Add(new TextBlock { Text = $"{p.Name} — {p.CountText} ({p.Percent}%)", Foreground = System.Windows.Media.Brushes.White, FontSize = 13, FontWeight = FontWeights.Bold, Margin = new Thickness(0, 0, 0, 4) });
                row.Children.Add(new System.Windows.Controls.ProgressBar { Value = p.Percent, Maximum = 100, Height = 10, Background = new SolidColorBrush(MediaColor.FromRgb(30, 41, 59)), Foreground = new SolidColorBrush(MediaColor.FromRgb(99, 102, 241)), BorderThickness = new Thickness(0) });
                sp.Children.Add(row);
            }
            ReportSlideHost.Content = sp;
        }
        else if (_reportSlideIndex == 2)
        {
            if (photoCells.Count == 0)
            {
                ReportSlideHost.Content = new TextBlock
                {
                    Text = "아직 업로드된 인증 사진이 없습니다.\n내 보드에서 칸을 클릭해 720px 압축 인증샷을 올려보세요!",
                    Foreground = new SolidColorBrush(MediaColor.FromRgb(148, 163, 184)),
                    FontSize = 16,
                    TextAlignment = TextAlignment.Center,
                    VerticalAlignment = VerticalAlignment.Center,
                    HorizontalAlignment = System.Windows.HorizontalAlignment.Center
                };
            }
            else
            {
                var grid = new UniformGrid { Columns = Math.Min(4, photoCells.Count), Margin = new Thickness(0, 10, 0, 0) };
                foreach (var pc in photoCells.Take(12))
                {
                    var bmp = new BitmapImage(new Uri(pc.PhotoPath!, UriKind.Absolute));
                    var card = new Border { CornerRadius = new CornerRadius(12), Background = System.Windows.Media.Brushes.White, Padding = new Thickness(6), Margin = new Thickness(6) };
                    var inner = new StackPanel();
                    inner.Children.Add(new System.Windows.Controls.Image { Source = bmp, Height = 120, Stretch = Stretch.UniformToFill });
                    inner.Children.Add(new TextBlock { Text = pc.Title, FontSize = 11, FontWeight = FontWeights.Bold, Foreground = System.Windows.Media.Brushes.Black, Margin = new Thickness(0, 6, 0, 0), TextTrimming = TextTrimming.CharacterEllipsis });
                    card.Child = inner;
                    grid.Children.Add(card);
                }
                ReportSlideHost.Content = grid;
            }
        }
        else
        {
            string grade = pct >= 80 ? "S" : pct >= 50 ? "A+" : pct >= 25 ? "A" : "B+";
            ReportSlideHost.Content = new StackPanel
            {
                VerticalAlignment = VerticalAlignment.Center,
                HorizontalAlignment = System.Windows.HorizontalAlignment.Center,
                Children =
                {
                    new TextBlock { Text = "FINAL REPORT CARD", Foreground = new SolidColorBrush(MediaColor.FromRgb(129, 140, 248)), FontSize = 12, FontWeight = FontWeights.Black, HorizontalAlignment = System.Windows.HorizontalAlignment.Center },
                    new TextBlock { Text = $"{me.Nickname} · 실행력 등급 {grade}", Foreground = System.Windows.Media.Brushes.White, FontSize = 32, FontWeight = FontWeights.Black, Margin = new Thickness(0, 10, 0, 12), HorizontalAlignment = System.Windows.HorizontalAlignment.Center },
                    new TextBlock { Text = $"완료 {done}/{cells.Count}칸 ({pct}%)  ·  인증 사진 {photoCells.Count}장", Foreground = new SolidColorBrush(MediaColor.FromRgb(52, 211, 153)), FontSize = 18, FontWeight = FontWeights.Bold, HorizontalAlignment = System.Windows.HorizontalAlignment.Center },
                    new TextBlock { Text = "아래 [현재 슬라이드 PNG 저장] 버튼으로 1년 결산 카드를 소장하세요!", Foreground = new SolidColorBrush(MediaColor.FromRgb(148, 163, 184)), FontSize = 13, Margin = new Thickness(0, 16, 0, 0), HorizontalAlignment = System.Windows.HorizontalAlignment.Center }
                }
            };
        }
    }

    private void ExportReportPng_Click(object sender, RoutedEventArgs e)
    {
        var sfd = new Microsoft.Win32.SaveFileDialog
        {
            FileName = $"27년목표-연말결산-슬라이드{_reportSlideIndex + 1}.png",
            Filter = "PNG 이미지|*.png"
        };
        if (sfd.ShowDialog() != true) return;

        var rtb = new RenderTargetBitmap(
            (int)ReportSlideCard.ActualWidth,
            (int)ReportSlideCard.ActualHeight,
            96, 96, PixelFormats.Pbgra32);
        rtb.Render(ReportSlideCard);

        var encoder = new PngBitmapEncoder();
        encoder.Frames.Add(BitmapFrame.Create(rtb));
        using var fs = new FileStream(sfd.FileName, FileMode.Create, FileAccess.Write);
        encoder.Save(fs);

        System.Windows.MessageBox.Show($"결산 슬라이드가 저장되었습니다!\n{sfd.FileName}", "PNG 저장 완료");
    }
}
