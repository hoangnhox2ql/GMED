using System;
using System.Collections.Generic;
using System.Data;
using System.IO.Ports;
using System.Runtime.CompilerServices;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Components.Forms;
using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.Extensions.Logging;
using WebTichHop.Ultils;
using static System.Runtime.InteropServices.JavaScript.JSType;
using System.Collections.Concurrent;
using System.Text;



namespace WebTichHop.Services
{
    public class SerialPortManager : IDisposable
    {
        public static SerialPortManager Instance { get; private set; }
        string TAG = "Serial:";
        private readonly Dictionary<string, SerialPort> _serialPorts = new();
        private readonly Dictionary<string, CancellationTokenSource> _cancellationTokens = new();
        private readonly Dictionary<string, string> _latestData = new(); // Store latest data per port
        private readonly ILogger<SerialPortManager> _logger;
        private readonly DictionaryLogger _dictionaryLogger;
        public bool Check;
        private readonly ConcurrentDictionary<string, object> _portLocks = new();
        private readonly ConcurrentDictionary<string, bool> _suspendReads = new();
        public SerialPortManager()
        {
            _dictionaryLogger = new DictionaryLogger(); // Initialize DictionaryLogger
            Instance = this;
        }

        public event EventHandler<string> DataReceived;

        //khai báo logger để log dữ liệu
        Custom_Logger loggerSerial = new Custom_Logger();

        //KHAI BÁO PrCesData ĐỂ ĐÁNH DẤU TIMER, TIMER ĐÁNH DẤU THỜI ĐIỂM KHI DỮ LIỆU TRUYỀN XONG THÌ TIẾN HÀNH DECODE DỮ LIỆU
        StringCustom PrCesData = new StringCustom();

        public bool Configure(string portName, int baudRate, Parity parity = Parity.None, int dataBits = 8, StopBits stopBits = StopBits.One, string NameDevice = "DefaultDevice",bool check=false)
        {
            try
            {
                Check = check;
                if (_serialPorts.ContainsKey(portName))
                {
                    loggerSerial.LogSystem(Content: TAG + $"Port {portName} is already configured. Reconfiguring...", Type: "info");
                    Dictionary_custorm.RemoveKey(portName);

                }

                var serialPort = new SerialPort(portName, baudRate, parity, dataBits, stopBits)
                {
                    ReadTimeout = 500,
                    WriteTimeout = 500
                };
                _serialPorts[portName] = serialPort;
                //thêm thiết bị vào danh sách quản lý
                DictionaryPublic.dicti.AddKeyValue(check,"serial", portName, NameDevice, 0, "", portName, baudRate, parity, dataBits, stopBits);
                loggerSerial.LogSystem(Content: TAG + $"Port {portName} is configured, the device name corresponding to COM is {NameDevice} ", Type: "info");
                return true;
            }
            catch (Exception ex)
            {
                loggerSerial.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return false;
            }
            
        }
        public bool IsPortConfigured(string portName)
        {
            return DictionaryPublic.dicti.CheckKey("serial", portName);
        }

        public bool IsPortOpen(string portName)
        {
            return _serialPorts.TryGetValue(portName, out var serialPort) && serialPort.IsOpen;
        }


