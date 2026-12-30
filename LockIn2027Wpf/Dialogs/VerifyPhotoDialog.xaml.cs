using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media.Imaging;
using LockIn2027Wpf.Models;
using LockIn2027Wpf.Services;

namespace LockIn2027Wpf.Dialogs;

public partial class VerifyPhotoDialog : Window
{
    private readonly GoalCell _cell;
    private readonly AppDataService _dataService;
    private readonly bool _isLocked;
    private string? _newPhotoPath;

    public bool Changed { get; private set; }

    public VerifyPhotoDialog(GoalCell cell, AppDataService dataService, bool isLocked)
    {
        InitializeComponent();
        _cell = cell;
        _dataService = dataService;
        _isLocked = isLocked;

        TxtDialogTitle.Text = $"{cell.PillarName} · 목표 인증";
        TxtGoalTitle.Text = cell.Title;
        TxtGoalTitle.IsReadOnly = isLocked;
        TxtLockHint.Text = isLocked
            ? "🔒 계획이 봉인되어 목표 제목은 수정할 수 없습니다. (사진 인증·공개범위만 변경)"
            : "✏️ 봉인 전 상태입니다. 목표 제목을 자유롭게 수정할 수 있습니다.";

        TxtMemo.Text = cell.Memo;
        BtnResetComplete.Visibility = cell.IsCompleted ? Visibility.Visible : Visibility.Collapsed;

        CmbVisibility.SelectedIndex = cell.Visibility switch
        {
            CellVisibility.Private => 0,
            CellVisibility.Public => 2,
            _ => 1
        };

        if (!string.IsNullOrWhiteSpace(cell.PhotoPath) &&
            (cell.PhotoPath.StartsWith("http", StringComparison.OrdinalIgnoreCase) || File.Exists(cell.PhotoPath)))
        {
            LoadPreview(cell.PhotoPath);
        }
    }

    private void LoadPreview(string path)
    {
        try
        {
            var bmp = new BitmapImage();
            bmp.BeginInit();
            bmp.CacheOption = BitmapCacheOption.OnLoad;
            bmp.UriSource = new Uri(path, UriKind.RelativeOrAbsolute);
            bmp.EndInit();
            ImgPreview.Source = bmp;
            PanelEmptyPhoto.Visibility = Visibility.Collapsed;
        }
        catch
        {
            // ignore broken preview
        }
    }

    private async void PickPhoto_Click(object sender, RoutedEventArgs e)
    {
        var ofd = new Microsoft.Win32.OpenFileDialog
        {
            Title = "인증 사진 선택 (720px 자동 압축)",
            Filter = "이미지 파일|*.jpg;*.jpeg;*.png;*.webp;*.bmp"
        };

        if (ofd.ShowDialog() != true) return;

        var cropDlg = new ImageCropDialog(ofd.FileName, "✂️ 목표 인증 사진 영역 선택", defaultRatio: "4:3", lockSquare: false)
        {
            Owner = this
        };
        if (cropDlg.ShowDialog() != true) return;

        try
        {
            var compressed = await _dataService.CompressAndStorePhotoAsync(ofd.FileName, _cell.Id, cropDlg.NormalizedCropRect);
            _newPhotoPath = compressed.SavedPath;

            if (compressed.SavedPath.StartsWith("http", StringComparison.OrdinalIgnoreCase) || File.Exists(compressed.SavedPath))
                LoadPreview(compressed.SavedPath);

            BorderCompressInfo.Visibility = Visibility.Visible;
            TxtCompressInfo.Text =
                $"✨ 720px 압축 완료 ({compressed.Width}×{compressed.Height}) · " +
                $"{CompressedPhotoResult.FormatBytes(compressed.OriginalBytes)} → " +
                $"{CompressedPhotoResult.FormatBytes(compressed.CompressedBytes)} " +
                $"({compressed.SavedPercent}% 절감!)";
        }
        catch (Exception ex)
        {
            System.Windows.MessageBox.Show($"사진 압축 중 오류가 발생했습니다: {ex.Message}", "오류");
        }
    }

    private void Save_Click(object sender, RoutedEventArgs e)
    {
        if (!_isLocked)
        {
            _cell.Title = TxtGoalTitle.Text.Trim();
        }

        if (!string.IsNullOrWhiteSpace(_newPhotoPath))
        {
            _cell.PhotoPath = _newPhotoPath;
        }

        _cell.Memo = TxtMemo.Text.Trim();
        // When unlocked (editing goals), only mark completed if user actually attached a photo
        if (_isLocked || !string.IsNullOrWhiteSpace(_newPhotoPath))
        {
            _cell.IsCompleted = true;
            _cell.VerifiedAt = DateTime.Now;
        }

        if (CmbVisibility.SelectedItem is ComboBoxItem item && item.Tag is string tag)
        {
            _cell.Visibility = Enum.TryParse<CellVisibility>(tag, out var vis)
                ? vis
                : CellVisibility.Friends;
        }

        Changed = true;
        DialogResult = true;
        Close();
    }

    private void Uncomplete_Click(object sender, RoutedEventArgs e)
    {
        _cell.IsCompleted = false;
        _cell.VerifiedAt = null;
        Changed = true;
        DialogResult = true;
        Close();
    }

    private void Cancel_Click(object sender, RoutedEventArgs e)
    {
        DialogResult = false;
        Close();
    }
}
