using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;

namespace WebTichHop.Services
{
    public class DecoderMappingService
    {
        private readonly string _filePath;
        private readonly Dictionary<string, HashSet<string>> _map = new(StringComparer.OrdinalIgnoreCase);

        public DecoderMappingService(string? baseDirectory = null)
        {
            var baseDir = string.IsNullOrWhiteSpace(baseDirectory) ? AppContext.BaseDirectory : baseDirectory;
            _filePath = Path.Combine(baseDir, "Ultils", "decode_rules.json");
            Load();
        }

        private static string Normalize(string s)
        {
            if (string.IsNullOrWhiteSpace(s)) return string.Empty;
            var filtered = new string(s.Where(c => !char.IsWhiteSpace(c) && c != '_' && c != '-').ToArray());
            return filtered.ToUpperInvariant();
        }

        private void Load()
        {
            try
            {
                if (!File.Exists(_filePath)) return;
                var json = File.ReadAllText(_filePath);
                _map.Clear();

                using var doc = JsonDocument.Parse(json);
                var root = doc.RootElement;

                // Prefer new nested format: { "decoder_groups": { ... } }
                if (root.ValueKind == JsonValueKind.Object && root.TryGetProperty("decoder_groups", out var groups) && groups.ValueKind == JsonValueKind.Object)
                {
                    foreach (var prop in groups.EnumerateObject())
                    {
                        var key = prop.Name?.Trim()?.ToUpperInvariant();
                        if (string.IsNullOrEmpty(key)) continue;

                        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                        if (prop.Value.ValueKind == JsonValueKind.Array)
                        {
                            foreach (var item in prop.Value.EnumerateArray())
                            {
                                if (item.ValueKind == JsonValueKind.String)
                                {
                                    var name = item.GetString();
                                    if (!string.IsNullOrWhiteSpace(name)) set.Add(Normalize(name));
                                }
                            }
                        }
                        _map[key] = set;
                    }
                }
                else
                {
                    // Backward compatibility: entire file is the groups map
                    var raw = JsonSerializer.Deserialize<Dictionary<string, List<string>>>(json) ?? new();
                    foreach (var kv in raw)
                    {
                        var key = kv.Key?.Trim()?.ToUpperInvariant();
                        if (string.IsNullOrEmpty(key)) continue;

                        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                        if (kv.Value != null)
                        {
                            foreach (var name in kv.Value)
                            {
                                if (string.IsNullOrWhiteSpace(name)) continue;
                                set.Add(Normalize(name));
                            }
                        }
                        _map[key] = set;
                    }
                }
            }
            catch
            {
                // Intentionally ignore errors; mapping is optional and non-fatal
            }
        }

        public string? ResolveDecoderForDevice(string deviceName)
        {
            if (string.IsNullOrWhiteSpace(deviceName)) return null;
            var norm = Normalize(deviceName);
            foreach (var kv in _map)
            {
                // Fast path: exact normalized match
                if (kv.Value.Contains(norm)) return kv.Key;

                // Partial match: check if any configured name is contained in the device name (or vice versa)
                foreach (var pat in kv.Value)
                {
                    if (string.IsNullOrEmpty(pat)) continue;
                    if (norm.Contains(pat) || pat.Contains(norm))
                    {
                        return kv.Key;
                    }
                }
            }
            return null;
        }
    }
}
