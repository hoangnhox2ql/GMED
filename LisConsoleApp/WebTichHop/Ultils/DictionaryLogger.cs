using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using Tcp_Server_Api.Controllers;

namespace WebTichHop.Ultils
{
    public class DictionaryLogger
    {
        private readonly string _logDirectory;
        private readonly string _serialLogFileName;
        private readonly string _tcpClientLogFileName;
        private readonly string _tcpServerLogFileName;
        private readonly string _server_device;

        public DictionaryLogger(string logDirectory = "./logs_device", string serialLogFileName = "SerialDictionary.log", string tcpClientLogFileName = "TcpClientDictionary.log", string tcpServerLogFileName = "TcpServerDictionary.log", string server_device = "ServerDevice.log")
        {
            _logDirectory = logDirectory;
            _serialLogFileName = serialLogFileName;
            _tcpClientLogFileName = tcpClientLogFileName;
            _tcpServerLogFileName = tcpServerLogFileName;
            _server_device = server_device;

            CreateDirectoryIfNotExists(_logDirectory);
            _server_device = server_device;
        }
        private void CreateDirectoryIfNotExists(string directory)
        {
            if (!Directory.Exists(directory))
            {
                Directory.CreateDirectory(directory);
            }
        }
        public void LogSerialDictionary(string portName)
        {
            LogSinglePort(_logDirectory, _serialLogFileName, portName);
        }

        public void LogTcpClientDictionary(TCP_Infor deviceInfo)
        {
            try
            {
                string filePath = Path.Combine(_logDirectory, _tcpClientLogFileName);
                string keyToCheck = $"{deviceInfo.IP}:{deviceInfo.Port}";

                // 🔹 Kiểm tra nếu IP có trong dictionary
                if (!Dictionary_custorm.TCPDictionary.TryGetValue(deviceInfo.IP, out var tcpInfo))
                {
                    Console.WriteLine($"IP {deviceInfo.IP} not found in dictionary.");
                    return;
                }

                // ✅ Lấy giá trị check và NameDevice từ dictionary
                bool checkFlag = tcpInfo.check;
                string deviceName = tcpInfo.NameDevice;

                // 🔹 Kiểm tra nếu file log đã tồn tại và key đã được ghi
                if (File.Exists(filePath))
                {
                    var fileContent = File.ReadAllLines(filePath);
                    if (fileContent.Any(line => line.Contains($"Key: {keyToCheck}")))
                    {
                        Console.WriteLine($"Key {keyToCheck} đã tồn tại, không ghi thêm log.");
                        return;
                    }
                }

                // 🔹 Chuẩn bị nội dung log
                var logContent = new StringBuilder();
                logContent.AppendLine($"Log Timestamp: {DateTime.Now}");
                logContent.AppendLine($"========== TCP Connection Info ==========");
                logContent.AppendLine($"Key: {keyToCheck}");
                logContent.AppendLine($"  NameDevice: {deviceName}");  // ✅ Ghi giá trị NameDevice từ dictionary
                logContent.AppendLine($"  Port: {deviceInfo.Port}");
                logContent.AppendLine($"  IP: {deviceInfo.IP}");
                logContent.AppendLine($"  Check: {checkFlag}");  // ✅ Ghi giá trị check từ dictionary
                logContent.AppendLine($"===================================");

                // 📌 Ghi log vào file
                WriteToLog(filePath, logContent.ToString());

                Console.WriteLine($"Successfully logged TCP connection {keyToCheck}.");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error logging TCP connection {deviceInfo.IP}:{deviceInfo.Port} - {ex.Message}");
            }
        }


        private void LogSinglePort(string directory, string logFileName, string portName)
        {
            try
            {
                string filePath = Path.Combine(directory, logFileName);
                string logTime = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss");

                // Kiểm tra xem cổng có tồn tại trong dictionary không
                if (!Dictionary_custorm.ComDictionary.TryGetValue(portName, out var portInfo))
                {
                    Console.WriteLine($"Port {portName} not found in dictionary.");
                    return;
                }

                bool checkFlag = portInfo.check; // Lấy giá trị check từ dictionary
                string deviceName = portInfo.GetType().GetProperty("NameDevice")?.GetValue(portInfo)?.ToString();

                // Nếu file tồn tại, kiểm tra điều kiện để xóa trước khi ghi log mới
                if (File.Exists(filePath))
                {
                    RemoveSinglePortLog(deviceName);
                }

                // Chuẩn bị nội dung log
                var logEntry = new StringBuilder();
                logEntry.AppendLine($"Log Timestamp: {logTime}");
                logEntry.AppendLine($"========== SerialPortInfo Dictionary ==========");
                logEntry.AppendLine($"Key: {portName}");
                foreach (var prop in portInfo.GetType().GetProperties())
                {
                    logEntry.AppendLine($"  {prop.Name}: {prop.GetValue(portInfo)}");
                }
                logEntry.AppendLine("===================================");

                // Ghi nội dung log vào file
                WriteToLog(filePath, logEntry.ToString());

                Console.WriteLine($"Successfully logged port {portName}.");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error logging details for port {portName}: {ex.Message}");
            }
        }