        public async Task<bool> Open(string portName)
        {
            if (_serialPorts.TryGetValue(portName, out var serialPort))
            {
                if (serialPort.IsOpen)
                {
                    Console.WriteLine($"Port {portName} is already open. Skipping.");
                    return true;
                }

                try
                {
                    Console.WriteLine($"Attempting to open Serial Port: {portName}");

                    // Validate port availability
                    if (!SerialPort.GetPortNames().Contains(portName))
                    {
                        Console.WriteLine($"Port {portName} is not available. Skipping.");
                        return false;
                    }

                    // Attempt to open the port
                    var openTask = Task.Run(() => serialPort.Open());
                    if (await Task.WhenAny(openTask, Task.Delay(10000)) == openTask)
                    {
                        Console.WriteLine($"Successfully connected to Serial Port: {portName}");
                        Console.WriteLine(Check);
                        var cts = new CancellationTokenSource();
                        _cancellationTokens[portName] = cts;
                        _ = ListenForData(portName, cts.Token);
                        _portLocks.TryAdd(portName, new object());
                        _suspendReads[portName] = false;
                        return true;
                    }
                    else
                    {
                        Console.WriteLine($"Timeout: Could not open port {portName} within 10 seconds.");
                        return false;
                    }
                }
                catch (UnauthorizedAccessException ex)
                {
                    Console.WriteLine($"Access denied to port {portName}: {ex.Message}");
                }
                catch (IOException ex)
                {
                    Console.WriteLine($"I/O error while opening port {portName}: {ex.Message}");
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"Error opening port {portName}: {ex.Message}");
                }
            }
            return false;
        }

        //! Các hoạt động trong hiện được chuyển từ log file sang console, cần chuyển lại sau khi hoàn thiện
        private async Task ListenForData(string portName, CancellationToken token)
        {
            if (!_serialPorts.TryGetValue(portName, out var serialPort))
                return;

            while (!token.IsCancellationRequested && serialPort.IsOpen)
            {
                try
                {
                    if (_suspendReads.TryGetValue(portName, out var suspend) && suspend)
                    {
                        await Task.Delay(10, token);
                        continue;
                    }
                    // 1) Đọc toàn bộ dữ liệu hiện có
                    string raw = serialPort.ReadExisting();
                    if (string.IsNullOrEmpty(raw))
                    {
                        await Task.Delay(100, token);
                        continue;
                    }

                    // 2) Xử lý inbound chung (timer, log, temp, mark inbound)
                    //    Moved to ASTM InboundCommon to avoid duplication
                    
                    // 3) Lấy deviceName từ DictionaryPublic
                    var deviceName = DictionaryPublic.dicti
                                        .ReturnValue(portName, "namedevice")
                                        ?.ToString() ?? portName;

                    WebTichHop.Ultils.DecodeLib.ASTM.InboundCommon.HandleInbound(
                        deviceName,
                        WebTichHop.Ultils.ChannelType.Serial,
                        portName,
                        raw,
                        TAG
                    );

                    //// 7) Nếu bạn muốn in ra console phần đã escape control-chars:
                    //bool checkValue = (bool)(DictionaryPublic.dicti
                    //                            .ReturnValue(portName, "check") ?? false);
                    //var display = PrCesData.FilterData(raw, checkValue);
                    //Console.WriteLine($"{TAG}Decoded from {deviceName}: {display}");

                    // 8) Gửi ACK trở lại thiết bị (ASTM module)
                    await WebTichHop.Ultils.DecodeLib.ASTM.AstmAck.SendAckSerial(portName, deviceName, TAG);
                }
                catch (TimeoutException)
                {
                    // ignore read timeout
                }
                catch (Exception ex)
                {
                    loggerSerial.LogSystem(
                        "error",
                        $"{TAG}Error in ListenForData on {portName}: {ex.Message}"
                    );
                }
            }

            // Khi vòng lặp kết thúc
            loggerSerial.LogSystem(
                "info",
                $"{TAG}Stopped listening for data on {portName}"
            );
        }

        public async Task WriteByte(string portName, string hexMessage)
        {
            if (_serialPorts.TryGetValue(portName, out var serialPort) && serialPort.IsOpen)
            {
                try
                {
                    // Chuyển đổi chuỗi hex sang mảng byte
                    byte[] bytesToSend = new byte[] { Convert.ToByte(hexMessage, 16) };

                    // Gửi dữ liệu
                    await Task.Run(() => serialPort.Write(bytesToSend, 0, bytesToSend.Length));

                    loggerSerial.LogSystem(Type: "info", Content: TAG + $"Sent to {portName}: {BitConverter.ToString(bytesToSend)}");
                }
                catch (Exception ex)
                {
                    loggerSerial.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                }
            }
        }
        public async Task Write(string portName, string message)
        {
            if (_serialPorts.TryGetValue(portName, out var serialPort) && serialPort.IsOpen)
            {
                try
                {
                    await Task.Run(() => serialPort.Write(message));
                    loggerSerial.LogSystem(Type: "info", Content: TAG + $"Sent to {portName}: {message}");
                }
                catch (Exception ex)
                {
                    loggerSerial.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                }
            }
        }

