using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.IO.Ports;
using System.Net;
using System.Net.Sockets;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using NLog.Targets;
using WebTichHop.Ultils;
using static System.Runtime.InteropServices.JavaScript.JSType;

namespace WebTichHop.Services
{
    public class ServerConnection
    {
        public Socket ServerSocket { get; set; }
        public string ServerKey { get; set; } // IP:Port của server
    }
    public static class ClientManager
    {
        public static Dictionary<string, ServerConnection> Connections { get; } = new Dictionary<string, ServerConnection>();
    }
    public class TcpIpManager 
    {
        public static TcpIpManager Instance { get; private set; }
        public string namedevicetodel { get; set; }
        public bool Check { get; set; }
        string TAG = "TCP Client: ";
        //khai báo logger để log dữ liệu
        Custom_Logger loggerTCPServer = new Custom_Logger();
        private volatile bool _isListening = true;

        //KHAI BÁO PrCesData ĐỂ ĐÁNH DẤU TIMER, TIMER ĐÁNH DẤU THỜI ĐIỂM KHI DỮ LIỆU TRUYỀN XONG THÌ TIẾN HÀNH DECODE DỮ LIỆU
        StringCustom PrCesData = new StringCustom();

        public TcpIpManager(ILogger<TcpIpManager> logger)
        {
            Instance = this;
        }

        public bool Connect(string server = "127.0.0.1", int port = 23)
        {
            string serverKey = $"{server}:{port}";

            // Ensure the device is recorded in the dictionary with correct check and nameDevice
            string nameDevice = DictionaryPublic.dicti.ReturnValue(server, "namedevice")?.ToString() ?? "Unknown";
            // Determine check flag: update existing or use current property
            bool checkFlag = DictionaryPublic.dicti.CheckKey("tcp", server)
                ? (bool)DictionaryPublic.dicti.ReturnValue(server, "check")
                : this.Check;
            // Add or update entry
            DictionaryPublic.dicti.AddKeyValue(checkFlag, "tcp", server, nameDevice, port, server);

            // Check if already connected
            if (ClientManager.Connections.ContainsKey(serverKey))
            {
                loggerTCPServer.LogSystem("info", TAG + $"Already connected to {serverKey}!");
                return false;
            }

            try
            {
                loggerTCPServer.LogSystem("info", TAG + $"Connecting to {serverKey}|{nameDevice}!");

                namedevicetodel = DictionaryPublic.dicti.ReturnValue(server, "namedevice").ToString();

                Socket serverSocket = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp);
                serverSocket.Connect(server, port);

                var connection = new ServerConnection
                {
                    ServerSocket = serverSocket,
                    ServerKey = serverKey
                };

                ClientManager.Connections[serverKey] = connection;

                // Start listening for data
                Task.Run(() => ListenForData(connection));

                loggerTCPServer.LogSystem("info", TAG + $"Connected to {serverKey}!");

                return true;
            }
            catch (Exception ex)
            {
                loggerTCPServer.LogSystem("error", TAG + $"Error connecting to {server}:{port}: {ex.Message}");
                return false;
            }
        }

