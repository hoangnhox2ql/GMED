using System;
using System.IO;

namespace FormDesktop.Services
{
    public class ApiConfig
    {
        public string MetricsUrl { get; set; } = "";        // e.g. https://server:port or http://server:port
        public string ApiKey { get; set; } = "";
        public string Location { get; set; } = "";
        public string WorkstationUrl { get; set; } = "";   // e.g. https://host:port/path or http://host:port/path
        public string PatientInfoUrl { get; set; } = "";   // e.g. https://host:port/path or http://host:port/path
    }

    public class ConfigService
    {
        private readonly string _configPath;
        public ConfigService(string configPath)
        {
            _configPath = Path.GetFullPath(configPath);
        }

        public ApiConfig Load()
        {
            var config = new ApiConfig();
            if (!File.Exists(_configPath))
            {
                // Create empty file to keep behavior consistent with current code
                File.WriteAllText(_configPath, string.Empty);
                return config;
            }

            var lines = File.ReadAllLines(_configPath);
            if (lines.Length >= 1)
            {
                config.MetricsUrl = lines[0]?.Trim() ?? string.Empty;
            }
            if (lines.Length >= 2)
            {
                config.ApiKey = lines[1]?.Trim() ?? string.Empty;
            }
            if (lines.Length >= 3)
            {
                config.Location = lines[2]?.Trim() ?? string.Empty;
            }
            for (int i = 3; i < lines.Length; i++)
            {
                var ln = lines[i] ?? string.Empty;
                if (ln.StartsWith("Workstation:", StringComparison.OrdinalIgnoreCase))
                {
                    config.WorkstationUrl = ln.Substring("Workstation:".Length).Trim();
                }
                else if (ln.StartsWith("Patient_Info:", StringComparison.OrdinalIgnoreCase))
                {
                    config.PatientInfoUrl = ln.Substring("Patient_Info:".Length).Trim();
                }
            }
            return config;
        }

        public void Save(ApiConfig cfg)
        {
            // Write first three lines, then append the two optional URLs in the same format the app expects.
            var metrics = cfg.MetricsUrl ?? string.Empty;
            var key = cfg.ApiKey ?? string.Empty;
            var location = cfg.Location ?? string.Empty;
            var workstation = cfg.WorkstationUrl ?? string.Empty;
            var patient = cfg.PatientInfoUrl ?? string.Empty;

            File.WriteAllText(_configPath, metrics + "\n" + key + "\n" + location);
            File.AppendAllText(_configPath, "\nWorkstation:" + workstation);
            File.AppendAllText(_configPath, "\nPatient_Info:" + patient);
        }
    }
}
