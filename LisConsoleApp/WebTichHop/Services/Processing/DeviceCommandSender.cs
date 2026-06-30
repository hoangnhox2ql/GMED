using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using WebTichHop.Ultils;
using WebTichHop.Services.Transport;

namespace WebTichHop.Services.Processing
{
    /// <summary>
    /// Unified device command sender via TCP server/client or Serial.
    /// </summary>
    public class DeviceCommandSender
    {
        private readonly Custom_Logger _logger = new Custom_Logger();

        public async Task<bool> SendToDeviceAsync(string deviceName, string payload)
        {
            try
            {
                var keys = DictionaryPublic.dicti.GetKeysByValue("namedevice", deviceName) ?? new List<string>();
                if (keys.Count == 0)
                {
                    _logger.LogSystem("error", $"Send: No keys found for device {deviceName}");
                    return false;
                }

                // If project does not support inbound context, directly try available channels below

                // Prefer TCP
                var tcpKey = keys.FirstOrDefault(k => DictionaryPublic.dicti.CheckKey("tcp", k));
                if (!string.IsNullOrEmpty(tcpKey))
                {
                    if (TcpServerManager.Instance != null && TcpServerManager.Instance.IsClientConnected(tcpKey))
                    {
                        await TcpServerManager.Instance.Write(payload, tcpKey);
                        return true;
                    }

                    if (TcpIpManager.Instance != null)
                    {
                        int port = 23;
                        var portObj = DictionaryPublic.dicti.ReturnValue(tcpKey, "port");
                        if (portObj is int p) { port = p; }
                        else if (portObj is string ps && int.TryParse(ps, out var pp)) { port = pp; }

                        TcpIpManager.Instance.Connect(tcpKey, port);
                        bool ok = await TcpIpManager.Instance.SendMessage(tcpKey, port, payload);
                        if (ok) return true;
                        _logger.LogSystem("debug", $"Send: TCP client path failed for {deviceName} at {tcpKey}:{port}. Will try Serial.");
                    }
                }

                // Fallback: Serial
                var serKey = keys.FirstOrDefault(k => DictionaryPublic.dicti.CheckKey("serial", k));
                if (!string.IsNullOrEmpty(serKey))
                {
                    if (SerialPortManager.Instance == null)
                    {
                        _logger.LogSystem("error", "Send: SerialPortManager.Instance is null");
                        return false;
                    }
                    await SerialPortManager.Instance.WriteByte(serKey, "05");
                    await Task.Delay(100);
                    await SerialPortManager.Instance.Write(serKey, payload);
                    return true;
                }

                _logger.LogSystem("error", $"Send: Found keys for {deviceName} but none match TCP/Serial dictionaries");
                return false;
            }
            catch (Exception ex)
            {
                _logger.LogSystem("error", $"Send: Unexpected error for {deviceName}: {ex.Message}");
                return false;
            }
        }
    }
}