        public bool Disconnect(string server, int port) // Thay void thành bool để trả về trạng thái
        {
            string serverKey = $"{server}:{port}";
            loggerTCPServer.LogSystem("info", TAG + $"Đang thử ngắt kết nối từ {serverKey}");
            DictionaryLogger dictionaryLogger = new DictionaryLogger();
            bool isDisconnected = false; // Biến theo dõi trạng thái ngắt kết nối

            string tmp_device = "Unknown";
            namedevicetodel = "";
            if (DictionaryPublic.dicti.CheckKey("tcp", server))
            {
                var deviceName = DictionaryPublic.dicti.ReturnValue(server, "namedevice");
                if (deviceName != null)
                {
                    tmp_device = deviceName.ToString();
                    namedevicetodel = tmp_device;
                    loggerTCPServer.LogSystem("info", TAG + $"Đang ngắt kết nối thiết bị: {namedevicetodel}");

                    // Xóa log cho thiết bị
                    if (!string.IsNullOrEmpty(namedevicetodel))
                    {
                        try
                        {
                            dictionaryLogger.RemoveTcpClientLogByDeviceName(namedevicetodel);
                            loggerTCPServer.LogSystem("info", TAG + $"Xóa log thành công cho thiết bị: {namedevicetodel}");
                        }
                        catch (Exception ex)
                        {
                            loggerTCPServer.LogSystem("error", TAG + $"Lỗi khi xóa log cho thiết bị {namedevicetodel}: {ex.Message}");
                        }
                    }

                    // Xóa thông tin thiết bị khỏi từ điển
                    try
                    {
                        Dictionary_custorm.RemoveKey(server);
                        loggerTCPServer.LogSystem("info", TAG + $"Xóa thông tin thiết bị {serverKey} khỏi từ điển");
                    }
                    catch (Exception ex)
                    {
                        loggerTCPServer.LogSystem("error", TAG + $"Lỗi khi xóa thông tin thiết bị {serverKey} khỏi từ điển: {ex.Message}");
                    }
                }
                else
                {
                    loggerTCPServer.LogSystem("warn", TAG + $"Không tìm thấy 'namedevice' cho {serverKey} trong từ điển");
                }
            }
            else
            {
                loggerTCPServer.LogSystem("warn", TAG + $"Không tìm thấy mục cho {server} trong từ điển");
            }

            if (ClientManager.Connections.TryGetValue(serverKey, out var connection))
            {
                try
                {
                    _isListening = false;
                    if (connection.ServerSocket != null && connection.ServerSocket.Connected)
                    {
                        connection.ServerSocket.Shutdown(SocketShutdown.Both);
                        Thread.Sleep(100);
                        connection.ServerSocket.Close();
                        ClientManager.Connections.Remove(serverKey);
                        isDisconnected = true;
                        loggerTCPServer.LogSystem("info", TAG + $"Ngắt kết nối thành công từ {serverKey}");
                    }
                    else
                    {
                        loggerTCPServer.LogSystem("warn", TAG + $"Socket cho {serverKey} đã đóng hoặc không tồn tại");
                        ClientManager.Connections.Remove(serverKey); // Vẫn xóa khỏi danh sách để tránh rò rỉ
                    }
                }
                catch (SocketException ex)
                {
                    loggerTCPServer.LogSystem("error", TAG + $"SocketException khi ngắt kết nối từ {serverKey}: {ex.Message}");
                }
                catch (ObjectDisposedException ex)
                {
                    loggerTCPServer.LogSystem("error", TAG + $"Socket cho {serverKey} đã bị hủy: {ex.Message}");
                }
                catch (Exception ex)
                {
                    loggerTCPServer.LogSystem("error", TAG + $"Lỗi không mong muốn khi ngắt kết nối từ {serverKey}: {ex.Message}");
                }
            }
            else
            {
                loggerTCPServer.LogSystem("error", TAG + $"Không tìm thấy kết nối hoạt động cho {serverKey}");
            }

            return isDisconnected; // Trả về true nếu ngắt kết nối thành công, false nếu không
        }
        public async Task<bool> SendMessage(string server, int port, string message)
        {
            try
            {
                string serverKey = $"{server}:{port}";
                if (ClientManager.Connections.TryGetValue(serverKey, out var connection))
                {
                    byte[] data = Encoding.UTF8.GetBytes(message);
                    connection.ServerSocket.Send(data);
                    loggerTCPServer.LogSystem("info", TAG + "Send message to server:" + DictionaryPublic.dicti.ReturnValue(serverKey, "namedevice") + ":" + message);
                    return true;
                }
                else
                {
                    loggerTCPServer.LogSystem("debug", TAG + "Unable to send data due to connection");
                }
            }
            catch (Exception ex)
            {
                loggerTCPServer.LogSystem("error", TAG + "Error: {ex} || Error Message: " + ex.Message);
                return false;
            }
            return false;

        }

        public async Task<bool> SendByte(string server, int port, byte[] data) //dùng để gửi ACK
        {
            try
            {
                string serverKey = $"{server}:{port}";
                if (ClientManager.Connections.TryGetValue(serverKey, out var connection))
                {
                    // Gửi dữ liệu qua socket
                    await Task.Run(() => connection.ServerSocket.Send(data));

                    loggerTCPServer.LogSystem(
                        "info",
                        TAG + $"Send <ACK> to server: {DictionaryPublic.dicti.ReturnValue(serverKey, "namedevice")}: {BitConverter.ToString(data)}"
                    );
                    return true;
                }
                else
                {
                    loggerTCPServer.LogSystem("debug", TAG + "Unable to send data due to connection");
                }
            }
            catch (Exception ex)
            {
                loggerTCPServer.LogSystem("error", TAG + $"Error: {ex} || Error Message: {ex.Message}");
                return false;
            }
            return false;
        }




        public List<string> GetReceivedData()
        {
            var dataList = new List<string>();
            loggerTCPServer.LogSystem("info", TAG + $"GetReceivedData: {dataList}");
            return dataList;
        }

