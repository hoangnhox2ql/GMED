using System;
using System.Collections.Generic;
using System.Data;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;

namespace FormDesktop.Services
{
    public class ApiResult
    {
        public bool Success { get; set; }
        public int? StatusCode { get; set; }
        public string Message { get; set; } = string.Empty;
        public string ResponseBody { get; set; } = string.Empty;
    }

    public class ApiService
    {
        public async Task<ApiResult> SendWorkstationAsync(string serverHostOrUrl, bool useSsl, string location, string workstationLink, string apiKey)
        {
            // Determine port from logger_config.txt if not present in serverHostOrUrl
            string loggerConfigPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logger_config.txt");
            string port = "5000";
            if (File.Exists(loggerConfigPath))
            {
                try
                {
                    var cfgLines = File.ReadAllLines(loggerConfigPath);
                    if (cfgLines.Length > 0)
                    {
                        var lastLine = cfgLines[^1];
                        var parts = lastLine.Split('=', 2);
                        if (parts.Length == 2 && !string.IsNullOrWhiteSpace(parts[1]))
                            port = parts[1].Trim();
                    }
                }
                catch
                {
                    // ignore file parsing errors
                }
            }

            // If no colon present, append :port
            if (!string.IsNullOrEmpty(serverHostOrUrl) && !serverHostOrUrl.Contains(":"))
            {
                serverHostOrUrl += $":{port}";
            }

            string baseUrl = (useSsl ? "https://" : "http://") + serverHostOrUrl;
            string jsonData = $"{{ \"name\": \"{location}\", \"workstation_link\": \"{workstationLink}\"}}";

            using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
            client.DefaultRequestHeaders.Add("api-key", apiKey ?? string.Empty);

            try
            {
                var response = await client.PostAsync(baseUrl, new StringContent(jsonData, Encoding.UTF8, "application/json"));
                string body = await response.Content.ReadAsStringAsync();
                return new ApiResult
                {
                    Success = response.IsSuccessStatusCode,
                    StatusCode = (int)response.StatusCode,
                    Message = response.IsSuccessStatusCode ? "OK" : $"Error {(int)response.StatusCode}",
                    ResponseBody = body
                };
            }
            catch (TaskCanceledException)
            {
                return new ApiResult { Success = false, Message = "Server Time out" };
            }
            catch (HttpRequestException ex)
            {
                return new ApiResult { Success = false, Message = "Connection error: " + ex.Message };
            }
            catch (Exception ex)
            {
                return new ApiResult { Success = false, Message = "Lỗi: " + ex.Message };
            }
        }
        public async Task<ApiResult> PostJsonAsync(string url, string apiKey, string json)
        {
            using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
            if (!string.IsNullOrEmpty(apiKey))
            {
                client.DefaultRequestHeaders.Add("api-key", apiKey);
            }

            try
            {
                var response = await client.PostAsync(url, new StringContent(json, Encoding.UTF8, "application/json"));
                string body = await response.Content.ReadAsStringAsync();
                return new ApiResult
                {
                    Success = response.IsSuccessStatusCode,
                    StatusCode = (int)response.StatusCode,
                    Message = response.IsSuccessStatusCode ? "OK" : $"Error {(int)response.StatusCode}",
                    ResponseBody = body
                };
            }
            catch (TaskCanceledException)
            {
                return new ApiResult { Success = false, Message = "Timeout" };
            }
            catch (HttpRequestException ex)
            {
                return new ApiResult { Success = false, Message = "Connection Error: " + ex.Message };
            }
            catch (Exception ex)
            {
                return new ApiResult { Success = false, Message = ex.Message };
            }
        }
    }

