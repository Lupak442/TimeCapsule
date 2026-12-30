using System.Net.Http;
using System.Text.Json;

namespace LockIn2027Wpf.Services;

public record UpdateInfo(string LatestVersion, string DownloadUrl, string ReleaseNotes);

public static class UpdateCheckerService
{
    public const string CurrentVersion = "1.0.0";
    private const string RepoApiUrl = "https://api.github.com/repos/Lupak442/TimeCapsule/releases/latest";

    public static async Task<UpdateInfo?> CheckForUpdateAsync()
    {
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
            http.DefaultRequestHeaders.UserAgent.ParseAdd("LockIn2027Wpf/1.0");
            var resp = await http.GetAsync(RepoApiUrl);
            if (!resp.IsSuccessStatusCode) return null;

            string json = await resp.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            string tag = doc.RootElement.GetProperty("tag_name").GetString() ?? "";
            string cleanVer = tag.TrimStart('v', 'V');
            if (!Version.TryParse(cleanVer, out var latest) || !Version.TryParse(CurrentVersion, out var current))
                return null;

            if (latest <= current) return null;

            string htmlUrl = doc.RootElement.TryGetProperty("html_url", out var hu)
                ? hu.GetString() ?? "https://github.com/Lupak442/TimeCapsule/releases"
                : "https://github.com/Lupak442/TimeCapsule/releases";
            string body = doc.RootElement.TryGetProperty("body", out var b)
                ? b.GetString() ?? ""
                : "";

            return new UpdateInfo(tag, htmlUrl, body);
        }
        catch
        {
            return null;
        }
    }
}