        //hàm ngắt nhận dữ liệu từ server
        private void ListenForData(ServerConnection connection)
        {
            try
            {
                while (_isListening
                       && connection.ServerSocket != null
                       && connection.ServerSocket.Connected)
                {
                    byte[] buffer = new byte[1024];
                    int bytesReceived = connection.ServerSocket.Receive(buffer);
                    if (bytesReceived <= 0)
                    {
                        Thread.Sleep(100);
                        continue;
                    }

                    // 1) Đọc dữ liệu thô
                    string raw = Encoding.UTF8.GetString(buffer, 0, bytesReceived);
                    string sysLogData = raw;

                    // 2) Lấy ip và deviceName, sau đó xử lý inbound chung (timer, log, temp, inbound-mark)
                    var ip = connection.ServerKey.Split(':')[0];
                    var deviceName = DictionaryPublic.dicti
                                        .ReturnValue(ip, "namedevice")
                                        ?.ToString() ?? "UnknownDevice";

                    WebTichHop.Ultils.DecodeLib.ASTM.InboundCommon.HandleInbound(
                        deviceName,
                        ChannelType.TcpClient,
                        ip,
                        raw,
                        TAG
                    );

                    // 7) Chuyển escaped/control-chars nếu cần để hiển thị sysLogData
                    //var remoteEp = connection.ServerSocket.RemoteEndPoint as IPEndPoint;
                    //if (remoteEp != null)
                    //{
                    //    bool checkValue = DictionaryPublic.dicti.CheckKey("tcp", remoteEp.Address.ToString())
                    //        ? (bool)DictionaryPublic.dicti.ReturnValue(remoteEp.Address.ToString(), "check")
                    //        : false;
                    //    sysLogData = PrCesData.FilterData(sysLogData, checkValue);
                    //}

                    // 8) Gửi lại ACK (ASTM module)
                    _ = WebTichHop.Ultils.DecodeLib.ASTM.AstmAck.SendAckTcpClient(
                        ip,
                        Int32.Parse(connection.ServerKey.Split(':')[1]),
                        deviceName,
                        TAG
                    );
                    
                }
            }
            catch (SocketException ex) when (!_isListening
                                             && ex.SocketErrorCode == SocketError.ConnectionAborted)
            {
                // Đây là expected khi gọi Disconnect()
                loggerTCPServer.LogSystem("debug",
                    TAG + $"Connection to {connection.ServerKey} closed by client.");
            }
            catch (Exception ex)
            {
                loggerTCPServer.LogSystem("error",
                    TAG + $"Unexpected error in ListenForData for {connection.ServerKey}: {ex}");
            }
            finally
            {
                loggerTCPServer.LogSystem("info",
                    TAG + $"Stopped listening for data from {connection.ServerKey}");
            }
        }

        public void DisconnectAll()
        {
            _isListening = false; // Dừng tất cả vòng lặp nhận dữ liệu
            loggerTCPServer.LogSystem("info", TAG + "Attempting to disconnect all clients");

            var connectionsToDisconnect = new List<ServerConnection>(ClientManager.Connections.Values);

            foreach (var connection in connectionsToDisconnect)
            {
                try
                {
                    if (connection.ServerSocket != null && connection.ServerSocket.Connected)
                    {
                        connection.ServerSocket.Shutdown(SocketShutdown.Both); // Đóng giao tiếp gửi/nhận
                        connection.ServerSocket.Close(); // Đóng socket
                        loggerTCPServer.LogSystem("info", TAG + $"Successfully disconnected from {connection.ServerKey}");
                    }
                    else
                    {
                        loggerTCPServer.LogSystem("warn", TAG + $"Socket for {connection.ServerKey} was already closed or never connected");
                    }
                }
                catch (SocketException ex)
                {
                    loggerTCPServer.LogSystem("error", TAG + $"SocketException while disconnecting from {connection.ServerKey}: {ex.Message}");
                }
                catch (ObjectDisposedException ex)
                {
                    loggerTCPServer.LogSystem("error", TAG + $"Socket for {connection.ServerKey} was already disposed: {ex.Message}");
                }
                catch (Exception ex)
                {
                    loggerTCPServer.LogSystem("error", TAG + $"Unexpected error while disconnecting from {connection.ServerKey}: {ex.Message}");
                }
            }

            // Xóa tất cả kết nối sau khi đóng
            ClientManager.Connections.Clear();
            loggerTCPServer.LogSystem("info", TAG + "All clients disconnected and cleared from connection list");
        }
    }
}
