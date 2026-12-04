/// <summary>The platform view: every grandparent on Yiayia Froso has their own Froso, and every
/// scam call lands on the map at the area of the grandparent it targeted.
///
/// Our one live grandparent is Froso herself, in Peristeri. The rest are <b>sample reports</b>
/// (Demo = true) so the map shows what the platform would look like across Greece.</summary>
public static class Platform
{
    public sealed record Area(string Name, double Lat, double Lng);
    public sealed record ScamReport(string Area, double Lat, double Lng, string ScamType, int Seconds, bool Demo, bool Live);

    public static readonly Area Home = new("Περιστέρι", 38.0153, 23.6919);

    /// <summary>Area centres, the same idea as the Apps4Athens gazetteer.</summary>
    static readonly Area[] Areas =
    [
        new("Περιστέρι", 38.0153, 23.6919), new("Παγκράτι", 37.9680, 23.7460), new("Κυψέλη", 37.9985, 23.7400),
        new("Πατήσια", 38.0140, 23.7340), new("Καλλιθέα", 37.9550, 23.7020), new("Νέα Σμύρνη", 37.9450, 23.7140),
        new("Χαλάνδρι", 38.0210, 23.7990), new("Μαρούσι", 38.0500, 23.8070), new("Γλυφάδα", 37.8650, 23.7530),
        new("Πειραιάς", 37.9420, 23.6470), new("Αιγάλεω", 37.9920, 23.6820), new("Ζωγράφου", 37.9780, 23.7690),
        new("Θεσσαλονίκη", 40.6401, 22.9444), new("Καλαμαριά", 40.5820, 22.9500), new("Πάτρα", 38.2466, 21.7346),
        new("Ηράκλειο", 35.3387, 25.1442), new("Λάρισα", 39.6390, 22.4191), new("Βόλος", 39.3622, 22.9420),
        new("Ιωάννινα", 39.6650, 20.8537), new("Καλαμάτα", 37.0389, 22.1142), new("Χανιά", 35.5138, 24.0180),
        new("Ρόδος", 36.4341, 28.2176), new("Κομοτηνή", 41.1224, 25.4066), new("Σέρρες", 41.0856, 23.5498),
    ];

    static readonly string[] Scams =
    [
        "Ψεύτικος εγγονός σε τροχαίο", "Ψεύτικη αστυνομία", "Ψεύτικη τράπεζα", "Ψεύτικος γιατρός νοσοκομείου",
        "Κούριερ με δέμα", "Ψεύτικος ΕΦΚΑ", "Ψεύτικη ΔΕΗ", "Ψεύτικος διάσημος",
    ];

    /// <summary>Sample reports, fixed by seed so the map looks the same on every run.
    /// Athens is denser, as reported scams are.</summary>
    public static readonly IReadOnlyList<ScamReport> Sample = BuildSample();

    static ScamReport[] BuildSample()
    {
        var rng = new Random(2026_12_04);
        var list = new List<ScamReport>();
        for (var i = 0; i < 140; i++)
        {
            var area = rng.NextDouble() < 0.6 ? Areas[rng.Next(12)] : Areas[rng.Next(Areas.Length)];
            var scam = Scams[(int)Math.Floor(Math.Pow(rng.NextDouble(), 1.6) * Scams.Length)];
            list.Add(new ScamReport(area.Name,
                area.Lat + (rng.NextDouble() - .5) * .03, area.Lng + (rng.NextDouble() - .5) * .03,
                scam, 60 + rng.Next(900), Demo: true, Live: false));
        }
        return [.. list];
    }

    /// <summary>The live calls at Froso's home, then the sample.</summary>
    public static IEnumerable<ScamReport> Reports(IEnumerable<Call> calls) =>
        calls.Where(c => c.Status == "in-progress" || c.Duration >= 10)
            .Select(c => new ScamReport(Home.Name, Home.Lat, Home.Lng,
                c.ScamType ?? "Απατεώνας", c.Duration, Demo: false, Live: c.Status == "in-progress"))
            .Concat(Sample);
}
