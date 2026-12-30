using System.Windows;
using LockIn2027Wpf.Dialogs;
using LockIn2027Wpf.Services;

namespace LockIn2027Wpf;

public partial class App : System.Windows.Application
{
    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);
        OpenAppFlow();
    }

    public void OpenAppFlow()
    {
        var authService = new AuthService();
        LocalAccount? account = authService.GetRememberedAccount();

        if (account == null)
        {
            var authWin = new AuthWindow(authService);
            if (authWin.ShowDialog() != true || authWin.AuthenticatedAccount == null)
            {
                Shutdown();
                return;
            }
            account = authWin.AuthenticatedAccount;
        }

        var main = new MainWindow(account, authService);
        MainWindow = main;
        main.Show();
    }
}
