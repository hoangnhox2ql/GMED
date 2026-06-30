using WebTichHop.Ultils;
using System.IO.Ports;
using WebTichHop.Controllers;


namespace WebTichHop.Services
{
    public class DeviceList
    {
        string TAG = "DeviceList: ";
        //Khai báo các biến sử dụng
        private SerialPortManager _serialPortManager;
        public DeviceList(SerialPortManager serialPortManager)
        {
            _serialPortManager = serialPortManager;
        }

        //khai báo logger để log dữ liệu
        Custom_Logger loggerDeviceList = new Custom_Logger();

        //cập nhật danh sách thiết bị sử dụng tcp
        public bool ListDeviceByIP(string IP, string devicename, bool check)
        {
            IP = IP?.Trim().ToLowerInvariant(); // Normalize IP
            loggerDeviceList.LogSystem("info", TAG + $"Attempting to update/add TCP device {IP}|{devicename} with check={check}");

            if (DictionaryPublic.dicti.CheckKey("tcp", IP))
            {
                loggerDeviceList.LogSystem("info", TAG + $"Device {IP} found, updating check to {check}");
                var ok = DictionaryPublic.dicti.UpdateCheck("tcp", IP, check);
                if (!ok)
                {
                    loggerDeviceList.LogSystem("error", TAG + $"Failed to update check for {IP}");
                }
                // Avoid removing the device unless necessary
                DictionaryLogger _diction_logger = new DictionaryLogger();
                _diction_logger.RemoveDeviceByDeviceName(devicename);
                loggerDeviceList.LogSystem("info", TAG +
                    $"Update only check for TCP {IP} -> {check}: {(ok ? "OK" : "FAILED")}");
                return ok;
            }

            loggerDeviceList.LogSystem("info", TAG + $"Device {IP} not found, adding new device");
            var added = DictionaryPublic.dicti.AddKeyValue(
                check,
                "tcp",
                IP,
                devicename,
                0,
                IP
            );

            loggerDeviceList.LogSystem("info", TAG +
                (added
                    ? $"Added new TCP device {IP}|{devicename} with check={check}"
                    : $"Failed to add TCP device {IP}|{devicename}")
            );
            return added;
        }
        //cập nhật danh sách thiết bị sử dụng serial
        public bool ListDevceByCOM(string portName, int baudRate, Parity parity = Parity.None, int dataBits = 8, StopBits stopBits = StopBits.One, string NameDevice = "DefaultDevice", bool check = false)
        {
            return _serialPortManager.Configure(portName, baudRate, parity, dataBits, stopBits, NameDevice, check);
        }
    }
}
