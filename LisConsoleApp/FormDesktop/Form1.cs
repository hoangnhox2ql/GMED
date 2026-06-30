using SQLitePCL;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using WebTichHop.Services;
using Microsoft.Extensions.Logging.Abstractions;
using Tcp_Server_Api.Controllers;
using System.Threading.Tasks;
using IO = System.IO;

namespace FormDesktop
{
    public partial class Form1 : Form
    {
        private class Config
        {
            public DatabaseConfig Database { get; set; }
        }

        private class DatabaseConfig
        {
            public string Path { get; set; }
        }

        private string PathFile = @"../APIConfig.txt";
        private Services.DataService _dataService;
        private string _selectedDeviceName;
        private string _selectedBarcode;
        private System.Windows.Forms.Timer _cleanupTimer;
        private System.Windows.Forms.NotifyIcon trayIcon;
        private System.Windows.Forms.ContextMenuStrip trayMenu;
        private System.Windows.Forms.ContextMenuStrip _refreshMenu;
        private Control? _refreshTargetControl;
        private Services.ConfigService _configService;
        private Services.ApiService _apiService;
        private Services.WebTichHopProcessService _webProcService;
        private Services.MetricsService _metricsService;
        private Services.MetricsSenderService _metricsSenderService;
        private Services.UiDataBindingService _uiDataService;
        private System.Windows.Forms.Timer _devicesRefreshTimer;
        private WebTichHop.Services.AutoConnectManager _autoConnectManager;
        private Services.AppSettingsService _appSettingsService;
        private bool _isExisting = false;

