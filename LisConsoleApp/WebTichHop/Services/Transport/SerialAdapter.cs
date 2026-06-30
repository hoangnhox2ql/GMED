using System;
using System.Collections.Generic;
using System.Text;
using System.Threading.Tasks;
using WebTichHop.Services;
using WebTichHop.Ultils;

namespace WebTichHop.Services.Transport
{
    public class SerialAdapter : ITransportAdapter
    {
        private readonly SerialPortManager _manager;
        public SerialAdapter(SerialPortManager manager)
        {
            _manager = manager ?? throw new ArgumentNullException(nameof(manager));
        }

        public ChannelType Type => ChannelType.Serial;

        public async Task<bool> SendStringAsync(string endpointKey, string message)
        {
            if (!_manager.IsPortOpen(endpointKey)) return false;
            await _manager.Write(endpointKey, message ?? string.Empty);
            return true;
        }

        public async Task<bool> SendBytesAsync(string endpointKey, byte[] data)
        {
            if (!_manager.IsPortOpen(endpointKey)) return false;
            if (data == null || data.Length == 0) return false;

            if (data.Length == 1)
            {
                string hex = data[0].ToString("X2");
                await _manager.WriteByte(endpointKey, hex);
                return true;
            }
            else
            {
                string ascii = Encoding.ASCII.GetString(data);
                await _manager.Write(endpointKey, ascii);
                return true;
            }
        }

        public bool IsConnected(string endpointKey) => _manager.IsPortOpen(endpointKey);

        public Task<bool> OpenAsync(string endpointKey) => _manager.Open(endpointKey);

        public bool Close(string endpointKey) => _manager.Close(endpointKey);

        public IEnumerable<string> ListEndpoints() => _manager.GetAvailablePorts() ?? Array.Empty<string>();
    }
}