        // Handshake-aware ASTM sender over Serial
        public async Task<bool> SendAstmWithHandshakeAsync(string portName, string payload, int ackTimeoutMs = 2000)
        {
            if (!_serialPorts.TryGetValue(portName, out var sp) || !sp.IsOpen)
            {
                loggerSerial.LogSystem("error", TAG + $"Handshake: Port {portName} not open");
                return false;
            }

            if (!_portLocks.TryGetValue(portName, out var lk))
            {
                lk = new object();
                _portLocks[portName] = lk;
            }

            lock (lk)
            {
                try
                {
                    _suspendReads[portName] = true; // pause background reader

                    int oldReadTimeout = sp.ReadTimeout;
                    try
                    {
                        sp.ReadTimeout = Math.Max(200, ackTimeoutMs);

                        // 1) ENQ
                        sp.Write(new byte[] { 0x05 }, 0, 1);
                        loggerSerial.LogSystem("info", TAG + $"Sent ENQ to {portName}");

                        // 2) Wait for ACK
                        if (!WaitForAck(sp, ackTimeoutMs))
                        {
                            loggerSerial.LogSystem("error", TAG + $"No ACK after ENQ on {portName}");
                            return false;
                        }

                        // 3) Send frames one by one, waiting ACK after each
                        byte[] bytes = Encoding.ASCII.GetBytes(payload);
                        int i = 0;
                        bool eotSeen = false;
                        while (i < bytes.Length)
                        {
                            // EOT -> send and finish
                            if (bytes[i] == 0x04)
                            {
                                sp.Write(bytes, i, 1);
                                loggerSerial.LogSystem("info", TAG + $"Sent EOT to {portName}");
                                i += 1;
                                eotSeen = true;
                                break;
                            }

                            // Find STX..ETX frame
                            if (bytes[i] != 0x02)
                            {
                                i++;
                                continue;
                            }
                            int start = i;
                            int etx = Array.IndexOf(bytes, (byte)0x03, start + 1);
                            if (etx < 0)
                            {
                                // Fallback: send remainder
                                int len = bytes.Length - start;
                                sp.Write(bytes, start, len);
                                loggerSerial.LogSystem("warn", TAG + $"Sent trailing data without ETX on {portName} (len={len})");
                                break;
                            }

                            int end = etx + 1; // include ETX
                            // include 2 checksum ASCII bytes if present
                            if (end + 2 <= bytes.Length) end += 2;
                            // include trailing CR if present
                            if (end < bytes.Length && bytes[end] == 0x0D) end += 1;

                            int lenFrame = end - start;
                            sp.Write(bytes, start, lenFrame);
                            loggerSerial.LogSystem("info", TAG + $"Sent frame ({lenFrame} bytes) on {portName}");

                            if (!WaitForAck(sp, ackTimeoutMs))
                            {
                                loggerSerial.LogSystem("error", TAG + $"No ACK after frame on {portName}");
                                return false;
                            }

                            i = end;
                        }

                        // Ensure EOT is sent even if not present in payload
                        if (!eotSeen)
                        {
                            sp.Write(new byte[] { 0x04 }, 0, 1);
                            loggerSerial.LogSystem("info", TAG + $"Sent EOT (auto) to {portName}");
                        }

                        return true;
                    }
                    finally
                    {
                        sp.ReadTimeout = oldReadTimeout;
                    }
                }
                catch (Exception ex)
                {
                    loggerSerial.LogSystem("error", TAG + $"Handshake send error on {portName}: {ex.Message}");
                    return false;
                }
                finally
                {
                    _suspendReads[portName] = false; // resume reader
                }
            }
        }

