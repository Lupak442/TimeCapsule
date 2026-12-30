using System.Drawing;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using LockIn2027Wpf.Models;

namespace LockIn2027Wpf.Services;

public class AppConfig
{
    public string SupabaseUrl { get; set; } = string.Empty;
    public string SupabaseAnonKey { get; set; } = string.Empty;
    public string CloudflareR2Endpoint { get; set; } = string.Empty;
    public string CloudflareR2PublicBaseUrl { get; set; } = string.Empty;
    public string CloudflareR2Bucket { get; set; } = "lockin-2027-photos";

    public bool HasSupabase =>
        !string.IsNullOrWhiteSpace(SupabaseUrl) && !string.IsNullOrWhiteSpace(SupabaseAnonKey);

    public bool HasR2 =>
        !string.IsNullOrWhiteSpace(CloudflareR2Endpoint) && !string.IsNullOrWhiteSpace(CloudflareR2PublicBaseUrl);
}

public class AppDataService
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        WriteIndented = true,
        PropertyNameCaseInsensitive = true
    };

    public string DataDirectory { get; }
    public string PhotosDirectory { get; }
    public string StateFilePath { get; }
    public AppConfig Config { get; private set; } = new();
    public SupabaseSyncService Cloud { get; } = new();

    private readonly HttpClient _http = new();

    public AppDataService()
    {
        DataDirectory = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "LockIn2027Wpf");
        PhotosDirectory = Path.Combine(DataDirectory, "photos");
        StateFilePath = Path.Combine(DataDirectory, "board_state.json");

        Directory.CreateDirectory(DataDirectory);
        Directory.CreateDirectory(PhotosDirectory);
        LoadConfig();
    }

    private void LoadConfig()
    {
        try
        {
            string localCfg = Path.Combine(AppContext.BaseDirectory, "appsettings.json");
            if (File.Exists(localCfg))
            {
                var parsed = JsonSerializer.Deserialize<AppConfig>(File.ReadAllText(localCfg), JsonOpts);
                if (parsed != null) Config = parsed;
            }
        }
        catch
        {
            Config = new AppConfig();
        }
    }

    public AppDataBundle LoadState()
    {
        try
        {
            if (File.Exists(StateFilePath))
            {
                string json = File.ReadAllText(StateFilePath);
                var parsed = JsonSerializer.Deserialize<AppDataBundle>(json, JsonOpts);
                if (parsed?.Me != null && parsed.Me.MandalartCells.Count == 81)
                {
                    return parsed;
                }
            }
        }
        catch
        {
            // fall through to seed data
        }

        var seed = BoardFactory.CreateSeedBundle();
        SaveState(seed);
        return seed;
    }

    public void SaveState(AppDataBundle bundle)
    {
        try
        {
            string json = JsonSerializer.Serialize(bundle, JsonOpts);
            File.WriteAllText(StateFilePath, json, Encoding.UTF8);
        }
        catch
        {
            // ignore disk errors
        }
    }

    /// <summary>
    /// Compresses photo locally to 720px JPEG (~45-80KB). Uploads to Cloudflare R2 if configured,
    /// otherwise uploads to Supabase Storage (`verifications` bucket) for PC+Mobile sharing,
    /// or falls back cleanly to local compressed path when offline.
    /// </summary>
    public async Task<CompressedPhotoResult> CompressAndStorePhotoAsync(
        string sourceFilePath,
        string userId = "default",
        RectangleF? normalizedCrop = null)
    {
        var result = PhotoCompressor.CompressAndSave(
            sourceFilePath,
            PhotosDirectory,
            maxDimension: 720,
            jpegQuality: 78,
            normalizedCrop: normalizedCrop);

        if (Config.HasR2)
        {
            try
            {
                string fileName = Path.GetFileName(result.SavedPath);
                string uploadUrl = $"{Config.CloudflareR2Endpoint.TrimEnd('/')}/{Config.CloudflareR2Bucket}/{fileName}";
                byte[] bytes = await File.ReadAllBytesAsync(result.SavedPath);
                using var content = new ByteArrayContent(bytes);
                content.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("image/jpeg");
                var resp = await _http.PutAsync(uploadUrl, content);
                if (resp.IsSuccessStatusCode)
                {
                    string publicUrl = $"{Config.CloudflareR2PublicBaseUrl.TrimEnd('/')}/{fileName}";
                    return result with { SavedPath = publicUrl };
                }
            }
            catch { }
        }

        if (Cloud.IsConfigured)
        {
            string? publicUrl = await Cloud.UploadCompressedPhotoAsync(result.SavedPath, userId);
            if (!string.IsNullOrWhiteSpace(publicUrl))
            {
                return result with { SavedPath = publicUrl };
            }
        }

        return result;
    }

    /// <summary>
    /// Simple Name + 6-digit PIN login/registration (maps cleanly to Supabase Auth
    /// via deterministic internal email when cloud is enabled, or instant local session).
    /// </summary>
    public async Task<(bool Ok, string Message)> SignInWithNameAndPinAsync(string name, string pin, UserBoardState me)
    {
        string cleanName = name.Trim();
        string cleanPin = pin.Trim();

        if (string.IsNullOrWhiteSpace(cleanName))
            return (false, "이름(닉네임)을 입력해 주세요.");
        if (cleanPin.Length != 6 || !cleanPin.All(char.IsDigit))
            return (false, "PIN 번호는 숫자 6자리로 입력해 주세요. (예: 123456)");

        me.Nickname = cleanName;

        if (!Config.HasSupabase)
        {
            me.Email = $"{cleanName} (PIN 인증됨)";
            return (true, $"{cleanName}님, 6자리 PIN으로 간편 로그인되었습니다!\n내 초대 코드: {me.InviteCode}");
        }

        try
        {
            string internalEmail = $"{me.InviteCode.ToLowerInvariant()}@lockin2027.local";
            string url = $"{Config.SupabaseUrl.TrimEnd('/')}/auth/v1/token?grant_type=password";
            using var req = new HttpRequestMessage(HttpMethod.Post, url);
            req.Headers.Add("apikey", Config.SupabaseAnonKey);
            req.Content = new StringContent(
                JsonSerializer.Serialize(new { email = internalEmail, password = $"pin_{cleanPin}" }),
                Encoding.UTF8,
                "application/json");

            var resp = await _http.SendAsync(req);
            if (resp.IsSuccessStatusCode)
            {
                me.Email = $"{cleanName} (클라우드)";
                return (true, $"{cleanName}님, Supabase 클라우드 계정에 연결되었습니다!");
            }
            return (true, $"{cleanName}님, 로컬 PIN 세션으로 시작되었습니다!");
        }
        catch
        {
            return (true, $"{cleanName}님, 로컬 PIN 세션으로 시작되었습니다!");
        }
    }
}
