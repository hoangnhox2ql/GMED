using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Ports;
using System.Linq;
using System.Net;
using Microsoft.Extensions.Logging;
using Tcp_Server_Api.Controllers;
using WebTichHop.Ultils;

namespace WebTichHop.Services
{
    public class AutoConnectManager(DeviceList deviceList, SerialPortManager serialPortManager, TcpIpManager tcpIpManager, TcpServerManager tcpServerManager, ILogger<TcpServerController> logger, string logDirectory = "./logs_device")
    {
        private readonly SerialPortManager _serialPortManager = serialPortManager;
        private readonly TcpIpManager _tcpIpManager = tcpIpManager;
        private readonly TcpServerManager _tcpServerManager = tcpServerManager;
        private readonly DeviceList _deviceList = deviceList;
        private readonly string _logDirectory = logDirectory;
        private readonly ILogger<TcpServerController> _logger = logger;

        public void AutoConnectFromLogs()
        {
            try
            {
                Console.OutputEncoding = System.Text.Encoding.UTF8;

                Console.WriteLine("🚀 Starting auto-connect process...");
                //CloseAllSerialPorts();
                //DisconnectAllClients();
                ConnectSerialPorts();
                ConnectFromServerDeviceLog();
                ConnectTcpClients();
                ConfigureTcpServers();
                Console.WriteLine("✅ Auto-connect process completed!");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Error in AutoConnectFromLogs: {ex}");
            }
        }

        private static bool CheckLogFileForConnection(string filePath)
        {
            if (!File.Exists(filePath)) return false;
            var lines = File.ReadAllLines(filePath);
            return lines.Any(line => line.Contains("check: false", StringComparison.OrdinalIgnoreCase));
        }

        public void ConnectFromServerDeviceLog()
        {
            string filePath = Path.Combine(_logDirectory, "ServerDevice.log");
            if (!File.Exists(filePath))
            {
                Console.WriteLine($"📂 Log file not found: {filePath}");
                return;
            }

            foreach (var entry in File.ReadAllLines(filePath))
            {
                // Split and parse previous check flag (true if already connected)
                var parts = entry.Split(':', StringSplitOptions.RemoveEmptyEntries);
                if (parts.Length != 3) continue;
                string ip = parts[0].Trim();
                string deviceName = parts[1].Trim();
                bool prevCheck = bool.TryParse(parts[2].Trim(), out var wasChecked) && wasChecked;
                // Only auto-connect if not previously connected
                if (!prevCheck)
                {
                    if (_deviceList.ListDeviceByIP(ip, deviceName, prevCheck))
                    {
                        Console.WriteLine($"✅ Connection successful: {deviceName} at {ip}");
                    }
                    else
                    {
                        Console.WriteLine($"⚠ Unable to connect: {deviceName} at {ip}");
                    }
                }
            }
        }

        private void ConnectSerialPorts()
        {
            string serialLogFilePath = Path.Combine(_logDirectory, "SerialDictionary.log");
            if (!File.Exists(serialLogFilePath))
            {
                Console.WriteLine($"📂 Serial log file not found: {serialLogFilePath}");
                return;
            }

            var serialPorts = ExtractSerialPortsFromLog(serialLogFilePath);
            var availablePorts = SerialPort.GetPortNames();
            Console.WriteLine($"🔍 Available serial ports: {string.Join(", ", availablePorts)}");

            foreach (var port in serialPorts)
            {
                if (port.check)
                {
                    Console.WriteLine($"⚠ Skipping {port.COM_Port} due to check = true");
                    continue;
                }

                if (!availablePorts.Contains(port.COM_Port))
                {
                    Console.WriteLine($"⚠ Port {port.COM_Port} not available in system. Skipping.");
                    continue;
                }

                // Kiểm tra xem cổng đã tồn tại trong ComDictionary chưa
                string key = port.COM_Port; // Giả sử key là COM_Port, bạn có thể thay đổi logic này
                if (Dictionary_custorm.ComDictionary.ContainsKey(key))
                {
                    Console.WriteLine($"ℹ Port {port.COM_Port} already exists in ComDictionary. Skipping.");
                    continue;
                }

                Console.WriteLine($"⚙ Configuring serial port: {port.COM_Port}");
                bool configured = _serialPortManager.Configure(port.COM_Port, port.baudRate, port.parity, port.dataBits, port.stopBits, port.NameDevice);

                if (!configured)
                {
                    Console.WriteLine($"❌ Configuration failed: {port.COM_Port}. Skipping.");
                    continue;
                }

                Console.WriteLine($"🔌 Opening serial port: {port.COM_Port}");
                bool opened = _serialPortManager.Open(port.COM_Port).Result;

                if (opened)
                {
                    // Thêm vào ComDictionary nếu kết nối thành công
                    Dictionary_custorm.ComDictionary[key] = port;
                    Console.WriteLine($"✅ Successfully connected: {port.COM_Port}");
                }
                else
                {
                    Console.WriteLine($"❌ Unable to open port {port.COM_Port}. Skipping.");
                }
            }
        }
        private void ConnectTcpClients()
        {
            string filePath = Path.Combine(_logDirectory, "TcpClientDictionary.log");
            if (!File.Exists(filePath))
            {
                Console.WriteLine($"📂 Log file not found: {filePath}");
                return;
            }

            var tcpConnections = ExtractTcpConnectionsFromLog(filePath);

            foreach (var tcp in tcpConnections)
            {
                if (tcp.check)
                {
                    Console.WriteLine($"⚠ Skipping TCP client: {tcp.IP}:{tcp.Port} due to check = true");
                    continue;
                }

                // Tạo key duy nhất cho TCP (kết hợp IP và Port)
                string key = $"{tcp.IP}:{tcp.Port}";
                if (Dictionary_custorm.TCPDictionary.ContainsKey(key))
                {
                    Console.WriteLine($"ℹ TCP client {tcp.IP}:{tcp.Port} already exists in TCPDictionary. Skipping.");
                    continue;
                }

                bool connected = _tcpIpManager.Connect(tcp.IP, tcp.Port);
                if (connected)
                {
                    // Thêm vào TCPDictionary nếu kết nối thành công
                    Dictionary_custorm.TCPDictionary[key] = tcp;
                    Console.WriteLine($"✅ Successfully connected TCP client: {tcp.IP}:{tcp.Port}");
                }
                else
                {
                    Console.WriteLine($"❌ Unable to connect TCP client: {tcp.IP}:{tcp.Port}");
                }
            }
        }

