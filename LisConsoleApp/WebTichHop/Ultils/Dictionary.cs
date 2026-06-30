using System.Collections.Generic;
using System.IO.Ports;
using System;
using static System.Runtime.InteropServices.JavaScript.JSType;

namespace WebTichHop.Ultils
{
    public class DictionaryPublic
    {
        public static Dictionary_custorm dicti = new Dictionary_custorm();
    }

    public enum ChannelType
    {
        TcpServer,
        TcpClient,
        Serial
    }

    public class InboundChannel
    {
        public ChannelType Channel { get; set; }
        public string Key { get; set; }
    }

    public class Dictionary_custorm
    {
        private string TAG = "DICTIONARY: ";
        // Tạo một Dictionary với khóa là string và giá trị là string để quản lý máy nào ứng với COM nào
        public static Dictionary<string, Serial_Infor> ComDictionary = new Dictionary<string, Serial_Infor>();
        public static Dictionary<string, TCP_Infor> TCPDictionary = new Dictionary<string, TCP_Infor>();
        //public static Dictionary<string, TCP_Client_Infor> ClientDictionary = new Dictionary<string, TCP_Client_Infor>();

        // Last-seen inbound channel per deviceName
        public static System.Collections.Concurrent.ConcurrentDictionary<string, InboundChannel> InboundByDevice
            = new System.Collections.Concurrent.ConcurrentDictionary<string, InboundChannel>();

