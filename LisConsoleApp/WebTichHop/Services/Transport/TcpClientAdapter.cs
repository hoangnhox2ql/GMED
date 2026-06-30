using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using WebTichHop.Services;
using WebTichHop.Ultils;

namespace WebTichHop.Services.Transport
{
    public class TcpClientAdapter : ITransportAdapter
    {
        private readonly TcpIpManager _manager;
        public TcpClientAdapter(TcpIpManager manager)
        {
            _manager = manager ?? throw new ArgumentNullException(nameof(manager));
        }

        public ChannelType Type => ChannelType.TcpClient;

        private static bool TryParse(string endpointKey, out string ip, out int port)
        {
            ip = string.Empty;
            port = 0;
            if (string.IsNullOrWhiteSpace(endpointKey)) return false;
            var parts = endpointKey.Split(':');
            if (parts.Length != 2) return false;
            ip = parts[0];
            return int.TryParse(parts[1], out port);
        }

        public async Task<bool> SendStringAsync(string endpointKey, string message)
        {
            if (!TryParse(endpointKey, out var ip, out var port)) return false;
            return await _manager.SendMessage(ip, port, message ?? string.Empty);
        }

        public async Task<bool> SendBytesAsync(string endpointKey, byte[] data)
        {
            if (!TryParse(endpointKey, out var ip, out var port)) return false;
            if (data == null || data.Length == 0) return false;
            return await _manager.SendByte(ip, port, data);
        }

        public bool IsConnected(string endpointKey)
        {
            return !string.IsNullOrWhiteSpace(endpointKey)
                   && ClientManager.Connections.ContainsKey(endpointKey);
        }

        public Task<bool> OpenAsync(string endpointKey)
        {
            if (!TryParse(endpointKey, out var ip, out var port)) return Task.FromResult(false);
            var ok = _manager.Connect(ip, port);
            return Task.FromResult(ok);
        }

        public bool Close(string endpointKey)
        {
            if (!TryParse(endpointKey, out var ip, out var port)) return false;
            return _manager.Disconnect(ip, port);
        }

        public IEnumerable<string> ListEndpoints()
        {
            return ClientManager.Connections.Keys.ToArray();
        }
    }
}
