using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using WebTichHop.Ultils;

namespace WebTichHop.Services.Transport
{
    // OOP abstraction for multi-transport sending
    internal interface IChannelSender
    {
        Task<bool> TrySend(string deviceName, string payload);
        string Describe { get; }
    }

    internal sealed class TcpServerChannelSender : IChannelSender
    {
        private readonly string _ip;
        public TcpServerChannelSender(string ip) { _ip = ip; }
        public string Describe => $"TcpServer {_ip}";
        public async Task<bool> TrySend(string deviceName, string payload)
        {
            if (TcpServerManager.Instance == null) return false;
            if (!TcpServerManager.Instance.IsClientConnected(_ip)) return false;
            await TcpServerManager.Instance.Write(payload, _ip);
            return true;
        }
    }

    internal sealed class TcpClientChannelSender : IChannelSender
    {
        private readonly string _ip; 
        private readonly int _port;
        public TcpClientChannelSender(string ip, int port) { _ip = ip; _port = port; }
        public string Describe => $"TcpClient {_ip}:{_port}";
        public async Task<bool> TrySend(string deviceName, string payload)
        {
            if (TcpIpManager.Instance == null) return false;
            TcpIpManager.Instance.Connect(_ip, _port);
            return await TcpIpManager.Instance.SendMessage(_ip, _port, payload);
        }
    }

    internal sealed class SerialChannelSender : IChannelSender
    {
        private readonly string _portName;
        public SerialChannelSender(string portName) { _portName = portName; }
        public string Describe => $"Serial {_portName}";
        public async Task<bool> TrySend(string deviceName, string payload)
        {
            if (SerialPortManager.Instance == null) return false;
            return await SerialPortManager.Instance.SendAstmWithHandshakeAsync(_portName, payload);
        }
    }

    internal static class ChannelRouteResolver
    {
        private static int GetPort(string key)
        {
            int port = 23;
            var portObj = DictionaryPublic.dicti.ReturnValue(key, "port");
            if (portObj is int p) port = p;
            else if (portObj is string ps && int.TryParse(ps, out var pp)) port = pp;
            return port;
        }

        public static IEnumerable<IChannelSender> Build(string deviceName)
        {
            var routes = new List<IChannelSender>();

            // 1) Prefer inbound channel context
            if (DictionaryPublic.dicti.TryGetInbound(deviceName, out var inbound))
            {
                switch (inbound.Channel)
                {
                    case ChannelType.TcpServer:
                        routes.Add(new TcpServerChannelSender(inbound.Key));
                        break;
                    case ChannelType.TcpClient:
                        routes.Add(new TcpClientChannelSender(inbound.Key, GetPort(inbound.Key)));
                        break;
                    case ChannelType.Serial:
                        routes.Add(new SerialChannelSender(inbound.Key));
                        break;
                }
            }

            // 2) Fallbacks discovered from dictionaries
            var keys = DictionaryPublic.dicti.GetKeysByValue("namedevice", deviceName) ?? new List<string>();
            foreach (var key in keys)
            {
                if (DictionaryPublic.dicti.CheckKey("tcp", key))
                {
                    // Try TcpServer path first (connected client), then TcpClient path
                    routes.Add(new TcpServerChannelSender(key));
                    routes.Add(new TcpClientChannelSender(key, GetPort(key)));
                }
                else if (DictionaryPublic.dicti.CheckKey("serial", key))
                {
                    routes.Add(new SerialChannelSender(key));
                }
            }

            // Return in order; duplicates are harmless
            return routes;
        }
    }
}