    public class MetricsService
    {
        public string BuildMetricsJson(string barcode, string deviceCode, long updatedAt, System.Collections.Generic.IEnumerable<(string indicatorId, string indicatorValue)> metrics)
        {
            var payload = new
            {
                check = false,
                results = new
                {
                    barcode = barcode,
                    device_code = deviceCode,
                    updated_at = updatedAt,
                    data = metrics.Select(m => new
                    {
                        lis_lab_indicator_id = m.indicatorId,
                        lab_indicator_value = m.indicatorValue
                    })
                }
            };
            return JsonSerializer.Serialize(payload);
        }
    }

    public static class ValidationService
    {
        public static bool ValidateSendInputs(string serverLink, string location, string workstationIp, string apiKey, out string error)
        {
            error = string.Empty;
            if (string.IsNullOrWhiteSpace(serverLink)) { error = "Server link cannot be left blank!!!!!!!!!!!!!!!!!"; return false; }
            if (string.IsNullOrWhiteSpace(location)) { error = "Location cannot be left blank!!!!!!!!!!!!!!!!!"; return false; }
            if (string.IsNullOrWhiteSpace(workstationIp)) { error = "IpWorstation cannot be left blank!!!!!!!!!!!!!!!!!"; return false; }
            if (string.IsNullOrWhiteSpace(apiKey)) { error = "Key cannot be left blank!!!!!!!!!!!!!!!!!"; return false; }
            return true;
        }

