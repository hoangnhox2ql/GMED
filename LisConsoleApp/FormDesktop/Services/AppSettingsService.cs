using System.Text.Json;
using Microsoft.Win32;

namespace FormDesktop.Services
{
    public class AppSettings
    {
        public bool RunAtStartup { get; set; } = false;
        public bool StartHidden { get; set; } = false;
        public bool AutoRestartApp { get; set; } = false;
        public bool AutoRestartApi { get; set; } = false;
        public int ApiPort { get; set; } = 5000;
        public string WebTichHopPath { get; set; } = string.Empty;
        public int RetentionDays { get; set; } = 30;
    }

    public class AppSettingsService
    {
        private readonly string _settingsPath;
        private readonly string _appName = "Lis Console App";
        private readonly string _registryKey = @"SOFTWARE\Microsoft\Windows\CurrentVersion\Run";

        public AppSettingsService()
        {
            var appDir = AppDomain.CurrentDomain.BaseDirectory;
            _settingsPath = Path.Combine(appDir, "appsettings.json");
        }

        /// <summary>
        /// Load settings from JSON file
        /// </summary>
        public AppSettings Load()
        {
            try
            {
                if (File.Exists(_settingsPath))
                {
                    var json = File.ReadAllText(_settingsPath);
                    var settings = JsonSerializer.Deserialize<AppSettings>(json) ?? new AppSettings();
                    
                    // Sync registry state for RunAtStartup
                    settings.RunAtStartup = IsRunAtStartupEnabled();
                    
                    return settings;
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error loading settings: {ex.Message}");
            }
            
            return new AppSettings();
        }

        /// <summary>
        /// Save settings to JSON file
        /// </summary>
        public void Save(AppSettings settings)
        {
            try
            {
                var json = JsonSerializer.Serialize(settings, new JsonSerializerOptions 
                { 
                    WriteIndented = true 
                });
                
                File.WriteAllText(_settingsPath, json);
                
                // Apply registry changes for RunAtStartup
                if (settings.RunAtStartup)
                {
                    EnableRunAtStartup();
                }
                else
                {
                    DisableRunAtStartup();
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving settings: {ex.Message}");
            }
        }

        /// <summary>
        /// Check if app is set to run at Windows startup
        /// </summary>
        public bool IsRunAtStartupEnabled()
        {
            try
            {
                using var key = Registry.CurrentUser.OpenSubKey(_registryKey, false);
                return key?.GetValue(_appName) != null;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error checking startup registry: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Enable run at Windows startup
        /// </summary>
        public void EnableRunAtStartup()
        {
            try
            {
                using var key = Registry.CurrentUser.OpenSubKey(_registryKey, true);
                if (key != null)
                {
                    var exePath = System.Reflection.Assembly.GetExecutingAssembly().Location;
                    if (exePath.EndsWith(".dll"))
                    {
                        // For .NET Core apps, use the exe file
                        exePath = exePath.Replace(".dll", ".exe");
                    }
                    key.SetValue(_appName, $"\"{exePath}\"");
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error enabling startup: {ex.Message}");
            }
        }

        /// <summary>
        /// Disable run at Windows startup
        /// </summary>
        public void DisableRunAtStartup()
        {
            try
            {
                using var key = Registry.CurrentUser.OpenSubKey(_registryKey, true);
                key?.DeleteValue(_appName, false);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error disabling startup: {ex.Message}");
            }
        }

        /// <summary>
        /// Save API port to logger_config.txt
        /// </summary>
        public void SaveApiPortToConfig(int port)
        {
            try
            {
                var configPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logger_config.txt");
                var lines = new List<string>();
                
                if (File.Exists(configPath))
                {
                    // Read existing lines and update APIConfigPort
                    foreach (var line in File.ReadAllLines(configPath))
                    {
                        if (line.StartsWith("APIConfigPort="))
                        {
                            lines.Add($"APIConfigPort={port}");
                        }
                        else
                        {
                            lines.Add(line);
                        }
                    }
                }
                
                // Add APIConfigPort if not found
                if (!lines.Any(l => l.StartsWith("APIConfigPort=")))
                {
                    lines.Add($"APIConfigPort={port}");
                }
                
                File.WriteAllLines(configPath, lines);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving API port: {ex.Message}");
            }
        }

        /// <summary>
        /// Get logs directory path
        /// </summary>
        public string GetLogsPath()
        {
            return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "LogSystem");
        }

        /// <summary>
        /// Clean up old logs based on retention days
        /// </summary>
        public int CleanupOldLogs(int retentionDays)
        {
            int deletedCount = 0;
            try
            {
                var logsPath = GetLogsPath();
                if (Directory.Exists(logsPath))
                {
                    var cutoffDate = DateTime.Now.AddDays(-retentionDays);
                    
                    // Clean up old log files recursively
                    var files = Directory.GetFiles(logsPath, "*.log", SearchOption.AllDirectories);
                    foreach (var file in files)
                    {
                        if (File.GetCreationTime(file) < cutoffDate)
                        {
                            File.Delete(file);
                            deletedCount++;
                        }
                    }
                    
                    // Clean up empty directories
                    CleanupEmptyDirectories(logsPath);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error cleaning up logs: {ex.Message}");
            }
            
            return deletedCount;
        }

        private void CleanupEmptyDirectories(string path)
        {
            try
            {
                foreach (var directory in Directory.GetDirectories(path))
                {
                    CleanupEmptyDirectories(directory);
                    if (!Directory.EnumerateFileSystemEntries(directory).Any())
                    {
                        Directory.Delete(directory);
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error cleaning empty directories: {ex.Message}");
            }
        }
    }
}
