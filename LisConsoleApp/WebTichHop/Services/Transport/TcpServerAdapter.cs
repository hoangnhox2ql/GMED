using System;
using System.Collections.Generic;
using System.Text;
using System.Threading.Tasks;
using WebTichHop.Services;
using WebTichHop.Ultils;

namespace WebTichHop.Services.Transport
{
    public class TcpServerAdapter : ITransportAdapter
    {
        private readonly TcpServerManager _manager;
        public TcpServerAdapter(TcpServerManager manager)
        {
            _manager = manager ?? throw new ArgumentNullException(nameof(manager));
        }

        public ChannelType Type => ChannelType.TcpServer;

        public async Task<bool> SendStringAsync(string endpointKey, string message)
        {
            await _manager.Write(message ?? string.Empty, endpointKey);
            return true;
        }

        public async Task<bool> SendBytesAsync(string endpointKey, byte[] data)
        {
            if (data == null || data.Length == 0) return false;
            if (data.Length == 1 && data[0] == 0x06)
            {
                await _manager.WriteByte(endpointKey);
                return true;
            }
            string ascii = Encoding.ASCII.GetString(data);
            await _manager.Write(ascii, endpointKey);
            return true;
        }

        public bool IsConnected(string endpointKey) => _manager.IsClientConnected(endpointKey);

        public Task<bool> OpenAsync(string endpointKey) => Task.FromResult(true); // no-op

        public bool Close(string endpointKey) => true; // no-op per-endpoint

        public IEnumerable<string> ListEndpoints() => Array.Empty<string>();
    }
}
