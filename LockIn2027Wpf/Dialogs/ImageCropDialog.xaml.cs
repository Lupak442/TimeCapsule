using System.Drawing;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using MediaColor = System.Windows.Media.Color;
using WpfPoint = System.Windows.Point;

namespace LockIn2027Wpf.Dialogs;

public partial class ImageCropDialog : Window
{
    private double _imgDisplayW;
    private double _imgDisplayH;
    private double _cropX;
    private double _cropY;
    private double _cropW;
    private double _cropH;
    private string _ratioMode; // "1:1", "4:3", "FULL"

    private bool _dragging;
    private WpfPoint _dragStart;
    private double _dragOrigX;
    private double _dragOrigY;

    public RectangleF? NormalizedCropRect { get; private set; }

    public ImageCropDialog(string sourceFilePath, string title = "✂️ 사진 핵심 영역 선택", string defaultRatio = "1:1", bool lockSquare = false)
    {
        InitializeComponent();
        TxtCropTitle.Text = title;
        _ratioMode = defaultRatio;

        if (lockSquare)
        {
            BtnRatioWide.Visibility = Visibility.Collapsed;
            BtnRatioFull.Visibility = Visibility.Collapsed;
        }

        LoadImage(sourceFilePath);
        UpdateRatioButtons();
    }

    private void LoadImage(string path)
    {
        var bmp = new BitmapImage();
        using var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        bmp.BeginInit();
        bmp.CacheOption = BitmapCacheOption.OnLoad;
        bmp.StreamSource = fs;
        bmp.EndInit();
        bmp.Freeze();
        ImgSource.Source = bmp;
    }

    private void Header_MouseLeftButtonDown(object sender, MouseButtonEventArgs e) => DragMove();

    private void StageGrid_SizeChanged(object sender, SizeChangedEventArgs e)
    {
        _imgDisplayW = ImgSource.ActualWidth;
        _imgDisplayH = ImgSource.ActualHeight;
        if (_imgDisplayW <= 1 || _imgDisplayH <= 1) return;

        CropCanvas.Width = _imgDisplayW;
        CropCanvas.Height = _imgDisplayH;
        RecomputeCropBox(center: true);
    }

    private void Ratio_Click(object sender, RoutedEventArgs e)
    {
        if (sender is System.Windows.Controls.Button btn && btn.Tag is string mode)
        {
            _ratioMode = mode;
            if (mode == "FULL") SliderCropScale.Value = 1.0;
            UpdateRatioButtons();
            RecomputeCropBox(center: true);
        }
    }

    private void UpdateRatioButtons()
    {
        void StyleBtn(System.Windows.Controls.Button b, bool active)
        {
            b.Background = new SolidColorBrush(active ? MediaColor.FromRgb(79, 70, 229) : MediaColor.FromRgb(30, 41, 59));
            b.Foreground = new SolidColorBrush(active ? Colors.White : MediaColor.FromRgb(203, 213, 225));
        }
        StyleBtn(BtnRatioSquare, _ratioMode == "1:1");
        StyleBtn(BtnRatioWide, _ratioMode == "4:3");
        StyleBtn(BtnRatioFull, _ratioMode == "FULL");
    }

    private void SliderCropScale_ValueChanged(object sender, RoutedPropertyChangedEventArgs<double> e)
    {
        if (!IsLoaded || _imgDisplayW <= 1) return;
        RecomputeCropBox(center: false);
    }

