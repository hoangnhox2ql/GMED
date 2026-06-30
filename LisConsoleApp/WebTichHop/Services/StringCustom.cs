using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Timers;
using Newtonsoft.Json.Linq;
using WebTichHop.Ultils;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.Tasks;
using WebTichHop.Ultils.DecodeLib.ASTM;
using WebTichHop.Services.Transport;
using WebTichHop.Services.Decoders;
using WebTichHop.Services.Processing;

namespace WebTichHop.Services
{
    public class StringCustom
    {
        private static StringCustom _instance;
        private class Config
        {
            public string DatabasePath { get; set; }
        }

        string TAG = "StringCustom: ";
        public static bool Check = false; // Giá trị mặc định là false, sẽ được cập nhật từ DictionaryPublic
        Custom_Logger StringCustomlogger = new Custom_Logger();
        HttpReturnResuilt httpsend = new HttpReturnResuilt();
        private readonly DecoderMappingService _decoderMap = new DecoderMappingService();
        private readonly ResultDecoderFactory _decoderFactory = new ResultDecoderFactory(
            new DecoderMappingService(),
            DecoderRegistry.GetAllDecoders());
        public static System.Timers.Timer _timeoutTimer;
        public static DateTime _lastReceivedTime;

        public StringCustom()
        {
            _timeoutTimer = new System.Timers.Timer(1000); // Timer 1 giây
            _timeoutTimer.Elapsed += OnTimeoutElapsed;
            _timeoutTimer.AutoReset = false;
        }

        // Expose static helpers used by inbound pipeline
        public static void GetTimeVal(DateTime time)
        {
            _lastReceivedTime = time;
        }

        public static void StartTimer()
        {
            if (_instance == null)
            {
                _instance = new StringCustom();
            }
            _instance.StartTimerInstance();
        }

        // Hàm xử lý khi timer hết hạn
        public async void OnTimeoutElapsed(object sender, ElapsedEventArgs e)
        {
            string pathfolder = ConfigEnvLogger.LinkTempData;
            var files = new DirectoryInfo(pathfolder).GetFiles("*.log");
            if (!files.Any()) return;

            // Initialize SQLiteHelper using default DB path in Ultils and auto-create if missing
            SQLiteHelper sqlite = null;
            try
            {
                sqlite = new SQLiteHelper();
            }
            catch (Exception ex)
            {
                StringCustomlogger.LogSystem("error", TAG + $"Error initializing database: {ex.Message}");
            }

            var processor = new ResultFileProcessor(_decoderFactory, httpsend, StringCustomlogger);
            foreach (FileInfo file in files)
            {
                try
                {
                    await processor.ProcessAsync(pathfolder, file, sqlite);
                }
                catch (Exception ex)
                {
                    StringCustomlogger.LogSystem("error", $"Error processing file {file.Name}: {ex.Message}");
                }
            }
        }
        public string FilterData(string datain, bool check)
        {
            Check = check;
            // chỉ escape control-chars để hiển thị cho SystemLog, không ghi tạm file nào
            var datalog = datain;
            for (int i = 0; i <= 0x20; i++)
            {
                char c = (char)i;
                string name = GetControlCharName(i);
                datalog = datalog.Replace(c.ToString(), $"<{name}>");
            }

            // khởi lại timer để khi hết timeout sẽ gọi OnTimeoutElapsed
            StartTimer();
            return datalog;
        }

        private void StartTimerInstance()
        {
            try
            {
                _lastReceivedTime = DateTime.Now;
                _timeoutTimer.Stop();
                _timeoutTimer.Interval = 3000; // Increased to 3 seconds to allow full message reception
                _timeoutTimer.Start();
            }
            catch { }
        }

        private static string GetControlCharName(int code)
        {
            return code switch
            {
                0x00 => "NUL",
                0x01 => "SOH",
                0x02 => "STX",
                0x03 => "ETX",
                0x04 => "EOT",
                0x05 => "ENQ",
                0x06 => "ACK",
                0x07 => "BEL",
                0x08 => "BS",
                0x09 => "HT",
                0x0A => "LF",
                0x0B => "VT",
                0x0C => "FF",
                0x0D => "CR",
                0x0E => "SO",
                0x0F => "SI",
                0x10 => "DLE",
                0x11 => "DC1",
                0x12 => "DC2",
                0x13 => "DC3",
                0x14 => "DC4",
                0x15 => "NAK",
                0x16 => "SYN",
                0x17 => "ETB",
                0x18 => "CAN",
                0x19 => "EM",
                0x1A => "SUB",
                0x1B => "ESC",
                0x1C => "FS",
                0x1D => "GS",
                0x1E => "RS",
                0x1F => "US",
                0x20 => "SPACE",
                _ => $"UNKNOWN(0x{code:X2})"
            };
        }

        // send helper moved to DeviceCommandSender

        // classification moved to decoders/factory; kept no-op stub removed

        // analyzer extract moved to AstmHeaderAnalyzer
    }
}