        private void ConfigureTcpServers()
        {
            string serverDeviceLogPath = Path.Combine(_logDirectory, "ServerDevice.log");
            string tcpServerDictLogPath = Path.Combine(_logDirectory, "TcpServerDictionary.log");

            // Mặc định IP là localhost nếu không tìm thấy trong log
            string serverIp = "127.0.0.1";

            // Đọc IP từ ServerDevice.log nếu có
            if (File.Exists(serverDeviceLogPath))
            {
                string[] lines = File.ReadAllLines(serverDeviceLogPath);
                foreach (var line in lines)
                {
                    string[] parts = line.Split(':', StringSplitOptions.RemoveEmptyEntries);
                    if (parts.Length >= 1)
                    {
                        serverIp = parts[0].Trim();
                        Console.WriteLine($"📌 Read IP={serverIp} from ServerDevice.log");
                        break;
                    }
                }
            }
            else
            {
                Console.WriteLine($"📂 Log file not found: {serverDeviceLogPath}");
            }

            if (!File.Exists(tcpServerDictLogPath))
            {
                Console.WriteLine($"📂 Log file not found: {tcpServerDictLogPath}");
                return;
            }

            foreach (var tcp in ExtractServerConnectionsFromLog(tcpServerDictLogPath))
            {
                if (tcp.Port > 0)
                {
                    // Thiết lập biến check trong DictionaryPublic
                    if (DictionaryPublic.dicti.CheckKey("tcp", serverIp))
                    {
                        DictionaryPublic.dicti.UpdateValue(serverIp, "check", tcp.check);
                        Console.WriteLine($"🔄 Updated check={tcp.check} for server IP={serverIp} Port={tcp.Port}");

                        // Cập nhật giá trị check vào StringCustom theo yêu cầu memory
                        StringCustom.Check = tcp.check;
                        Console.WriteLine($"🔄 Synchronized check={tcp.check} to StringCustom");
                    }
                    else
                    {
                        DictionaryPublic.dicti.AddKeyValue(tcp.check, "tcp", serverIp, "TCP_Server", tcp.Port, serverIp);
                        Console.WriteLine($"➕ Added new check={tcp.check} for server IP={serverIp} Port={tcp.Port}");

                        // Cập nhật giá trị check vào StringCustom theo yêu cầu memory
                        StringCustom.Check = tcp.check;
                        Console.WriteLine($"🔄 Synchronized check={tcp.check} to StringCustom");
                    }

                    _tcpServerManager.Configure(new List<int> { tcp.Port });
                    _tcpServerManager.Start();
                    TcpServerController._isServerRunning = true;
                    Console.WriteLine($"✅ TCP server started on port: {tcp.Port} with check={tcp.check}");
                }
            }
        }

        public void CloseAllSerialPorts()
        {
            Console.WriteLine("🔄 Closing all serial ports...");
            foreach (var port in _serialPortManager.GetAvailablePorts())
            {
                _serialPortManager.Close(port);
                Console.WriteLine($"⏸ Closed serial port: {port}");
            }
        }

        public void DisconnectAllClients()
        {
            Console.WriteLine("🔄 Disconnecting all TCP clients...");
            _tcpIpManager.DisconnectAll();
            Console.WriteLine("✅ All TCP clients have been disconnected.");
        }

