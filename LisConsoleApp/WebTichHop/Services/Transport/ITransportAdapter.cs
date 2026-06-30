using System.Collections.Generic;
using System.Threading.Tasks;
using WebTichHop.Ultils;

namespace WebTichHop.Services.Transport
{
    public interface ITransportAdapter
    {
        ChannelType Type { get; }
        Task<bool> SendStringAsync(string endpointKey, string message);
        Task<bool> SendBytesAsync(string endpointKey, byte[] data);
        bool IsConnected(string endpointKey);
        Task<bool> OpenAsync(string endpointKey);
        bool Close(string endpointKey);
        IEnumerable<string> ListEndpoints();
    }
}
