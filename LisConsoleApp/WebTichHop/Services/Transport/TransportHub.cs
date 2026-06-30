using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using WebTichHop.Ultils;

namespace WebTichHop.Services.Transport
{
    public class TransportHub
    {
        public static TransportHub Instance { get; private set; }

        private readonly Dictionary<ChannelType, ITransportAdapter> _adapters;

        public TransportHub(IEnumerable<ITransportAdapter> adapters)
        {
            if (adapters == null) throw new ArgumentNullException(nameof(adapters));
            _adapters = adapters.ToDictionary(a => a.Type);
            Instance = this;
        }

        private bool TryGetAdapter(ChannelType type, out ITransportAdapter adapter)
            => _adapters.TryGetValue(type, out adapter);

        public Task<bool> SendAsync(ChannelType type, string endpointKey, string message)
        {
            if (!TryGetAdapter(type, out var adapter)) return Task.FromResult(false);
            return adapter.SendStringAsync(endpointKey, message);
        }

        public Task<bool> SendAsync(ChannelType type, string endpointKey, byte[] data)
        {
            if (!TryGetAdapter(type, out var adapter)) return Task.FromResult(false);
            return adapter.SendBytesAsync(endpointKey, data);
        }

        public bool IsConnected(ChannelType type, string endpointKey)
        {
            return TryGetAdapter(type, out var adapter) && adapter.IsConnected(endpointKey);
        }

        public Task<bool> OpenAsync(ChannelType type, string endpointKey)
        {
            if (!TryGetAdapter(type, out var adapter)) return Task.FromResult(false);
            return adapter.OpenAsync(endpointKey);
        }

        public bool Close(ChannelType type, string endpointKey)
        {
            return TryGetAdapter(type, out var adapter) && adapter.Close(endpointKey);
        }

        public IEnumerable<string> ListEndpoints(ChannelType type)
        {
            return TryGetAdapter(type, out var adapter) ? adapter.ListEndpoints() : Array.Empty<string>();
        }
    }
}