        public static bool ContainsDiacritics(string input)
        {
            string normalizedString = (input ?? string.Empty).Normalize(NormalizationForm.FormD);
            foreach (char c in normalizedString)
            {
                if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark)
                {
                    return true;
                }
            }
            return false;
        }
    }

    public static class NetworkService
    {
        public static string GetLocalIPv4Uri(NetworkInterfaceType type)
        {
            foreach (NetworkInterface item in NetworkInterface.GetAllNetworkInterfaces())
            {
                if (item.NetworkInterfaceType == type && item.OperationalStatus == OperationalStatus.Up)
                {
                    foreach (UnicastIPAddressInformation ip in item.GetIPProperties().UnicastAddresses)
                    {
                        if (ip.Address.AddressFamily == AddressFamily.InterNetwork)
                        {
                            return "http://" + ip.Address + ":5000";
                        }
                    }
                }
            }
            return string.Empty;
        }
    }

    public class DataService
    {
        private readonly WebTichHop.Services.SQLiteHelper _db;

        public DataService(WebTichHop.Services.SQLiteHelper db)
        {
            _db = db;
        }

        public System.Collections.Generic.List<string> GetDeviceNames()
            => _db.GetDeviceNames();

        public DataTable GetBarcodesByDeviceName(string deviceName)
            => _db.GetBarcodesByDeviceName(deviceName);

        public System.Collections.Generic.List<WebTichHop.Services.TestMetric> GetMetricsByBarcode(string barcode, string deviceName)
            => _db.GetMetricsByBarcode(barcode, deviceName);

        public System.Collections.Generic.Dictionary<string, object> GetTestByBarcode(string barcode)
            => _db.GetTestByBarcode(barcode);

        public void DeleteOldData() => _db.DeleteOldData();
    }

    public static class CsvService
    {
        public static void ExportCsv(IEnumerable<string> headers, IEnumerable<IEnumerable<string>> rows, string filePath)
        {
            using var writer = new StreamWriter(filePath, false, new UTF8Encoding(encoderShouldEmitUTF8Identifier: true));
            writer.WriteLine(string.Join(",", headers.Select(EscapeCsvField)));
            foreach (var row in rows)
            {
                writer.WriteLine(string.Join(",", row.Select(EscapeCsvField)));
            }
        }

        private static string EscapeCsvField(string? value)
        {
            var s = value ?? string.Empty;
            bool mustQuote = s.Contains('"') || s.Contains(',') || s.Contains('\n') || s.Contains('\r');
            if (s.Contains('"')) s = s.Replace("\"", "\"\"");
            return mustQuote ? "\"" + s + "\"" : s;
        }
    }

    public class MetricsSenderService
    {
        private readonly ConfigService _configService;
        private readonly ApiService _apiService;

        public MetricsSenderService(ConfigService configService, ApiService apiService)
        {
            _configService = configService;
            _apiService = apiService;
        }

        public async Task<ApiResult> SendAsync(string json)
        {
            var cfg = _configService.Load();
            if (string.IsNullOrWhiteSpace(cfg.MetricsUrl))
            {
                return new ApiResult { Success = false, Message = "Không tìm thấy cấu hình server!" };
            }
            return await _apiService.PostJsonAsync(cfg.MetricsUrl, cfg.ApiKey, json);
        }
    }

    public class UiDataBindingService
    {
        private readonly DataService _dataService;

        public UiDataBindingService(DataService dataService)
        {
            _dataService = dataService;
        }

        public void PopulateDeviceList(System.Windows.Forms.ListView deviceListView)
        {
            var deviceNames = _dataService.GetDeviceNames() ?? Enumerable.Empty<string>();
            deviceListView.BeginUpdate();
            deviceListView.Items.Clear();
            foreach (var name in deviceNames)
            {
                deviceListView.Items.Add(new System.Windows.Forms.ListViewItem(name));
            }
            deviceListView.EndUpdate();
        }

        public void PopulateBarcodes(System.Windows.Forms.DataGridView barcodeDgv, string deviceName)
        {
            var barcodes = _dataService.GetBarcodesByDeviceName(deviceName);
            barcodeDgv.DataSource = barcodes;
            if (barcodeDgv.Columns.Contains("Id"))
                barcodeDgv.Columns["Id"].Visible = false;
            if (barcodeDgv.Columns.Contains("Barcode"))
                barcodeDgv.Columns["Barcode"].Width = 200;
            if (barcodeDgv.Columns.Contains("DeviceCode"))
                barcodeDgv.Columns["DeviceCode"].Width = 150;
            if (barcodeDgv.Columns.Contains("UpdatedAt"))
                barcodeDgv.Columns["UpdatedAt"].Width = 150;

            var contextMenu = new System.Windows.Forms.ContextMenuStrip();
            var refreshItem = new System.Windows.Forms.ToolStripMenuItem("Refresh");
            refreshItem.Click += (s, ev) => PopulateBarcodes(barcodeDgv, deviceName);
            contextMenu.Items.Add(refreshItem);
            barcodeDgv.ContextMenuStrip = contextMenu;
        }

        public void PopulateMetricsGrid(System.Windows.Forms.DataGridView metricsDgv, string barcode, string deviceName)
        {
            var metrics = _dataService.GetMetricsByBarcode(barcode, deviceName);
            metricsDgv.Columns.Clear();
            metricsDgv.DataSource = metrics;
            if (metricsDgv.Columns.Contains("Check"))
                metricsDgv.Columns.Remove("Check");

            var checkColumn = new System.Windows.Forms.DataGridViewCheckBoxColumn
            {
                HeaderText = "Select for Sending",
                Name = "Check",
                Width = 50,
                ThreeState = false,
                ReadOnly = false
            };
            checkColumn.CellTemplate.Style.NullValue = false;
            checkColumn.CellTemplate.Style.Alignment = System.Windows.Forms.DataGridViewContentAlignment.MiddleCenter;
            metricsDgv.Columns.Insert(0, checkColumn);
        }
    }

    public static class MetricsSelectionService
    {
        public static List<(string indicatorId, string indicatorValue)> GetSelectedMetrics(System.Windows.Forms.DataGridView metricsDgv)
        {
            return metricsDgv.Rows.Cast<System.Windows.Forms.DataGridViewRow>()
                .Where(row => row.Cells.Count > 0 && row.Cells[0].Value is bool b && b)
                .Select(row => (
                    indicatorId: row.Cells["IndicatorId"].Value?.ToString() ?? string.Empty,
                    indicatorValue: row.Cells["IndicatorValue"].Value?.ToString() ?? string.Empty
                ))
                .Where(m => !string.IsNullOrWhiteSpace(m.indicatorId))
                .ToList();
        }
    }

    public static class NetworkSelectionService
    {
        public static string GetIpForSelection(string? selection)
        {
            if (string.Equals(selection, "Wifi", StringComparison.OrdinalIgnoreCase))
                return NetworkService.GetLocalIPv4Uri(System.Net.NetworkInformation.NetworkInterfaceType.Wireless80211);
            if (string.Equals(selection, "Ethernet", StringComparison.OrdinalIgnoreCase))
                return NetworkService.GetLocalIPv4Uri(System.Net.NetworkInformation.NetworkInterfaceType.Ethernet);
            return string.Empty;
        }
    }

    public class DataMaintenanceService
    {
        private readonly DataService _dataService;
        public DataMaintenanceService(DataService dataService) => _dataService = dataService;
        public void CleanupOldData() => _dataService.DeleteOldData();
    }

    public static class DeviceRuntimeService
    {
        public class ConnectedDeviceRow
        {
            public string Protocol { get; set; } = string.Empty; // "Serial" | "TCP"
            public string Key { get; set; } = string.Empty;       // COMx hoặc IP
            public string DeviceName { get; set; } = string.Empty;
            public bool Connected { get; set; }
        }

        // Đọc cổng API từ logger_config.txt (mặc định 5000)
        private static string GetApiPort()
        {
            string port = "5000";
            string cfgPath = System.IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logger_config.txt");
            if (System.IO.File.Exists(cfgPath))
            {
                foreach (var line in System.IO.File.ReadLines(cfgPath))
                {
                    if (line.StartsWith("APIConfigPort="))
                    {
                        var p = line.Substring("APIConfigPort=".Length).Trim();
                        if (!string.IsNullOrWhiteSpace(p)) port = p;
                        break;
                    }
                }
            }
            return port;
        }

        // Dùng một HttpClient dùng chung để tránh tạo nhiều socket
        private static readonly System.Net.Http.HttpClient s_http = new System.Net.Http.HttpClient
        {
            Timeout = TimeSpan.FromMilliseconds(3000)
        };

        private static string GetApiBaseUrl() => $"http://127.0.0.1:{GetApiPort()}";

        public static List<ConnectedDeviceRow> GetConnectedDevices()
        {
            // HTTP-first: lấy danh sách đang kết nối từ WebTichHop để đồng bộ đa tiến trình
            try
            {
                var url = $"{GetApiBaseUrl()}/api/log/connected-devices";
                var json = s_http.GetStringAsync(url).GetAwaiter().GetResult();
                using var doc = System.Text.Json.JsonDocument.Parse(json);
                var httpList = new System.Collections.Generic.List<ConnectedDeviceRow>();
                foreach (var el in doc.RootElement.EnumerateArray())
                {
                    string protocol = el.TryGetProperty("protocol", out var prLower) ? (prLower.GetString() ?? string.Empty)
                                     : el.TryGetProperty("Protocol", out var prUpper) ? (prUpper.GetString() ?? string.Empty)
                                     : string.Empty;
                    string key = el.TryGetProperty("key", out var kyLower) ? (kyLower.GetString() ?? string.Empty)
                                : el.TryGetProperty("Key", out var kyUpper) ? (kyUpper.GetString() ?? string.Empty)
                                : string.Empty;
                    string name = el.TryGetProperty("deviceName", out var dnLower) ? (dnLower.GetString() ?? string.Empty)
                                  : el.TryGetProperty("DeviceName", out var dnUpper) ? (dnUpper.GetString() ?? string.Empty)
                                  : string.Empty;
                    bool connected = el.TryGetProperty("connected", out var cnLower) ? cnLower.GetBoolean()
                                     : (el.TryGetProperty("Connected", out var cnUpper) && cnUpper.GetBoolean());
                    if (connected)
                    {
                        httpList.Add(new ConnectedDeviceRow
                        {
                            Protocol = protocol,
                            Key = key,
                            DeviceName = string.IsNullOrWhiteSpace(name) ? (key ?? string.Empty) : name,
                            Connected = true
                        });
                    }
                }
                return httpList.OrderBy(r => r.DeviceName, StringComparer.CurrentCultureIgnoreCase).ToList();
            }
            catch
            {
                // Fallback: đọc trực tiếp từ dictionaries trong tiến trình hiện tại
            }

            var list = new List<ConnectedDeviceRow>();
            // Serial
            foreach (var kv in WebTichHop.Ultils.Dictionary_custorm.ComDictionary.ToList())
            {
                var v = kv.Value;
                if (v != null && !v.check) // check=false => connected
                {
                    list.Add(new ConnectedDeviceRow
                    {
                        Protocol = "Serial",
                        Key = kv.Key ?? string.Empty,
                        DeviceName = string.IsNullOrWhiteSpace(v.NameDevice) ? (kv.Key ?? string.Empty) : v.NameDevice,
                        Connected = true
                    });
                }
            }
            // TCP
            foreach (var kv in WebTichHop.Ultils.Dictionary_custorm.TCPDictionary.ToList())
            {
                var v = kv.Value;
                if (v != null && !v.check) // check=false => connected
                {
                    list.Add(new ConnectedDeviceRow
                    {
                        Protocol = "TCP",
                        Key = kv.Key ?? string.Empty,
                        DeviceName = string.IsNullOrWhiteSpace(v.NameDevice) ? (kv.Key ?? string.Empty) : v.NameDevice,
                        Connected = true
                    });
                }
            }
            return list.OrderBy(r => r.DeviceName, StringComparer.CurrentCultureIgnoreCase).ToList();
        }

        public static void PopulateConnectedDevicesGrid(System.Windows.Forms.DataGridView devicesdgv)
        {
            var rows = GetConnectedDevices();
            
            // Ensure columns are already initialized (done in InitializeConnectorsGrid)
            // DO NOT auto-generate columns or use DataSource - it creates unwanted columns
            devicesdgv.AutoGenerateColumns = false;
            
            // Clear existing rows but keep the designed columns
            devicesdgv.Rows.Clear();
            
            // Manually populate only the 6 minimalist columns:
            // StatusIndicator, DeviceName, ConnectionType, Protocol, StatusText, Actions
            foreach (var device in rows)
            {
                int rowIndex = devicesdgv.Rows.Add();
                var row = devicesdgv.Rows[rowIndex];
                
                // StatusIndicator - will be set by HumanizeDeviceData()
                if (devicesdgv.Columns.Contains("StatusIndicator"))
                    row.Cells["StatusIndicator"].Value = "";
                
                // DeviceName - will be formatted by HumanizeDeviceData()
                if (devicesdgv.Columns.Contains("DeviceName"))
                    row.Cells["DeviceName"].Value = device.DeviceName;
                
                // ConnectionType - will be formatted by HumanizeDeviceData()
                if (devicesdgv.Columns.Contains("ConnectionType"))
                    row.Cells["ConnectionType"].Value = "";
                
                // Protocol
                if (devicesdgv.Columns.Contains("Protocol"))
                    row.Cells["Protocol"].Value = device.Protocol;
                
                // StatusText - will be formatted by HumanizeDeviceData()
                if (devicesdgv.Columns.Contains("StatusText"))
                    row.Cells["StatusText"].Value = "";
                
                // Store Key as Tag for disconnect functionality
                row.Tag = device.Key;
                
                // Create a hidden column for Key if needed for bt_closedevice_Click
                if (!devicesdgv.Columns.Contains("Key"))
                {
                    var keyCol = new System.Windows.Forms.DataGridViewTextBoxColumn
                    {
                        Name = "Key",
                        HeaderText = "Key",
                        Visible = false
                    };
                    devicesdgv.Columns.Add(keyCol);
                }
                if (devicesdgv.Columns.Contains("Key"))
                    row.Cells["Key"].Value = device.Key;
            }
        }

        // Hiển thị TẤT CẢ thiết bị, chỉ gồm 2 cột: Tên thiết bị và Trạng thái
        public class DeviceRow
        {
            public string DeviceName { get; set; } = string.Empty;
            public string Status { get; set; } = string.Empty; // "Đang kết nối" | "Mất kết nối"
        }

        public static List<DeviceRow> GetAllDevices()
        {
            // Thử đọc từ WebTichHop qua HTTP trước để đồng bộ đa tiến trình
            try
            {
                var url = $"{GetApiBaseUrl()}/api/log/devices";
                var json = s_http.GetStringAsync(url).GetAwaiter().GetResult();
                using var doc = System.Text.Json.JsonDocument.Parse(json);
                var list = new System.Collections.Generic.List<DeviceRow>();
                foreach (var el in doc.RootElement.EnumerateArray())
                {
                    string name = el.TryGetProperty("deviceName", out var dnLower) ? (dnLower.GetString() ?? string.Empty)
                                  : el.TryGetProperty("DeviceName", out var dnUpper) ? (dnUpper.GetString() ?? string.Empty)
                                  : string.Empty;
                    bool connected = el.TryGetProperty("connected", out var cnLower) ? cnLower.GetBoolean()
                                     : (el.TryGetProperty("Connected", out var cnUpper) && cnUpper.GetBoolean());
                    list.Add(new DeviceRow
                    {
                        DeviceName = string.IsNullOrWhiteSpace(name) ? "(NoName)" : name,
                        Status = connected ? "Đang kết nối" : "Mất kết nối"
                    });
                }
                return list.OrderBy(r => r.DeviceName, StringComparer.CurrentCultureIgnoreCase).ToList();
            }
            catch
            {
                // Fallback: tiếp tục đọc từ dictionaries bên dưới
            }

            var statusByDevice = new Dictionary<string, bool>(StringComparer.OrdinalIgnoreCase);

            // Snapshot để tránh lỗi collection modified
            foreach (var kv in WebTichHop.Ultils.Dictionary_custorm.ComDictionary.ToList())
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

            foreach (var kv in WebTichHop.Ultils.Dictionary_custorm.TCPDictionary.ToList())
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
                .Select(kv => new DeviceRow
                {
                    DeviceName = kv.Key,
                    Status = kv.Value ? "Đang kết nối" : "Mất kết nối"
                })
                .OrderBy(r => r.DeviceName, StringComparer.CurrentCultureIgnoreCase)
                .ToList();

            return rows;
        }

        public static void PopulateAllDevicesGrid(System.Windows.Forms.DataGridView devicesdgv)
        {
            var rows = GetAllDevices();
            devicesdgv.AutoGenerateColumns = true;
            devicesdgv.DataSource = rows;

            // Chỉ có 2 cột: Tên thiết bị & Trạng thái
            if (devicesdgv.Columns[nameof(DeviceRow.DeviceName)] != null)
                devicesdgv.Columns[nameof(DeviceRow.DeviceName)].HeaderText = "Thiết bị";
            if (devicesdgv.Columns[nameof(DeviceRow.Status)] != null)
                devicesdgv.Columns[nameof(DeviceRow.Status)].HeaderText = "Trạng thái";

            var contextMenu = new System.Windows.Forms.ContextMenuStrip();
            var refreshItem = new System.Windows.Forms.ToolStripMenuItem("Làm mới");
            refreshItem.Click += (s, e) => PopulateAllDevicesGrid(devicesdgv);
            contextMenu.Items.Add(refreshItem);
            devicesdgv.ContextMenuStrip = contextMenu;
        }
    }
}
