using Microsoft.AspNetCore.Mvc;
using WebTichHop.Services;
using WebTichHop.Ultils;  // Đảm bảo rằng bạn đã thêm thư viện chứa DictionaryLogger
using System.Linq;
using System.Collections.Generic;

namespace WebTichHop.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class LogController : ControllerBase
    {
        private readonly DictionaryLogger _logger;
        private readonly AutoConnectManager _autoConnectManager;
        private readonly DeviceDisconnectService _disconnectService;


        public LogController(AutoConnectManager autoConnectManager, DeviceDisconnectService disconnectService)
        {
            // Tạo mới một instance của DictionaryLogger
            _logger = new DictionaryLogger();
            _autoConnectManager = autoConnectManager;
            _disconnectService = disconnectService;
        }

        [HttpPost("autoconnect/")]
        public IActionResult StartAutoConnect()
        {
            try
            {
                _autoConnectManager.AutoConnectFromLogs();
                return Ok("Auto-connect process completed.");
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Error during auto-connect: {ex.Message}");
            }
        }
        [HttpPost("DisconnectAll/")]
        public IActionResult DisconnectAll()
        {
            try
            {
                _autoConnectManager.CloseAllSerialPorts();
                _autoConnectManager.DisconnectAllClients();
                return Ok("Disconnect-All process completed.");
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Error during disconnnect: {ex.Message}");
            }
        }
        [HttpPost("update-check/tcp")]
        public IActionResult UpdateCheckStatusServerAndTCP([FromBody] NewCheckStatus newCheckStatus)
        {
            try
            {
                _logger.UpdateCheckStatus_TcpClient(newCheckStatus.DeviceName, newCheckStatus.NewCheckValue);
                _logger.UpdateCheckStatus_ServerDevice(newCheckStatus.DeviceName, newCheckStatus.NewCheckValue);
                return Ok($"Updated check status for {newCheckStatus.DeviceName} in TCP logs.");
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Error updating check status: {ex.Message}");
            }
        }

        [HttpPost("update-check/serial")]
        public IActionResult UpdateCheckStatusSerial([FromBody] NewCheckStatus newCheckStatus)
        {
            try
            {
                _logger.UpdateCheckStatus_Serial(newCheckStatus.DeviceName, newCheckStatus.NewCheckValue);
                return Ok($"Updated check status for {newCheckStatus.DeviceName} in Serial logs.");
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Error updating check status: {ex.Message}");
            }
        }
        public class NewCheckStatus
        {
            public string DeviceName { get; set; } = string.Empty;
            public bool NewCheckValue { get; set; }
        }

        // DTO trả về cho danh sách thiết bị đang kết nối (chi tiết)
        public class ConnectedDeviceDto
        {
            public string Protocol { get; set; } = string.Empty; // "Serial" | "TCP"
            public string Key { get; set; } = string.Empty;       // COMx hoặc IP
            public string DeviceName { get; set; } = string.Empty;
            public bool Connected { get; set; }
        }

        // Trả về tất cả thiết bị (gộp Serial + TCP) và trạng thái kết nối hiện tại
        // GET: /api/log/devices
        [HttpGet("devices")]
        public IActionResult GetDevices()
        {
            try
            {
                var statusByDevice = new Dictionary<string, bool>(System.StringComparer.OrdinalIgnoreCase);

                foreach (var kv in Dictionary_custorm.ComDictionary.ToList())
                {
                    var v = kv.Value;
                    var name = v?.NameDevice ?? string.Empty;
                    if (string.IsNullOrWhiteSpace(name)) name = kv.Key ?? "(NoName)";
                    bool isConnected = !(v?.check ?? true); // check=false => connected
                    if (statusByDevice.TryGetValue(name, out var cur))
                        statusByDevice[name] = cur || isConnected;
                    else
                        statusByDevice[name] = isConnected;
                }

                foreach (var kv in Dictionary_custorm.TCPDictionary.ToList())
                {
                    var v = kv.Value;
                    var name = v?.NameDevice ?? string.Empty;
                    if (string.IsNullOrWhiteSpace(name)) name = kv.Key ?? "(NoName)";
                    bool isConnected = !(v?.check ?? true); // check=false => connected
                    if (statusByDevice.TryGetValue(name, out var cur))
                        statusByDevice[name] = cur || isConnected;
                    else
                        statusByDevice[name] = isConnected;
                }

                var rows = statusByDevice
                    .Select(kv => new { DeviceName = kv.Key, Connected = kv.Value })
                    .OrderBy(r => r.DeviceName, System.StringComparer.CurrentCultureIgnoreCase)
                    .ToList();

                return Ok(rows);
            }
            catch (System.Exception ex)
            {
                return StatusCode(500, $"Error retrieving devices: {ex.Message}");
            }
        }

        // Trả về danh sách chi tiết các thiết bị đang kết nối (đã filter check==true)
        // GET: /api/log/connected-devices
        [HttpGet("connected-devices")]
        public IActionResult GetConnectedDevices()
        {
            try
            {
                var rows = new List<ConnectedDeviceDto>();
                var seen = new HashSet<string>(System.StringComparer.OrdinalIgnoreCase);

                // Serial: prefer actual port state, fallback to dictionary check=false
                foreach (var kv in Dictionary_custorm.ComDictionary.ToList())
                {
                    var v = kv.Value;
                    var key = kv.Key ?? string.Empty;
                    bool isOpen = SerialPortManager.Instance?.IsPortOpen(key) ?? false;
                    if (isOpen || (v != null && !v.check))
                    {
                        var entryKey = $"Serial|{key}";
                        if (seen.Add(entryKey))
                        {
                            rows.Add(new ConnectedDeviceDto
                            {
                                Protocol = "Serial",
                                Key = key,
                                DeviceName = string.IsNullOrWhiteSpace(v?.NameDevice) ? key : v!.NameDevice,
                                Connected = true
                            });
                        }
                    }
                }

                // TCP (Client): enumerate active ClientManager connections (keys are "IP:Port")
                foreach (var kv in WebTichHop.Services.ClientManager.Connections.ToList())
                {
                    var serverKey = kv.Key ?? string.Empty; // format IP:Port
                    var ipPart = serverKey.Contains(":") ? serverKey.Split(':')[0] : serverKey;
                    string deviceName = serverKey;
                    if (Dictionary_custorm.TCPDictionary.TryGetValue(serverKey, out var tcpInfoKey) && !string.IsNullOrWhiteSpace(tcpInfoKey.NameDevice))
                        deviceName = tcpInfoKey.NameDevice;
                    else if (Dictionary_custorm.TCPDictionary.TryGetValue(ipPart, out var tcpInfoIp) && !string.IsNullOrWhiteSpace(tcpInfoIp.NameDevice))
                        deviceName = tcpInfoIp.NameDevice;

                    var entryKey = $"TCP|{serverKey}";
                    if (seen.Add(entryKey))
                    {
                        rows.Add(new ConnectedDeviceDto
                        {
                            Protocol = "TCP",
                            Key = serverKey,
                            DeviceName = string.IsNullOrWhiteSpace(deviceName) ? serverKey : deviceName,
                            Connected = true
                        });
                    }
                }

                // TCP (Server): enumerate actual connected client IPs from TcpServerManager
                var serverIps = WebTichHop.Services.TcpServerManager.Instance?.GetConnectedClientIps() ?? Enumerable.Empty<string>();
                foreach (var ip in serverIps)
                {
                    string deviceName = ip;
                    if (Dictionary_custorm.TCPDictionary.TryGetValue(ip, out var tcpInfo) && !string.IsNullOrWhiteSpace(tcpInfo.NameDevice))
                        deviceName = tcpInfo.NameDevice;

                    var entryKey = $"TCP|{ip}";
                    if (seen.Add(entryKey))
                    {
                        rows.Add(new ConnectedDeviceDto
                        {
                            Protocol = "TCP",
                            Key = ip,
                            DeviceName = deviceName,
                            Connected = true
                        });
                    }
                }

                // Fallback: consider IP-only keys present in dictionary and verify via TcpServerManager
                foreach (var kv in Dictionary_custorm.TCPDictionary.ToList())
                {
                    var key = kv.Key ?? string.Empty;
                    var v = kv.Value;
                    if (key.Contains(":"))
                        continue; // handled above as TCP client

                    bool isConnected = WebTichHop.Services.TcpServerManager.Instance?.IsClientConnected(key) ?? false;
                    if (isConnected)
                    {
                        var entryKey = $"TCP|{key}";
                        if (seen.Add(entryKey))
                        {
                            rows.Add(new ConnectedDeviceDto
                            {
                                Protocol = "TCP",
                                Key = key,
                                DeviceName = string.IsNullOrWhiteSpace(v?.NameDevice) ? key : v!.NameDevice,
                                Connected = true
                            });
                        }
                    }
                }

                return Ok(rows.OrderBy(r => r.DeviceName, System.StringComparer.CurrentCultureIgnoreCase).ToList());
            }
            catch (System.Exception ex)
            {
                return StatusCode(500, $"Error retrieving connected devices: {ex.Message}");
            }
        }

        public class DisconnectRequest
        {
            public string Protocol { get; set; } = string.Empty; // "serial" | "tcp"
            public string Key { get; set; } = string.Empty;      // COMx for serial, IP or IP:Port for tcp
        }

        [HttpPost("disconnect")]
        public IActionResult DisconnectDevice([FromBody] DisconnectRequest request)
        {
            try
            {
                if (request == null) return BadRequest("Invalid request body.");
                var protocol = request.Protocol?.Trim() ?? string.Empty;
                var key = request.Key?.Trim() ?? string.Empty;

                // Do not alter the key. TCP client keys are stored as "IP:Port" and should be used as-is.
                var result = _disconnectService.Disconnect(protocol, key);
                if (result.Success)
                    return Ok(result.Message);
                return BadRequest(result.Message);
            }
            catch (System.Exception ex)
            {
                return StatusCode(500, $"Error disconnecting device: {ex.Message}");
            }
        }
    }
}
