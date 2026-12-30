using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using LockIn2027Wpf.Models;

namespace LockIn2027Wpf.Services;

public class SupabaseSyncService
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly HttpClient _http = new();
    public string SupabaseUrl { get; private set; } = string.Empty;
    public string SupabaseAnonKey { get; private set; } = string.Empty;
    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(SupabaseUrl) && !string.IsNullOrWhiteSpace(SupabaseAnonKey);

    public string LastSyncStatus { get; private set; } = "로컬 모드";

    public SupabaseSyncService()
    {
        LoadCredentials();
    }

    private void LoadCredentials()
    {
        // 1. Try appsettings.json next to .exe
        try
        {
            string appSettings = Path.Combine(AppContext.BaseDirectory, "appsettings.json");
            if (File.Exists(appSettings))
            {
                var cfg = JsonSerializer.Deserialize<AppConfig>(File.ReadAllText(appSettings), JsonOpts);
                if (cfg != null && cfg.HasSupabase)
                {
                    SupabaseUrl = cfg.SupabaseUrl.Trim().TrimEnd('/');
                    SupabaseAnonKey = cfg.SupabaseAnonKey.Trim();
                    LastSyncStatus = "Supabase 연결됨";
                    return;
                }
            }
        }
        catch { }

        // 2. Try embedded .env.local bundled inside single-file LockIn2027.exe
        try
        {
            using var stream = Assembly.GetExecutingAssembly()
                .GetManifestResourceStream("LockIn2027Wpf.env.local");
            if (stream != null)
            {
                using var reader = new StreamReader(stream, Encoding.UTF8);
                ParseEnvLines(reader.ReadToEnd().Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries));
                if (IsConfigured)
                {
                    LastSyncStatus = "☁️ Supabase 연결됨";
                    return;
                }
            }
        }
        catch { }

        // 3. Fallback: walk parent directories looking for .env.local (dev mode)
        try
        {
            var dir = new DirectoryInfo(AppContext.BaseDirectory);
            for (int depth = 0; depth < 7 && dir != null; depth++, dir = dir.Parent)
            {
                string envPath = Path.Combine(dir.FullName, ".env.local");
                if (File.Exists(envPath))
                {
                    ParseEnvLines(File.ReadAllLines(envPath));
                    if (IsConfigured)
                    {
                        LastSyncStatus = "☁️ Supabase 연결됨";
                        return;
                    }
                }
            }
        }
        catch { }
    }

    private void ParseEnvLines(IEnumerable<string> lines)
    {
        foreach (string rawLine in lines)
        {
            string line = rawLine.Trim();
            if (string.IsNullOrEmpty(line) || line.StartsWith('#')) continue;
            int eq = line.IndexOf('=');
            if (eq <= 0) continue;
            string key = line[..eq].Trim();
            string val = line[(eq + 1)..].Trim().Trim('"').Trim('\'');

            if (key == "NEXT_PUBLIC_SUPABASE_URL") SupabaseUrl = val.TrimEnd('/');
            else if (key == "NEXT_PUBLIC_SUPABASE_ANON_KEY") SupabaseAnonKey = val;
        }
    }

    public static string HashPin(string pin)
    {
        byte[] bytes = SHA256.HashData(Encoding.UTF8.GetBytes($"lockin2027:{pin.Trim()}"));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    private HttpRequestMessage CreateRequest(HttpMethod method, string relativeUrl)
    {
        var req = new HttpRequestMessage(method, $"{SupabaseUrl}{relativeUrl}");
        req.Headers.Add("apikey", SupabaseAnonKey);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", SupabaseAnonKey);
        return req;
    }

    // =========================================================================
    // ACCOUNT & BOARD SYNC
    // =========================================================================
    public async Task<bool> UpsertAccountAndBoardAsync(LocalAccount account, UserBoardState board)
    {
        if (!IsConfigured) return false;
        try
        {
            var payload = new
            {
                user_id = account.UserId,
                name = account.Name,
                pin_hash = HashPin(account.Pin),
                invite_code = account.InviteCode,
                is_admin = account.IsAdmin,
                board_json = board,
                updated_at = DateTime.UtcNow
            };

            using var req = CreateRequest(HttpMethod.Post, "/rest/v1/wpf_accounts?on_conflict=user_id");
            req.Headers.Add("Prefer", "resolution=merge-duplicates,return=minimal");
            req.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

            var resp = await _http.SendAsync(req);
            if (resp.IsSuccessStatusCode)
            {
                LastSyncStatus = $"☁️ 동기화 완료 ({DateTime.Now:HH:mm:ss})";
                return true;
            }
            LastSyncStatus = $"⚠️ DB 테이블 확인 필요 ({(int)resp.StatusCode})";
            return false;
        }
        catch
        {
            LastSyncStatus = "오프라인 (로컬 저장됨)";
            return false;
        }
    }

    public async Task<UserBoardState?> PullBoardStateAsync(string userId)
    {
        if (!IsConfigured) return null;
        try
        {
            using var req = CreateRequest(HttpMethod.Get, $"/rest/v1/wpf_accounts?user_id=eq.{Uri.EscapeDataString(userId)}&select=board_json");
            var resp = await _http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) return null;

            string json = await resp.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind == JsonValueKind.Array && doc.RootElement.GetArrayLength() > 0)
            {
                var boardElem = doc.RootElement[0].GetProperty("board_json");
                if (boardElem.ValueKind == JsonValueKind.Object && boardElem.TryGetProperty("MandalartCells", out _))
                {
                    LastSyncStatus = $"☁️ 클라우드 최신 ({DateTime.Now:HH:mm:ss})";
                    return JsonSerializer.Deserialize<UserBoardState>(boardElem.GetRawText(), JsonOpts);
                }
            }
            return null;
        }
        catch
        {
            return null;
        }
    }

    public async Task<(bool Found, LocalAccount? Account, UserBoardState? Board)> CloudLoginAsync(string name, string pin)
    {
        if (!IsConfigured) return (false, null, null);
        try
        {
            string hash = HashPin(pin);
            string url = $"/rest/v1/wpf_accounts?name=eq.{Uri.EscapeDataString(name.Trim())}&pin_hash=eq.{hash}&select=*";
            using var req = CreateRequest(HttpMethod.Get, url);
            var resp = await _http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) return (false, null, null);

            string json = await resp.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind != JsonValueKind.Array || doc.RootElement.GetArrayLength() == 0)
                return (false, null, null);

            var row = doc.RootElement[0];
            var acc = new LocalAccount
            {
                UserId = row.GetProperty("user_id").GetString() ?? Guid.NewGuid().ToString("N"),
                Name = row.GetProperty("name").GetString() ?? name,
                Pin = pin,
                InviteCode = row.GetProperty("invite_code").GetString() ?? "LOCK2027",
                IsAdmin = row.TryGetProperty("is_admin", out var adm) && adm.GetBoolean()
            };

            UserBoardState? board = null;
            if (row.TryGetProperty("board_json", out var bElem) && bElem.ValueKind == JsonValueKind.Object && bElem.TryGetProperty("MandalartCells", out _))
            {
                board = JsonSerializer.Deserialize<UserBoardState>(bElem.GetRawText(), JsonOpts);
            }
            return (true, acc, board);
        }
        catch
        {
            return (false, null, null);
        }
    }

    // =========================================================================
    // FRIEND LOOKUP & CHEERS SYNC
    // =========================================================================
    public async Task<FriendProfile?> FindFriendByInviteCodeAsync(string inviteCode)
    {
        if (!IsConfigured) return null;
        try
        {
            string url = $"/rest/v1/wpf_accounts?invite_code=eq.{Uri.EscapeDataString(inviteCode.Trim().ToUpperInvariant())}&select=*";
            using var req = CreateRequest(HttpMethod.Get, url);
            var resp = await _http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) return null;

            string json = await resp.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind != JsonValueKind.Array || doc.RootElement.GetArrayLength() == 0)
                return null;

            var row = doc.RootElement[0];
            var board = row.TryGetProperty("board_json", out var bElem) && bElem.ValueKind == JsonValueKind.Object
                ? JsonSerializer.Deserialize<UserBoardState>(bElem.GetRawText(), JsonOpts)
                : null;

            return new FriendProfile
            {
                UserId = row.GetProperty("user_id").GetString() ?? "",
                Nickname = row.GetProperty("name").GetString() ?? "친구",
                InviteCode = row.GetProperty("invite_code").GetString() ?? inviteCode,
                Mode = board?.Mode ?? BoardMode.Mandalart,
                EnabledModes = board?.EnabledModes is { Count: > 0 } em ? em : [BoardMode.Mandalart],
                CoreGoalTitle = board?.CoreGoalTitle ?? "2027 계획",
                Cells = board?.MandalartCells ?? [],
                RoadmapCells = board?.RoadmapCells ?? [],
                BingoCells = board?.BingoCells ?? []
            };
        }
        catch
        {
            return null;
        }
    }

    public async Task<(bool Ok, bool Duplicate)> PushCheerAsync(GoalCheer cheer)
    {
        if (!IsConfigured) return (false, false);
        try
        {
            var payload = new
            {
                id = cheer.Id,
                owner_id = cheer.OwnerId,
                goal_id = cheer.GoalId,
                goal_title = cheer.GoalTitle,
                sender_nickname = cheer.SenderNickname,
                emoji = cheer.Emoji,
                message = cheer.Message,
                is_read = false,
                created_at = cheer.CreatedAt.ToUniversalTime()
            };
            using var req = CreateRequest(HttpMethod.Post, "/rest/v1/wpf_cheers");
            req.Headers.Add("Prefer", "return=minimal");
            req.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            var resp = await _http.SendAsync(req);
            if (resp.IsSuccessStatusCode) return (true, false);

            string body = await resp.Content.ReadAsStringAsync();
            if ((int)resp.StatusCode == 409 || body.Contains("23505") || body.Contains("duplicate", StringComparison.OrdinalIgnoreCase))
                return (false, true);

            // Fallback if DB hasn't added is_read column yet
            if (body.Contains("is_read", StringComparison.OrdinalIgnoreCase))
            {
                var legacyPayload = new
                {
                    id = cheer.Id,
                    owner_id = cheer.OwnerId,
                    goal_id = cheer.GoalId,
                    goal_title = cheer.GoalTitle,
                    sender_nickname = cheer.SenderNickname,
                    emoji = cheer.Emoji,
                    message = cheer.Message,
                    created_at = cheer.CreatedAt.ToUniversalTime()
                };
                using var retryReq = CreateRequest(HttpMethod.Post, "/rest/v1/wpf_cheers");
                retryReq.Headers.Add("Prefer", "return=minimal");
                retryReq.Content = new StringContent(JsonSerializer.Serialize(legacyPayload), Encoding.UTF8, "application/json");
                var retryResp = await _http.SendAsync(retryReq);
                if (retryResp.IsSuccessStatusCode) return (true, false);
                if ((int)retryResp.StatusCode == 409) return (false, true);
            }

            return (false, false);
        }
        catch
        {
            return (false, false);
        }
    }

    public async Task MarkCheersReadAsync(string ownerId, IEnumerable<string>? cheerIds = null)
    {
        if (!IsConfigured) return;
        try
        {
            string url = $"/rest/v1/wpf_cheers?owner_id=eq.{Uri.EscapeDataString(ownerId)}";
            var ids = cheerIds?.Where(s => !string.IsNullOrWhiteSpace(s)).ToList();
            if (ids is { Count: > 0 })
            {
                string inClause = string.Join(",", ids.Select(Uri.EscapeDataString));
                url += $"&id=in.({inClause})";
            }

            using var req = CreateRequest(HttpMethod.Patch, url);
            req.Headers.Add("Prefer", "return=minimal");
            req.Content = new StringContent("{\"is_read\":true}", Encoding.UTF8, "application/json");
            await _http.SendAsync(req);
        }
        catch { }
    }

    public async Task<List<GoalCheer>> PullCheersForOwnerAsync(string ownerId)
    {
        if (!IsConfigured) return [];
        try
        {
            string url = $"/rest/v1/wpf_cheers?owner_id=eq.{Uri.EscapeDataString(ownerId)}&order=created_at.desc&limit=50";
            using var req = CreateRequest(HttpMethod.Get, url);
            var resp = await _http.SendAsync(req);
            if (!resp.IsSuccessStatusCode) return [];

            string json = await resp.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            var list = new List<GoalCheer>();
            if (doc.RootElement.ValueKind == JsonValueKind.Array)
            {
                foreach (var r in doc.RootElement.EnumerateArray())
                {
                    list.Add(new GoalCheer
                    {
                        Id = r.GetProperty("id").GetString() ?? Guid.NewGuid().ToString("N"),
                        OwnerId = r.GetProperty("owner_id").GetString() ?? ownerId,
                        GoalId = r.TryGetProperty("goal_id", out var gid) ? gid.GetString() : null,
                        GoalTitle = r.TryGetProperty("goal_title", out var gt) ? gt.GetString() : null,
                        SenderNickname = r.GetProperty("sender_nickname").GetString() ?? "친구",
                        Emoji = r.GetProperty("emoji").GetString() ?? "🔥",
                        Message = r.GetProperty("message").GetString() ?? "",
                        IsRead = r.TryGetProperty("is_read", out var ir) && ir.ValueKind == JsonValueKind.True,
                        CreatedAt = r.TryGetProperty("created_at", out var dt) && dt.TryGetDateTime(out var parsed) ? parsed.ToLocalTime() : DateTime.Now
                    });
                }
            }
            return list;
        }
        catch
        {
            return [];
        }
    }

    // =========================================================================
    // COMPRESSED PHOTO UPLOAD TO SUPABASE STORAGE (`verifications` BUCKET)
    // =========================================================================
    public async Task<string?> UploadCompressedPhotoAsync(string localFilePath, string userId)
    {
        if (!IsConfigured || !File.Exists(localFilePath)) return null;
        try
        {
            string fileName = Path.GetFileName(localFilePath);
            string objectPath = $"{Uri.EscapeDataString(userId)}/{fileName}";
            byte[] bytes = await File.ReadAllBytesAsync(localFilePath);

            using var req = CreateRequest(HttpMethod.Post, $"/storage/v1/object/verifications/{objectPath}");
            req.Headers.Add("x-upsert", "true");
            req.Headers.Add("cache-control", "31536000");
            req.Content = new ByteArrayContent(bytes);
            req.Content.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");

            var resp = await _http.SendAsync(req);
            if (resp.IsSuccessStatusCode)
            {
                return $"{SupabaseUrl}/storage/v1/object/public/verifications/{objectPath}";
            }
            return null;
        }
        catch
        {
            return null;
        }
    }
}