        public bool AddKeyValue(
            bool check,
            string protocol_type,
            string key,
            string namedevice = "NoName",
            int port = 23,
            string iP = "127.0.0.1",
            string portCOM = "COMx",
            int BaudRate = 9600,
            Parity Parity = Parity.None,
            int DataBits = 8,
            StopBits StopBits = StopBits.One)
        {
            protocol_type = protocol_type.ToLower();
            if (protocol_type != "serial" && protocol_type != "tcp")
                throw new ArgumentException("Invalid protocol type. Use 'serial' or 'tcp'.");

            // <<< Nếu đã tồn tại, chỉ cập nhật lại check, không thêm mới and return true
            if ((protocol_type == "serial" && ComDictionary.ContainsKey(key)) ||
                (protocol_type == "tcp" && TCPDictionary.ContainsKey(key)))
            {
                // gọi helper UpdateCheck (đã định nghĩa trước đó)
                UpdateCheck(protocol_type, key, check);
                Console.WriteLine($"Key '{key}' already exists. Just updated check -> {check}");
                return true;
            }

            // <<< Phần tiếp theo không thay đổi, chỉ chạy khi key chưa tồn tại
            try
            {
                if (protocol_type == "serial")
                {
                    ComDictionary[key] = new Serial_Infor
                    {
                        NameDevice = namedevice,
                        COM_Port = portCOM,
                        baudRate = BaudRate,
                        parity = Parity,
                        dataBits = DataBits,
                        stopBits = StopBits,
                        check = check
                    };
                }
                else // tcp
                {
                    TCPDictionary[key] = new TCP_Infor
                    {
                        NameDevice = namedevice,
                        Port = port,
                        IP = iP,
                        check = check
                    };
                }

                Console.WriteLine($"Key '{key}' added successfully!");
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error adding key: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Chỉ cập nhật thuộc tính check cho 1 key đã tồn tại (serial hoặc tcp).
        /// </summary>
        public bool UpdateCheck(string protocol_type, string key, bool check)
        {
            protocol_type = protocol_type.ToLower();
            if (protocol_type == "serial" && ComDictionary.TryGetValue(key, out var ser))
            {
                ser.check = check;
                Console.WriteLine($"[Dictionary] Updated check for SERIAL {key} -> {check}");
                return true;
            }
            else if (protocol_type == "tcp" && TCPDictionary.TryGetValue(key, out var tcp))
            {
                tcp.check = check;
                Console.WriteLine($"[Dictionary] Updated check for TCP {key} -> {check}");
                return true;
            }
            return false;
        }

        // Function để xóa key và value
        public static void RemoveKey(string key)
        {
            if (ComDictionary.ContainsKey(key))
            {
                ComDictionary.Remove(key);
                Console.WriteLine($"Key '{key}' đã được xóa thành công!");
            }
            else if (TCPDictionary.ContainsKey(key))
            {
                TCPDictionary.Remove(key);
            }
            else
            {
                Console.WriteLine($"Key '{key}' không tồn tại trong dictionary. Không thể xóa.");
            }
        }

        // Function để cập nhật giá trị của một key
        public void UpdateValue(string key, string field, object newValue)
        {
            if (ComDictionary.ContainsKey(key))
            {
                switch (field.ToLower())
                {
                    case "namedevice":
                        if (newValue is string nameDevice)
                        {
                            ComDictionary[key].NameDevice = nameDevice;
                        }
                        break;
                    case "port":
                        if (newValue is string COMPort)
                        {
                            ComDictionary[key].COM_Port = COMPort;
                        }
                        break;
                    case "baudrate":
                        if (newValue is int baudrate)
                        {
                            ComDictionary[key].baudRate = baudrate;
                        }
                        break;
                    case "parity":
                        if (newValue is Parity Parity)
                        {
                            ComDictionary[key].parity = Parity;
                        }
                        break;
                    case "databits":
                        if (newValue is int DataBits)
                        {
                            ComDictionary[key].dataBits = DataBits;
                        }
                        break;
                    case "stopbits":
                        if (newValue is StopBits StopBits)
                        {
                            ComDictionary[key].stopBits = StopBits;
                        }
                        break;
                    case "check":
                        if (newValue is bool check)
                        {
                            ComDictionary[key].check = check;
                        }
                        break;
                }
            }
            if (TCPDictionary.ContainsKey(key))
            {
                switch (field.ToLower())
                {
                    case "namedevice":
                        if (newValue is string nameDevice)
                        {
                            TCPDictionary[key].NameDevice = nameDevice;
                        }
                        break;
                    case "port":
                        if (newValue is int port)
                        {
                            TCPDictionary[key].Port = port;
                        }
                        break;
                    case "ip":
                        if (newValue is string ip)
                        {
                            TCPDictionary[key].IP = ip;
                        }
                        break;
                    case "check":
                        if (newValue is bool check)
                        {
                            TCPDictionary[key].check = check;
                        }
                        break;
                }
            }
        }

        // ! Sử dụng switch case nếu đã return rồi thì break để thoát khỏi switch case là không cần thiết
        public object ReturnValue(string key, string FiledValueToReturn)
        {
            if (ComDictionary.ContainsKey(key))
            {
                switch (FiledValueToReturn.ToLower())
                {
                    case "namedevice":
                        return ComDictionary[key].NameDevice;
                        break;
                    case "port":
                        return ComDictionary[key].COM_Port;
                        break;
                    case "baudrate":
                        return ComDictionary[key].baudRate;
                        break;
                    case "parity":
                        return ComDictionary[key].parity;
                        break;
                    case "databits":
                        return ComDictionary[key].dataBits;
                        break;
                    case "stopbits":
                        return ComDictionary[key].stopBits;
                        break;
                    case "check":
                        return ComDictionary[key].check;
                        break;
                }
            }
            if (TCPDictionary.ContainsKey(key))
            {
                switch (FiledValueToReturn.ToLower())
                {
                    case "namedevice":
                        return TCPDictionary[key].NameDevice;
                        break;
                    case "port":
                        return TCPDictionary[key].Port;
                        break;
                    case "ip":
                        return TCPDictionary[key].IP;
                        break;
                    case "check":
                        return TCPDictionary[key].check;
                        break;
                }
            }
            return null;
        }

        /// <summary>
        /// Kiểm tra sự tồn tại của một key trong một dictionary dựa trên loại giao thức.
        /// </summary>
        /// <param name="dic">
        /// Loại dictionary cần kiểm tra. Giá trị hợp lệ là "serial" hoặc "tcp".
        /// </param>
        /// <param name="key">
        /// Tên định danh (key) cần kiểm tra.
        /// </param>
        /// <returns>
        /// Trả về `true` nếu key tồn tại trong dictionary tương ứng với loại giao thức.
        /// Trả về `false` nếu key không tồn tại hoặc loại giao thức không hợp lệ.
        /// </returns>
        /// <remarks>
        /// - Nếu `dic` là "serial", hàm kiểm tra sự tồn tại của key trong `ComDictionary`.
        /// - Nếu `dic` là "tcp", hàm kiểm tra sự tồn tại của key trong `TCPDictionary`.
        /// - Phân biệt loại giao thức bằng cách so sánh chuỗi `dic` (case-insensitive).
        /// </remarks>
        /// <example>
        /// <code>
        /// bool exists = CheckKey("serial", "Device1");
        /// Console.WriteLine($"Key exists in serial dictionary: {exists}");
        ///
        /// bool existsTcp = CheckKey("tcp", "Device2");
        /// Console.WriteLine($"Key exists in TCP dictionary: {existsTcp}");
        /// </code>
        /// </example>
        public bool CheckKey(string protocolType, string key)
        {
            protocolType = protocolType.ToLower();
            if (protocolType == "serial")
                return ComDictionary.ContainsKey(key);
            else if (protocolType == "tcp")
                return TCPDictionary.ContainsKey(key);
            return false;
        }

        public static void RemoveKeyByDevice(string deviceName)
        {
            bool found = false;

            // Xóa khỏi Serial Dictionary
            var serialKeysToRemove = ComDictionary
                .Where(kv => string.Equals(kv.Value.NameDevice, deviceName, StringComparison.OrdinalIgnoreCase))
                .Select(kv => kv.Key)
                .ToList();

            foreach (var key in serialKeysToRemove)
            {
                ComDictionary.Remove(key);
                Console.WriteLine($"🗑 Đã xóa thiết bị '{deviceName}' có key '{key}' khỏi Serial Dictionary.");
                found = true;
            }

            // Xóa khỏi TCP Dictionary
            var tcpKeysToRemove = TCPDictionary
                .Where(kv => string.Equals(kv.Value.NameDevice, deviceName, StringComparison.OrdinalIgnoreCase))
                .Select(kv => kv.Key)
                .ToList();

            foreach (var key in tcpKeysToRemove)
            {
                TCPDictionary.Remove(key);
                Console.WriteLine($"🗑 Đã xóa thiết bị '{deviceName}' có key '{key}' khỏi TCP Dictionary.");
                found = true;
            }

            if (!found)
            {
                Console.WriteLine($"❌ Không tìm thấy thiết bị '{deviceName}' trong bất kỳ dictionary nào.");
            }
        }

        public List<string> GetKeysByValue(string field, string value)
        {
            List<string> keys = new List<string>();

            if (field.ToLower() != "namedevice")
            {
                Console.WriteLine($"[Dictionary] Unsupported field: {field}. Only 'namedevice' is supported.");
                return null;
            }

            // Kiểm tra trong ComDictionary
            keys.AddRange(ComDictionary
                .Where(kv => string.Equals(kv.Value.NameDevice, value, StringComparison.OrdinalIgnoreCase))
                .Select(kv => kv.Key));

            // Kiểm tra trong TCPDictionary
            keys.AddRange(TCPDictionary
                .Where(kv => string.Equals(kv.Value.NameDevice, value, StringComparison.OrdinalIgnoreCase))
                .Select(kv => kv.Key));

            return keys.Any() ? keys : null;
        }

        public void SetInbound(string deviceName, InboundChannel channel)
        {
            if (string.IsNullOrWhiteSpace(deviceName) || channel == null) return;
            InboundByDevice[deviceName] = channel;
        }

        public bool TryGetInbound(string deviceName, out InboundChannel channel)
        {
            if (string.IsNullOrWhiteSpace(deviceName))
            {
                channel = null;
                return false;
            }
            return InboundByDevice.TryGetValue(deviceName, out channel);
        }
    }

    //! Bổ sung thêm validate cho các giá trị truyền vào
    //! Ví dùng NameDevice, COM_Port, IP không được để trống
    public class Serial_Infor
    {
        public string NameDevice { get; set; }
        public string COM_Port { get; set; }
        public int baudRate { get; set; }
        public Parity parity { get; set; }
        public int dataBits { get; set; }
        public StopBits stopBits { get; set; }
        public bool check { get; set; }
    }
    public class TCP_Infor
    {
        public string NameDevice { get; set; }
        public int Port { get; set; }
        public string IP { get; set; }
        public bool check { get; set; }
    }
}
