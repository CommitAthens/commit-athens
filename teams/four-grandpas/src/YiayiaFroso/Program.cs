using System.Collections.Concurrent;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

// Yiayia Froso: an AI grandma who answers scam calls and wastes the scammer's time.
// This app reads her calls from ElevenLabs and serves the "Scammer Hall of Shame" screen.

var builder = WebApplication.CreateBuilder(args);

var apiKey = builder.Configuration["ELEVENLABS_API_KEY"]
    ?? ReadKeyFile("~/.elevenlabs-key")
    ?? throw new InvalidOperationException("Set ELEVENLABS_API_KEY.");
var agentId = builder.Configuration["FROSO_AGENT_ID"] ?? "agent_6201m911b5rafx49brsdp7r27y71";
var since = DateTimeOffset.Parse(builder.Configuration["FROSO_SINCE"] ?? "2026-12-04T19:00:00+02:00");

builder.Services.AddHttpClient("elevenlabs", c =>
{
    c.BaseAddress = new Uri("https://api.elevenlabs.io");
    c.DefaultRequestHeaders.Add("xi-api-key", apiKey);
    c.Timeout = TimeSpan.FromSeconds(15);
});
builder.Services.AddSingleton(new CallBoard(agentId, since.ToUnixTimeSeconds()));
builder.Services.AddHostedService<CallPoller>();
// A failed poll must never take the screen down.
builder.Services.Configure<HostOptions>(o => o.BackgroundServiceExceptionBehavior = BackgroundServiceExceptionBehavior.Ignore);

var app = builder.Build();
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/api/calls", (CallBoard board) => Results.Json(new
{
    calls = board.Calls,
    totals = board.Totals(),
    now = DateTimeOffset.UtcNow.ToUnixTimeSeconds()
}));

app.MapGet("/api/map", (CallBoard board) =>
{
    var reports = Platform.Reports(board.Calls).ToList();
    return Results.Json(new
    {
        reports,
        byType = reports.GroupBy(r => r.ScamType).OrderByDescending(g => g.Count())
            .Select(g => new { type = g.Key, count = g.Count() }),
        byArea = reports.GroupBy(r => r.Area).OrderByDescending(g => g.Count()).Take(8)
            .Select(g => new { area = g.Key, count = g.Count() })
    });
});

app.Run();

static string? ReadKeyFile(string path)
{
    var full = path.Replace("~", Environment.GetFolderPath(Environment.SpecialFolder.UserProfile));
    return File.Exists(full) ? File.ReadAllText(full).Trim() : null;
}

/// <summary>One call to Yiayia Froso, as the screen shows it.</summary>
public sealed record Call(
    string Id, string Status, long Start, int Duration,
    string? ScamType, string? ScammerName, string? Wanted, string? Fake,
    string? Quote, int? Frustration, string? Summary, bool Analysed);

/// <summary>The latest view of the calls, swapped in whole by the poller.</summary>
public sealed class CallBoard(string agentId, long since)
{
    public string AgentId { get; } = agentId;
    public long Since { get; } = since;
    public IReadOnlyList<Call> Calls { get; set; } = [];

    public object Totals()
    {
        var calls = Calls;
        var scams = calls.Where(c => c.ScamType is null || !c.ScamType.Contains("Δεν ήταν")).ToList();
        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        return new
        {
            secondsWasted = scams.Sum(c => c.Status == "in-progress" ? (int)(now - c.Start) : c.Duration),
            calls = scams.Count,
            live = calls.Count(c => c.Status == "in-progress"),
            longest = scams.Count == 0 ? 0 : scams.Max(c => c.Duration),
            avgFrustration = scams.Where(c => c.Frustration is not null)
                .Select(c => (double)c.Frustration!.Value).DefaultIfEmpty(0).Average()
        };
    }
}

/// <summary>Every 3 seconds: list Froso's conversations, and read each finished one
/// until ElevenLabs has analysed it.</summary>
public sealed partial class CallPoller(IHttpClientFactory http, CallBoard board, ILogger<CallPoller> log)
    : BackgroundService
{
    private readonly ConcurrentDictionary<string, Call> _finished = new();

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        var client = http.CreateClient("elevenlabs");
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var list = await client.GetFromJsonAsync<JsonObject>(
                    $"/v1/convai/conversations?agent_id={board.AgentId}&page_size=50", ct);
                var calls = new List<Call>();
                foreach (var c in list!["conversations"]!.AsArray())
                {
                    var start = c!["start_time_unix_secs"]!.GetValue<long>();
                    if (start < board.Since) continue;

                    var id = c["conversation_id"]!.GetValue<string>();
                    var status = c["status"]?.GetValue<string>() ?? "unknown";
                    var duration = c["call_duration_secs"]?.GetValue<int>() ?? 0;

                    if (_finished.TryGetValue(id, out var known) && known.Analysed)
                    {
                        calls.Add(known);
                        continue;
                    }

                    if (status is "done" or "failed")
                    {
                        var detail = await client.GetFromJsonAsync<JsonObject>($"/v1/convai/conversations/{id}", ct);
                        var call = Parse(id, status, start, duration, detail!);
                        _finished[id] = call;
                        calls.Add(call);
                    }
                    else
                    {
                        calls.Add(new Call(id, status, start, duration,
                            null, null, null, null, null, null, null, false));
                    }
                }
                board.Calls = calls;
            }
            catch (Exception e) when (!ct.IsCancellationRequested) // includes HttpClient timeouts
            {
                log.LogWarning(e, "Polling ElevenLabs failed");
            }

            await Task.Delay(TimeSpan.FromSeconds(1), ct);
        }
    }

    private static Call Parse(string id, string status, long start, int duration, JsonObject c)
    {
        var dc = c["analysis"]?["data_collection_results"] as JsonObject;
        string? Get(string key) => dc?[key]?["value"] is JsonValue v && v.TryGetValue(out string? s) ? s : null;
        int? GetInt(string key) => dc?[key]?["value"] is JsonValue v
            ? (v.TryGetValue(out int i) ? i : v.TryGetValue(out double d) ? (int)d : null)
            : null;

        var granny = (c["transcript"] as JsonArray ?? [])
            .Where(t => t?["role"]?.GetValue<string>() == "agent")
            .Select(t => Clean(t?["message"]?.GetValue<string>()))
            .Where(m => m.Length > 0)
            .ToList();

        var quote = Get("funniest_quote") ?? granny.Skip(1).DefaultIfEmpty("").MaxBy(m => m.Length);

        return new Call(id, status, start, duration,
            Get("scam_type"), Get("scammer_name"), Get("scammer_wanted"), Get("fake_info_given"),
            Clean(quote), GetInt("scammer_frustration"),
            c["analysis"]?["transcript_summary"]?.GetValue<string>(),
            Analysed: dc is { Count: > 0 } || c["analysis"]?["transcript_summary"] is not null);
    }

    private static string Clean(string? s) => Tags().Replace(s ?? "", "").Replace("  ", " ").Trim();

    [GeneratedRegex(@"\[[^\]]*\]")]
    private static partial Regex Tags();
}