        /// <summary>
        /// Constructor: khởi tạo UI, DB, Timer, load config và thiết lập hệ thống tray icon.
        /// </summary>
        public Form1()
        {
            InitializeComponent();
            // start WebTichHop in background when form is shown
            this.Shown += Form1_Shown;
            this.Load += Form1_Load;

            // Build candidate DB paths and choose the one that actually contains data (prefer alongside WebTichHop.exe)
            string defaultLocalDbPath = IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Ultils", "TempDataFolder", "results.db");
            var candidateDbPaths = new System.Collections.Generic.List<string>();
            try
            {
                var exeCandidates = new[]
                {
                    IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "WebTichHop.exe"),
                    IO.Path.GetFullPath(IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", "WebTichHop", "bin", "Release", "net8.0", "WebTichHop.exe")),
                    IO.Path.GetFullPath(IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", "WebTichHop", "bin", "Debug", "net8.0", "WebTichHop.exe")),
                };
                var exePath = exeCandidates.FirstOrDefault(IO.File.Exists);
                if (!string.IsNullOrEmpty(exePath))
                {
                    var exeDir = IO.Path.GetDirectoryName(exePath);
                    if (!string.IsNullOrEmpty(exeDir))
                    {
                        candidateDbPaths.Add(IO.Path.Combine(exeDir, "Ultils", "TempDataFolder", "results.db"));
                    }
                }
            }
            catch { /* ignore */ }
            // Always include local default as a fallback
            candidateDbPaths.Add(defaultLocalDbPath);

            string chosenDbPath = null;
            foreach (var p in candidateDbPaths.Distinct())
            {
                try
                {
                    if (IO.File.Exists(p) && new FileInfo(p).Length > 0)
                    {
                        var probe = new SQLiteHelper(p);
                        var names = probe.GetDeviceNames();
                        if (names != null && names.Count > 0)
                        {
                            chosenDbPath = p;
                            break;
                        }
                    }
                }
                catch { /* try next */ }
            }
            if (string.IsNullOrEmpty(chosenDbPath))
            {
                // fallback to first candidate (prefer WebTichHop folder if available)
                chosenDbPath = candidateDbPaths.First();
            }

            var dbDir = Path.GetDirectoryName(chosenDbPath);
            if (!string.IsNullOrEmpty(dbDir) && !Directory.Exists(dbDir))
                Directory.CreateDirectory(dbDir);

            try
            {
                var db = new SQLiteHelper(chosenDbPath);
                _dataService = new Services.DataService(db);
                MessageBox.Show($"Kết nối database thành công tại: {chosenDbPath}", "Success", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi khởi tạo database: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return;
            }

            // Khởi tạo services trước khi khởi tạo giao diện và nạp dữ liệu
            _configService = new Services.ConfigService(PathFile);
            _apiService = new Services.ApiService();
            _webProcService = new Services.WebTichHopProcessService();
            _metricsService = new Services.MetricsService();
            _metricsSenderService = new Services.MetricsSenderService(_configService, _apiService);
            _uiDataService = new Services.UiDataBindingService(_dataService);
            _appSettingsService = new Services.AppSettingsService();

            // Initialize AutoConnectManager and its dependencies
            var serialPortManager = new SerialPortManager();
            var deviceList = new DeviceList(serialPortManager);
            var tcpIpManager = new TcpIpManager(NullLogger<TcpIpManager>.Instance);
            var tcpServerManager = new TcpServerManager(NullLogger<TcpServerManager>.Instance);
            _autoConnectManager = new AutoConnectManager(
                deviceList,
                serialPortManager,
                tcpIpManager,
                tcpServerManager,
                NullLogger<TcpServerController>.Instance,
                "./logs_device"
            );

            // Khởi tạo Timer để xóa dữ liệu cũ mỗi 24 giờ
            _cleanupTimer = new System.Windows.Forms.Timer();
            _cleanupTimer.Interval = 24 * 60 * 60 * 1000; // 24 giờ
            _cleanupTimer.Tick += new EventHandler(CleanupTimer_Tick);
            _cleanupTimer.Start();
            // Thực hiện xóa dữ liệu cũ ngay khi khởi động
            try
            {
                var dataMaintenanceService = new Services.DataMaintenanceService(_dataService);
                dataMaintenanceService.CleanupOldData();
                Console.WriteLine("Đã thực hiện xóa dữ liệu cũ (khởi động)");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Lỗi khi xóa dữ liệu cũ khởi động: {ex.Message}");
            }

            // Khởi tạo giao diện
            SSLCheck2.Text = "SSL";
            LoadConfigIntoUI();
            LoadAppSettings();

            // Cấu hình mạng
            comboBox1.SelectedIndex = 1; // Wifi là mặc định
            IpWstTb.Text = Services.NetworkSelectionService.GetIpForSelection(comboBox1.SelectedItem?.ToString());

            // Đăng ký sự kiện
            comboBox1.SelectedIndexChanged += comboBox1_SelectedIndexChanged_1;

            // Khởi tạo các control
            InitializeDeviceListView();
            InitializeEventHandlers();
            InitializeConnectorsGrid();
            StatusLabel.Enabled = false;

            // Tạo NotifyIcon
            trayIcon = new System.Windows.Forms.NotifyIcon
            {
                Icon = this.Icon,
                Text = "Lis Console App",
                Visible = false
            };
            // 2. Tạo menu chuột phải
            trayMenu = new System.Windows.Forms.ContextMenuStrip();
            trayMenu.Items.Add("Mở", null, OnOpenClicked);
            trayMenu.Items.Add("Thoát", null, OnExitClicked);
            trayIcon.ContextMenuStrip = trayMenu;
            // 3. Double-click để mở lại
            trayIcon.DoubleClick += (s, e) => OnOpenClicked(s, e);
            // 4. Bắt sự kiện Resize để thu nhỏ xuống tray
            this.Resize += Form1_Resize;
            this.FormClosing += Form1_FormClosing;

            _refreshMenu = new ContextMenuStrip();
            _refreshMenu.Opening += RefreshMenu_Opening;
            _refreshMenu.Items.Add("Refresh dữ liệu", null, RefreshContextMenu_Click);

            deviceListView.ContextMenuStrip = _refreshMenu;
            barcodeDgv.ContextMenuStrip = _refreshMenu;
            metricsDgv.ContextMenuStrip = _refreshMenu;
            dgvConnectors.ContextMenuStrip = _refreshMenu;

            // Hiển thị danh sách thiết bị đang kết nối và auto-refresh định kỳ
            TryRefreshConnectedDevices();
            _devicesRefreshTimer = new System.Windows.Forms.Timer();
            _devicesRefreshTimer.Interval = 10000; // 5s
            _devicesRefreshTimer.Tick += DevicesRefreshTimer_Tick;
            _devicesRefreshTimer.Start();

            // Check for hidden start mode
            CheckStartHiddenMode();
        }

        /// <summary>
        /// Xóa dữ liệu cũ mỗi khi Timer tick (24h).
        /// </summary>
        private void CleanupTimer_Tick(object sender, EventArgs e)
        {
            try
            {
                var dataMaintenanceService = new Services.DataMaintenanceService(_dataService);
                dataMaintenanceService.CleanupOldData();
                Console.WriteLine("Đã thực hiện xóa dữ liệu cũ");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Lỗi khi xóa dữ liệu cũ: {ex.Message}");
            }
        }

        /// <summary>
        /// Khởi tạo danh sách thiết bị từ SQLite.
        /// </summary>
        private void InitializeDeviceListView()
        {
            try
            {
                _uiDataService.PopulateDeviceList(deviceListView);
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi tải danh sách device: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void InitializeEventHandlers()
        {
            deviceListView.ItemSelectionChanged += DeviceListView_ItemSelectionChanged;
            barcodeDgv.CellClick += BarcodeDgv_CellClick;
            // Wire metrics grid interactions for checkbox selection
            metricsDgv.CellClick += MetricsDgv_CellClick;
            metricsDgv.CellValueChanged += MetricsDgv_CellValueChanged;
        }

        /// <summary>
        /// Helper to create modern font (Segoe UI is standard on Windows)
        /// </summary>
        private Font CreateModernFont(float size, FontStyle style = FontStyle.Regular)
        {
            return new Font("Segoe UI", size, style, GraphicsUnit.Point);
        }

        /// <summary>
        /// Khởi tạo cột cho DataGridView - Modern Minimalist Design
        /// Chỉ hiển thị thông tin quan trọng nhất để dễ đọc và thao tác
        /// </summary>
        private void InitializeConnectorsGrid()
        {
            dgvConnectors.AutoGenerateColumns = false;
            dgvConnectors.AllowUserToAddRows = false;
            dgvConnectors.AllowUserToDeleteRows = false;
            dgvConnectors.ReadOnly = false;
            dgvConnectors.MultiSelect = false;
            dgvConnectors.SelectionMode = DataGridViewSelectionMode.FullRowSelect;

            // Clear existing columns
            dgvConnectors.Columns.Clear();

            // ═══════════════════════════════════════════════════════
            // SIMPLIFIED COLUMNS - Chỉ giữ thông tin quan trọng nhất
            // ═══════════════════════════════════════════════════════

            // 1. STATUS INDICATOR (Visual indicator with icon/color)
            var statusCol = new DataGridViewTextBoxColumn
            {
                Name = "StatusIndicator",
                HeaderText = "",
                Width = 60,
                ReadOnly = true,
                DefaultCellStyle = new DataGridViewCellStyle
                {
                    Alignment = DataGridViewContentAlignment.MiddleCenter,
                    Font = new Font("Segoe UI", 14F),
                    Padding = new Padding(8)
                }
            };
            dgvConnectors.Columns.Add(statusCol);

            // 2. DEVICE NAME (Primary identification)
            var deviceNameCol = new DataGridViewTextBoxColumn
            {
                Name = "DeviceName",
                HeaderText = "Device Name",
                AutoSizeMode = DataGridViewAutoSizeColumnMode.Fill,
                FillWeight = 40,
                ReadOnly = true,
                DefaultCellStyle = new DataGridViewCellStyle
                {
                    Alignment = DataGridViewContentAlignment.MiddleLeft,
                    Font = new Font("Segoe UI", 10F, FontStyle.Regular),
                    ForeColor = Color.FromArgb(15, 23, 42),
                    Padding = new Padding(16, 8, 8, 8)
                }
            };
            dgvConnectors.Columns.Add(deviceNameCol);

            // 3. CONNECTION TYPE (COM1, TCP, USB, etc.)
            var connectionTypeCol = new DataGridViewTextBoxColumn
            {
                Name = "ConnectionType",
                HeaderText = "Connection",
                AutoSizeMode = DataGridViewAutoSizeColumnMode.Fill,
                FillWeight = 20,
                ReadOnly = true,
                DefaultCellStyle = new DataGridViewCellStyle
                {
                    Alignment = DataGridViewContentAlignment.MiddleLeft,
                    Font = new Font("Segoe UI", 9F, FontStyle.Regular),
                    ForeColor = Color.FromArgb(71, 85, 105),
                    Padding = new Padding(8)
                }
            };
            dgvConnectors.Columns.Add(connectionTypeCol);

            // 4. PROTOCOL (TCP, Serial, USB)
            var protocolCol = new DataGridViewTextBoxColumn
            {
                Name = "Protocol",
                HeaderText = "Protocol",
                AutoSizeMode = DataGridViewAutoSizeColumnMode.Fill,
                FillWeight = 15,
                ReadOnly = true,
                DefaultCellStyle = new DataGridViewCellStyle
                {
                    Alignment = DataGridViewContentAlignment.MiddleCenter,
                    Font = new Font("Segoe UI", 9F, FontStyle.Regular),
                    ForeColor = Color.FromArgb(100, 116, 139),
                    Padding = new Padding(8)
                }
            };
            dgvConnectors.Columns.Add(protocolCol);

            // 5. STATUS TEXT (Connected, Disconnected, Error)
            var statusTextCol = new DataGridViewTextBoxColumn
            {
                Name = "StatusText",
                HeaderText = "Status",
                AutoSizeMode = DataGridViewAutoSizeColumnMode.Fill,
                FillWeight = 15,
                ReadOnly = true,
                DefaultCellStyle = new DataGridViewCellStyle
                {
                    Alignment = DataGridViewContentAlignment.MiddleCenter,
                    Font = new Font("Segoe UI", 9F, FontStyle.Bold),
                    Padding = new Padding(8)
                }
            };
            dgvConnectors.Columns.Add(statusTextCol);

            // 6. ACTIONS (Button column for quick actions)
            var actionsCol = new DataGridViewButtonColumn
            {
                Name = "Actions",
                HeaderText = "",
                Width = 100,
                UseColumnTextForButtonValue = false,
                Text = "Disconnect",
                DefaultCellStyle = new DataGridViewCellStyle
                {
                    Alignment = DataGridViewContentAlignment.MiddleCenter,
                    Font = new Font("Segoe UI", 8.5F, FontStyle.Regular),
                    ForeColor = Color.FromArgb(220, 38, 38),
                    BackColor = Color.Transparent,
                    SelectionBackColor = Color.Transparent,
                    SelectionForeColor = Color.FromArgb(220, 38, 38),
                    Padding = new Padding(8)
                }
            };
            dgvConnectors.Columns.Add(actionsCol);

            // ═══════════════════════════════════════════════════════
            // MODERN MINIMALIST STYLING
            // ═══════════════════════════════════════════════════════

            // Header Style - Clean & Modern
            dgvConnectors.EnableHeadersVisualStyles = false;
            dgvConnectors.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(248, 250, 252);
            dgvConnectors.ColumnHeadersDefaultCellStyle.ForeColor = Color.FromArgb(100, 116, 139);
            dgvConnectors.ColumnHeadersDefaultCellStyle.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            dgvConnectors.ColumnHeadersDefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleLeft;
            dgvConnectors.ColumnHeadersDefaultCellStyle.Padding = new Padding(16, 12, 8, 12);
            dgvConnectors.ColumnHeadersDefaultCellStyle.SelectionBackColor = Color.FromArgb(248, 250, 252);

            // Row Style - Spacious & Readable
            dgvConnectors.RowsDefaultCellStyle.BackColor = Color.White;
            dgvConnectors.RowsDefaultCellStyle.ForeColor = Color.FromArgb(51, 65, 85);
            dgvConnectors.RowsDefaultCellStyle.Font = new Font("Segoe UI", 9.5F, FontStyle.Regular);
            dgvConnectors.RowsDefaultCellStyle.Padding = new Padding(0, 8, 0, 8);
            dgvConnectors.RowsDefaultCellStyle.SelectionBackColor = Color.FromArgb(239, 246, 255);
            dgvConnectors.RowsDefaultCellStyle.SelectionForeColor = Color.FromArgb(30, 58, 138);

            // Alternating row - Very subtle difference
            dgvConnectors.AlternatingRowsDefaultCellStyle.BackColor = Color.FromArgb(249, 250, 251);

            // Border & Grid Style - Minimal
            dgvConnectors.CellBorderStyle = DataGridViewCellBorderStyle.None;
            dgvConnectors.GridColor = Color.FromArgb(241, 245, 249);
            dgvConnectors.DefaultCellStyle.WrapMode = DataGridViewTriState.False;

            // Remove selection border
            dgvConnectors.BorderStyle = BorderStyle.None;
        }

        private void DeviceListView_ItemSelectionChanged(object sender, ListViewItemSelectionChangedEventArgs e)
        {
            if (e.IsSelected)
            {
                _selectedDeviceName = e.Item.Text;
                LoadBarcodesForDevice();
            }
        }

        /// <summary>
        /// Tải barcode cho thiết bị đã chọn.
        /// </summary>
        private void LoadBarcodesForDevice()
        {
            try
            {
                _uiDataService.PopulateBarcodes(barcodeDgv, _selectedDeviceName);
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Error loading barcodes: {ex.Message}");
            }
        }

        private void BarcodeDgv_CellClick(object sender, DataGridViewCellEventArgs e)
        {
            if (e.RowIndex >= 0)
            {
                var cellVal = barcodeDgv.Rows[e.RowIndex].Cells["Barcode"].Value?.ToString();
                if (string.IsNullOrEmpty(cellVal))
                {
                    _selectedBarcode = string.Empty;
                    return;
                }
                _selectedBarcode = cellVal;
                LoadMetricsForBarcode();
            }
        }

        /// <summary>
        /// Tải metrics và thêm cột checkbox để chọn gửi.
        /// </summary>
        private void LoadMetricsForBarcode()
        {
            try
            {
                _uiDataService.PopulateMetricsGrid(metricsDgv, _selectedBarcode, _selectedDeviceName);
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Error loading metrics: {ex.Message}");
            }
        }

        private void MetricsDgv_CellClick(object sender, DataGridViewCellEventArgs e)
        {
            if (e.RowIndex >= 0 && e.ColumnIndex == 0) // Chỉ xử lý khi click vào cột checkbox
            {
                var row = metricsDgv.Rows[e.RowIndex];
                var cell = row.Cells[e.ColumnIndex];
                if (cell.Value == null || (bool)cell.Value == false)
                {
                    cell.Value = true;
                }
                else
                {
                    cell.Value = false;
                }
            }
        }

        private void MetricsDgv_CellValueChanged(object sender, DataGridViewCellEventArgs e)
        {
            if (e.RowIndex >= 0 && e.ColumnIndex == 0) // Chỉ xử lý khi thay đổi cột checkbox
            {
                // Không cần xử lý gì thêm vì giá trị checkbox đã được cập nhật trực tiếp
            }
        }

        /// <summary>
        /// Xuất các metrics đã chọn ra file CSV.
        /// </summary>
        private void ExportMetricsToCSV(object sender, EventArgs e)
        {
            try
            {
                SaveFileDialog saveFileDialog = new SaveFileDialog();
                saveFileDialog.Filter = "CSV files (*.csv)|*.csv|All files (*.*)|*.*";
                saveFileDialog.FileName = $"metrics_{DateTime.Now:yyyyMMdd_HHmmss}.csv";

                if (saveFileDialog.ShowDialog() == DialogResult.OK)
                {
                    var headers = metricsDgv.Columns.Cast<DataGridViewColumn>()
                        .Where(c => c.Visible)
                        .Select(c => c.HeaderText)
                        .ToList();

                    var rows = metricsDgv.Rows.Cast<DataGridViewRow>()
                        .Where(r => !r.IsNewRow)
                        .Select(r => r.Cells.Cast<DataGridViewCell>()
                            .Where(c => c.OwningColumn.Visible)
                            .Select(c => c.Value?.ToString() ?? string.Empty));

                    Services.CsvService.ExportCsv(headers, rows, saveFileDialog.FileName);
                    MessageBox.Show("Export completed!", "Success", MessageBoxButtons.OK, MessageBoxIcon.Information);
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Error exporting to CSV: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        /// <summary>
        /// Khởi chạy hoặc attach tới process WebTichHop khi form hiện.
        /// </summary>
        private void Form1_Shown(object sender, EventArgs e)
        {
            // Tìm WebTichHop.exe ở các vị trí khả dĩ
            var candidates = new[]
            {
                // Prefer project output folders to avoid locking DLLs in FormDesktop/bin
                IO.Path.GetFullPath(IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", "WebTichHop", "bin", "Release", "net8.0", "WebTichHop.exe")),
                IO.Path.GetFullPath(IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", "WebTichHop", "bin", "Debug", "net8.0", "WebTichHop.exe")),
                IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "WebTichHop.exe"),
            };
            var exePath = candidates.FirstOrDefault(IO.File.Exists);
            if (string.IsNullOrEmpty(exePath))
            {
                Api_Results.AppendText("Không tìm thấy WebTichHop.exe. Vui lòng build project WebTichHop hoặc copy file exe vào cùng thư mục ứng dụng.\r\n");
                return;
            }

            var proc = _webProcService.StartOrAttach(
                exePath,
                onOutput: text => this.Invoke((Action)(() => Api_Results.AppendText(text + Environment.NewLine))),
                onError: text => this.Invoke((Action)(() => Api_Results.AppendText(text + Environment.NewLine))),
                onExited: () => this.Invoke((Action)(() => Api_Results.AppendText("[WebTichHop exited]" + Environment.NewLine)))
            );
            if (proc == null) return;

            // Sau khi dịch vụ nền khởi chạy, thử refresh lại danh sách thiết bị
            TryRefreshConnectedDevices();
        }

        /// <summary>
        /// Gửi thông tin workstation (name & link) lên server qua HTTP POST.
        /// </summary>
        private async void Send_Click(object sender, EventArgs e)
        {
            StatusLabel.Enabled = false;
            StatusLabel.Text = "Waiting...";
            if (!Services.ValidationService.ValidateSendInputs(IpWs.Text, LocationTb.Text, IpWstTb.Text, KeyTb.Text, out var err))
            {
                StatusLabel.ForeColor = Color.Red;
                StatusLabel.Text = err;
                return;
            }
            // Gửi dữ liệu sang server qua ApiService
            var result = await _apiService.SendWorkstationAsync(
                serverHostOrUrl: IpWs.Text,
                useSsl: SSLCheck1.Checked,
                location: LocationTb.Text,
                workstationLink: IpWstTb.Text,
                apiKey: KeyTb.Text
            );

            if (result.Success)
            {
                StatusLabel.ForeColor = Color.Black;
                StatusLabel.Text = "Send to server success!";
            }
            else
            {
                StatusLabel.ForeColor = Color.Red;
                StatusLabel.Text = string.IsNullOrWhiteSpace(result.Message) ? "Send failed" : result.Message;
            }

            // Lưu cấu hình qua ConfigService
            var cfg = new Services.ApiConfig
            {
                MetricsUrl = (SSLCheck2.Checked ? "https://" : "http://") + IpTb.Text,
                ApiKey = KeyTb.Text,
                Location = LocationTb.Text,
                WorkstationUrl = (SSLCheck1.Checked ? "https://" : "http://") + IpWs.Text,
                PatientInfoUrl = (SSLCheck3.Checked ? "https://" : "http://") + IpPt.Text
            };
            _configService.Save(cfg);
        }

        /// <summary>
        /// Load cấu hình API từ file APIConfig.txt khi form load.
        /// </summary>
        private void Form1_Load(object sender, EventArgs e)
        {
            LoadConfigIntoUI();
            // Setup file-based log tailing for existing process logs
            var logPath = IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory,
                "LogSystem", DateTime.Now.ToString("yyyy"), DateTime.Now.ToString("MM"), DateTime.Now.ToString("dd"),
                "SystemLogNew.log");
            var logDir = IO.Path.GetDirectoryName(logPath);
            if (!string.IsNullOrEmpty(logDir) && !IO.Directory.Exists(logDir)) IO.Directory.CreateDirectory(logDir);
            // Ensure log file exists so watcher picks up changes
            if (!IO.File.Exists(logPath)) IO.File.WriteAllText(logPath, "");
            //var watcher = new IO.FileSystemWatcher(logDir, IO.Path.GetFileName(logPath))
            //{
            //    NotifyFilter = IO.NotifyFilters.LastWrite | IO.NotifyFilters.Size | IO.NotifyFilters.FileName
            //};
            //watcher.Changed += OnLogFileChanged;
            //watcher.Created += OnLogFileChanged;
            //watcher.EnableRaisingEvents = true;
        }
        int IsfirstLocationTb = 0;
        private void LocationTb_TextChanged(object sender, EventArgs e)
        {
            if (IsfirstLocationTb == 0)
            {
                IsfirstLocationTb = 1;
                LocationTb.Text = "";
            }
            bool hasDiacritics = Services.ValidationService.ContainsDiacritics(LocationTb.Text);
            //CheckTextLabel.ForeColor = Color.Red;
            //CheckTextLabel.Text = hasDiacritics ? "*** Chuỗi nhập vào cần không có dấu" : "";
            Send.Enabled = hasDiacritics ? false : true;
        }

        private void label2_Click(object sender, EventArgs e)
        {

        }

        private void comboBox1_SelectedIndexChanged_1(object sender, EventArgs e)
        {
            IpWstTb.Text = Services.NetworkSelectionService.GetIpForSelection(comboBox1.SelectedItem?.ToString());
        }

        private async void bt_verify_Click(object sender, EventArgs e)
        {
            try
            {
                if (_dataService == null)
                {
                    MessageBox.Show("DataService chưa được khởi tạo!", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    return;
                }
                if (metricsDgv == null)
                {
                    MessageBox.Show("DataGridView chưa được khởi tạo!", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    return;
                }
                var selectedMetrics = Services.MetricsSelectionService.GetSelectedMetrics(metricsDgv);
                if (selectedMetrics.Count == 0)
                {
                    MessageBox.Show("Vui lòng chọn ít nhất một metric để gửi!", "Warning", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return;
                }
                if (string.IsNullOrEmpty(_selectedBarcode))
                {
                    MessageBox.Show("Vui lòng chọn barcode!", "Warning", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return;
                }
                var test = _dataService.GetTestByBarcode(_selectedBarcode);
                if (test == null)
                {
                    MessageBox.Show("Không tìm thấy thông tin test!", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    return;
                }
                long updatedAt = Convert.ToInt64(test["UpdatedAt"]);
                string jsonString = _metricsService.BuildMetricsJson(
                    _selectedBarcode,
                    test["DeviceCode"].ToString(),
                    updatedAt,
                    selectedMetrics
                );
                Console.WriteLine($"Sending data: {jsonString}");
                var result = await _metricsSenderService.SendAsync(jsonString);
                if (result.Success)
                {
                    MessageBox.Show("Gửi dữ liệu thành công!", "Success", MessageBoxButtons.OK, MessageBoxIcon.Information);
                }
                else
                {
                    var details = string.IsNullOrWhiteSpace(result.ResponseBody) ? result.Message : result.ResponseBody;
                    MessageBox.Show($"Lỗi khi gửi dữ liệu: {result.StatusCode}\n{details}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi gửi dữ liệu: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void metricsDgv_CellContentClick(object sender, DataGridViewCellEventArgs e)
        {

        }

        /// <summary>
        /// Lưu cấu hình API vào APIConfig.txt.
        /// </summary>
        private void bt_save_Click(object sender, EventArgs e)
        {
            var cfg = new Services.ApiConfig
            {
                MetricsUrl = (SSLCheck2.Checked ? "https://" : "http://") + IpTb.Text,
                ApiKey = KeyTb.Text,
                Location = LocationTb.Text,
                WorkstationUrl = (SSLCheck1.Checked ? "https://" : "http://") + IpWs.Text,
                PatientInfoUrl = (SSLCheck3.Checked ? "https://" : "http://") + IpPt.Text
            };
            _configService.Save(cfg);
            StatusLabel.Text = "Saved configuration successfully!";
        }

        /// <summary>
        /// Đóng process WebTichHop khi nhấn nút.
        /// </summary>
        private void bt_closeapi_Click(object sender, EventArgs e)
        {
            if (_webProcService.IsRunning)
            {
                var confirm = MessageBox.Show(
                    "Lưu ý chương trình cần hoạt động để có thể thu được dữ liệu?",
                    "Xác nhận đóng",
                    MessageBoxButtons.YesNo,
                    MessageBoxIcon.Question
                );
                if (confirm == DialogResult.Yes)
                {
                    _webProcService.Close();
                    Api_Results.Text = "WebTichHop process closed.";
                }
                else
                {
                    Api_Results.Text = "Close cancelled.";
                }
            }
            else
            {
                Api_Results.Text = "WebTichHop process is not running or has already exited.";
            }
        }

        /// <summary>
        /// Ẩn form xuống system tray khi minimize.
        /// </summary>
        private void Form1_Resize(object sender, EventArgs e)
        {

        }

        /// <summary>
        /// Hiện lại form khi click "Mở" trên tray icon.
        /// </summary>
        private void OnOpenClicked(object sender, EventArgs e)
        {
            this.Show();
            this.WindowState = FormWindowState.Normal;
            trayIcon.Visible = false;
        }

        /// <summary>
        /// Thoát ứng dụng khi chọn "Thoát" trên tray icon.
        /// </summary>
        private void OnExitClicked(object sender, EventArgs e)
        {
            var result = MessageBox.Show(
                "Bạn có chắc muốn đóng ứng dụng? \nNếu đóng ứng dụng sẽ không thể kết nối và lấy dữ liệu từ các thiết bị nữa!",
                "Xác nhận thoát",
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Question);

            if (result != DialogResult.Yes) return;

            _isExisting = true;
            Application.Exit();
        }

        /// <summary>
        /// Xác nhận đóng form; nếu Yes kill WebTichHop process.
        /// </summary>
        private void Form1_FormClosing(object sender, FormClosingEventArgs e)
        {
            if (!_isExisting && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                this.Hide();
                trayIcon.Visible = true;
                return;
            }

            try
            {
                // Check if auto-restart is enabled before closing
                var settings = _appSettingsService?.Load();
                if (settings?.AutoRestartApp == true && e.CloseReason != CloseReason.ApplicationExitCall)
                {
                    // Schedule restart after cleanup
                    var exePath = System.Reflection.Assembly.GetExecutingAssembly().Location;
                    if (exePath.EndsWith(".dll"))
                    {
                        exePath = exePath.Replace(".dll", ".exe");
                    }

                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo
                    {
                        FileName = exePath,
                        UseShellExecute = true
                    });
                }

                _devicesRefreshTimer?.Stop(); _devicesRefreshTimer?.Dispose();
                _cleanupTimer?.Stop(); _cleanupTimer?.Dispose();
                _webProcService?.Close();
                if (trayIcon != null) { trayIcon.Visible = false; trayIcon.Dispose(); }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi đóng ứng dụng: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void bt_open_Click(object sender, EventArgs e)
        {
            Form1_Shown(sender, e);
        }

        /// <summary>
        /// Load cấu hình từ ConfigService và đổ vào UI.
        /// </summary>
        private void LoadConfigIntoUI()
        {
            try
            {
                var cfg = _configService.Load();
                if (!string.IsNullOrWhiteSpace(cfg.MetricsUrl))
                {
                    bool mSsl = cfg.MetricsUrl.StartsWith("https://");
                    SSLCheck2.Checked = mSsl;
                    IpTb.Text = mSsl ? cfg.MetricsUrl.Substring("https://".Length) : cfg.MetricsUrl.Substring("http://".Length);
                }
                KeyTb.Text = cfg.ApiKey ?? string.Empty;
                LocationTb.Text = cfg.Location ?? string.Empty;
                if (!string.IsNullOrWhiteSpace(cfg.WorkstationUrl))
                {
                    bool wsSsl = cfg.WorkstationUrl.StartsWith("https://");
                    SSLCheck1.Checked = wsSsl;
                    IpWs.Text = wsSsl ? cfg.WorkstationUrl.Substring("https://".Length) : cfg.WorkstationUrl.Substring("http://".Length);
                }
                if (!string.IsNullOrWhiteSpace(cfg.PatientInfoUrl))
                {
                    bool ptSsl = cfg.PatientInfoUrl.StartsWith("https://");
                    SSLCheck3.Checked = ptSsl;
                    IpPt.Text = ptSsl ? cfg.PatientInfoUrl.Substring("https://".Length) : cfg.PatientInfoUrl.Substring("http://".Length);
                }
            }
            catch { /* ignore */ }
        }

        private bool ValidateSendInputs()
        {
            if (!Services.ValidationService.ValidateSendInputs(IpWs.Text, LocationTb.Text, IpWstTb.Text, KeyTb.Text, out var err))
            {
                StatusLabel.ForeColor = Color.Red;
                StatusLabel.Text = err;
                return false;
            }
            return true;
        }

        private void DevicesRefreshTimer_Tick(object sender, EventArgs e)
        {
            TryRefreshConnectedDevices();
        }

        private bool _isRefreshingResults;
        private void RefreshResultBindings()
        {
            if (_uiDataService == null || _isRefreshingResults) return;

            try
            {
                _isRefreshingResults = true;

                var previousDevice = _selectedDeviceName;
                var previousBarcode = _selectedBarcode;

                deviceListView.BeginUpdate();
                deviceListView.ItemSelectionChanged -= DeviceListView_ItemSelectionChanged;
                _uiDataService.PopulateDeviceList(deviceListView);

                ListViewItem? deviceItem = null;
                if (!string.IsNullOrWhiteSpace(previousDevice))
                {
                    deviceItem = deviceListView.Items.Cast<ListViewItem>()
                        .FirstOrDefault(i => string.Equals(i.Text, previousDevice, StringComparison.OrdinalIgnoreCase));
                }

                if (deviceItem == null && deviceListView.Items.Count > 0)
                {
                    deviceItem = deviceListView.Items[0];
                }

                deviceListView.SelectedItems.Clear();
                if (deviceItem != null)
                {
                    deviceItem.Selected = true;
                    deviceItem.Focused = true;
                    _selectedDeviceName = deviceItem.Text;
                    previousDevice = _selectedDeviceName;
                }
                else
                {
                    _selectedDeviceName = string.Empty;
                }

                deviceListView.ItemSelectionChanged += DeviceListView_ItemSelectionChanged;
                deviceListView.EndUpdate();

                if (string.IsNullOrWhiteSpace(_selectedDeviceName))
                {
                    barcodeDgv.Rows.Clear();
                    metricsDgv.Rows.Clear();
                    _selectedBarcode = string.Empty;
                    return;
                }

                barcodeDgv.CellClick -= BarcodeDgv_CellClick;
                _uiDataService.PopulateBarcodes(barcodeDgv, _selectedDeviceName);

                DataGridViewRow? barcodeRow = null;
                if (!string.IsNullOrWhiteSpace(previousBarcode))
                {
                    barcodeRow = barcodeDgv.Rows.Cast<DataGridViewRow>()
                        .FirstOrDefault(r =>
                        {
                            var value = r.Cells["Barcode"].Value?.ToString();
                            return string.Equals(value, previousBarcode, StringComparison.OrdinalIgnoreCase);
                        });
                }

                if (barcodeRow == null && barcodeDgv.Rows.Count > 0)
                {
                    barcodeRow = barcodeDgv.Rows[0];
                }

                barcodeDgv.ClearSelection();
                if (barcodeRow != null)
                {
                    barcodeRow.Selected = true;
                    var barcodeCell = barcodeRow.Cells["Barcode"];
                    if (barcodeCell != null)
                    {
                        barcodeDgv.CurrentCell = barcodeCell;
                        _selectedBarcode = barcodeCell.Value?.ToString() ?? string.Empty;
                    }
                }
                else
                {
                    _selectedBarcode = string.Empty;
                }
                barcodeDgv.CellClick += BarcodeDgv_CellClick;

                metricsDgv.CellClick -= MetricsDgv_CellClick;
                metricsDgv.CellValueChanged -= MetricsDgv_CellValueChanged;

                if (!string.IsNullOrWhiteSpace(_selectedDeviceName) && !string.IsNullOrWhiteSpace(_selectedBarcode))
                {
                    _uiDataService.PopulateMetricsGrid(metricsDgv, _selectedBarcode, _selectedDeviceName);
                }
                else
                {
                    metricsDgv.Rows.Clear();
                }

                metricsDgv.CellClick += MetricsDgv_CellClick;
                metricsDgv.CellValueChanged += MetricsDgv_CellValueChanged;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"RefreshResultBindings failed: {ex.Message}");
            }
            finally
            {
                _isRefreshingResults = false;
            }
        }

        private void RefreshMenu_Opening(object sender, CancelEventArgs e)
        {
            _refreshTargetControl = _refreshMenu?.SourceControl;
        }

        private void RefreshContextMenu_Click(object? sender, EventArgs e)
        {
            if (_refreshTargetControl == null) return;

            if (_refreshTargetControl == dgvConnectors)
            {
                TryRefreshConnectedDevices();
            }
            else if (_refreshTargetControl == deviceListView ||
                     _refreshTargetControl == barcodeDgv ||
                     _refreshTargetControl == metricsDgv)
            {
                RefreshResultBindings();
            }
            else
            {
                TryRefreshConnectedDevices();
            }

            _refreshTargetControl = null;
        }

        private void TryRefreshConnectedDevices()
        {
            try
            {
                // Hiện thị các thiết bị đang kết nối (check=false) từ dictionary/HTTP
                Services.DeviceRuntimeService.PopulateConnectedDevicesGrid(dgvConnectors);

                // Humanize & Format data for better readability
                HumanizeDeviceData();

                RefreshResultBindings();
            }
            catch (Exception ex)
            {
                // Tránh spam lỗi nếu WebTichHop chạy ở tiến trình khác không truy cập được state
                Console.WriteLine($"Refresh connected devices failed: {ex.Message}");
            }
        }

        /// <summary>
        /// Format và humanize dữ liệu trong DataGridView để người dùng dễ đọc
        /// - Thêm status indicator (emoji/color)
        /// - Format tên thiết bị
        /// - Rút gọn thông tin kết nối
        /// - Colorize status
        /// </summary>
        private void HumanizeDeviceData()
        {
            foreach (DataGridViewRow row in dgvConnectors.Rows)
            {
                try
                {
                    // Get raw data from existing columns
                    var protocol = row.Cells["Protocol"]?.Value?.ToString() ?? "";
                    // Get Key from hidden column (created in PopulateConnectedDevicesGrid)
                    var key = row.Cells["Key"]?.Value?.ToString() ?? "";

                    // 1. STATUS INDICATOR - Visual cue with color
                    var statusIndicatorCell = row.Cells["StatusIndicator"];
                    if (statusIndicatorCell != null)
                    {
                        // Connected devices get green indicator
                        statusIndicatorCell.Value = "●";
                        statusIndicatorCell.Style.ForeColor = Color.FromArgb(34, 197, 94); // Green
                    }

                    // 2. DEVICE NAME - Use friendly name or fallback to protocol
                    var deviceNameCell = row.Cells["DeviceName"];
                    if (deviceNameCell != null && string.IsNullOrEmpty(deviceNameCell.Value?.ToString()))
                    {
                        deviceNameCell.Value = string.IsNullOrEmpty(key) ?
                            $"{protocol} Device" :
                            FormatDeviceName(key);
                    }

                    // 3. CONNECTION TYPE - Shorten and format
                    var connectionCell = row.Cells["ConnectionType"];
                    if (connectionCell != null && string.IsNullOrEmpty(connectionCell.Value?.ToString()))
                    {
                        connectionCell.Value = FormatConnectionType(protocol, key);
                    }

                    // 4. PROTOCOL - Keep simple
                    var protocolCell = row.Cells["Protocol"];
                    if (protocolCell != null && string.IsNullOrEmpty(protocolCell.Value?.ToString()))
                    {
                        protocolCell.Value = protocol.ToUpper();
                    }

                    // 5. STATUS TEXT - Humanize with color
                    var statusTextCell = row.Cells["StatusText"];
                    if (statusTextCell != null)
                    {
                        statusTextCell.Value = "Connected";
                        statusTextCell.Style.ForeColor = Color.FromArgb(34, 197, 94); // Green
                        statusTextCell.Style.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
                    }

                    // 6. ACTIONS BUTTON
                    var actionsCell = row.Cells["Actions"];
                    if (actionsCell != null)
                    {
                        actionsCell.Value = "Disconnect";
                        actionsCell.Style.ForeColor = Color.FromArgb(100, 116, 139);
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"Error humanizing row: {ex.Message}");
                }
            }
        }

        /// <summary>
        /// Format device name để dễ đọc
        /// VD: "192.168.1.100:8080" → "Device 192.168.1.100"
        /// </summary>
        private string FormatDeviceName(string key)
        {
            if (string.IsNullOrWhiteSpace(key)) return "Unknown Device";

            // If it's an IP address with port, extract IP only
            if (key.Contains(":"))
            {
                var parts = key.Split(':');
                return $"Device {parts[0]}";
            }

            // If it's a COM port, format nicely
            if (key.StartsWith("COM", StringComparison.OrdinalIgnoreCase))
            {
                return $"Serial {key.ToUpper()}";
            }

            return $"Device {key}";
        }

        /// <summary>
        /// Format connection type để ngắn gọn và dễ hiểu
        /// </summary>
        private string FormatConnectionType(string protocol, string key)
        {
            if (string.IsNullOrWhiteSpace(key)) return protocol.ToUpper();

            // For TCP connections
            if (protocol.Equals("TCP", StringComparison.OrdinalIgnoreCase))
            {
                if (key.Contains(":"))
                {
                    return key; // Already formatted as IP:Port
                }
                return $"{protocol} - {key}";
            }

            // For Serial connections
            if (protocol.Equals("SERIAL", StringComparison.OrdinalIgnoreCase) ||
                key.StartsWith("COM", StringComparison.OrdinalIgnoreCase))
            {
                return key.ToUpper();
            }

            return $"{key}";
        }

        private async void bt_opendevice_Click(object sender, EventArgs e)
        {
            try
            {
                // Read API port from logger_config.txt (default 5000)
                string port = "5000";
                try
                {
                    string cfgPath = IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logger_config.txt");
                    if (IO.File.Exists(cfgPath))
                    {
                        foreach (var line in IO.File.ReadLines(cfgPath))
                        {
                            if (line.StartsWith("APIConfigPort="))
                            {
                                var p = line.Substring("APIConfigPort=".Length).Trim();
                                if (!string.IsNullOrWhiteSpace(p)) port = p;
                                break;
                            }
                        }
                    }
                }
                catch { /* ignore, keep default */ }

                string url = $"http://127.0.0.1:{port}/api/log/autoconnect/";
                using (var client = new System.Net.Http.HttpClient { Timeout = TimeSpan.FromSeconds(15) })
                {
                    var resp = await client.PostAsync(url, new System.Net.Http.StringContent("", Encoding.UTF8, "application/json"));
                    var body = await resp.Content.ReadAsStringAsync();
                    if (!resp.IsSuccessStatusCode)
                    {
                        MessageBox.Show($"Tự động kết nối thất bại: {(int)resp.StatusCode}\n{body}", "Lỗi", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    }
                    else
                    {
                        Api_Results.AppendText((string.IsNullOrWhiteSpace(body) ? "Auto-connect triggered." : body) + Environment.NewLine);
                    }
                }

                // Refresh devices after attempting auto-connect
                TryRefreshConnectedDevices();

                // Hiển thị thông báo
                MessageBox.Show("Đã bắt đầu tự động kết nối với thiết bị.", "Thông báo", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi tự động kết nối: {ex.Message}", "Lỗi", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private async void bt_closedevice_Click(object sender, EventArgs e)
        {
            try
            {
                if (dgvConnectors == null || (dgvConnectors.CurrentRow == null && dgvConnectors.SelectedRows.Count == 0))
                {
                    MessageBox.Show("Vui lòng chọn một thiết bị để ngắt kết nối.", "Thông báo", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }

                var row = dgvConnectors.CurrentRow ?? dgvConnectors.SelectedRows[0];
                var protocol = row?.Cells["Protocol"]?.Value?.ToString() ?? string.Empty;
                var key = row?.Cells["Key"]?.Value?.ToString() ?? string.Empty;
                if (string.IsNullOrWhiteSpace(protocol) || string.IsNullOrWhiteSpace(key))
                {
                    MessageBox.Show("Không lấy được thông tin thiết bị (Protocol/Key).", "Lỗi", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    return;
                }

                var confirm = MessageBox.Show($"Bạn có chắc muốn ngắt kết nối thiết bị?\nProtocol: {protocol}\nKey: {key}", "Xác nhận", MessageBoxButtons.YesNo, MessageBoxIcon.Question);
                if (confirm != DialogResult.Yes) return;

                // Read API port from logger_config.txt (default 5000)
                string port = "5000";
                try
                {
                    string cfgPath = IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logger_config.txt");
                    if (IO.File.Exists(cfgPath))
                    {
                        foreach (var line in IO.File.ReadLines(cfgPath))
                        {
                            if (line.StartsWith("APIConfigPort="))
                            {
                                var p = line.Substring("APIConfigPort=".Length).Trim();
                                if (!string.IsNullOrWhiteSpace(p)) port = p;
                                break;
                            }
                        }
                    }
                }
                catch { /* ignore, keep default */ }

                string url = $"http://127.0.0.1:{port}/api/log/disconnect";
                var payload = new { protocol = protocol, key = key };
                string json = JsonSerializer.Serialize(payload);

                using (var client = new System.Net.Http.HttpClient { Timeout = TimeSpan.FromSeconds(10) })
                using (var content = new System.Net.Http.StringContent(json, Encoding.UTF8, "application/json"))
                {
                    var resp = await client.PostAsync(url, content);
                    var body = await resp.Content.ReadAsStringAsync();
                    if (resp.IsSuccessStatusCode)
                    {
                        MessageBox.Show(string.IsNullOrWhiteSpace(body) ? "Đã ngắt kết nối thiết bị thành công." : body, "Thành công", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    }
                    else
                    {
                        MessageBox.Show($"Ngắt kết nối thất bại: {(int)resp.StatusCode}\n{body}", "Lỗi", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    }
                }

                // Refresh devices after disconnect
                TryRefreshConnectedDevices();
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi ngắt kết nối thiết bị: {ex.Message}", "Lỗi", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void bt_ClosingPrograms_Click(object sender, EventArgs e)
        {
            var result = MessageBox.Show("Bạn có chắc muốn đóng ứng dụng? \nNếu đóng ứng dụng sẽ không thể kết nối và lấy dữ liệu từ các thiết bị nữa!", "Xác nhận thoát", MessageBoxButtons.YesNo, MessageBoxIcon.Question);
            if (result != DialogResult.Yes) return;

            _isExisting = true;

            Application.Exit();
        }

        private void groupBoxActions2_Enter(object sender, EventArgs e)
        {

        }

        /// <summary>
        /// Check if app should start in hidden mode
        /// </summary>
        private void CheckStartHiddenMode()
        {
            try
            {
                var settings = _appSettingsService.Load();
                var args = Environment.GetCommandLineArgs();

                // Start hidden if setting is enabled or if started with --hidden argument
                if (settings.StartHidden || args.Any(arg => arg.Equals("--hidden", StringComparison.OrdinalIgnoreCase)))
                {
                    this.WindowState = FormWindowState.Minimized;
                    this.ShowInTaskbar = false;
                    trayIcon.Visible = true;
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error checking start hidden mode: {ex.Message}");
            }
        }

        #region TabPage4 - Settings Implementation

        /// <summary>
        /// Load app settings into UI controls
        /// </summary>
        private void LoadAppSettings()
        {
            try
            {
                var settings = _appSettingsService.Load();
                cbRunAtStartup.Checked = settings.RunAtStartup;
                cbStartHidden.Checked = settings.StartHidden;
                cbAutoRestartApp.Checked = settings.AutoRestartApp;
                cbAutoRestartApi.Checked = settings.AutoRestartApi;
                nudApiPort.Value = settings.ApiPort;
                txtWebTichHopPath.Text = settings.WebTichHopPath;
                nudRetentionDays.Value = settings.RetentionDays;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error loading app settings: {ex.Message}");
            }
        }

        /// <summary>
        /// Save current UI settings
        /// </summary>
        private void SaveAppSettings()
        {
            try
            {
                var settings = new Services.AppSettings
                {
                    RunAtStartup = cbRunAtStartup.Checked,
                    StartHidden = cbStartHidden.Checked,
                    AutoRestartApp = cbAutoRestartApp.Checked,
                    AutoRestartApi = cbAutoRestartApi.Checked,
                    ApiPort = (int)nudApiPort.Value,
                    WebTichHopPath = txtWebTichHopPath.Text,
                    RetentionDays = (int)nudRetentionDays.Value
                };
                _appSettingsService.Save(settings);
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi lưu cài đặt: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        // Application Startup Event Handlers
        private void cbRunAtStartup_CheckedChanged(object sender, EventArgs e)
        {
            SaveAppSettings();
            MessageBox.Show(
                cbRunAtStartup.Checked
                    ? "Ứng dụng sẽ khởi động cùng Windows"
                    : "Đã tắt khởi động cùng Windows",
                "Thông báo", MessageBoxButtons.OK, MessageBoxIcon.Information);
        }

        private void cbStartHidden_CheckedChanged(object sender, EventArgs e)
        {
            SaveAppSettings();
        }

        // Stability Event Handlers  
        private void cbAutoRestartApp_CheckedChanged(object sender, EventArgs e)
        {
            SaveAppSettings();
        }

        private void cbAutoRestartApi_CheckedChanged(object sender, EventArgs e)
        {
            SaveAppSettings();
        }

        // Connectivity & Paths Event Handlers
        private void btnSaveApiPort_Click(object sender, EventArgs e)
        {
            try
            {
                _appSettingsService.SaveApiPortToConfig((int)nudApiPort.Value);
                SaveAppSettings();
                MessageBox.Show($"Đã lưu API port: {nudApiPort.Value}", "Thành công", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi lưu API port: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void btnBrowseExe_Click(object sender, EventArgs e)
        {
            using (var openFileDialog = new OpenFileDialog())
            {
                openFileDialog.Filter = "Executable files (*.exe)|*.exe|All files (*.*)|*.*";
                openFileDialog.Title = "Chọn file WebTichHop.exe";
                openFileDialog.InitialDirectory = AppDomain.CurrentDomain.BaseDirectory;

                if (openFileDialog.ShowDialog() == DialogResult.OK)
                {
                    txtWebTichHopPath.Text = openFileDialog.FileName;
                    SaveAppSettings();
                }
            }
        }

        private async void btnTestApi_Click(object sender, EventArgs e)
        {
            try
            {
                var port = (int)nudApiPort.Value;
                var url = $"http://127.0.0.1:{port}/api/health";

                using (var client = new System.Net.Http.HttpClient { Timeout = TimeSpan.FromSeconds(5) })
                {
                    var response = await client.GetAsync(url);
                    if (response.IsSuccessStatusCode)
                    {
                        MessageBox.Show($"API đang hoạt động tại port {port}", "Thành công", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    }
                    else
                    {
                        MessageBox.Show($"API không phản hồi (Status: {response.StatusCode})", "Cảnh báo", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    }
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Không thể kết nối tới API: {ex.Message}", "Lỗi", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private async void btnCheckPort_Click(object sender, EventArgs e)
        {
            try
            {
                var port = (int)nudApiPort.Value;
                using (var tcpClient = new System.Net.Sockets.TcpClient())
                {
                    await tcpClient.ConnectAsync("127.0.0.1", port);
                    MessageBox.Show($"Port {port} đang được sử dụng", "Thông báo", MessageBoxButtons.OK, MessageBoxIcon.Information);
                }
            }
            catch
            {
                MessageBox.Show($"Port {nudApiPort.Value} không được sử dụng", "Thông báo", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
        }

        private async void btnPing_Click(object sender, EventArgs e)
        {
            try
            {
                using (var ping = new System.Net.NetworkInformation.Ping())
                {
                    var reply = await ping.SendPingAsync("127.0.0.1", 3000);
                    if (reply.Status == System.Net.NetworkInformation.IPStatus.Success)
                    {
                        MessageBox.Show($"Ping thành công: {reply.RoundtripTime}ms", "Thông báo", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    }
                    else
                    {
                        MessageBox.Show($"Ping thất bại: {reply.Status}", "Lỗi", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    }
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi ping: {ex.Message}", "Lỗi", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        // Data & Logs Event Handlers
        private void btnApplyRetention_Click(object sender, EventArgs e)
        {
            try
            {
                var deletedCount = _appSettingsService.CleanupOldLogs((int)nudRetentionDays.Value);
                SaveAppSettings();
                MessageBox.Show($"Đã xóa {deletedCount} file log cũ", "Thành công", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi xóa log cũ: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void btnOpenLogs_Click(object sender, EventArgs e)
        {
            try
            {
                var logsPath = _appSettingsService.GetLogsPath();
                if (Directory.Exists(logsPath))
                {
                    System.Diagnostics.Process.Start("explorer.exe", logsPath);
                }
                else
                {
                    MessageBox.Show("Thư mục log không tồn tại", "Thông báo", MessageBoxButtons.OK, MessageBoxIcon.Information);
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi mở thư mục log: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void btnClearOldLogs_Click(object sender, EventArgs e)
        {
            var confirm = MessageBox.Show(
                $"Bạn có chắc muốn xóa tất cả log cũ hơn {nudRetentionDays.Value} ngày?",
                "Xác nhận", MessageBoxButtons.YesNo, MessageBoxIcon.Question);

            if (confirm == DialogResult.Yes)
            {
                btnApplyRetention_Click(sender, e);
            }
        }

        private void btnExportConfig_Click(object sender, EventArgs e)
        {
            try
            {
                using (var saveFileDialog = new SaveFileDialog())
                {
                    saveFileDialog.Filter = "JSON files (*.json)|*.json|All files (*.*)|*.*";
                    saveFileDialog.Title = "Xuất cấu hình";
                    saveFileDialog.FileName = $"LisConsoleConfig_{DateTime.Now:yyyyMMdd_HHmmss}.json";

                    if (saveFileDialog.ShowDialog() == DialogResult.OK)
                    {
                        var settings = _appSettingsService.Load();
                        var apiConfig = _configService.Load();

                        var exportData = new
                        {
                            AppSettings = settings,
                            ApiConfig = apiConfig,
                            ExportedAt = DateTime.Now
                        };

                        var json = System.Text.Json.JsonSerializer.Serialize(exportData, new System.Text.Json.JsonSerializerOptions { WriteIndented = true });
                        File.WriteAllText(saveFileDialog.FileName, json);

                        MessageBox.Show("Xuất cấu hình thành công!", "Thành công", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    }
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi xuất cấu hình: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void btnImportConfig_Click(object sender, EventArgs e)
        {
            try
            {
                using (var openFileDialog = new OpenFileDialog())
                {
                    openFileDialog.Filter = "JSON files (*.json)|*.json|All files (*.*)|*.*";
                    openFileDialog.Title = "Nhập cấu hình";

                    if (openFileDialog.ShowDialog() == DialogResult.OK)
                    {
                        var json = File.ReadAllText(openFileDialog.FileName);
                        using (var document = System.Text.Json.JsonDocument.Parse(json))
                        {
                            if (document.RootElement.TryGetProperty("AppSettings", out var appSettingsElement))
                            {
                                var settings = System.Text.Json.JsonSerializer.Deserialize<Services.AppSettings>(appSettingsElement.GetRawText());
                                _appSettingsService.Save(settings);
                                LoadAppSettings(); // Reload UI
                            }

                            if (document.RootElement.TryGetProperty("ApiConfig", out var apiConfigElement))
                            {
                                var apiConfig = System.Text.Json.JsonSerializer.Deserialize<Services.ApiConfig>(apiConfigElement.GetRawText());
                                _configService.Save(apiConfig);
                                LoadConfigIntoUI(); // Reload UI
                            }
                        }

                        MessageBox.Show("Nhập cấu hình thành công!", "Thành công", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    }
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Lỗi khi nhập cấu hình: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        #endregion

        private void btnDevicesTab_Click(object sender, EventArgs e)
        {

        }
    }
}