    private void RecomputeCropBox(bool center)
    {
        if (_imgDisplayW <= 1 || _imgDisplayH <= 1) return;

        double prevCx = _cropX + _cropW / 2.0;
        double prevCy = _cropY + _cropH / 2.0;

        double scale = SliderCropScale.Value;
        if (_ratioMode == "FULL")
        {
            _cropW = _imgDisplayW * scale;
            _cropH = _imgDisplayH * scale;
        }
        else
        {
            double aspect = _ratioMode == "4:3" ? 4.0 / 3.0 : 1.0;
            double maxW = _imgDisplayW;
            double maxH = maxW / aspect;
            if (maxH > _imgDisplayH)
            {
                maxH = _imgDisplayH;
                maxW = maxH * aspect;
            }
            _cropW = maxW * scale;
            _cropH = maxH * scale;
        }

        if (center)
        {
            _cropX = (_imgDisplayW - _cropW) / 2.0;
            _cropY = (_imgDisplayH - _cropH) / 2.0;
        }
        else
        {
            _cropX = Math.Clamp(prevCx - _cropW / 2.0, 0, Math.Max(0, _imgDisplayW - _cropW));
            _cropY = Math.Clamp(prevCy - _cropH / 2.0, 0, Math.Max(0, _imgDisplayH - _cropH));
        }

        RenderCropOverlay();
    }

    private void RenderCropOverlay()
    {
        Canvas.SetLeft(CropFrame, _cropX);
        Canvas.SetTop(CropFrame, _cropY);
        CropFrame.Width = Math.Max(1, _cropW);
        CropFrame.Height = Math.Max(1, _cropH);

        // Top mask
        Canvas.SetLeft(MaskTop, 0);
        Canvas.SetTop(MaskTop, 0);
        MaskTop.Width = _imgDisplayW;
        MaskTop.Height = Math.Max(0, _cropY);

        // Bottom mask
        Canvas.SetLeft(MaskBottom, 0);
        Canvas.SetTop(MaskBottom, _cropY + _cropH);
        MaskBottom.Width = _imgDisplayW;
        MaskBottom.Height = Math.Max(0, _imgDisplayH - (_cropY + _cropH));

        // Left mask
        Canvas.SetLeft(MaskLeft, 0);
        Canvas.SetTop(MaskLeft, _cropY);
        MaskLeft.Width = Math.Max(0, _cropX);
        MaskLeft.Height = Math.Max(0, _cropH);

        // Right mask
        Canvas.SetLeft(MaskRight, _cropX + _cropW);
        Canvas.SetTop(MaskRight, _cropY);
        MaskRight.Width = Math.Max(0, _imgDisplayW - (_cropX + _cropW));
        MaskRight.Height = Math.Max(0, _cropH);
    }

    private void CropCanvas_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        _dragging = true;
        _dragStart = e.GetPosition(CropCanvas);
        _dragOrigX = _cropX;
        _dragOrigY = _cropY;
        CropCanvas.CaptureMouse();
    }

    private void CropCanvas_MouseMove(object sender, System.Windows.Input.MouseEventArgs e)
    {
        if (!_dragging) return;
        var pos = e.GetPosition(CropCanvas);
        double dx = pos.X - _dragStart.X;
        double dy = pos.Y - _dragStart.Y;

        _cropX = Math.Clamp(_dragOrigX + dx, 0, Math.Max(0, _imgDisplayW - _cropW));
        _cropY = Math.Clamp(_dragOrigY + dy, 0, Math.Max(0, _imgDisplayH - _cropH));
        RenderCropOverlay();
    }

    private void CropCanvas_MouseLeftButtonUp(object sender, MouseButtonEventArgs e)
    {
        _dragging = false;
        CropCanvas.ReleaseMouseCapture();
    }

    private void Confirm_Click(object sender, RoutedEventArgs e)
    {
        if (_imgDisplayW > 1 && _imgDisplayH > 1)
        {
            NormalizedCropRect = new RectangleF(
                (float)(_cropX / _imgDisplayW),
                (float)(_cropY / _imgDisplayH),
                (float)(_cropW / _imgDisplayW),
                (float)(_cropH / _imgDisplayH));
        }
        DialogResult = true;
        Close();
    }

    private void Cancel_Click(object sender, RoutedEventArgs e)
    {
        DialogResult = false;
        Close();
    }
}