        private static List<Serial_Infor> ExtractSerialPortsFromLog(string filePath)
        {
            var serialPorts = new List<Serial_Infor>();
            if (!File.Exists(filePath)) return serialPorts;

            try
            {
                var lines = File.ReadAllLines(filePath);
                Serial_Infor? currentInfo = null;

                foreach (var line in lines)
                {
                    if (line.StartsWith("Key:"))
                    {
                        if (currentInfo != null) serialPorts.Add(currentInfo);
                        currentInfo = new Serial_Infor();
                        continue;
                    }

                    if (currentInfo != null)
                    {
                        if (line.StartsWith("  NameDevice:"))
                            currentInfo.NameDevice = line.Replace("  NameDevice:", "").Trim();
                        else if (line.StartsWith("  COM_Port:"))
                            currentInfo.COM_Port = line.Replace("  COM_Port:", "").Trim();
                        else if (line.StartsWith("  baudRate:"))
                            currentInfo.baudRate = int.Parse(line.Replace("  baudRate:", "").Trim());
                        else if (line.StartsWith("  parity:"))
                            currentInfo.parity = Enum.Parse<Parity>(line.Replace("  parity:", "").Trim(), true);
                        else if (line.StartsWith("  dataBits:"))
                            currentInfo.dataBits = int.Parse(line.Replace("  dataBits:", "").Trim());
                        else if (line.StartsWith("  stopBits:"))
                            currentInfo.stopBits = Enum.Parse<StopBits>(line.Replace("  stopBits:", "").Trim(), true);
                        else if (line.StartsWith("  check:"))
                        {
                            // Đọc giá trị check từ log và gán đúng giá trị boolean
                            string checkValue = line.Replace("  check:", "").Trim().ToLower();
                            currentInfo.check = checkValue == "true"; // Sửa chỗ này để phản ánh đúng giá trị
                        }
                    }

                    if (line.StartsWith("==========") && currentInfo != null)
                    {
                        serialPorts.Add(currentInfo);
                        currentInfo = null;
                    }
                }

                if (currentInfo != null)
                {
                    serialPorts.Add(currentInfo);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Error reading serial log: {ex.Message}");
            }

            return serialPorts;
        }

        private static List<TCP_Infor> ExtractTcpConnectionsFromLog(string filePath)
        {
            var tcpConnections = new List<TCP_Infor>();
            if (!File.Exists(filePath)) return tcpConnections;

            TCP_Infor tcp = null;
            foreach (var line in File.ReadAllLines(filePath))
            {
                if (line.StartsWith("========== TCP Connection Info =========="))
                {
                    tcp = new TCP_Infor();
                    continue;
                }

                if (tcp != null)
                {
                    if (line.StartsWith("  IP:"))
                        tcp.IP = line.Replace("  IP:", "").Trim();
                    else if (line.StartsWith("  Port:"))
                        tcp.Port = int.Parse(line.Replace("  Port:", "").Trim());
                    else if (line.StartsWith("  Check:"))
                        tcp.check = string.Equals(line.Replace("  Check:", "").Trim(), "true", StringComparison.OrdinalIgnoreCase);
                    else if (line.StartsWith("==================================="))
                    {
                        tcpConnections.Add(tcp);
                        tcp = null;
                    }
                }
            }

            return tcpConnections;
        }

        private static List<TCP_Infor> ExtractServerConnectionsFromLog(string filePath)
        {
            var tcpConnections = new List<TCP_Infor>();

            if (!File.Exists(filePath)) return tcpConnections;

            TCP_Infor tcp = null;
            foreach (var line in File.ReadAllLines(filePath))
            {
                if (line.StartsWith("========== TCP Server Dictionary =========="))
                {
                    tcp = new TCP_Infor();
                    continue;
                }

                if (tcp != null)
                {
                    if (line.StartsWith("Port:"))
                    {
                        try
                        {
                            tcp.Port = int.Parse(line.Replace("Port:", "").Trim());
                        }
                        catch (Exception ex)
                        {
                            Console.WriteLine($"⚠ Error reading TCP port from log: {ex.Message}");
                        }
                    }
                    else if (line.StartsWith("Check:"))
                    {
                        string checkValue = line.Replace("Check:", "").Trim();
                        tcp.check = string.Equals(checkValue, "true", StringComparison.OrdinalIgnoreCase);
                        Console.WriteLine($"📊 Read check value={tcp.check} for port {tcp.Port}");
                    }
                    else if (line.StartsWith("==================================="))
                    {
                        if (tcp.Port > 0) // Chỉ thêm vào danh sách nếu đã có thông tin Port
                        {
                            tcpConnections.Add(tcp);
                        }
                        tcp = null;
                    }
                }
            }

            // Thêm tcp cuối cùng nếu có
            if (tcp != null && tcp.Port > 0)
            {
                tcpConnections.Add(tcp);
            }

            return tcpConnections;
        }

    }
}
