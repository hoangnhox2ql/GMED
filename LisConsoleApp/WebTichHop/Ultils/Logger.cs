using System;
using System.Collections.Generic;
using System.IO;
using NLog;
using NLog.Config;
using NLog.Targets;

namespace WebTichHop.Ultils
{
    public class ConfigEnvLogger
    {
        public static string LinkTempData { get; } = Path.Combine(".", "Ultils", "TempDataFolder");

        private static readonly string _baseDevice = Path.Combine(".", "Ultils", "Device");

        public static string LinkDevice
        {
            get
            {
                var now = DateTime.Now;
                var yyyy = now.ToString("yyyy");
                var MM = now.ToString("MM");
                var dd = now.ToString("dd");

                var folder = Path.Combine(_baseDevice, yyyy, MM, dd);
                if (!Directory.Exists(folder))
                    Directory.CreateDirectory(folder);

                return folder;
            }
        }
        public static string LinkUsr { get; set; } = Path.Combine(".", "Ultils", "Usr", "${date:format=yyyy}", "${date:format=MM}", "${date:format=dd}");
    }

    public class Custom_Logger
    {
        private static readonly NLog.ILogger Logger1 = LogManager.GetLogger("Logger1");
        private static readonly NLog.ILogger Logger2 = LogManager.GetLogger("Logger2");
        private static readonly NLog.ILogger Logger3 = LogManager.GetLogger("Logger3");
        private static readonly NLog.ILogger Logger4 = LogManager.GetLogger("Logger4");
        private static readonly Dictionary<string, string> LogPaths;

        static Custom_Logger()
        {
            // Đọc hoặc tạo file cấu hình
            LogPaths = LoadOrCreateConfigFile("logger_config.txt");

            // Tạo cấu hình NLog trong code
            var config = new LoggingConfiguration();

            // Định nghĩa các target với đường dẫn từ file
            var systemLogTarget = new FileTarget("SystemLog")
            {
                FileName = LogPaths.GetValueOrDefault("SystemLogPath", Path.Combine(".", "LogSystem", "${date:format=yyyy}", "${date:format=MM}", "${date:format=dd}", "SystemLogNew.log")),
                Layout = "${longdate} | ${uppercase:${level}} | ${message}"
            };

            var usrLogTarget = new FileTarget("UsrLog")
            {
                FileName = LogPaths.GetValueOrDefault("UsrLogPath", Path.Combine(".", "Ultils", "${date:format=yyyy}", "${date:format=MM}", "${date:format=dd}", "UsrLog.log")),
                Layout = "${longdate} | ${uppercase:${level}} | ${message}"
            };

            var deviceLogTarget = new FileTarget("DeviceLog")
            {
                FileName = LogPaths.GetValueOrDefault("DeviceLogPath", Path.Combine(".", "Ultils", "${date:format=yyyy}", "${date:format=MM}", "${date:format=dd}", "DeviceLog.log")),
                Layout = "${longdate} | ${uppercase:${level}} | ${message}"
            };

            var apiConfigTarget = new FileTarget("APIConfig")
            {
                FileName = LogPaths.GetValueOrDefault("APIConfigPath", Path.Combine("..", "APIConfig.txt")),
                Layout = "${message}"
            };

            // Thêm các target vào cấu hình
            config.AddTarget(systemLogTarget);
            config.AddTarget(usrLogTarget);
            config.AddTarget(deviceLogTarget);
            config.AddTarget(apiConfigTarget);

            // Định nghĩa các rule với NLog.LogLevel
            config.AddRule(NLog.LogLevel.Trace, NLog.LogLevel.Fatal, systemLogTarget, "Logger1");
            config.AddRule(NLog.LogLevel.Trace, NLog.LogLevel.Fatal, usrLogTarget, "Logger2");
            config.AddRule(NLog.LogLevel.Trace, NLog.LogLevel.Fatal, deviceLogTarget, "Logger3");
            config.AddRule(NLog.LogLevel.Trace, NLog.LogLevel.Fatal, apiConfigTarget, "Logger4");

            // Áp dụng cấu hình
            LogManager.Configuration = config;
        }

