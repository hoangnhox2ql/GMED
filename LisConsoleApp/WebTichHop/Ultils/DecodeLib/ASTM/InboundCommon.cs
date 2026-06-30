using System;
using System.IO;
using System.Linq;
using WebTichHop.Ultils;
using WebTichHop.Services;

namespace WebTichHop.Ultils.DecodeLib.ASTM
{
    public static class InboundCommon
    {
        private static readonly Custom_Logger Logger = new Custom_Logger();

        // Unified inbound pipeline: timer, inbound mark, system/device log, temp append
        public static void HandleInbound(string deviceName, ChannelType channel, string channelKey, string raw, string tagPrefix = "")
        {
            if (string.IsNullOrWhiteSpace(deviceName)) deviceName = "Unknown";
            try
            {
                // 1) Check if this frame contains EOT (end of transmission)
                // CRITICAL: EOT (\x04) might be the ONLY character, even if string appears "empty" due to whitespace
                bool hasEot = false;
                if (raw != null)
                {
                    foreach (char c in raw)
                    {
                        if (c == '\x04') { hasEot = true; break; }
                    }
                    if (!hasEot && raw.Contains("<EOT>")) hasEot = true;
                }
                
                // DEBUG: Log raw bytes when data is empty or whitespace to debug EOT detection
                if (string.IsNullOrWhiteSpace(raw) && raw != null && raw.Length > 0)
                {
                    var hexBytes = string.Join(" ", raw.Select(c => $"{(int)c:X2}"));
                    Logger.LogSystem("debug", $"{tagPrefix}[DEBUG] Empty/whitespace raw from {deviceName}, bytes: {hexBytes}, hasEot={hasEot}");
                }
                
                // Update last received time (for tracking)
                StringCustom.GetTimeVal(DateTime.Now);

                // 2) Mark inbound channel for device
                DictionaryPublic.dicti.SetInbound(
                    deviceName,
                    new InboundChannel { Channel = channel, Key = channelKey }
                );

                // 3) Only log if it's not just a control character (ENQ, ACK, etc.)
                // SKIP logging for: ENQ (\x05), ACK (\x06), empty whitespace
                // BUT DO log EOT since it's critical for debugging
                bool isControlChar = false;
                if (!string.IsNullOrWhiteSpace(raw) && raw.Length <= 2)
                {
                    foreach (char c in raw.Trim())
                    {
                        if (c == '\x05' || c == '\x06') { isControlChar = true; break; }
                    }
                }
                
                bool shouldLog = !isControlChar && (!string.IsNullOrWhiteSpace(raw) || hasEot);
                
                if (shouldLog)
                {
                    string displayRaw = raw;
                    if (hasEot && string.IsNullOrWhiteSpace(raw))
                    {
                        displayRaw = "<EOT>";
                    }
                    Logger.LogSystem("info", $"{tagPrefix}Received from {deviceName}: {displayRaw}");
                }

                // Sanitize filename base for logs/temp (avoid invalid chars like ':' from IPv6 ::1)
                var fileBase = MakeSafeFileBase(deviceName);

                // 5) Append raw to temp file
                var tempPath = Path.Combine(ConfigEnvLogger.LinkTempData, fileBase + ".log");
                Directory.CreateDirectory(Path.GetDirectoryName(tempPath));
                Logger.LogSystem("debug", $"{tagPrefix}Append to temp: {tempPath}");
                File.AppendAllText(tempPath, raw);
                
                // 6) CRITICAL: Only start timer when EOT is received
                // This ensures all frames (H, P, O, R) are accumulated before processing
                if (hasEot)
                {
                    Logger.LogSystem("info", $"{tagPrefix}EOT detected for {deviceName}, starting timer to process complete message");
                    StringCustom.StartTimer();
                }
            }
            catch (Exception ex)
            {
                Logger.LogSystem("error", $"{tagPrefix}InboundCommon error for {deviceName}: {ex.Message}");
            }
        }

        // Replace invalid filename characters with '_'
        private static string MakeSafeFileBase(string name)
        {
            if (string.IsNullOrWhiteSpace(name)) return "Unknown";
            char[] chars = name.ToCharArray();
            char[] invalid = Path.GetInvalidFileNameChars();
            for (int i = 0; i < chars.Length; i++)
            {
                for (int j = 0; j < invalid.Length; j++)
                {
                    if (chars[i] == invalid[j])
                    {
                        chars[i] = '_';
                        break;
                    }
                }
            }
            var s = new string(chars).Trim();
            return string.IsNullOrEmpty(s) ? "Unknown" : s;
        }
    }
}
