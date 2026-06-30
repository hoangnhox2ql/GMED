using System;
using System.Linq;
using WebTichHop.Ultils;

namespace WebTichHop.Services.Processing
{
    /// <summary>
    /// Extract analyzer code from raw ASTM framed or de-framed header.
    /// </summary>
    public static class AstmHeaderAnalyzer
    {
        private static readonly Custom_Logger Logger = new Custom_Logger();
        private const string TAG = "AstmHeaderAnalyzer: ";

        public static string ExtractAnalyzerFromAstmHeader(string rawData)
        {
            if (string.IsNullOrWhiteSpace(rawData)) return string.Empty;
            try
            {
                string sanitized = rawData
                    .Replace("\u0002", string.Empty)
                    .Replace("\u0003", string.Empty)
                    .Replace("\u001C", string.Empty);

                var lines = sanitized.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
                foreach (var rawLine in lines)
                {
                    var line = rawLine.Trim();
                    var headerIndex = line.IndexOf("H|", StringComparison.OrdinalIgnoreCase);
                    if (headerIndex < 0) continue;
                    var headerLine = line.Substring(headerIndex);
                    var segments = headerLine.Split('|');

                    if (segments.Length > 4)
                    {
                        var candidate = (segments[4] ?? string.Empty).Split('^').FirstOrDefault();
                        if (!string.IsNullOrWhiteSpace(candidate)) return candidate.Trim();
                    }
                    if (segments.Length > 3)
                    {
                        var candidate = (segments[3] ?? string.Empty).Split('^').FirstOrDefault();
                        if (!string.IsNullOrWhiteSpace(candidate)) return candidate.Trim();
                    }
                }
            }
            catch (Exception ex)
            {
                Logger.LogSystem("error", TAG + $"Failed: {ex.Message}");
            }
            return string.Empty;
        }
    }
}