        // Phương thức đọc hoặc tạo file cấu hình
        private static Dictionary<string, string> LoadOrCreateConfigFile(string filePath)
        {
            var paths = new Dictionary<string, string>();
            try
            {
                if (!File.Exists(filePath))
                {
                    // Nếu file chưa tồn tại, tạo file với các giá trị mặc định
                    var defaultConfig = new[]
                    {
                        $"SystemLogPath={Path.Combine(".", "LogSystem", "${date:format=yyyy}", "${date:format=MM}", "${date:format=dd}", "SystemLogNew.log")}",
                        $"UsrLogPath={Path.Combine(".", "Ultils", "${date:format=yyyy}", "${date:format=MM}", "${date:format=dd}", "UsrLog.log")}",
                        $"DeviceLogPath={Path.Combine(".", "Ultils", "${date:format=yyyy}", "${date:format=MM}", "${date:format=dd}", "DeviceLog.log")}",
                        $"APIConfigPath={Path.Combine("..", "APIConfig.txt")}",
                        $"APIConfigPort=5000"
                    };

                    // Tạo thư mục cha nếu chưa tồn tại
                    string directory = Path.GetDirectoryName(Path.GetFullPath(filePath));
                    if (!string.IsNullOrEmpty(directory) && !Directory.Exists(directory))
                    {
                        Directory.CreateDirectory(directory);
                    }

                    File.WriteAllLines(filePath, defaultConfig);
                    Console.WriteLine($"Created configuration file {filePath} with default values.");

                    // Thêm các giá trị mặc định vào dictionary
                    foreach (var line in defaultConfig)
                    {
                        var parts = line.Split('=', 2);
                        paths[parts[0].Trim()] = parts[1].Trim();
                    }
                }
                else
                {
                    // Nếu file tồn tại, đọc nội dung
                    var lines = File.ReadAllLines(filePath);
                    foreach (var line in lines)
                    {
                        if (!string.IsNullOrWhiteSpace(line) && line.Contains("="))
                        {
                            var parts = line.Split('=', 2);
                            paths[parts[0].Trim()] = parts[1].Trim();
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error reading/creating configuration file: {ex.Message}");
            }
            return paths;
        }

        public void ChangeFileTargetPath(string targetName, string newFilePath)
        {
            var config = LogManager.Configuration;
            var target = config.FindTargetByName(targetName) as FileTarget;
            if (target != null)
            {
                target.FileName = newFilePath;
                LogManager.ReconfigExistingLoggers();
                Console.WriteLine($"Target '{targetName}' path changed to: {newFilePath}");
            }
            else
            {
                Console.WriteLine($"Target '{targetName}' not found.");
            }
        }

        public void Logfunc(string NameLogger = "", string FileLogName = "", string type = "", string content = "")
        {
            if (NameLogger.ToLower() != "systemlog" && !string.IsNullOrEmpty(FileLogName))
            {
                if (NameLogger.ToLower() == "usrlog")
                {
                    ChangeFileTargetPath("UsrLog", FileLogName);
                }
                else if (NameLogger.ToLower() == "devicelog")
                {
                    ChangeFileTargetPath("DeviceLog", FileLogName);
                }
            }

            NLog.ILogger logger = NameLogger.ToLower() switch
            {
                "systemlog" => Logger1,
                "usrlog" => Logger2,
                "devicelog" => Logger3,
                _ => null
            };

            if (logger != null)
            {
                switch (type.ToLower())
                {
                    case "info": logger.Info(content); break;
                    case "debug": logger.Debug(content); break;
                    case "warn": logger.Warn(content); break;
                    case "error": logger.Error(content); break;
                    case "fatal": logger.Fatal(content); break;
                    case "trace": logger.Trace(content); break;
                }
            }
        }

        public void LogSystem(string Type, string Content)
        {
            Logfunc(NameLogger: "systemlog", type: Type, content: Content);
        }

        public void LogUsr(string Content = null, string Type = null, string filename = null)
        {
            string filePath = filename == null
                ? Path.Combine(ConfigEnvLogger.LinkUsr, "usr.log")
                : filename + ".log";
            Logfunc(NameLogger: "usrlog", type: Type, content: Content, FileLogName: filePath);
        }

        /// <summary>
        /// Ghi log cho thiết bị, gộp tất cả RECV/SEND vào một file {deviceName}.log
        /// </summary>
        public void LogDevice(string content = null, string type = null, string filename = null)
        {
            // nếu filename == null thì sẽ dùng DeviceLog.log
            var fileName = filename != null
                ? filename + ".log"
                : "DeviceLog.log";

            // folder đã resolve dạng: .\Ultils\Device\yyyy\MM\dd\
            var folder = ConfigEnvLogger.LinkDevice;
            var path = Path.Combine(folder, fileName);

            Logfunc(
                NameLogger: "devicelog",
                FileLogName: path,
                type: type,
                content: content
            );
        }
        public void LogAPIConfig(string Content = null)
        {
            Logger4.Info(Content);
        }

        public string RetLinkFile()
        {
            var config = LogManager.Configuration;
            var target = config.FindTargetByName("APIConfig") as FileTarget;
            if (target != null)
            {
                string filePath = target.FileName.Render(new LogEventInfo());
                Console.WriteLine($"File logger path: {filePath}");
                return filePath;
            }
            Console.WriteLine("Target named 'APIConfig' not found or target is not a FileTarget.");
            return "";
        }
    }
}