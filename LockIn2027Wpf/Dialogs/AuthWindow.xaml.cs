using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using LockIn2027Wpf.Services;
using MediaColor = System.Windows.Media.Color;

namespace LockIn2027Wpf.Dialogs;

public partial class AuthWindow : Window
{
    private readonly AuthService _authService;
    private bool _isSignupMode;

    public LocalAccount? AuthenticatedAccount { get; private set; }

    public AuthWindow(AuthService authService)
    {
        InitializeComponent();
        _authService = authService;
        UpdateTabs();
    }

    private void Header_MouseLeftButtonDown(object sender, MouseButtonEventArgs e) => DragMove();

    private void Close_Click(object sender, RoutedEventArgs e)
    {
        DialogResult = false;
        Close();
    }

    private void TabLogin_Click(object sender, RoutedEventArgs e)
    {
        _isSignupMode = false;
        UpdateTabs();
    }

    private void TabSignup_Click(object sender, RoutedEventArgs e)
    {
        _isSignupMode = true;
        TxtName.Clear();
        PwdPin.Clear();
        PwdPinConfirm.Clear();
        UpdateTabs();
    }

    private void UpdateTabs()
    {
        TabLogin.Background = new SolidColorBrush(_isSignupMode ? Colors.Transparent : Colors.White);
        TabLogin.Foreground = new SolidColorBrush(_isSignupMode ? MediaColor.FromRgb(100, 116, 139) : MediaColor.FromRgb(15, 23, 42));
        TabSignup.Background = new SolidColorBrush(_isSignupMode ? Colors.White : Colors.Transparent);
        TabSignup.Foreground = new SolidColorBrush(_isSignupMode ? MediaColor.FromRgb(15, 23, 42) : MediaColor.FromRgb(100, 116, 139));

        PanelConfirmPin.Visibility = _isSignupMode ? Visibility.Visible : Visibility.Collapsed;
        BtnSubmit.Content = _isSignupMode ? "회원가입 완료 & 시작하기" : "로그인하고 보드 열기";
        TxtAuthMessage.Foreground = new SolidColorBrush(MediaColor.FromRgb(79, 70, 229));
        TxtAuthMessage.Text = _isSignupMode
            ? "이름과 숫자 6자리 PIN을 정하면 8자리 친구 초대 코드가 자동 발급됩니다."
            : "가입하신 이름과 6자리 숫자 PIN을 입력해 주세요.";
    }

    private void Submit_Click(object sender, RoutedEventArgs e)
    {
        bool remember = ChkRemember.IsChecked == true;
        var (ok, msg, acc) = _isSignupMode
            ? _authService.Register(TxtName.Text, PwdPin.Password, PwdPinConfirm.Password, remember)
            : _authService.Login(TxtName.Text, PwdPin.Password, remember);

        if (!ok || acc == null)
        {
            TxtAuthMessage.Foreground = new SolidColorBrush(MediaColor.FromRgb(225, 29, 72));
            TxtAuthMessage.Text = msg;
            return;
        }

        AuthenticatedAccount = acc;
        DialogResult = true;
        Close();
    }
}