        public void WriteToLog(string filePath, string content)
        {
            using (StreamWriter writer = new StreamWriter(filePath, append: true))
            {
                writer.Write(content);
            }
        }
        public bool RemoveTcpClientLogByDeviceName(string deviceName)
        {
            try
            {
                string filePath = Path.Combine(_logDirectory, _tcpClientLogFileName);
                Console.WriteLine($"📂 Đường dẫn file log: {filePath}");

                if (!File.Exists(filePath))
                {
                    Console.WriteLine($"📂 File log không tồn tại: {filePath}");
                    return false;
                }

                // Đọc nội dung file
                var lines = File.ReadAllLines(filePath).ToList();
                Console.WriteLine($"📜 Nội dung file trước khi xóa:\n{string.Join("\n", lines)}");

                var newLines = new List<string>();
                bool isDeleting = false;
                bool found = false;

                for (int i = 0; i < lines.Count; i++)
                {
                    var line = lines[i];
                    // Kiểm tra khớp chính xác NameDevice
                    if (line.Trim() == $"NameDevice: {deviceName}")
                    {
                        isDeleting = true;
                        found = true;
                        Console.WriteLine($"🗑 Đang xóa log TCP Client cho thiết bị: {deviceName}");
                        continue;
                    }

                    // Kết thúc khối log khi gặp dòng phân tách
                    if (isDeleting && line.Contains("==================================="))
                    {
                        isDeleting = false;
                        continue;
                    }

                    // Giữ lại các dòng không thuộc khối cần xóa
                    if (!isDeleting)
                    {
                        newLines.Add(line);
                    }
                }

                if (!found)
                {
                    Console.WriteLine($"⚠ Không tìm thấy log cho thiết bị {deviceName}");
                    return false;
                }

                // Ghi lại file
                File.WriteAllLines(filePath, newLines);
                Console.WriteLine($"📜 Nội dung file sau khi xóa:\n{string.Join("\n", newLines)}");

                RemoveEmptyLogBlocks(filePath); // Gọi hàm để xóa các khối log trống
                // Tạm thời bỏ gọi RemoveEmptyLogBlocks để tránh xóa nhầm
                // RemoveEmptyLogBlocks(filePath);
                Console.WriteLine($"✅ Đã xóa thành công log của thiết bị: {deviceName}");
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Lỗi khi xóa log TCP Client của {deviceName} - {ex.Message}");
                return false;
            }
        }


