using System.IO;
using System.Text;
using System.Text.Json;

namespace LockIn2027Wpf.Services;

public class LocalAccount
{
    public string UserId { get; set; } = Guid.NewGuid().ToString("N");
    public string Name { get; set; } = string.Empty;
    public string Pin { get; set; } = string.Empty;
    public string InviteCode { get; set; } = string.Empty;
    public bool IsAdmin { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.Now;
}

public class AuthStore
{
    public string? RememberedUserId { get; set; }
    public List<LocalAccount> Accounts { get; set; } = [];
}

public class AuthService
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        WriteIndented = true,
        PropertyNameCaseInsensitive = true
    };

    private readonly string _authFilePath;

    public AuthService()
    {
        string dir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "LockIn2027Wpf");
        Directory.CreateDirectory(dir);
        _authFilePath = Path.Combine(dir, "auth_store.json");
    }

    public AuthStore Load()
    {
        AuthStore? store = null;
        try
        {
            if (File.Exists(_authFilePath))
            {
                store = JsonSerializer.Deserialize<AuthStore>(File.ReadAllText(_authFilePath), JsonOpts);
            }
        }
        catch
        {
            // ignore
        }

        store ??= new AuthStore { RememberedUserId = null, Accounts = [] };

        // Ensure official Admin account (박태수 / 152306) is always registered
        var admin = store.Accounts.FirstOrDefault(a => a.Name == "박태수");
        if (admin == null)
        {
            store.Accounts.Insert(0, new LocalAccount
            {
                UserId = "admin-taesoo",
                Name = "박태수",
                Pin = "152306",
                InviteCode = "TAESOO27",
                IsAdmin = true
            });
            Save(store);
        }
        else if (!admin.IsAdmin || admin.Pin != "152306")
        {
            admin.Pin = "152306";
            admin.IsAdmin = true;
            Save(store);
        }

        return store;
    }

    public void Save(AuthStore store)
    {
        try
        {
            File.WriteAllText(_authFilePath, JsonSerializer.Serialize(store, JsonOpts), Encoding.UTF8);
        }
        catch
        {
            // ignore
        }
    }

    public LocalAccount? GetRememberedAccount()
    {
        var store = Load();
        if (string.IsNullOrWhiteSpace(store.RememberedUserId)) return null;
        return store.Accounts.FirstOrDefault(a => a.UserId == store.RememberedUserId);
    }

    public (bool Ok, string Message, LocalAccount? Account) Login(string name, string pin, bool remember)
    {
        string cleanName = name.Trim();
        string cleanPin = pin.Trim();

        if (string.IsNullOrWhiteSpace(cleanName))
            return (false, "이름을 입력해 주세요.", null);
        if (cleanPin.Length != 6 || !cleanPin.All(char.IsDigit))
            return (false, "6자리 숫자 PIN을 입력해 주세요.", null);

        var store = Load();
        var match = store.Accounts.FirstOrDefault(a =>
            a.Name.Equals(cleanName, StringComparison.OrdinalIgnoreCase) && a.Pin == cleanPin);

        if (match == null)
            return (false, "이름 또는 6자리 PIN 번호가 일치하지 않습니다.\n처음이라면 '회원가입' 탭에서 3초 만에 만들어 보세요!", null);

        store.RememberedUserId = remember ? match.UserId : null;
        Save(store);
        return (true, $"{match.Name}님 환영합니다!", match);
    }

    public (bool Ok, string Message, LocalAccount? Account) Register(string name, string pin, string confirmPin, bool remember)
    {
        string cleanName = name.Trim();
        string cleanPin = pin.Trim();

        if (string.IsNullOrWhiteSpace(cleanName))
            return (false, "사용할 이름(닉네임)을 입력해 주세요.", null);
        if (cleanPin.Length != 6 || !cleanPin.All(char.IsDigit))
            return (false, "PIN 번호는 숫자 6자리로 입력해 주세요. (예: 123456)", null);
        if (cleanPin != confirmPin.Trim())
            return (false, "PIN 번호 확인이 서로 일치하지 않습니다.", null);

        var store = Load();
        if (store.Accounts.Any(a => a.Name.Equals(cleanName, StringComparison.OrdinalIgnoreCase)))
            return (false, $"'{cleanName}' 이름은 이미 등록되어 있습니다. 로그인 탭을 이용해 주세요.", null);

        var acc = new LocalAccount
        {
            UserId = Guid.NewGuid().ToString("N"),
            Name = cleanName,
            Pin = cleanPin,
            InviteCode = GenerateInviteCode()
        };
        store.Accounts.Add(acc);
        store.RememberedUserId = remember ? acc.UserId : null;
        Save(store);
        return (true, $"{acc.Name}님, 가입이 완료되었습니다! (초대 코드: {acc.InviteCode})", acc);
    }

    public void ClearRememberedSession()
    {
        var store = Load();
        store.RememberedUserId = null;
        Save(store);
    }

    private static string GenerateInviteCode()
    {
        const string chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        var rng = Random.Shared;
        return new string(Enumerable.Range(0, 8).Select(_ => chars[rng.Next(chars.Length)]).ToArray());
    }
}
