using System;
using WebTichHop.Ultils;

namespace WebTichHop.Services
{
    /// <summary>
    /// Provides a unified function to disconnect a device by protocol and key.
    /// - protocol: "serial" or "tcp"
    /// - key: COMx for serial, IP for tcp (port is resolved from dictionary)
    /// This reuses existing managers which already handle log cleanup and dictionary updates.
    /// </summary>
    public class DeviceDisconnectService
    {
        private readonly SerialPortManager _serialPortManager;
        private readonly TcpIpManager _tcpIpManager;

        public DeviceDisconnectService(SerialPortManager serialPortManager, TcpIpManager tcpIpManager)
        {
            _serialPortManager = serialPortManager;
            _tcpIpManager = tcpIpManager;
        }

        public (bool Success, string Message) Disconnect(string protocol, string key)
        {
            if (string.IsNullOrWhiteSpace(protocol) || string.IsNullOrWhiteSpace(key))
                return (false, "Protocol and key are required.");

            var proto = protocol.Trim().ToLowerInvariant();

            if (proto == "serial")
            {
                if (!DictionaryPublic.dicti.CheckKey("serial", key))
                    return (false, $"Serial key '{key}' not found.");

                var ok = _serialPortManager.Close(key);
                if (ok) CleanupDeviceLogs(proto, key);
                return ok
                    ? (true, $"Disconnected serial port {key}.")
                    : (false, $"Failed to disconnect serial port {key}.");
            }
            else if (proto == "tcp")
            {
                // Support keys in the form "IP:Port" (client entries)
                if (key.Contains(":"))
                {
                    var parts = key.Split(':');
                    if (parts.Length != 2)
                        return (false, $"Invalid TCP key format '{key}'. Expected IP:Port.");
                    var ipPart = parts[0];
                    if (!int.TryParse(parts[1], out var portFromKey))
                        return (false, $"Invalid TCP port in key '{key}'.");

                    var okDirect = _tcpIpManager.Disconnect(ipPart, portFromKey);
                    if (okDirect) CleanupDeviceLogs(proto, key);
                    return okDirect
                        ? (true, $"Disconnected TCP client {ipPart}:{portFromKey}.")
                        : (false, $"Failed to disconnect TCP client {ipPart}:{portFromKey}.");
                }

                // If key is IP-only, try disconnecting a TCP Server client first
                var serverOk = TcpServerManager.Instance?.DisconnectClientByIp(key) ?? false;
                if (serverOk)
                {
                    CleanupDeviceLogs(proto, key);
                    return (true, $"Disconnected TCP server client {key}.");
                }

                // Fallback: treat as TCP client stored in dictionary under IP key with a port
                if (!DictionaryPublic.dicti.CheckKey("tcp", key))
                    return (false, $"TCP key '{key}' not found.");

                var portObj = DictionaryPublic.dicti.ReturnValue(key, "port");
                if (portObj == null)
                    return (false, $"Could not resolve port for TCP key '{key}'.");

                int port;
                try { port = portObj is int i ? i : Convert.ToInt32(portObj); }
                catch { return (false, $"Invalid port value for TCP key '{key}'."); }

                var ok = _tcpIpManager.Disconnect(key, port);
                if (ok) CleanupDeviceLogs(proto, key);
                return ok
                    ? (true, $"Disconnected TCP client {key}:{port}.")
                    : (false, $"Failed to disconnect TCP client {key}:{port}.");
            }
            else
            {
                return (false, "Invalid protocol. Use 'serial' or 'tcp'.");
            }
        }

        private void CleanupDeviceLogs(string protocol, string key)
        {
            try
            {
                var logger = new DictionaryLogger();
                string? deviceName = null;

                if (protocol == "serial")
                {
                    if (DictionaryPublic.dicti.CheckKey("serial", key))
                    {
                        deviceName = DictionaryPublic.dicti.ReturnValue(key, "namedevice")?.ToString();
                    }

                    if (!string.IsNullOrWhiteSpace(deviceName))
                    {
                        logger.RemoveSinglePortLog(deviceName);
                        logger.RemoveDeviceByDeviceName(deviceName);
                    }
                }
                else if (protocol == "tcp")
                {
                    string lookupKey = key;
                    if (key.Contains(":"))
                    {
                        lookupKey = key.Split(':')[0];
                    }

                    deviceName = DictionaryPublic.dicti.ReturnValue(lookupKey, "namedevice")?.ToString()
                                 ?? DictionaryPublic.dicti.ReturnValue(key, "namedevice")?.ToString();

                    if (!string.IsNullOrWhiteSpace(deviceName))
                    {
                        logger.RemoveTcpClientLogByDeviceName(deviceName);
                        logger.RemoveDeviceByDeviceName(deviceName);
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"DeviceDisconnectService cleanup failed for {protocol}:{key} - {ex.Message}");
            }
        }
    }
}
