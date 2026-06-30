using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.Extensions.Logging;
using NLog.Targets;
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.IO.Ports;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Linq;
using WebTichHop.Ultils;

namespace WebTichHop.Services
{
    public class TcpServerManager
    {
        public static TcpServerManager Instance { get; private set; }
        private readonly ConcurrentDictionary<int, TcpListener> _tcpListeners = new();
        private readonly ConcurrentBag<TcpClient> _connectedClients = new(); // To track connected clients
        private CancellationTokenSource _cancellationTokenSource;


        //private readonly ILogger<TcpServerManager> _logger;

        public event EventHandler<string> DataReceived;

        string TAG = "TCP Server: ";
        private bool Check = false;


        //khai báo logger để log dữ liệu
        Custom_Logger loggerServer = new Custom_Logger();

        //KHAI BÁO PrCesData ĐỂ ĐÁNH DẤU TIMER, TIMER ĐÁNH DẤU THỜI ĐIỂM KHI DỮ LIỆU TRUYỀN XONG THÌ TIẾN HÀNH DECODE DỮ LIỆU
        StringCustom PrCesData = new StringCustom();

        // ! Function: TcpServerManager có còn sửa dụng không? Nếu không dùng thì bỏ đi
        public TcpServerManager(ILogger<TcpServerManager> logger)
        {
            //_logger = logger;
            Instance = this;
        }

        public void Configure(List<int> ports)
        {
            var dictionaryLogger = new DictionaryLogger(); // Create an instance of the logger
            var logFilePath = Path.Combine("./logs_device", "TcpServerDictionary.log");

            foreach (var port in ports)
            {
                try
                {
                    // Create the TCP listener
                    var tcpListener = new TcpListener(IPAddress.Any, port);
                    _tcpListeners[port] = tcpListener;

                    loggerServer.LogSystem("info", TAG + $"Configured server to listen on port {port}");

                    // Read the existing log to check if the entry exists
                    if (File.Exists(logFilePath))
                    {
                        var existingLogs = File.ReadAllText(logFilePath);
                        if (existingLogs.Contains($"Port: {port}"))
                        {
                            Console.WriteLine($"Port {port} is already logged. Skipping logging.");
                            continue; // Skip logging if the entry already exists
                        }
                    }
                    // Log the server configuration immediately
                    var logEntry = $"Log Timestamp: {DateTime.Now}\n" +
                                   "========== TCP Server Dictionary ==========\n" +
                                   $"Key: {port}\n" +
                                   "NameDevice: TCP_Server\n" +
                                   $"Port: {port}\n" +
                                   "===================================\n";
                    dictionaryLogger.WriteToLog(logFilePath, logEntry);

                    Console.WriteLine($"Successfully logged configuration for port {port}");
                }
                catch (Exception ex)
                {
                    loggerServer.LogSystem("error", TAG + $"Error configuring server on port {port}: {ex.Message}");
                }
            }
        }

        public void Start()
        {
            try
            {
                _cancellationTokenSource = new CancellationTokenSource();

                foreach (var listener in _tcpListeners.Values)
                {
                    listener.Start();
                    Task.Run(() => ListenForClients(listener, _cancellationTokenSource.Token));
                    loggerServer.LogSystem("info", TAG + $"Server started on port {((IPEndPoint)listener.LocalEndpoint).Port}");
                }
            }
            catch (Exception ex)
            {
                loggerServer.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}" + ex);
            }
        }