        private bool WaitForAck(SerialPort sp, int timeoutMs)
        {
            var deadline = DateTime.UtcNow.AddMilliseconds(timeoutMs);
            while (DateTime.UtcNow < deadline)
            {
                try
                {
                    int b = sp.ReadByte();
                    if (b == 0x06) return true;    // ACK
                    if (b == 0x15) return false;   // NAK
                    // ignore other bytes
                }
                catch (TimeoutException)
                {
                    // keep waiting until deadline
                }
                catch
                {
                    return false;
                }
            }
            return false;
        }

        public bool Close(string portName)
        {
            try
            {
                if (_serialPorts.TryGetValue(portName, out var serialPort) && serialPort.IsOpen)
                {
                    // Hủy token để dừng lắng nghe dữ liệu
                    if (_cancellationTokens.TryGetValue(portName, out var cts))
                    {
                        cts.Cancel();
                        _cancellationTokens.Remove(portName);
                    }

                    // Đóng cổng serial
                    serialPort.Close();
                    loggerSerial.LogSystem(Type: "info", Content: TAG + $"Connection to {portName} closed.");

                    // Lấy NameDevice từ DictionaryPublic
                    string deviceName = DictionaryPublic.dicti.ReturnValue(portName, "namedevice")?.ToString() ?? portName;
                    loggerSerial.LogSystem("info", TAG + $"Đang xóa log cho thiết bị: {deviceName}");

                    // Xóa log trong SerialDictionary.log
                    try
                    {
                        _dictionaryLogger.RemoveSinglePortLog(deviceName);
                        loggerSerial.LogSystem("info", TAG + $"Xóa log thành công cho thiết bị: {deviceName}");
                    }
                    catch (Exception ex)
                    {
                        loggerSerial.LogSystem("error", TAG + $"Lỗi khi xóa log cho thiết bị {deviceName}: {ex.Message}");
                    }

                    // Xóa thông tin thiết bị khỏi từ điển
                    try
                    {
                        Dictionary_custorm.RemoveKey(portName);
                        loggerSerial.LogSystem("info", TAG + $"Xóa thông tin thiết bị {portName} khỏi từ điển");
                    }
                    catch (Exception ex)
                    {
                        loggerSerial.LogSystem("error", TAG + $"Lỗi khi xóa thông tin thiết bị {portName} khỏi từ điển: {ex.Message}");
                    }

                    return true;
                }
                else
                {
                    loggerSerial.LogSystem("warn", TAG + $"Cổng {portName} không mở hoặc không tồn tại");
                    return false;
                }
            }
            catch (Exception ex)
            {
                loggerSerial.LogSystem("error", TAG + $"Lỗi khi đóng cổng {portName}: {ex.Message}");
                return false;
            }
        }


        public string[] GetAvailablePorts()
        {
            try
            {
                loggerSerial.LogSystem(Type: "info", Content: TAG + $"Return COM port Available!");
                return SerialPort.GetPortNames();
            }
            catch (Exception ex)
            {
                loggerSerial.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return Array.Empty<string>();
            }
        }

        public string GetLatestData(string portName)
        {
            if (_latestData.TryGetValue(portName, out var data))
            {
                loggerSerial.LogSystem(Type: "info", Content: TAG + $"Return data latest on COM port!");
                return data;
            }
            loggerSerial.LogSystem(Type: "info", Content: TAG + $"No data available to Return data latest on COM port!");
            return "No data available for this port.";
        }

        public void Dispose()
        {
            foreach (var cts in _cancellationTokens.Values)
            {
                cts.Cancel();
            }
            foreach (var port in _serialPorts.Values)
            {
                port.Close();
                port.Dispose();
            }
            _serialPorts.Clear();
            _cancellationTokens.Clear();
            _latestData.Clear();
        }
    }
}
