using System;
using System.Threading.Tasks;
using WebTichHop.Ultils;
using WebTichHop.Services; // to access SerialPortManager, TcpIpManager, TcpServerManager
using WebTichHop.Services.Transport;

namespace WebTichHop.Ultils.DecodeLib.ASTM
{
    public static class AstmAck
    {
        private static readonly Custom_Logger Logger = new Custom_Logger();

        public static async Task<bool> SendAckSerial(string portName, string deviceName, string tagPrefix = "")
        {
            try
            {
                // Prefer TransportHub if available
                if (TransportHub.Instance != null)
                {
                    var okHub = await TransportHub.Instance.SendAsync(ChannelType.Serial, portName, new byte[] { 0x06 });
                    if (okHub)
                    {
                        Logger.LogSystem("info", $"{tagPrefix}SEND: <ACK> to {deviceName}");
                        Logger.LogDevice(content: $"{tagPrefix}SEND: <ACK>", type: "info", filename: deviceName);
                    }
                    else
                    {
                        Logger.LogSystem("error", $"{tagPrefix}ACK Serial via hub failed for {deviceName} on {portName}");
                    }
                    return okHub;
                }

                if (SerialPortManager.Instance == null)
                {
                    Logger.LogSystem("error", $"{tagPrefix}ACK Serial: SerialPortManager.Instance is null");
                    return false;
                }
                await SerialPortManager.Instance.WriteByte(portName, "06");
                Logger.LogSystem("info", $"{tagPrefix}SEND: <ACK> to {deviceName}");
                Logger.LogDevice(content: $"{tagPrefix}SEND: <ACK>", type: "info", filename: deviceName);
                return true;
            }
            catch (Exception ex)
            {
                Logger.LogSystem("error", $"{tagPrefix}ACK Serial error for {deviceName} on {portName}: {ex.Message}");
                return false;
            }
        }

        public static async Task<bool> SendAckTcpClient(string ip, int port, string deviceName, string tagPrefix = "")
        {
            try
            {
                // Prefer TransportHub if available
                if (TransportHub.Instance != null)
                {
                    var okHub = await TransportHub.Instance.SendAsync(ChannelType.TcpClient, $"{ip}:{port}", new byte[] { 0x06 });
                    if (okHub)
                    {
                        Logger.LogSystem("info", $"{tagPrefix}SEND: <ACK> to {deviceName}");
                        Logger.LogDevice(content: $"{tagPrefix}SEND: <ACK>", type: "info", filename: deviceName);
                    }
                    else
                    {
                        Logger.LogSystem("error", $"{tagPrefix}ACK TcpClient via hub failed to {deviceName} ({ip}:{port})");
                    }
                    return okHub;
                }

                if (TcpIpManager.Instance == null)
                {
                    Logger.LogSystem("error", $"{tagPrefix}ACK TcpClient: TcpIpManager.Instance is null");
                    return false;
                }
                byte[] ack = { 0x06 };
                var ok = await TcpIpManager.Instance.SendByte(ip, port, ack);
                if (ok)
                {
                    Logger.LogSystem("info", $"{tagPrefix}SEND: <ACK> to {deviceName}");
                    Logger.LogDevice(content: $"{tagPrefix}SEND: <ACK>", type: "info", filename: deviceName);
                }
                else
                {
                    Logger.LogSystem("error", $"{tagPrefix}ACK TcpClient failed to {deviceName} ({ip}:{port})");
                }
                return ok;
            }
            catch (Exception ex)
            {
                Logger.LogSystem("error", $"{tagPrefix}ACK TcpClient error for {deviceName} ({ip}:{port}): {ex.Message}");
                return false;
            }
        }

        public static async Task<bool> SendAckTcpServer(string clientIp, string deviceName, string tagPrefix = "")
        {
            try
            {
                // Prefer TransportHub if available
                if (TransportHub.Instance != null)
                {
                    var okHub = await TransportHub.Instance.SendAsync(ChannelType.TcpServer, clientIp, new byte[] { 0x06 });
                    if (okHub)
                    {
                        Logger.LogSystem("info", $"{tagPrefix}SEND: <ACK> to {deviceName}");
                        Logger.LogDevice(content: $"{tagPrefix}SEND: <ACK>", type: "info", filename: deviceName);
                    }
                    else
                    {
                        Logger.LogSystem("error", $"{tagPrefix}ACK TcpServer via hub failed for {deviceName} ({clientIp})");
                    }
                    return okHub;
                }

                if (TcpServerManager.Instance == null)
                {
                    Logger.LogSystem("error", $"{tagPrefix}ACK TcpServer: TcpServerManager.Instance is null");
                    return false;
                }
                await TcpServerManager.Instance.WriteByte(clientIp);
                Logger.LogSystem("info", $"{tagPrefix}SEND: <ACK> to {deviceName}");
                Logger.LogDevice(content: $"{tagPrefix}SEND: <ACK>", type: "info", filename: deviceName);
                return true;
            }
            catch (Exception ex)
            {
                Logger.LogSystem("error", $"{tagPrefix}ACK TcpServer error for {deviceName} ({clientIp}): {ex.Message}");
                return false;
            }
        }

        public static async Task<bool> SendAckByInboundDevice(string deviceName, string tagPrefix = "")
        {
            try
            {
                if (!DictionaryPublic.dicti.TryGetInbound(deviceName, out var inbound) || inbound == null)
                {
                    Logger.LogSystem("error", $"{tagPrefix}ACK route: No inbound channel found for {deviceName}");
                    return false;
                }
                switch (inbound.Channel)
                {
                    case ChannelType.Serial:
                        return await SendAckSerial(inbound.Key, deviceName, tagPrefix);
                    case ChannelType.TcpClient:
                    {
                        int port = 23;
                        var portObj = DictionaryPublic.dicti.ReturnValue(inbound.Key, "port");
                        if (portObj is int p) port = p;
                        return await SendAckTcpClient(inbound.Key, port, deviceName, tagPrefix);
                    }
                    case ChannelType.TcpServer:
                        return await SendAckTcpServer(inbound.Key, deviceName, tagPrefix);
                    default:
                        Logger.LogSystem("error", $"{tagPrefix}ACK route: Unsupported channel for {deviceName}: {inbound.Channel}");
                        return false;
                }
            }
            catch (Exception ex)
            {
                Logger.LogSystem("error", $"{tagPrefix}ACK route error for {deviceName}: {ex.Message}");
                return false;
            }
        }
    }
}