        public bool RemoveSinglePortLog(string deviceName)
        {
            try
            {
                string filePath = Path.Combine(_logDirectory, _serialLogFileName);
                Console.WriteLine($"📂 Đường dẫn file log: {filePath}");

                if (!File.Exists(filePath))
                {
                    Console.WriteLine($"📂 File log không tồn tại: {filePath}");
                    return false;
                }

                // Đọc nội dung file
                var allLines = File.ReadAllLines(filePath).ToList();
                Console.WriteLine($"📜 Nội dung file trước khi xóa:\n{string.Join("\n", allLines)}");

                var updatedLines = new List<string>();
                bool isDeleting = false;
                bool found = false;

                for (int i = 0; i < allLines.Count; i++)
                {
                    var line = allLines[i];
                    // Kiểm tra khớp chính xác NameDevice
                    if (line.Trim() == $"NameDevice: {deviceName}")
                    {
                        isDeleting = true;
                        found = true;
                        Console.WriteLine($"🗑 Đang xóa log Serial cho thiết bị: {deviceName}");
                        continue;
                    }

                    // Kết thúc khối log khi gặp dòng phân tách hoặc Log Timestamp mới
                    if (isDeleting && (line.Contains("===================================") || line.StartsWith("Log Timestamp:")))
                    {
                        isDeleting = false;
                        if (line.Contains("==================================="))
                            continue; // Bỏ dòng phân tách
                    }

                    // Giữ lại các dòng không thuộc khối cần xóa
                    if (!isDeleting)
                    {
                        updatedLines.Add(line);
                    }
                }

                if (!found)
                {
                    Console.WriteLine($"⚠ Không tìm thấy log cho thiết bị {deviceName}");
                    return false;
                }

                // Ghi lại file
                File.WriteAllLines(filePath, updatedLines);
                Console.WriteLine($"📜 Nội dung file sau khi xóa:\n{string.Join("\n", updatedLines)}");

                // Tạm thời bỏ gọi RemoveEmptyLogBlocks để tránh xóa nhầm
                RemoveEmptyLogBlocks(filePath);
                Console.WriteLine($"✅ Đã xóa thành công log của thiết bị: {deviceName}");
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Lỗi khi xóa log Serial của {deviceName} - {ex.Message}");
                return false;
            }
        }
        public static void RemoveEmptyLogBlocks(string logFilePath)
        {
            try
            {
                if (!File.Exists(logFilePath))
                {
                    Console.WriteLine($"Log file not found: {logFilePath}");
                    return;
                }

                var allLines = File.ReadAllLines(logFilePath);
                var cleanedLines = new List<string>();

                bool isBlockEmpty = true;
                var currentBlock = new List<string>();

                foreach (var line in allLines)
                {
                    if (line.StartsWith("Log Timestamp:"))
                    {
                        if (!isBlockEmpty && currentBlock.Count > 0)
                        {
                            cleanedLines.AddRange(currentBlock);
                        }

                        // Bắt đầu khối mới
                        currentBlock.Clear();
                        isBlockEmpty = true;
                    }

                    currentBlock.Add(line);

                    if (!string.IsNullOrWhiteSpace(line) &&
                        !line.StartsWith("Log Timestamp:") &&
                        !line.StartsWith("==========") &&
                        !line.StartsWith("Key:") &&
                        !line.StartsWith("NameDevice:"))
                    {
                        isBlockEmpty = false;
                    }
                }

                // Thêm khối cuối nếu có dữ liệu
                if (!isBlockEmpty && currentBlock.Count > 0)
                {
                    cleanedLines.AddRange(currentBlock);
                }

                // Ghi lại file
                File.WriteAllLines(logFilePath, cleanedLines);
                Console.WriteLine("Empty log blocks have been removed successfully.");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error removing empty log blocks: {ex.Message}");
            }
        }
        public void ClearTcpServerLog()
        {
            try
            {
                string filePath = Path.Combine(_logDirectory, "TcpServerDictionary.log");

                if (File.Exists(filePath))
                {
                    File.WriteAllText(filePath, ""); // Xóa toàn bộ nội dung file
                    Console.WriteLine($"✅ Đã xóa toàn bộ log của TCP Server.");
                }
                else
                {
                    Console.WriteLine($"📂 Không tìm thấy file log: {filePath}");
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Lỗi khi xóa log TCP Server - {ex.Message}");
            }
        }

        public void SaveDeviceInfoToFile(string IP,string DeviceName, bool check)
        {
            SaveDeviceInfoToFile(_logDirectory, IP, DeviceName,check);
        }
        private void SaveDeviceInfoToFile(string logDirectory, string IP, string DeviceName, bool check)
        {
            try
            {
                // Đường dẫn file server_device trong thư mục log
                string filePath = Path.Combine(logDirectory, _server_device);

                // Đọc nội dung hiện tại của file nếu tồn tại
                var existingEntries = new HashSet<string>();
                if (File.Exists(filePath))
                {
                    var lines = File.ReadAllLines(filePath);
                    foreach (var line in lines)
                    {
                        existingEntries.Add(line.Trim());
                    }
                }

                // Chuẩn bị danh sách thiết bị mới cần thêm
                var newEntries = new List<string>();
                string entry = $"{IP}:{DeviceName}:{check}";
                if (!existingEntries.Contains(entry)) // Chỉ thêm nếu chưa tồn tại
                {
                    newEntries.Add(entry);
                }

                // Ghi các thiết bị mới vào file
                if (newEntries.Count > 0)
                {
                    File.AppendAllLines(filePath, newEntries);
                    Console.WriteLine($"Added {newEntries.Count} new devices to server_device file.");
                }
                else
                {
                    Console.WriteLine("No new devices to add to server_device file.");
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving device info to file: {ex.Message}");
            }
        }
        public void RemoveDeviceByDeviceName(string deviceName)
        {
            RemoveDeviceByDeviceName(_logDirectory, deviceName);
            Dictionary_custorm.RemoveKeyByDevice(deviceName);
        }

        private void RemoveDeviceByDeviceName(string logDirectory, string deviceName)
        {
            try
            {
                // Đường dẫn file server_device trong thư mục log
                string filePath = Path.Combine(logDirectory, _server_device);
                Console.WriteLine($"📂 Đường dẫn file log: {filePath}");

                // Kiểm tra nếu file không tồn tại
                if (!File.Exists(filePath))
                {
                    Console.WriteLine($"📂 File server_device không tồn tại: {filePath}");
                    return;
                }

                // Đọc tất cả các dòng từ file
                var allLines = File.ReadAllLines(filePath).ToList();
                Console.WriteLine($"📜 Nội dung file trước khi xóa:\n{string.Join("\n", allLines)}");

                var updatedLines = new List<string>();
                bool found = false;

                // Duyệt qua từng dòng và chỉ giữ lại dòng không chứa deviceName chính xác
                foreach (var line in allLines)
                {
                    // Phân tích dòng với định dạng IP:DeviceName:Check
                    string[] parts = line.Split(':', StringSplitOptions.RemoveEmptyEntries);

                    // Kiểm tra nếu có đủ phần và deviceName khớp chính xác
                    if (parts.Length >= 2 && parts[1].Trim() == deviceName.Trim())
                    {
                        Console.WriteLine($"🗑 Đang xóa thiết bị {deviceName} khỏi server_device file.");
                        found = true;
                    }
                    else
                    {
                        updatedLines.Add(line);
                    }
                }

                // Nếu không tìm thấy, thông báo và thoát
                if (!found)
                {
                    Console.WriteLine($"⚠ Thiết bị {deviceName} không tồn tại trong danh sách.");
                    return;
                }

                // Ghi lại file với danh sách đã cập nhật
                File.WriteAllLines(filePath, updatedLines);
                Console.WriteLine($"📜 Nội dung file sau khi xóa:\n{string.Join("\n", updatedLines)}");

                Console.WriteLine($"✅ Đã xóa thiết bị {deviceName} khỏi server_device file.");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Lỗi khi xóa thiết bị khỏi file: {ex.Message}");
            }
        }
        public void UpdateCheckStatus_Serial(string deviceName, bool newCheckValue)
        {
            try
            {
                string filePath = Path.Combine(_logDirectory, _serialLogFileName);
                if (!File.Exists(filePath))
                {
                    Console.WriteLine("📂 File log không tồn tại.");
                    return;
                }

                var allLines = File.ReadAllLines(filePath);
                var updatedLines = new List<string>();

                bool isUpdating = false;
                foreach (var line in allLines)
                {
                    if (line.Trim().StartsWith("NameDevice:") && line.Contains(deviceName))
                    {
                        isUpdating = true;
                    }

                    if (isUpdating && line.Trim().StartsWith("check:"))
                    {
                        updatedLines.Add($"  check: {newCheckValue}");
                        isUpdating = false;
                        continue; // Bỏ qua dòng cũ
                    }

                    updatedLines.Add(line);
                }

                File.WriteAllLines(filePath, updatedLines);
                Console.WriteLine($"✅ Đã cập nhật giá trị check cho thiết bị {deviceName} thành {newCheckValue}.");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Lỗi khi cập nhật check trong log: {ex.Message}");
            }
        }
        public void UpdateCheckStatus_TcpClient(string deviceName, bool newCheckValue)
        {
            try
            {
                string filePath = Path.Combine(_logDirectory, _tcpClientLogFileName);
                if (!File.Exists(filePath))
                {
                    Console.WriteLine("📂 File log không tồn tại.");
                    return;
                }

                var allLines = File.ReadAllLines(filePath);
                var updatedLines = new List<string>();

                bool isUpdating = false;
                foreach (var line in allLines)
                {
                    if (line.Trim().StartsWith("NameDevice:") && line.Contains(deviceName))
                    {
                        isUpdating = true;
                    }

                    if (isUpdating && line.Trim().StartsWith("Check:"))
                    {
                        updatedLines.Add($"  Check: {newCheckValue}");
                        isUpdating = false;
                        continue; // Bỏ qua dòng cũ
                    }

                    updatedLines.Add(line);
                }

                File.WriteAllLines(filePath, updatedLines);
                Console.WriteLine($"✅ Đã cập nhật giá trị check cho thiết bị {deviceName} trong TcpClient thành {newCheckValue}.");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Lỗi khi cập nhật check trong log TcpClient: {ex.Message}");
            }
        }
        public void UpdateCheckStatus_ServerDevice(string deviceName, bool newCheckValue)
        {
            try
            {
                string filePath = Path.Combine(_logDirectory, _server_device);
                if (!File.Exists(filePath))
                {
                    Console.WriteLine("📂 File log không tồn tại.");
                    return;
                }

                var allLines = File.ReadAllLines(filePath);
                var updatedLines = new List<string>();

                foreach (var line in allLines)
                {
                    if (line.Contains($":{deviceName}:")) // Xử lý log Server Device
                    {
                        var parts = line.Split(':');
                        if (parts.Length == 3)
                        {
                            updatedLines.Add($"{parts[0]}:{parts[1]}:{newCheckValue}");
                        }
                        else
                        {
                            updatedLines.Add(line);
                        }
                        continue;
                    }

                    updatedLines.Add(line);
                }

                File.WriteAllLines(filePath, updatedLines);
                Console.WriteLine($"✅ Đã cập nhật giá trị check cho thiết bị {deviceName} trong ServerDevice thành {newCheckValue}.");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"❌ Lỗi khi cập nhật check trong log ServerDevice: {ex.Message}");
            }
        }
    }
}
