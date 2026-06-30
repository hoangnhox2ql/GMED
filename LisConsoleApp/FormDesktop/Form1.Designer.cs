using System.Windows.Forms;

namespace FormDesktop
{
    partial class Form1
    {
        /// <summary>
        ///  Required designer variable.
        /// </summary>
        private System.ComponentModel.IContainer components = null;

        /// <summary>
        ///  Clean up any resources being used.
        /// </summary>
        /// <param name="disposing">true if managed resources should be disposed; otherwise, false.</param>
        protected override void Dispose(bool disposing)
        {
            if (disposing && (components != null))
            {
                components.Dispose();
            }
            base.Dispose(disposing);
        }

        #region Windows Form Designer generated code

        /// <summary>
        ///  Required method for Designer support - do not modify
        ///  the contents of this method with the code editor.
        /// </summary>
        private void InitializeComponent()
        {
            DataGridViewCellStyle dataGridViewCellStyle1 = new DataGridViewCellStyle();
            DataGridViewCellStyle dataGridViewCellStyle2 = new DataGridViewCellStyle();
            DataGridViewCellStyle dataGridViewCellStyle3 = new DataGridViewCellStyle();
            System.ComponentModel.ComponentResourceManager resources = new System.ComponentModel.ComponentResourceManager(typeof(Form1));
            tabConfig = new TabControl();
            tabPage1 = new TabPage();
            groupBoxResults = new GroupBox();
            StatusLabel = new TextBox();
            groupBoxActions = new GroupBox();
            bt_save = new Button();
            Send = new Button();
            groupBoxAPIs = new GroupBox();
            SSLCheck3 = new CheckBox();
            SSLCheck1 = new CheckBox();
            label7 = new Label();
            IpWs = new TextBox();
            label6 = new Label();
            IpPt = new TextBox();
            label5 = new Label();
            IpTb = new TextBox();
            SSLCheck2 = new CheckBox();
            groupBoxConfig = new GroupBox();
            LocationTb = new TextBox();
            KeyTb = new TextBox();
            label4 = new Label();
            label3 = new Label();
            comboBox1 = new ComboBox();
            label2 = new Label();
            IpWstTb = new TextBox();
            label1 = new Label();
            tabPage2 = new TabPage();
            groupBoxActions2 = new GroupBox();
            bt_verify = new Button();
            groupBoxTestDetails = new GroupBox();
            metricsDgv = new DataGridView();
            groupBoxSamples = new GroupBox();
            barcodeDgv = new DataGridView();
            groupBoxDevices = new GroupBox();
            deviceListView = new ListView();
            tabPage3 = new TabPage();
            groupBoxLogs = new GroupBox();
            Api_Results = new TextBox();
            groupBoxConnectorList = new GroupBox();
            dgvConnectors = new DataGridView();
            panelDeviceHeader = new Panel();
            btnDelete = new Button();
            btnUpdate = new Button();
            btnDevicesTab = new Button();
            lblHeaderTitle = new Label();
            btnAddNew = new Button();
            tabPage4 = new TabPage();
            groupBoxDataLogs = new GroupBox();
            btnImportConfig = new Button();
            btnExportConfig = new Button();
            btnClearOldLogs = new Button();
            btnOpenLogs = new Button();
            btnApplyRetention = new Button();
            nudRetentionDays = new NumericUpDown();
            lblRetentionDays = new Label();
            groupBoxConnectivity = new GroupBox();
            btnPing = new Button();
            btnCheckPort = new Button();
            btnTestApi = new Button();
            btnBrowseExe = new Button();
            txtWebTichHopPath = new TextBox();
            lblWebTichHopPath = new Label();
            btnSaveApiPort = new Button();
            nudApiPort = new NumericUpDown();
            lblApiPort = new Label();
            groupBoxStability = new GroupBox();
            cbAutoRestartApi = new CheckBox();
            cbAutoRestartApp = new CheckBox();
            groupBoxStartup = new GroupBox();
            cbStartHidden = new CheckBox();
            cbRunAtStartup = new CheckBox();
            bt_ClosingPrograms = new Button();
            tabConfig.SuspendLayout();
            tabPage1.SuspendLayout();
            groupBoxResults.SuspendLayout();
            groupBoxActions.SuspendLayout();
            groupBoxAPIs.SuspendLayout();
            groupBoxConfig.SuspendLayout();
            tabPage2.SuspendLayout();
            groupBoxActions2.SuspendLayout();
            groupBoxTestDetails.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)metricsDgv).BeginInit();
            groupBoxSamples.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)barcodeDgv).BeginInit();
            groupBoxDevices.SuspendLayout();
            tabPage3.SuspendLayout();
            groupBoxLogs.SuspendLayout();
            groupBoxConnectorList.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)dgvConnectors).BeginInit();
            panelDeviceHeader.SuspendLayout();
            tabPage4.SuspendLayout();
            groupBoxDataLogs.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)nudRetentionDays).BeginInit();
            groupBoxConnectivity.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)nudApiPort).BeginInit();
            groupBoxStability.SuspendLayout();
            groupBoxStartup.SuspendLayout();
            SuspendLayout();
            // 
            // tabConfig
            // 
            tabConfig.Controls.Add(tabPage1);
            tabConfig.Controls.Add(tabPage2);
            tabConfig.Controls.Add(tabPage3);
            tabConfig.Controls.Add(tabPage4);
            tabConfig.Dock = DockStyle.Fill;
            tabConfig.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            tabConfig.HotTrack = true;
            tabConfig.ItemSize = new Size(200, 45);
            tabConfig.Location = new Point(0, 0);
            tabConfig.Name = "tabConfig";
            tabConfig.Padding = new Point(20, 10);
            tabConfig.SelectedIndex = 0;
            tabConfig.Size = new Size(1202, 753);
            tabConfig.SizeMode = TabSizeMode.Fixed;
            tabConfig.TabIndex = 0;
            // 
            // tabPage1
            // 
            tabPage1.BackColor = Color.FromArgb(240, 242, 247);
            tabPage1.Controls.Add(groupBoxResults);
            tabPage1.Controls.Add(groupBoxActions);
            tabPage1.Controls.Add(groupBoxAPIs);
            tabPage1.Controls.Add(groupBoxConfig);
            tabPage1.Location = new Point(4, 49);
            tabPage1.Name = "tabPage1";
            tabPage1.Padding = new Padding(20);
            tabPage1.Size = new Size(1194, 700);
            tabPage1.TabIndex = 0;
            tabPage1.Text = "🛠️ Cấu hình Workstation";
            // 
            // groupBoxResults
            // 
            groupBoxResults.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxResults.BackColor = Color.FromArgb(255, 255, 255);
            groupBoxResults.Controls.Add(StatusLabel);
            groupBoxResults.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxResults.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxResults.Location = new Point(20, 420);
            groupBoxResults.Name = "groupBoxResults";
            groupBoxResults.Padding = new Padding(15);
            groupBoxResults.Size = new Size(1154, 265);
            groupBoxResults.TabIndex = 42;
            groupBoxResults.TabStop = false;
            groupBoxResults.Text = " Kết quả kiểm tra";
            // 
            // StatusLabel
            // 
            StatusLabel.BackColor = Color.FromArgb(248, 250, 252);
            StatusLabel.BorderStyle = BorderStyle.None;
            StatusLabel.Dock = DockStyle.Fill;
            StatusLabel.Font = new Font("Consolas", 9F);
            StatusLabel.Location = new Point(15, 38);
            StatusLabel.Multiline = true;
            StatusLabel.Name = "StatusLabel";
            StatusLabel.ReadOnly = true;
            StatusLabel.ScrollBars = ScrollBars.Vertical;
            StatusLabel.Size = new Size(1124, 212);
            StatusLabel.TabIndex = 27;
            // 
            // groupBoxActions
            // 
            groupBoxActions.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxActions.BackColor = Color.FromArgb(255, 255, 255);
            groupBoxActions.Controls.Add(bt_save);
            groupBoxActions.Controls.Add(Send);
            groupBoxActions.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxActions.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxActions.Location = new Point(20, 335);
            groupBoxActions.Name = "groupBoxActions";
            groupBoxActions.Padding = new Padding(15);
            groupBoxActions.Size = new Size(1154, 77);
            groupBoxActions.TabIndex = 41;
            groupBoxActions.TabStop = false;
            // 
            // bt_save
            // 
            bt_save.BackColor = Color.FromArgb(25, 135, 84);
            bt_save.FlatAppearance.BorderSize = 0;
            bt_save.FlatAppearance.MouseDownBackColor = Color.FromArgb(19, 102, 64);
            bt_save.FlatAppearance.MouseOverBackColor = Color.FromArgb(22, 120, 75);
            bt_save.FlatStyle = FlatStyle.Flat;
            bt_save.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            bt_save.ForeColor = Color.White;
            bt_save.Location = new Point(630, 24);
            bt_save.Name = "bt_save";
            bt_save.Size = new Size(160, 35);
            bt_save.TabIndex = 38;
            bt_save.Text = " LƯU CẤU HÌNH";
            bt_save.UseVisualStyleBackColor = false;
            bt_save.Click += bt_save_Click;
            // 
            // Send
            // 
            Send.BackColor = Color.FromArgb(13, 110, 253);
            Send.FlatAppearance.BorderSize = 0;
            Send.FlatAppearance.MouseDownBackColor = Color.FromArgb(10, 88, 202);
            Send.FlatAppearance.MouseOverBackColor = Color.FromArgb(11, 99, 228);
            Send.FlatStyle = FlatStyle.Flat;
            Send.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            Send.ForeColor = Color.White;
            Send.Location = new Point(432, 24);
            Send.Name = "Send";
            Send.Size = new Size(160, 35);
            Send.TabIndex = 25;
            Send.Text = "KẾT NỐI";
            Send.UseVisualStyleBackColor = false;
            Send.Click += Send_Click;
            // 
            // groupBoxAPIs
            // 
            groupBoxAPIs.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxAPIs.BackColor = Color.FromArgb(255, 255, 255);
            groupBoxAPIs.Controls.Add(SSLCheck3);
            groupBoxAPIs.Controls.Add(SSLCheck1);
            groupBoxAPIs.Controls.Add(label7);
            groupBoxAPIs.Controls.Add(IpWs);
            groupBoxAPIs.Controls.Add(label6);
            groupBoxAPIs.Controls.Add(IpPt);
            groupBoxAPIs.Controls.Add(label5);
            groupBoxAPIs.Controls.Add(IpTb);
            groupBoxAPIs.Controls.Add(SSLCheck2);
            groupBoxAPIs.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxAPIs.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxAPIs.Location = new Point(20, 150);
            groupBoxAPIs.Name = "groupBoxAPIs";
            groupBoxAPIs.Padding = new Padding(15);
            groupBoxAPIs.Size = new Size(1154, 177);
            groupBoxAPIs.TabIndex = 40;
            groupBoxAPIs.TabStop = false;
            groupBoxAPIs.Text = " Cấu hình API Endpoints";
            // 
            // SSLCheck3
            // 
            SSLCheck3.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            SSLCheck3.AutoSize = true;
            SSLCheck3.Font = new Font("Segoe UI", 9F);
            SSLCheck3.ForeColor = Color.FromArgb(108, 117, 125);
            SSLCheck3.Location = new Point(1082, 137);
            SSLCheck3.Name = "SSLCheck3";
            SSLCheck3.Size = new Size(54, 24);
            SSLCheck3.TabIndex = 37;
            SSLCheck3.Text = "SSL";
            SSLCheck3.UseVisualStyleBackColor = true;
            // 
            // SSLCheck1
            // 
            SSLCheck1.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            SSLCheck1.AutoSize = true;
            SSLCheck1.Font = new Font("Segoe UI", 9F);
            SSLCheck1.ForeColor = Color.FromArgb(108, 117, 125);
            SSLCheck1.Location = new Point(1082, 37);
            SSLCheck1.Name = "SSLCheck1";
            SSLCheck1.Size = new Size(54, 24);
            SSLCheck1.TabIndex = 36;
            SSLCheck1.Text = "SSL";
            SSLCheck1.UseVisualStyleBackColor = true;
            // 
            // label7
            // 
            label7.AutoSize = true;
            label7.Font = new Font("Segoe UI", 9F);
            label7.ForeColor = Color.FromArgb(73, 80, 87);
            label7.Location = new Point(14, 44);
            label7.Name = "label7";
            label7.Size = new Size(159, 20);
            label7.TabIndex = 35;
            label7.Text = "API quản lý máy trạm*:";
            // 
            // IpWs
            // 
            IpWs.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            IpWs.BorderStyle = BorderStyle.FixedSingle;
            IpWs.Font = new Font("Segoe UI", 9F);
            IpWs.Location = new Point(220, 37);
            IpWs.Name = "IpWs";
            IpWs.PlaceholderText = "172.20.10.2:8080/api/console/workstations/";
            IpWs.Size = new Size(845, 27);
            IpWs.TabIndex = 34;
            // 
            // label6
            // 
            label6.AutoSize = true;
            label6.Font = new Font("Segoe UI", 9F);
            label6.ForeColor = Color.FromArgb(73, 80, 87);
            label6.Location = new Point(14, 140);
            label6.Name = "label6";
            label6.Size = new Size(200, 20);
            label6.TabIndex = 33;
            label6.Text = "API lấy thông tin bệnh nhân*:";
            // 
            // IpPt
            // 
            IpPt.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            IpPt.BorderStyle = BorderStyle.FixedSingle;
            IpPt.Font = new Font("Segoe UI", 9F);
            IpPt.Location = new Point(220, 137);
            IpPt.Name = "IpPt";
            IpPt.PlaceholderText = "API lấy kết quả bệnh nhân";
            IpPt.Size = new Size(845, 27);
            IpPt.TabIndex = 32;
            // 
            // label5
            // 
            label5.AutoSize = true;
            label5.Font = new Font("Segoe UI", 9F);
            label5.ForeColor = Color.FromArgb(73, 80, 87);
            label5.Location = new Point(14, 91);
            label5.Name = "label5";
            label5.Size = new Size(115, 20);
            label5.TabIndex = 31;
            label5.Text = "API trả kết quả*:";
            // 
            // IpTb
            // 
            IpTb.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            IpTb.BorderStyle = BorderStyle.FixedSingle;
            IpTb.Font = new Font("Segoe UI", 9F);
            IpTb.Location = new Point(220, 87);
            IpTb.Name = "IpTb";
            IpTb.PlaceholderText = "172.20.10.2:8080/api/console/test-results/";
            IpTb.Size = new Size(845, 27);
            IpTb.TabIndex = 23;
            // 
            // SSLCheck2
            // 
            SSLCheck2.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            SSLCheck2.AutoSize = true;
            SSLCheck2.Font = new Font("Segoe UI", 9F);
            SSLCheck2.ForeColor = Color.FromArgb(108, 117, 125);
            SSLCheck2.Location = new Point(1082, 87);
            SSLCheck2.Name = "SSLCheck2";
            SSLCheck2.Size = new Size(54, 24);
            SSLCheck2.TabIndex = 24;
            SSLCheck2.Text = "SSL";
            SSLCheck2.UseVisualStyleBackColor = true;
            // 
            // groupBoxConfig
            // 
            groupBoxConfig.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxConfig.BackColor = Color.FromArgb(255, 255, 255);
            groupBoxConfig.Controls.Add(LocationTb);
            groupBoxConfig.Controls.Add(KeyTb);
            groupBoxConfig.Controls.Add(label4);
            groupBoxConfig.Controls.Add(label3);
            groupBoxConfig.Controls.Add(comboBox1);
            groupBoxConfig.Controls.Add(label2);
            groupBoxConfig.Controls.Add(IpWstTb);
            groupBoxConfig.Controls.Add(label1);
            groupBoxConfig.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxConfig.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxConfig.Location = new Point(20, 20);
            groupBoxConfig.Name = "groupBoxConfig";
            groupBoxConfig.Padding = new Padding(15);
            groupBoxConfig.Size = new Size(1154, 120);
            groupBoxConfig.TabIndex = 39;
            groupBoxConfig.TabStop = false;
            groupBoxConfig.Text = " Cấu hình cơ bản";
            // 
            // LocationTb
            // 
            LocationTb.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            LocationTb.BorderStyle = BorderStyle.FixedSingle;
            LocationTb.Font = new Font("Segoe UI", 9F);
            LocationTb.Location = new Point(557, 36);
            LocationTb.Name = "LocationTb";
            LocationTb.PlaceholderText = "Tên máy trạm";
            LocationTb.Size = new Size(579, 27);
            LocationTb.TabIndex = 21;
            // 
            // KeyTb
            // 
            KeyTb.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            KeyTb.BorderStyle = BorderStyle.FixedSingle;
            KeyTb.Font = new Font("Segoe UI", 9F);
            KeyTb.Location = new Point(557, 75);
            KeyTb.Name = "KeyTb";
            KeyTb.PlaceholderText = "Khóa";
            KeyTb.Size = new Size(579, 27);
            KeyTb.TabIndex = 22;
            // 
            // label4
            // 
            label4.AutoSize = true;
            label4.Font = new Font("Segoe UI", 9F);
            label4.ForeColor = Color.FromArgb(73, 80, 87);
            label4.Location = new Point(488, 80);
            label4.Name = "label4";
            label4.Size = new Size(52, 20);
            label4.TabIndex = 30;
            label4.Text = "Khóa*:";
            // 
            // label3
            // 
            label3.AutoSize = true;
            label3.Font = new Font("Segoe UI", 9F);
            label3.ForeColor = Color.FromArgb(73, 80, 87);
            label3.Location = new Point(432, 38);
            label3.Name = "label3";
            label3.Size = new Size(108, 20);
            label3.TabIndex = 29;
            label3.Text = "Tên máy trạm*:";
            // 
            // comboBox1
            // 
            comboBox1.DropDownStyle = ComboBoxStyle.DropDownList;
            comboBox1.Font = new Font("Segoe UI", 9F);
            comboBox1.Items.AddRange(new object[] { "Ethernet", "Wifi" });
            comboBox1.Location = new Point(171, 37);
            comboBox1.Name = "comboBox1";
            comboBox1.Size = new Size(200, 28);
            comboBox1.TabIndex = 18;
            comboBox1.SelectedIndexChanged += comboBox1_SelectedIndexChanged_1;
            // 
            // label2
            // 
            label2.AutoSize = true;
            label2.Font = new Font("Segoe UI", 9F);
            label2.ForeColor = Color.FromArgb(73, 80, 87);
            label2.Location = new Point(25, 40);
            label2.Name = "label2";
            label2.Size = new Size(96, 20);
            label2.TabIndex = 19;
            label2.Text = "Kiểu kết nối*:";
            // 
            // IpWstTb
            // 
            IpWstTb.BorderStyle = BorderStyle.FixedSingle;
            IpWstTb.Font = new Font("Segoe UI", 9F);
            IpWstTb.Location = new Point(171, 78);
            IpWstTb.Name = "IpWstTb";
            IpWstTb.PlaceholderText = "http://172.20.10.9:5000";
            IpWstTb.Size = new Size(200, 27);
            IpWstTb.TabIndex = 20;
            // 
            // label1
            // 
            label1.AutoSize = true;
            label1.Font = new Font("Segoe UI", 9F);
            label1.ForeColor = Color.FromArgb(73, 80, 87);
            label1.Location = new Point(25, 80);
            label1.Name = "label1";
            label1.Size = new Size(131, 20);
            label1.TabIndex = 28;
            label1.Text = "Địa chỉ máy trạm*:";
            // 
            // tabPage2
            // 
            tabPage2.BackColor = Color.FromArgb(240, 242, 247);
            tabPage2.Controls.Add(groupBoxActions2);
            tabPage2.Controls.Add(groupBoxTestDetails);
            tabPage2.Controls.Add(groupBoxSamples);
            tabPage2.Controls.Add(groupBoxDevices);
            tabPage2.Location = new Point(4, 49);
            tabPage2.Name = "tabPage2";
            tabPage2.Padding = new Padding(20);
            tabPage2.Size = new Size(1194, 700);
            tabPage2.TabIndex = 1;
            tabPage2.Text = "\U0001f9ea Kết quả xét nghiệm";
            // 
            // groupBoxActions2
            // 
            groupBoxActions2.Anchor = AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxActions2.BackColor = Color.FromArgb(255, 255, 255);
            groupBoxActions2.Controls.Add(bt_verify);
            groupBoxActions2.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxActions2.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxActions2.Location = new Point(22, 600);
            groupBoxActions2.Name = "groupBoxActions2";
            groupBoxActions2.Padding = new Padding(15);
            groupBoxActions2.Size = new Size(1148, 77);
            groupBoxActions2.TabIndex = 43;
            groupBoxActions2.TabStop = false;
            groupBoxActions2.Enter += groupBoxActions2_Enter;
            // 
            // bt_verify
            // 
            bt_verify.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            bt_verify.BackColor = Color.FromArgb(40, 167, 69);
            bt_verify.FlatAppearance.BorderSize = 0;
            bt_verify.FlatAppearance.MouseDownBackColor = Color.FromArgb(33, 136, 56);
            bt_verify.FlatAppearance.MouseOverBackColor = Color.FromArgb(34, 142, 58);
            bt_verify.FlatStyle = FlatStyle.Flat;
            bt_verify.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            bt_verify.ForeColor = Color.White;
            bt_verify.Location = new Point(1003, 24);
            bt_verify.Name = "bt_verify";
            bt_verify.Size = new Size(130, 35);
            bt_verify.TabIndex = 3;
            bt_verify.Text = " Gửi kết quả";
            bt_verify.UseVisualStyleBackColor = false;
            bt_verify.Click += bt_verify_Click;
            // 
            // groupBoxTestDetails
            // 
            groupBoxTestDetails.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxTestDetails.BackColor = Color.FromArgb(255, 255, 255);
            groupBoxTestDetails.Controls.Add(metricsDgv);
            groupBoxTestDetails.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxTestDetails.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxTestDetails.Location = new Point(240, 320);
            groupBoxTestDetails.Name = "groupBoxTestDetails";
            groupBoxTestDetails.Padding = new Padding(15);
            groupBoxTestDetails.Size = new Size(930, 285);
            groupBoxTestDetails.TabIndex = 42;
            groupBoxTestDetails.TabStop = false;
            groupBoxTestDetails.Text = " Chi tiết xét nghiệm";
            // 
            // metricsDgv
            // 
            metricsDgv.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
            metricsDgv.BackgroundColor = Color.White;
            metricsDgv.BorderStyle = BorderStyle.None;
            metricsDgv.ColumnHeadersHeight = 40;
            metricsDgv.ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.DisableResizing;
            metricsDgv.Dock = DockStyle.Fill;
            metricsDgv.GridColor = Color.FromArgb(233, 236, 239);
            metricsDgv.Location = new Point(15, 38);
            metricsDgv.Name = "metricsDgv";
            metricsDgv.ReadOnly = true;
            metricsDgv.RowHeadersWidth = 51;
            metricsDgv.Size = new Size(900, 232);
            metricsDgv.TabIndex = 2;
            metricsDgv.CellContentClick += metricsDgv_CellContentClick;
            // 
            // groupBoxSamples
            // 
            groupBoxSamples.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxSamples.BackColor = Color.White;
            groupBoxSamples.Controls.Add(barcodeDgv);
            groupBoxSamples.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxSamples.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxSamples.Location = new Point(240, 20);
            groupBoxSamples.Name = "groupBoxSamples";
            groupBoxSamples.Padding = new Padding(15);
            groupBoxSamples.Size = new Size(930, 290);
            groupBoxSamples.TabIndex = 41;
            groupBoxSamples.TabStop = false;
            groupBoxSamples.Text = " Các mẫu xét nghiệm";
            // 
            // barcodeDgv
            // 
            barcodeDgv.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
            barcodeDgv.BackgroundColor = Color.White;
            barcodeDgv.BorderStyle = BorderStyle.None;
            barcodeDgv.ColumnHeadersHeight = 40;
            barcodeDgv.ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.DisableResizing;
            barcodeDgv.Dock = DockStyle.Fill;
            barcodeDgv.GridColor = Color.FromArgb(233, 236, 239);
            barcodeDgv.Location = new Point(15, 38);
            barcodeDgv.Name = "barcodeDgv";
            barcodeDgv.RowHeadersWidth = 51;
            barcodeDgv.Size = new Size(900, 237);
            barcodeDgv.TabIndex = 1;
            // 
            // groupBoxDevices
            // 
            groupBoxDevices.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left;
            groupBoxDevices.BackColor = Color.White;
            groupBoxDevices.Controls.Add(deviceListView);
            groupBoxDevices.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxDevices.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxDevices.Location = new Point(20, 20);
            groupBoxDevices.Name = "groupBoxDevices";
            groupBoxDevices.Padding = new Padding(15);
            groupBoxDevices.Size = new Size(210, 585);
            groupBoxDevices.TabIndex = 40;
            groupBoxDevices.TabStop = false;
            groupBoxDevices.Text = " Các thiết bị";
            // 
            // deviceListView
            // 
            deviceListView.BackColor = Color.White;
            deviceListView.BorderStyle = BorderStyle.None;
            deviceListView.Dock = DockStyle.Fill;
            deviceListView.Font = new Font("Segoe UI", 9F);
            deviceListView.FullRowSelect = true;
            deviceListView.Location = new Point(15, 38);
            deviceListView.Name = "deviceListView";
            deviceListView.Size = new Size(180, 532);
            deviceListView.TabIndex = 0;
            deviceListView.UseCompatibleStateImageBehavior = false;
            deviceListView.View = View.List;
            // 
            // tabPage3
            // 
            tabPage3.BackColor = Color.FromArgb(249, 250, 251);
            tabPage3.Controls.Add(groupBoxLogs);
            tabPage3.Controls.Add(groupBoxConnectorList);
            tabPage3.Controls.Add(panelDeviceHeader);
            tabPage3.Location = new Point(4, 49);
            tabPage3.Name = "tabPage3";
            tabPage3.Padding = new Padding(25);
            tabPage3.Size = new Size(1194, 700);
            tabPage3.TabIndex = 2;
            tabPage3.Text = "🖥️ Quản lý thiết bị";
            // 
            // groupBoxLogs
            // 
            groupBoxLogs.Anchor = AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxLogs.BackColor = Color.White;
            groupBoxLogs.Controls.Add(Api_Results);
            groupBoxLogs.Font = new Font("Segoe UI", 11F, FontStyle.Bold);
            groupBoxLogs.ForeColor = Color.FromArgb(30, 41, 59);
            groupBoxLogs.Location = new Point(27, 436);
            groupBoxLogs.Name = "groupBoxLogs";
            groupBoxLogs.Padding = new Padding(20, 22, 20, 20);
            groupBoxLogs.Size = new Size(1139, 227);
            groupBoxLogs.TabIndex = 45;
            groupBoxLogs.TabStop = false;
            groupBoxLogs.Text = "Activity Logs";
            // 
            // Api_Results
            // 
            Api_Results.BackColor = Color.FromArgb(248, 250, 252);
            Api_Results.BorderStyle = BorderStyle.None;
            Api_Results.Dock = DockStyle.Fill;
            Api_Results.Font = new Font("Consolas", 8.5F);
            Api_Results.ForeColor = Color.FromArgb(71, 85, 105);
            Api_Results.Location = new Point(20, 47);
            Api_Results.Multiline = true;
            Api_Results.Name = "Api_Results";
            Api_Results.ReadOnly = true;
            Api_Results.ScrollBars = ScrollBars.Vertical;
            Api_Results.Size = new Size(1099, 160);
            Api_Results.TabIndex = 28;
            // 
            // groupBoxConnectorList
            // 
            groupBoxConnectorList.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxConnectorList.BackColor = Color.White;
            groupBoxConnectorList.Controls.Add(dgvConnectors);
            groupBoxConnectorList.Font = new Font("Segoe UI", 9F);
            groupBoxConnectorList.ForeColor = Color.FromArgb(100, 116, 139);
            groupBoxConnectorList.Location = new Point(26, 111);
            groupBoxConnectorList.Name = "groupBoxConnectorList";
            groupBoxConnectorList.Padding = new Padding(1);
            groupBoxConnectorList.Size = new Size(1141, 310);
            groupBoxConnectorList.TabIndex = 47;
            groupBoxConnectorList.TabStop = false;
            // 
            // dgvConnectors
            // 
            dgvConnectors.AllowUserToResizeRows = false;
            dgvConnectors.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
            dgvConnectors.BackgroundColor = Color.White;
            dgvConnectors.BorderStyle = BorderStyle.None;
            dgvConnectors.CellBorderStyle = DataGridViewCellBorderStyle.None;
            dgvConnectors.ColumnHeadersBorderStyle = DataGridViewHeaderBorderStyle.None;
            dataGridViewCellStyle1.Alignment = DataGridViewContentAlignment.MiddleLeft;
            dataGridViewCellStyle1.BackColor = SystemColors.Control;
            dataGridViewCellStyle1.Font = new Font("Segoe UI", 9F);
            dataGridViewCellStyle1.ForeColor = SystemColors.WindowText;
            dataGridViewCellStyle1.SelectionBackColor = SystemColors.Highlight;
            dataGridViewCellStyle1.SelectionForeColor = SystemColors.HighlightText;
            dataGridViewCellStyle1.WrapMode = DataGridViewTriState.True;
            dgvConnectors.ColumnHeadersDefaultCellStyle = dataGridViewCellStyle1;
            dgvConnectors.ColumnHeadersHeight = 48;
            dgvConnectors.ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.DisableResizing;
            dataGridViewCellStyle2.Alignment = DataGridViewContentAlignment.MiddleLeft;
            dataGridViewCellStyle2.BackColor = SystemColors.Window;
            dataGridViewCellStyle2.Font = new Font("Segoe UI", 9F);
            dataGridViewCellStyle2.ForeColor = Color.FromArgb(100, 116, 139);
            dataGridViewCellStyle2.SelectionBackColor = SystemColors.Highlight;
            dataGridViewCellStyle2.SelectionForeColor = SystemColors.HighlightText;
            dataGridViewCellStyle2.WrapMode = DataGridViewTriState.False;
            dgvConnectors.DefaultCellStyle = dataGridViewCellStyle2;
            dgvConnectors.Dock = DockStyle.Fill;
            dgvConnectors.GridColor = Color.FromArgb(241, 245, 249);
            dgvConnectors.Location = new Point(1, 21);
            dgvConnectors.Name = "dgvConnectors";
            dataGridViewCellStyle3.Alignment = DataGridViewContentAlignment.MiddleLeft;
            dataGridViewCellStyle3.BackColor = SystemColors.Control;
            dataGridViewCellStyle3.Font = new Font("Segoe UI", 9F);
            dataGridViewCellStyle3.ForeColor = SystemColors.WindowText;
            dataGridViewCellStyle3.SelectionBackColor = SystemColors.Highlight;
            dataGridViewCellStyle3.SelectionForeColor = SystemColors.HighlightText;
            dataGridViewCellStyle3.WrapMode = DataGridViewTriState.True;
            dgvConnectors.RowHeadersDefaultCellStyle = dataGridViewCellStyle3;
            dgvConnectors.RowHeadersVisible = false;
            dgvConnectors.RowHeadersWidth = 51;
            dgvConnectors.RowTemplate.Height = 56;
            dgvConnectors.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
            dgvConnectors.Size = new Size(1139, 288);
            dgvConnectors.TabIndex = 0;
            // 
            // panelDeviceHeader
            // 
            panelDeviceHeader.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            panelDeviceHeader.BackColor = Color.White;
            panelDeviceHeader.Controls.Add(btnDelete);
            panelDeviceHeader.Controls.Add(btnUpdate);
            panelDeviceHeader.Controls.Add(btnDevicesTab);
            panelDeviceHeader.Controls.Add(lblHeaderTitle);
            panelDeviceHeader.Controls.Add(btnAddNew);
            panelDeviceHeader.Location = new Point(30, 30);
            panelDeviceHeader.Name = "panelDeviceHeader";
            panelDeviceHeader.Padding = new Padding(20, 15, 20, 15);
            panelDeviceHeader.Size = new Size(1137, 75);
            panelDeviceHeader.TabIndex = 45;
            // 
            // btnDelete
            // 
            btnDelete.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnDelete.BackColor = Color.Transparent;
            btnDelete.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            btnDelete.FlatAppearance.MouseDownBackColor = Color.FromArgb(254, 242, 242);
            btnDelete.FlatAppearance.MouseOverBackColor = Color.FromArgb(254, 226, 226);
            btnDelete.FlatStyle = FlatStyle.Flat;
            btnDelete.Font = new Font("Segoe UI", 9F);
            btnDelete.ForeColor = Color.FromArgb(220, 38, 38);
            btnDelete.Location = new Point(1018, 18);
            btnDelete.Name = "btnDelete";
            btnDelete.Size = new Size(78, 40);
            btnDelete.TabIndex = 4;
            btnDelete.Text = "Delete";
            btnDelete.UseVisualStyleBackColor = false;
            // 
            // btnUpdate
            // 
            btnUpdate.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnUpdate.BackColor = Color.Transparent;
            btnUpdate.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            btnUpdate.FlatAppearance.MouseDownBackColor = Color.FromArgb(241, 245, 249);
            btnUpdate.FlatAppearance.MouseOverBackColor = Color.FromArgb(248, 250, 252);
            btnUpdate.FlatStyle = FlatStyle.Flat;
            btnUpdate.Font = new Font("Segoe UI", 9F);
            btnUpdate.ForeColor = Color.FromArgb(71, 85, 105);
            btnUpdate.Location = new Point(932, 17);
            btnUpdate.Name = "btnUpdate";
            btnUpdate.Size = new Size(71, 40);
            btnUpdate.TabIndex = 3;
            btnUpdate.Text = "Edit";
            btnUpdate.UseVisualStyleBackColor = false;
            // 
            // btnDevicesTab
            // 
            btnDevicesTab.BackColor = Color.Transparent;
            btnDevicesTab.FlatAppearance.BorderSize = 0;
            btnDevicesTab.FlatAppearance.MouseDownBackColor = Color.Transparent;
            btnDevicesTab.FlatAppearance.MouseOverBackColor = Color.Transparent;
            btnDevicesTab.FlatStyle = FlatStyle.Flat;
            btnDevicesTab.Font = new Font("Segoe UI", 10F);
            btnDevicesTab.ForeColor = Color.FromArgb(71, 85, 105);
            btnDevicesTab.ImageAlign = ContentAlignment.MiddleLeft;
            btnDevicesTab.Location = new Point(0, 0);
            btnDevicesTab.Name = "btnDevicesTab";
            btnDevicesTab.Size = new Size(100, 30);
            btnDevicesTab.TabIndex = 1;
            btnDevicesTab.Text = "All Devices";
            btnDevicesTab.TextAlign = ContentAlignment.MiddleLeft;
            btnDevicesTab.UseVisualStyleBackColor = false;
            btnDevicesTab.Click += btnDevicesTab_Click;
            // 
            // lblHeaderTitle
            // 
            lblHeaderTitle.AutoSize = true;
            lblHeaderTitle.Font = new Font("Segoe UI", 18F, FontStyle.Bold);
            lblHeaderTitle.ForeColor = Color.FromArgb(30, 41, 59);
            lblHeaderTitle.Location = new Point(123, 16);
            lblHeaderTitle.Name = "lblHeaderTitle";
            lblHeaderTitle.Size = new Size(306, 41);
            lblHeaderTitle.TabIndex = 0;
            lblHeaderTitle.Text = "Device Management";
            // 
            // btnAddNew
            // 
            btnAddNew.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnAddNew.BackColor = Color.FromArgb(59, 130, 246);
            btnAddNew.FlatAppearance.BorderSize = 0;
            btnAddNew.FlatAppearance.MouseDownBackColor = Color.FromArgb(37, 99, 235);
            btnAddNew.FlatAppearance.MouseOverBackColor = Color.FromArgb(96, 165, 250);
            btnAddNew.FlatStyle = FlatStyle.Flat;
            btnAddNew.Font = new Font("Segoe UI", 9F);
            btnAddNew.ForeColor = Color.White;
            btnAddNew.Location = new Point(790, 18);
            btnAddNew.Name = "btnAddNew";
            btnAddNew.Size = new Size(130, 40);
            btnAddNew.TabIndex = 2;
            btnAddNew.Text = "+ Add Device";
            btnAddNew.UseVisualStyleBackColor = false;
            // 
            // tabPage4
            // 
            tabPage4.BackColor = Color.FromArgb(240, 242, 247);
            tabPage4.Controls.Add(groupBoxDataLogs);
            tabPage4.Controls.Add(groupBoxConnectivity);
            tabPage4.Controls.Add(groupBoxStability);
            tabPage4.Controls.Add(groupBoxStartup);
            tabPage4.Controls.Add(bt_ClosingPrograms);
            tabPage4.Location = new Point(4, 49);
            tabPage4.Name = "tabPage4";
            tabPage4.Padding = new Padding(20);
            tabPage4.Size = new Size(1194, 700);
            tabPage4.TabIndex = 3;
            tabPage4.Text = "⚙️ Cài đặt chương trình";
            // 
            // groupBoxDataLogs
            // 
            groupBoxDataLogs.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxDataLogs.BackColor = Color.White;
            groupBoxDataLogs.Controls.Add(btnImportConfig);
            groupBoxDataLogs.Controls.Add(btnExportConfig);
            groupBoxDataLogs.Controls.Add(btnClearOldLogs);
            groupBoxDataLogs.Controls.Add(btnOpenLogs);
            groupBoxDataLogs.Controls.Add(btnApplyRetention);
            groupBoxDataLogs.Controls.Add(nudRetentionDays);
            groupBoxDataLogs.Controls.Add(lblRetentionDays);
            groupBoxDataLogs.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxDataLogs.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxDataLogs.Location = new Point(20, 370);
            groupBoxDataLogs.Name = "groupBoxDataLogs";
            groupBoxDataLogs.Padding = new Padding(15);
            groupBoxDataLogs.Size = new Size(1154, 120);
            groupBoxDataLogs.TabIndex = 53;
            groupBoxDataLogs.TabStop = false;
            groupBoxDataLogs.Text = " Dữ liệu & Logs";
            // 
            // btnImportConfig
            // 
            btnImportConfig.BackColor = Color.FromArgb(108, 117, 125);
            btnImportConfig.FlatAppearance.BorderSize = 0;
            btnImportConfig.FlatStyle = FlatStyle.Flat;
            btnImportConfig.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            btnImportConfig.ForeColor = Color.White;
            btnImportConfig.Location = new Point(410, 75);
            btnImportConfig.Name = "btnImportConfig";
            btnImportConfig.Size = new Size(130, 30);
            btnImportConfig.TabIndex = 6;
            btnImportConfig.Text = "Nhập cấu hình";
            btnImportConfig.UseVisualStyleBackColor = false;
            btnImportConfig.Click += btnImportConfig_Click;
            // 
            // btnExportConfig
            // 
            btnExportConfig.BackColor = Color.FromArgb(108, 117, 125);
            btnExportConfig.FlatAppearance.BorderSize = 0;
            btnExportConfig.FlatStyle = FlatStyle.Flat;
            btnExportConfig.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            btnExportConfig.ForeColor = Color.White;
            btnExportConfig.Location = new Point(280, 75);
            btnExportConfig.Name = "btnExportConfig";
            btnExportConfig.Size = new Size(120, 30);
            btnExportConfig.TabIndex = 5;
            btnExportConfig.Text = "Xuất cấu hình";
            btnExportConfig.UseVisualStyleBackColor = false;
            btnExportConfig.Click += btnExportConfig_Click;
            // 
            // btnClearOldLogs
            // 
            btnClearOldLogs.BackColor = Color.FromArgb(255, 193, 7);
            btnClearOldLogs.FlatAppearance.BorderSize = 0;
            btnClearOldLogs.FlatStyle = FlatStyle.Flat;
            btnClearOldLogs.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            btnClearOldLogs.ForeColor = Color.Black;
            btnClearOldLogs.Location = new Point(160, 75);
            btnClearOldLogs.Name = "btnClearOldLogs";
            btnClearOldLogs.Size = new Size(110, 30);
            btnClearOldLogs.TabIndex = 4;
            btnClearOldLogs.Text = "Xóa log cũ...";
            btnClearOldLogs.UseVisualStyleBackColor = false;
            btnClearOldLogs.Click += btnClearOldLogs_Click;
            // 
            // btnOpenLogs
            // 
            btnOpenLogs.BackColor = Color.FromArgb(108, 117, 125);
            btnOpenLogs.FlatAppearance.BorderSize = 0;
            btnOpenLogs.FlatStyle = FlatStyle.Flat;
            btnOpenLogs.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            btnOpenLogs.ForeColor = Color.White;
            btnOpenLogs.Location = new Point(20, 75);
            btnOpenLogs.Name = "btnOpenLogs";
            btnOpenLogs.Size = new Size(130, 30);
            btnOpenLogs.TabIndex = 3;
            btnOpenLogs.Text = "Mở thư mục log";
            btnOpenLogs.UseVisualStyleBackColor = false;
            btnOpenLogs.Click += btnOpenLogs_Click;
            // 
            // btnApplyRetention
            // 
            btnApplyRetention.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnApplyRetention.BackColor = Color.FromArgb(40, 167, 69);
            btnApplyRetention.FlatAppearance.BorderSize = 0;
            btnApplyRetention.FlatStyle = FlatStyle.Flat;
            btnApplyRetention.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            btnApplyRetention.ForeColor = Color.White;
            btnApplyRetention.Location = new Point(1055, 30);
            btnApplyRetention.Name = "btnApplyRetention";
            btnApplyRetention.Size = new Size(85, 30);
            btnApplyRetention.TabIndex = 2;
            btnApplyRetention.Text = "Áp dụng";
            btnApplyRetention.UseVisualStyleBackColor = false;
            btnApplyRetention.Click += btnApplyRetention_Click;
            // 
            // nudRetentionDays
            // 
            nudRetentionDays.BorderStyle = BorderStyle.FixedSingle;
            nudRetentionDays.Font = new Font("Segoe UI", 9F);
            nudRetentionDays.Location = new Point(155, 33);
            nudRetentionDays.Maximum = new decimal(new int[] { 365, 0, 0, 0 });
            nudRetentionDays.Minimum = new decimal(new int[] { 1, 0, 0, 0 });
            nudRetentionDays.Name = "nudRetentionDays";
            nudRetentionDays.Size = new Size(80, 27);
            nudRetentionDays.TabIndex = 1;
            nudRetentionDays.Value = new decimal(new int[] { 30, 0, 0, 0 });
            // 
            // lblRetentionDays
            // 
            lblRetentionDays.AutoSize = true;
            lblRetentionDays.Font = new Font("Segoe UI", 9F);
            lblRetentionDays.ForeColor = Color.FromArgb(73, 80, 87);
            lblRetentionDays.Location = new Point(20, 35);
            lblRetentionDays.Name = "lblRetentionDays";
            lblRetentionDays.Size = new Size(131, 20);
            lblRetentionDays.TabIndex = 0;
            lblRetentionDays.Text = "Giữ dữ liệu (ngày):";
            // 
            // groupBoxConnectivity
            // 
            groupBoxConnectivity.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxConnectivity.BackColor = Color.White;
            groupBoxConnectivity.Controls.Add(btnPing);
            groupBoxConnectivity.Controls.Add(btnCheckPort);
            groupBoxConnectivity.Controls.Add(btnTestApi);
            groupBoxConnectivity.Controls.Add(btnBrowseExe);
            groupBoxConnectivity.Controls.Add(txtWebTichHopPath);
            groupBoxConnectivity.Controls.Add(lblWebTichHopPath);
            groupBoxConnectivity.Controls.Add(btnSaveApiPort);
            groupBoxConnectivity.Controls.Add(nudApiPort);
            groupBoxConnectivity.Controls.Add(lblApiPort);
            groupBoxConnectivity.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxConnectivity.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxConnectivity.Location = new Point(20, 200);
            groupBoxConnectivity.Name = "groupBoxConnectivity";
            groupBoxConnectivity.Padding = new Padding(15);
            groupBoxConnectivity.Size = new Size(1154, 160);
            groupBoxConnectivity.TabIndex = 52;
            groupBoxConnectivity.TabStop = false;
            groupBoxConnectivity.Text = " Kết nối & Đường dẫn";
            // 
            // btnPing
            // 
            btnPing.BackColor = Color.FromArgb(0, 123, 255);
            btnPing.FlatAppearance.BorderSize = 0;
            btnPing.FlatStyle = FlatStyle.Flat;
            btnPing.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            btnPing.ForeColor = Color.White;
            btnPing.Location = new Point(210, 115);
            btnPing.Name = "btnPing";
            btnPing.Size = new Size(60, 30);
            btnPing.TabIndex = 8;
            btnPing.Text = "Ping";
            btnPing.UseVisualStyleBackColor = false;
            btnPing.Click += btnPing_Click;
            // 
            // btnCheckPort
            // 
            btnCheckPort.BackColor = Color.FromArgb(0, 123, 255);
            btnCheckPort.FlatAppearance.BorderSize = 0;
            btnCheckPort.FlatStyle = FlatStyle.Flat;
            btnCheckPort.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            btnCheckPort.ForeColor = Color.White;
            btnCheckPort.Location = new Point(110, 115);
            btnCheckPort.Name = "btnCheckPort";
            btnCheckPort.Size = new Size(90, 30);
            btnCheckPort.TabIndex = 7;
            btnCheckPort.Text = "Check port";
            btnCheckPort.UseVisualStyleBackColor = false;
            btnCheckPort.Click += btnCheckPort_Click;
            // 
            // btnTestApi
            // 
            btnTestApi.BackColor = Color.FromArgb(0, 123, 255);
            btnTestApi.FlatAppearance.BorderSize = 0;
            btnTestApi.FlatStyle = FlatStyle.Flat;
            btnTestApi.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            btnTestApi.ForeColor = Color.White;
            btnTestApi.Location = new Point(20, 115);
            btnTestApi.Name = "btnTestApi";
            btnTestApi.Size = new Size(80, 30);
            btnTestApi.TabIndex = 6;
            btnTestApi.Text = "Test API";
            btnTestApi.UseVisualStyleBackColor = false;
            btnTestApi.Click += btnTestApi_Click;
            // 
            // btnBrowseExe
            // 
            btnBrowseExe.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnBrowseExe.BackColor = Color.FromArgb(108, 117, 125);
            btnBrowseExe.FlatAppearance.BorderSize = 0;
            btnBrowseExe.FlatStyle = FlatStyle.Flat;
            btnBrowseExe.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            btnBrowseExe.ForeColor = Color.White;
            btnBrowseExe.Location = new Point(955, 70);
            btnBrowseExe.Name = "btnBrowseExe";
            btnBrowseExe.Size = new Size(80, 30);
            btnBrowseExe.TabIndex = 5;
            btnBrowseExe.Text = "Browse...";
            btnBrowseExe.UseVisualStyleBackColor = false;
            btnBrowseExe.Click += btnBrowseExe_Click;
            // 
            // txtWebTichHopPath
            // 
            txtWebTichHopPath.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            txtWebTichHopPath.BorderStyle = BorderStyle.FixedSingle;
            txtWebTichHopPath.Font = new Font("Segoe UI", 9F);
            txtWebTichHopPath.Location = new Point(164, 73);
            txtWebTichHopPath.Name = "txtWebTichHopPath";
            txtWebTichHopPath.PlaceholderText = "Chọn đường dẫn đến WebTichHop.exe";
            txtWebTichHopPath.Size = new Size(780, 27);
            txtWebTichHopPath.TabIndex = 4;
            // 
            // lblWebTichHopPath
            // 
            lblWebTichHopPath.AutoSize = true;
            lblWebTichHopPath.Font = new Font("Segoe UI", 9F);
            lblWebTichHopPath.ForeColor = Color.FromArgb(73, 80, 87);
            lblWebTichHopPath.Location = new Point(20, 75);
            lblWebTichHopPath.Name = "lblWebTichHopPath";
            lblWebTichHopPath.Size = new Size(139, 20);
            lblWebTichHopPath.TabIndex = 3;
            lblWebTichHopPath.Text = "Đường dẫn exe file:";
            // 
            // btnSaveApiPort
            // 
            btnSaveApiPort.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnSaveApiPort.BackColor = Color.FromArgb(40, 167, 69);
            btnSaveApiPort.FlatAppearance.BorderSize = 0;
            btnSaveApiPort.FlatStyle = FlatStyle.Flat;
            btnSaveApiPort.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            btnSaveApiPort.ForeColor = Color.White;
            btnSaveApiPort.Location = new Point(1060, 30);
            btnSaveApiPort.Name = "btnSaveApiPort";
            btnSaveApiPort.Size = new Size(80, 30);
            btnSaveApiPort.TabIndex = 2;
            btnSaveApiPort.Text = "Lưu";
            btnSaveApiPort.UseVisualStyleBackColor = false;
            btnSaveApiPort.Click += btnSaveApiPort_Click;
            // 
            // nudApiPort
            // 
            nudApiPort.BorderStyle = BorderStyle.FixedSingle;
            nudApiPort.Font = new Font("Segoe UI", 9F);
            nudApiPort.Location = new Point(90, 33);
            nudApiPort.Maximum = new decimal(new int[] { 65535, 0, 0, 0 });
            nudApiPort.Minimum = new decimal(new int[] { 1024, 0, 0, 0 });
            nudApiPort.Name = "nudApiPort";
            nudApiPort.Size = new Size(120, 27);
            nudApiPort.TabIndex = 1;
            nudApiPort.Value = new decimal(new int[] { 5000, 0, 0, 0 });
            // 
            // lblApiPort
            // 
            lblApiPort.AutoSize = true;
            lblApiPort.Font = new Font("Segoe UI", 9F);
            lblApiPort.ForeColor = Color.FromArgb(73, 80, 87);
            lblApiPort.Location = new Point(20, 35);
            lblApiPort.Name = "lblApiPort";
            lblApiPort.Size = new Size(66, 20);
            lblApiPort.TabIndex = 0;
            lblApiPort.Text = "API port:";
            // 
            // groupBoxStability
            // 
            groupBoxStability.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxStability.BackColor = Color.White;
            groupBoxStability.Controls.Add(cbAutoRestartApi);
            groupBoxStability.Controls.Add(cbAutoRestartApp);
            groupBoxStability.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxStability.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxStability.Location = new Point(20, 110);
            groupBoxStability.Name = "groupBoxStability";
            groupBoxStability.Padding = new Padding(15);
            groupBoxStability.Size = new Size(1154, 80);
            groupBoxStability.TabIndex = 51;
            groupBoxStability.TabStop = false;
            groupBoxStability.Text = " Tự khởi động lại";
            // 
            // cbAutoRestartApi
            // 
            cbAutoRestartApi.AutoSize = true;
            cbAutoRestartApi.Font = new Font("Segoe UI", 9F);
            cbAutoRestartApi.ForeColor = Color.FromArgb(73, 80, 87);
            cbAutoRestartApi.Location = new Point(250, 35);
            cbAutoRestartApi.Name = "cbAutoRestartApi";
            cbAutoRestartApi.Size = new Size(229, 24);
            cbAutoRestartApi.TabIndex = 1;
            cbAutoRestartApi.Text = "Tự khởi động lại WebTichHop";
            cbAutoRestartApi.UseVisualStyleBackColor = true;
            cbAutoRestartApi.CheckedChanged += cbAutoRestartApi_CheckedChanged;
            // 
            // cbAutoRestartApp
            // 
            cbAutoRestartApp.AutoSize = true;
            cbAutoRestartApp.Font = new Font("Segoe UI", 9F);
            cbAutoRestartApp.ForeColor = Color.FromArgb(73, 80, 87);
            cbAutoRestartApp.Location = new Point(20, 35);
            cbAutoRestartApp.Name = "cbAutoRestartApp";
            cbAutoRestartApp.Size = new Size(213, 24);
            cbAutoRestartApp.TabIndex = 0;
            cbAutoRestartApp.Text = "Tự khởi động lại khi gặp lỗi";
            cbAutoRestartApp.UseVisualStyleBackColor = true;
            cbAutoRestartApp.CheckedChanged += cbAutoRestartApp_CheckedChanged;
            // 
            // groupBoxStartup
            // 
            groupBoxStartup.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            groupBoxStartup.BackColor = Color.White;
            groupBoxStartup.Controls.Add(cbStartHidden);
            groupBoxStartup.Controls.Add(cbRunAtStartup);
            groupBoxStartup.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            groupBoxStartup.ForeColor = Color.FromArgb(52, 58, 64);
            groupBoxStartup.Location = new Point(20, 20);
            groupBoxStartup.Name = "groupBoxStartup";
            groupBoxStartup.Padding = new Padding(15);
            groupBoxStartup.Size = new Size(1154, 80);
            groupBoxStartup.TabIndex = 50;
            groupBoxStartup.TabStop = false;
            groupBoxStartup.Text = " Khởi động ứng dụng";
            // 
            // cbStartHidden
            // 
            cbStartHidden.AutoSize = true;
            cbStartHidden.Font = new Font("Segoe UI", 9F);
            cbStartHidden.ForeColor = Color.FromArgb(73, 80, 87);
            cbStartHidden.Location = new Point(220, 35);
            cbStartHidden.Name = "cbStartHidden";
            cbStartHidden.Size = new Size(174, 24);
            cbStartHidden.TabIndex = 1;
            cbStartHidden.Text = "Mở ở chế độ ẩn (tray)";
            cbStartHidden.UseVisualStyleBackColor = true;
            cbStartHidden.CheckedChanged += cbStartHidden_CheckedChanged;
            // 
            // cbRunAtStartup
            // 
            cbRunAtStartup.AutoSize = true;
            cbRunAtStartup.Font = new Font("Segoe UI", 9F);
            cbRunAtStartup.ForeColor = Color.FromArgb(73, 80, 87);
            cbRunAtStartup.Location = new Point(20, 35);
            cbRunAtStartup.Name = "cbRunAtStartup";
            cbRunAtStartup.Size = new Size(201, 24);
            cbRunAtStartup.TabIndex = 0;
            cbRunAtStartup.Text = "Khởi động cùng Windows";
            cbRunAtStartup.UseVisualStyleBackColor = true;
            cbRunAtStartup.CheckedChanged += cbRunAtStartup_CheckedChanged;
            // 
            // bt_ClosingPrograms
            // 
            bt_ClosingPrograms.Anchor = AnchorStyles.Bottom | AnchorStyles.Right;
            bt_ClosingPrograms.BackColor = Color.FromArgb(220, 53, 69);
            bt_ClosingPrograms.FlatAppearance.BorderSize = 0;
            bt_ClosingPrograms.FlatAppearance.MouseDownBackColor = Color.FromArgb(200, 35, 51);
            bt_ClosingPrograms.FlatAppearance.MouseOverBackColor = Color.FromArgb(210, 44, 60);
            bt_ClosingPrograms.FlatStyle = FlatStyle.Flat;
            bt_ClosingPrograms.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            bt_ClosingPrograms.ForeColor = Color.White;
            bt_ClosingPrograms.Location = new Point(1021, 638);
            bt_ClosingPrograms.Name = "bt_ClosingPrograms";
            bt_ClosingPrograms.Size = new Size(139, 39);
            bt_ClosingPrograms.TabIndex = 54;
            bt_ClosingPrograms.Text = "🚪 Thoát";
            bt_ClosingPrograms.UseVisualStyleBackColor = false;
            bt_ClosingPrograms.Click += bt_ClosingPrograms_Click;
            // 
            // Form1
            // 
            AutoScaleDimensions = new SizeF(8F, 20F);
            AutoScaleMode = AutoScaleMode.Font;
            BackColor = Color.FromArgb(240, 242, 247);
            ClientSize = new Size(1202, 753);
            Controls.Add(tabConfig);
            Font = new Font("Segoe UI", 9F);
            Icon = (Icon)resources.GetObject("$this.Icon");
            MinimumSize = new Size(1220, 800);
            Name = "Form1";
            StartPosition = FormStartPosition.CenterScreen;
            Text = "🏥 LIS Configuration Server - Hệ thống Quản lý Phòng xét nghiệm";
            tabConfig.ResumeLayout(false);
            tabPage1.ResumeLayout(false);
            groupBoxResults.ResumeLayout(false);
            groupBoxResults.PerformLayout();
            groupBoxActions.ResumeLayout(false);
            groupBoxAPIs.ResumeLayout(false);
            groupBoxAPIs.PerformLayout();
            groupBoxConfig.ResumeLayout(false);
            groupBoxConfig.PerformLayout();
            tabPage2.ResumeLayout(false);
            groupBoxActions2.ResumeLayout(false);
            groupBoxTestDetails.ResumeLayout(false);
            ((System.ComponentModel.ISupportInitialize)metricsDgv).EndInit();
            groupBoxSamples.ResumeLayout(false);
            ((System.ComponentModel.ISupportInitialize)barcodeDgv).EndInit();
            groupBoxDevices.ResumeLayout(false);
            tabPage3.ResumeLayout(false);
            groupBoxLogs.ResumeLayout(false);
            groupBoxLogs.PerformLayout();
            groupBoxConnectorList.ResumeLayout(false);
            ((System.ComponentModel.ISupportInitialize)dgvConnectors).EndInit();
            panelDeviceHeader.ResumeLayout(false);
            panelDeviceHeader.PerformLayout();
            tabPage4.ResumeLayout(false);
            groupBoxDataLogs.ResumeLayout(false);
            groupBoxDataLogs.PerformLayout();
            ((System.ComponentModel.ISupportInitialize)nudRetentionDays).EndInit();
            groupBoxConnectivity.ResumeLayout(false);
            groupBoxConnectivity.PerformLayout();
            ((System.ComponentModel.ISupportInitialize)nudApiPort).EndInit();
            groupBoxStability.ResumeLayout(false);
            groupBoxStability.PerformLayout();
            groupBoxStartup.ResumeLayout(false);
            groupBoxStartup.PerformLayout();
            ResumeLayout(false);
        }

        #endregion
        private Button EtherBut;
        private Button WifiBut;
        private Label CheckTextLabel;
        private Label KeyLabel;
        private TabControl tabConfig;
        private TabPage tabPage1;
        private TextBox LocationTb;
        private TextBox KeyTb;
        private Label label7;
        private TextBox IpWs;
        private Label label6;
        private TextBox IpPt;
        private Label label5;
        private Label label4;
        private Label label3;
        private ComboBox comboBox1;
        private Label label2;
        private TextBox IpWstTb;
        private TextBox IpTb;
        private CheckBox SSLCheck2;
        private Button Send;
        private TextBox StatusLabel;
        private Label label1;
        private TabPage tabPage2;
        private GroupBox groupBoxTestDetails;
        private DataGridView metricsDgv;
        private GroupBox groupBoxSamples;
        private DataGridView barcodeDgv;
        private GroupBox groupBoxDevices;
        private ListView deviceListView;
        private TabPage tabPage3;
        private GroupBox groupBoxResults;
        private GroupBox groupBoxActions;
        private GroupBox groupBoxAPIs;
        private GroupBox groupBoxConfig;
        private CheckBox SSLCheck3;
        private CheckBox SSLCheck1;
        private Button bt_save;
        private TabPage tabPage4;
        private Button bt_ClosingPrograms;
        private GroupBox groupBoxStartup;
        private CheckBox cbStartHidden;
        private CheckBox cbRunAtStartup;
        private GroupBox groupBoxStability;
        private CheckBox cbAutoRestartApi;
        private CheckBox cbAutoRestartApp;
        private GroupBox groupBoxConnectivity;
        private Button btnPing;
        private Button btnCheckPort;
        private Button btnTestApi;
        private Button btnBrowseExe;
        private TextBox txtWebTichHopPath;
        private Label lblWebTichHopPath;
        private Button btnSaveApiPort;
        private NumericUpDown nudApiPort;
        private Label lblApiPort;
        private GroupBox groupBoxDataLogs;
        private Button btnImportConfig;
        private Button btnExportConfig;
        private Button btnClearOldLogs;
        private Button btnOpenLogs;
        private Button btnApplyRetention;
        private NumericUpDown nudRetentionDays;
        private Label lblRetentionDays;
        private GroupBox groupBoxActions2;
        private Button bt_verify;
        private Panel panelDeviceHeader;
        private Label lblHeaderTitle;
        private Button btnDevicesTab;
        private Button btnAddNew;
        private Button btnDelete;
        private Button btnUpdate;
        private GroupBox groupBoxLogs;
        private TextBox Api_Results;
        private GroupBox groupBoxConnectorList;
        private DataGridView dgvConnectors;
    }
}