        public void Stop()
        {
            try
            {
                _cancellationTokenSource?.Cancel();

                foreach (var listener in _tcpListeners.Values)
                {
                    listener.Stop();
                    loggerServer.LogSystem("info", TAG + "listener.Stop()");
                }

                _tcpListeners.Clear();
                loggerServer.LogSystem("info", TAG + "_tcpListeners.Clear()");

                // Gracefully close all connected clients
                try
                {
                    var clients = _connectedClients.ToArray();
                    foreach (var client in clients)
                    {
                        try { client.Client?.Shutdown(SocketShutdown.Both); } catch { }
                        try { client.Close(); } catch { }
                    }
                }
                catch { }

                // Drain the bag to release references
                try { while (_connectedClients.TryTake(out _)) { } } catch { }
                loggerServer.LogSystem("info", TAG + "_connectedClients drained");

                // Dispose CTS
                try { _cancellationTokenSource?.Dispose(); } catch { }
                _cancellationTokenSource = null;
            }
            catch (Exception ex)
            {
                loggerServer.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}" + ex);
            }
        }

        public async Task Write(string message, string targetIp)
        {
            try
            {
                byte[] messageBytes = Encoding.ASCII.GetBytes(message);
                var client = _connectedClients
                    .FirstOrDefault(c => c.Client?.RemoteEndPoint is IPEndPoint endPoint && endPoint.Address.ToString() == targetIp);

                if (client == null)
                {
                    loggerServer.LogSystem("error", TAG + $"Client with IP {targetIp} not found in the list.");
                    return;
                }

                string Devname = DictionaryPublic.dicti.ReturnValue(targetIp, "namedevice")?.ToString() ?? "UnknownDevice";

                if (client.Connected && client.GetStream().CanWrite)
                {
                    try
                    {
                        await client.GetStream().WriteAsync(messageBytes, 0, messageBytes.Length);
                        await client.GetStream().FlushAsync(); // Đảm bảo dữ liệu được gửi ngay lập tức
                        loggerServer.LogSystem("info", TAG + $"Successfully sent to {Devname}: {message}");
                    }
                    catch (Exception ex)
                    {
                        loggerServer.LogSystem("error", TAG + $"Error writing to {Devname}: {ex.Message}");
                        _connectedClients.TryTake(out client); // Xóa client khỏi danh sách nếu có lỗi
                    }
                }
                else
                {
                    loggerServer.LogSystem("error", TAG + $"Client {Devname} ({targetIp}) is disconnected or unable to write.");
                    _connectedClients.TryTake(out client); // Xóa client nếu không khả dụng
                }
            }
            catch (Exception ex)
            {
                loggerServer.LogSystem("error", TAG + $"Unexpected error: {ex.Message}");
            }
        }


        public async Task WriteByte(string targetIp) //==> only write <ACK> 
        {
            try
            {
                byte[] messageBytes = new byte[] { 0x06 };
                // Tìm client có IP phù hợp trong danh sách _connectedClients
                var client = _connectedClients
                    .FirstOrDefault(c => c.Client?.RemoteEndPoint is IPEndPoint endPoint && endPoint.Address.ToString() == targetIp);
                //lấy tên thiết bị (null-safe)
                string Devname = DictionaryPublic.dicti.ReturnValue(targetIp, "namedevice")?.ToString() ?? "UnknownDevice";
                if (client != null && client.Connected)
                {
                    try
                    {
                        await client.GetStream().WriteAsync(messageBytes, 0, messageBytes.Length);
                        loggerServer.LogSystem("info", TAG + $"Write <ACK> to {Devname}");
                    }
                    catch (Exception ex)
                    {
                        loggerServer.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}" + ex);
                        _connectedClients.TryTake(out client); // Xóa client khỏi danh sách nếu có lỗi
                    }
                }
                else
                {
                    loggerServer.LogSystem("error", TAG + $"Client {Devname} ({targetIp}) not found or not connected.");
                }
            }
            catch (Exception ex)
            {
                loggerServer.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}" + ex);
            }
        }

        private async Task ListenForClients(TcpListener listener, CancellationToken token)
        {
            while (!token.IsCancellationRequested)
            {
                if (listener.Pending())
                {
                    try
                    {
                        TcpClient client = await listener.AcceptTcpClientAsync();
                        _connectedClients.Add(client); // Add client to the list
                        Task.Run(() => HandleClient(client, token));
                        // Lấy IP và cổng của client
                        string clientIP = ((IPEndPoint)client.Client.RemoteEndPoint).Address.ToString();
                        loggerServer.LogSystem("info", TAG + $"Client {clientIP}|{DictionaryPublic.dicti.ReturnValue(clientIP, "namedevice")} connected on port {((IPEndPoint)listener.LocalEndpoint).Port}");
                    }
                    catch (Exception ex)
                    {
                        loggerServer.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}" + ex);
                    }
                }
                await Task.Delay(100);
            }
        }

        private async Task HandleClient(TcpClient client, CancellationToken token)
        {
            // Lấy địa chỉ IP của client
            string clientIp = ((IPEndPoint)client.Client.RemoteEndPoint).Address.ToString();
            // Lấy tên thiết bị từ DictionaryPublic, nếu không có thì dùng IP làm tên mặc định
            string deviceName = DictionaryPublic.dicti.ReturnValue(clientIp, "namedevice")?.ToString() ?? clientIp;

            // Sử dụng giá trị check từ cấu hình server thay vì tra cứu lại từ từ điển
            // Nếu cần lấy theo client IP cụ thể, thì cần thêm logic để lưu và quản lý giá trị check cho từng client
            bool checkValue = false;
            try
            {
                var chkObj = DictionaryPublic.dicti.ReturnValue(clientIp, "check");
                if (chkObj is bool b) checkValue = b;
                else if (chkObj is string s && bool.TryParse(s, out var sb)) checkValue = sb;
            }
            catch { }

            using (NetworkStream networkStream = client.GetStream())
            {
                byte[] buffer = new byte[1024];
                while (!token.IsCancellationRequested && client.Connected)
                {
                    try
                    {
                        // 1) Kiểm tra nếu có dữ liệu sẵn sàng để đọc
                        if (networkStream.DataAvailable)
                        {
                            // Đọc toàn bộ dữ liệu hiện có
                            int bytesRead = await networkStream.ReadAsync(buffer, 0, buffer.Length);
                            if (bytesRead == 0)
                            {
                                await Task.Delay(100, token);
                                continue;
                            }

                            string raw = Encoding.ASCII.GetString(buffer, 0, bytesRead);
                            Console.WriteLine(raw);

                            // 2) Xử lý inbound chung (timer, log, temp, inbound-mark) qua ASTM helper
                            WebTichHop.Ultils.DecodeLib.ASTM.InboundCommon.HandleInbound(
                                deviceName,
                                ChannelType.TcpServer,
                                clientIp,
                                raw,
                                TAG
                            );

                            // 6) Gửi sự kiện DataReceived với thông tin IP và dữ liệu
                            DataReceived?.Invoke(client, $"[{DateTime.Now}] {clientIp} : {raw}");

                            // 7) Gửi ACK trở lại thiết bị (ASTM module)
                            await WebTichHop.Ultils.DecodeLib.ASTM.AstmAck.SendAckTcpServer(clientIp, deviceName, TAG);
                        }
                        else
                        {
                            await Task.Delay(100, token);
                        }
                    }
                    catch (IOException)
                    {
                        // Bỏ qua lỗi I/O (tương đương TimeoutException trong SerialPort)
                    }
                    catch (Exception ex)
                    {
                        loggerServer.LogSystem("error", $"{TAG}Error in HandleClient for {deviceName}: {ex.Message}");
                    }
                }

                // Khi vòng lặp kết thúc
                loggerServer.LogSystem("info", $"{TAG}Stopped handling client {deviceName} ({clientIp})");
            }

            // Đóng client và xóa khỏi danh sách khi ngắt kết nối
            try { client.Client?.Shutdown(SocketShutdown.Both); } catch { }
            try { client.Close(); } catch { }
            loggerServer.LogSystem("info", $"{TAG}Client {deviceName} ({clientIp}) closed.");
            RemoveClientInstance(client);
            loggerServer.LogSystem("info", $"{TAG}Removed client {deviceName} from connected clients.");
        }

        public IEnumerable<string> GetConnectedClientIps()
        {
            try
            {
                return _connectedClients
                    .Where(c => c?.Client?.RemoteEndPoint is IPEndPoint ep && c.Connected)
                    .Select(c => ((IPEndPoint)c.Client.RemoteEndPoint).Address.ToString())
                    .Distinct()
                    .ToList();
            }
            catch
            {
                return Enumerable.Empty<string>();
            }
        }

        public bool DisconnectClientByIp(string targetIp)
        {
            try
            {
                var client = _connectedClients
                    .FirstOrDefault(c => c?.Client?.RemoteEndPoint is IPEndPoint ep && ep.Address.ToString() == targetIp);
                if (client == null)
                    return false;

                try
                {
                    if (client.Connected)
                    {
                        client.Client?.Shutdown(SocketShutdown.Both);
                        Thread.Sleep(50);
                    }
                }
                catch { /* ignore */ }
                finally
                {
                    try { client.Close(); } catch { /* ignore */ }
                }

                // Remove stale entries if possible
                RemoveClientInstance(client);
                loggerServer.LogSystem("info", $"{TAG}Disconnected client {targetIp} by request.");
                return true;
            }
            catch (Exception ex)
            {
                loggerServer.LogSystem("error", $"{TAG}Error disconnecting client {targetIp}: {ex.Message}");
                return false;
            }
        }

        private void RemoveClientInstance(TcpClient target)
        {
            try
            {
                var kept = new List<TcpClient>();
                while (_connectedClients.TryTake(out var c))
                {
                    if (!object.ReferenceEquals(c, target))
                        kept.Add(c);
                }
                foreach (var c in kept) _connectedClients.Add(c);
            }
            catch { }
        }

        public bool IsClientConnected(string targetIp)
        {
            try
            {
                return _connectedClients.Any(c => c.Client?.RemoteEndPoint is IPEndPoint ep
                                                   && ep.Address.ToString() == targetIp
                                                   && c.Connected);
            }
            catch
            {
                return false;
            }
        }
    }
}
