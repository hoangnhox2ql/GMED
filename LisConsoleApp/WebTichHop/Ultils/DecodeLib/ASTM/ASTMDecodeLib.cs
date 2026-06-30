/*
The MIT License (MIT)

Copyright (c) 2014 Valentin Heinitz

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

This project uses SomeLibrary (https://github.com/vheinitz/ASTMViewer.git)
Licensed under the MIT License (https://opensource.org/licenses/MIT)
*/

using ASTMParser;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using static System.Net.Mime.MediaTypeNames;
using WebTichHop.Ultils;

namespace ASTMDecode
{
    public class ASTMDecodeLib
    {
        private static readonly Custom_Logger _logger = new Custom_Logger();

        private static void LogDev(string type, string? deviceName, string content)
        {
            try
            {
                if (!string.IsNullOrEmpty(deviceName))
                {
                    _logger.LogDevice(content: content, type: type, filename: deviceName);
                }
                else
                {
                    _logger.LogDevice(content: content, type: type);
                }
            }
            catch
            {
                // ignore logging failures
            }
        }

        private const char FieldDelimiter = '|';  // Ký tự phân cách trường (ví dụ: '|')
        private const char ComponentDelimiter = '^';  // Ký tự phân cách thành phần (ví dụ: '^')
        private const char RepeatDelimiter = '~';  // Ký tự phân cách lặp lại (ví dụ: '~')
        private const char EscapeDelimiter = '\\';  // Ký tự thoát (ví dụ: '\\')


        public const byte STX = 0x02; //Start of Text transmission
        public const byte ETX = 0x03; //End of text transmission
        public const byte EOT = 0x04; //End of transmission
        public const byte ENQ = 0x05; //Enquiry*/
        public const byte ACK = 0x06; //Acknowledge
        public const byte NAK = 0x15; //No acknowledge
        public const byte ETB = 0x17; //End of transmission Block
        public const byte LF = 0x0A;  //Line Feed -  Xuống dòng
        public const byte CR = 0x0D;  //Carriage Return - Đưa về đầu dòng


        /*Hàm thử lọc dữ liệu*/
        public string[] CheckFormatData2(string message)
        {
            // Chuyển dữ liệu từ string sang dạng byte
            byte[] byteArray = Encoding.ASCII.GetBytes(message);

            //mảng lưu các ký tự dạng byte, biể diễn cho A->Z và a->z
            byte[] ByteChar = { 0x41, 0x42, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4A, 0x4B, 0x4C, 0x4D, 0x4E, 0x4F, 0x50, 0x51, 0x52, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5A, 0x61, 0x62, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6A, 0x6B, 0x6C, 0x6D, 0x6E, 0x6F, 0x70, 0x71, 0x72, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7A };

            // Lưu vào list
            List<string> filteredMessages = new List<string>();

            int startIndex = -1;

            // Xét từng phần tử của mảng Byte vừa tạo. 
            for (int i = 0; i < byteArray.Length; i++)
            {
                if (byteArray[i] == STX || byteArray[i] == ACK)
                {
                    // Khi phát hiện có STX thì đánh dấu startIndex để bắt đầu duyệt dữ liệu
                    startIndex = i;
                }
                else if ((byteArray[i] == ETX ) && startIndex != -1)
                {
                    // Nếu tìm thấy ETX và startIndex hợp lệ
                    int length = i - startIndex; // Độ dài tin nhắn bao gồm cả ETX và STX

                    // Lấy dữ liệu từ mảng byte, quy sang text
                    // Bỏ STX, ký tự đầu, và ETX
                    for (int j = startIndex + 1; j < i; j++) // Bắt đầu từ ký tự ngay sau STX
                    {
                        // Kiểm tra nếu ký tự đầu tiên hợp lệ
                        if (Array.Exists(ByteChar, element => element == byteArray[j]))
                        {
                            // Lấy dữ liệu từ ký tự đầu hợp lệ
                            string validMessage = Encoding.ASCII.GetString(byteArray, j, length - (j - startIndex + 0));
                            filteredMessages.Add(validMessage + "\n");
                            break; // Dừng lại khi tìm thấy ký tự đầu hợp lệ
                        }
                    }

                    // Reset startIndex
                    startIndex = -1;
                }
            }

            // Trả về dữ liệu dạng string
            var arr = filteredMessages.ToArray();
            return arr;
        }
        /*Kết thúc hàm thử*/

        /*Hàm lọc dữ liệu, giả sử chuỗi dữ liệu có dạng sau: [STX]111H|\^&|||XP-100^00-14^^^^B8665^BS649542||||||||E1394-97[ETX]
        tuy nhiên, dữ liệu ta cần chỉ là: H|\^&|||XP-100^00-14^^^^B8665^BS649542||||||||E1394-97
            như vậy hàm này sẽ giúp ta chỉ lấy phần dữ liệu cần thiết và bỏ các ký tự không cần thiết đi*/
        public string[] CheckFormatData(string message)
        {
            // Chuyển dữ liệu từ string sang dạng byte
            byte[] byteArray = Encoding.ASCII.GetBytes(message);

            //mảng lưu các ký tự dạng byte, biể diễn cho A->Z và a->z
            byte[] ByteChar = { 0x41, 0x42, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4A, 0x4B, 0x4C, 0x4D, 0x4E, 0x4F, 0x50, 0x51, 0x52, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5A, 0x61, 0x62, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6A, 0x6B, 0x6C, 0x6D, 0x6E, 0x6F, 0x70, 0x71, 0x72, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7A };

            // Lưu vào list
            List<string> filteredMessages = new List<string>();

            int startIndex = -1;

            // Xét từng phần tử của mảng Byte vừa tạo. 
            for (int i = 0; i < byteArray.Length; i++)
            {
                if (byteArray[i] == STX || byteArray[i] == ACK || byteArray[i] ==  0x3F)
                {
                    // Khi phát hiện có STX thì đánh dấu startIndex để bắt đầu duyệt dữ liệu
                    startIndex = i;
                }
                else if ((byteArray[i] == ETX || byteArray[i] == CR || byteArray[i] == LF) && startIndex != -1)
                {
                    // Nếu tìm thấy ETX và startIndex hợp lệ
                    int length = i - startIndex; // Độ dài tin nhắn bao gồm cả ETX và STX

                    // Lấy dữ liệu từ mảng byte, quy sang text
                    // Bỏ STX, ký tự đầu, và ETX
                    for (int j = startIndex + 1; j < i; j++) // Bắt đầu từ ký tự ngay sau STX
                    {
                        // Kiểm tra nếu ký tự đầu tiên hợp lệ
                        if (Array.Exists(ByteChar, element => element == byteArray[j]))
                        {
                            // Lấy dữ liệu từ ký tự đầu hợp lệ
                            string validMessage = Encoding.ASCII.GetString(byteArray, j, length - (j - startIndex + 0));
                            filteredMessages.Add(validMessage);
                            break; // Dừng lại khi tìm thấy ký tự đầu hợp lệ
                        }
                    }

                    // Reset startIndex
                    startIndex = -1;
                }
            }

            // Trả về dữ liệu dạng string
            var res = filteredMessages.ToArray();
            try { LogDev("info", null, $"[CheckFormatData] Done. Extracted count={res.Length}"); } catch { }
            return res;
        }


        //Hàm lọc dữ liệu, nếu chuỗi dữ liệu bắt dầu bằng [STX] và kết thúc bằng [ETX] và ký tự đầu tiên của message sau STX
        //thì mới giữ lại còn lại thì là dữ liệu rác vì format nó thế
        public string[] FilterMessage(string message)
        {
            // chuyển dữ liệu từ string sang dạng byte
            byte[] byteArray = Encoding.ASCII.GetBytes(message);

            // lưu vào list
            List<string> filteredMessages = new List<string>();

            int startIndex = -1;

            /*xét từng phần tử của mảng Byte vừa tạo. Nếu là ký tự ETX, STX và ký tự đầu tiên sau STX thì xóa bỏ*/
            for (int i = 0; i < byteArray.Length; i++)
            {
                if (byteArray[i] == STX)
                {
                    // khi phát hiện có STX thì đánh dấu startindex để bắt đầu duyệt dữ liệu
                    startIndex = i;
                }
                else if (byteArray[i] == ETX && startIndex != -1)
                {
                    //nếu tìm thấy ETX, STX và ký tự đầu thì xóa bỏ
                    int length = i - startIndex ; // độ dài tin nhắn bao gồm cả ETX STX và ký tự đầu
                    
                    /*lấy dữ liệu từ mảng byte, quy sang text. 
                        Giả sử ký tự STX ở vị trí 0, quét 15 ký tự (khi đó i=14) thì phát hiện ký tự ETX ở ký tự 15
                        khi đó, ta có độ dài ký tự là leng = 14 - startIndex = 14
                        khi đó ta có dữ liệu như sau: [STX]<ký tự đầu cũng cần xóa><12 ký tự data sẽ giữ lại> [ETX]
                        vậy lấy dữ liệu như sau: bỏ stx, bỏ ký tự đầu, bỏ ký tự ETX vậy thì sẽ lấy dữ liệu từ startIndex+2
                        khi đó index đầu tiên để lấy của hàm GetString là starIndex+2
                        độ dài ký tự cần lấy là: 12 thôi => length -2*/
                    string validMessage = Encoding.ASCII.GetString(byteArray, startIndex+2, length-2);
                    filteredMessages.Add(validMessage);

                    // reset startIndex
                    startIndex = -1;
                }
            }

            // trả về dữ liệu dạng string
            var arr = filteredMessages.ToArray();
            try { LogDev("info", null, $"[FilterMessage] Done. Extracted count={arr.Length}"); } catch { }
            return arr;
        }

        //Hàm lọc dữ liệu, nếu chuỗi dữ liệu bắt dầu bằng [STX] và kết thúc bằng [ETX] thì mới giữ lại còn lại thì
        //là dữ liệu rác vì format nó thế
        public string[] FilterSTXETX(string message)
        {
            // chuyển dữ liệu từ string sang dạng byte
            byte[] byteArray = Encoding.ASCII.GetBytes(message);

            // lưu vào list
            List<string> filteredMessages = new List<string>();

            int startIndex = -1;

            /*xét từng phần tử của mảng Byte vừa tạo. Nếu là ký tự ETX, STX thì xóa bỏ*/
            for (int i = 0; i < byteArray.Length; i++)
            {
                if (byteArray[i] == STX)
                {
                    // khi phát hiện có STX thì đánh dấu startindex để bắt đầu duyệt dữ liệu
                    startIndex = i;
                }
                else if (byteArray[i] == ETX && startIndex != -1)
                {
                    //nếu tìm thấy ETX, STX và ký tự đầu thì xóa bỏ
                    int length = i - startIndex; // độ dài tin nhắn bao gồm cả ETX STX và ký tự đầu

                    /*lấy dữ liệu từ mảng byte, quy sang text. 
                        Giả sử ký tự STX ở vị trí 0, quét 15 ký tự (khi đó i=14) thì phát hiện ký tự ETX ở ký tự 15
                        khi đó, ta có độ dài ký tự là leng = 14 - startIndex = 14
                        khi đó ta có dữ liệu như sau: [STX]<13 ký tự data sẽ giữ lại> [ETX]
                        vậy lấy dữ liệu như sau: bỏ stx, bỏ ký tự ETX vậy thì sẽ lấy dữ liệu từ startIndex+1
                        khi đó index đầu tiên để lấy của hàm GetString là starIndex+2
                        độ dài ký tự cần lấy là: 13 thôi => length -1*/
                    string validMessage = Encoding.ASCII.GetString(byteArray, startIndex + 1, length - 1);
                    filteredMessages.Add(validMessage);

                    // reset startIndex
                    startIndex = -1;
                }
            }

            // trả về dữ liệu dạng string
            var arr = filteredMessages.ToArray();
            try { LogDev("info", null, $"[FilterSTXETX] Done. Extracted count={arr.Length}"); } catch { }
            return arr;
        }


        private static string GetAnalyzerCodeFromHeader(IEnumerable<string> lines)
        {
            try
            {
                foreach (var line in lines)
                {
                    if (!line.StartsWith("H|")) continue;
                    var cols = line.Split('|');
                    // ASTM header on your devices: H|^&|||<analyzer>^ver|...
                    // That places analyzer at H-5 (index 4). Fallback to H-4 if needed.
                    if (cols.Length > 4)
                    {
                        var h5 = cols[4] ?? string.Empty; // analyzer^version
                        var first = (h5.Split('^').FirstOrDefault() ?? string.Empty).Trim();
                        if (!string.IsNullOrWhiteSpace(first)) return first;
                    }
                    if (cols.Length > 3)
                    {
                        var h4 = cols[3] ?? string.Empty; // fallback
                        var first = (h4.Split('^').FirstOrDefault() ?? string.Empty).Trim();
                        if (!string.IsNullOrWhiteSpace(first)) return first;
                    }
                }
            }
            catch { }
            return string.Empty;
        }

        private static AstmRules GetEffectiveRules(string deviceName, IEnumerable<string> lines)
        {
            var baseRules = GetAstmRules();
            try
            {
                if (_deviceOverrides != null && _deviceOverrides.Count > 0)
                {
                    // prefer explicit deviceName when not an IP
                    if (!string.IsNullOrWhiteSpace(deviceName) && !Regex.IsMatch(deviceName, @"^\d{1,3}(\.\d{1,3}){3}$"))
                    {
                        if (_deviceOverrides.TryGetValue(deviceName, out var r1)) return r1;
                    }
                    // fallback to analyzer in header
                    var hdr = GetAnalyzerCodeFromHeader(lines);
                    if (!string.IsNullOrWhiteSpace(hdr) && _deviceOverrides.TryGetValue(hdr, out var r2)) return r2;
                    // try case-insensitive match
                    if (!string.IsNullOrWhiteSpace(deviceName))
                    {
                        var m = _deviceOverrides.Keys.FirstOrDefault(k => string.Equals(k, deviceName, StringComparison.OrdinalIgnoreCase));
                        if (m != null) return _deviceOverrides[m];
                    }
                    if (!string.IsNullOrWhiteSpace(hdr))
                    {
                        var m2 = _deviceOverrides.Keys.FirstOrDefault(k => string.Equals(k, hdr, StringComparison.OrdinalIgnoreCase));
                        if (m2 != null) return _deviceOverrides[m2];
                    }
                }
            }
            catch { }
            return baseRules;
        }

        /*hàm này để lưu dữ liệu theo các trường dữ liệu được định nghĩa*/
        public void Savefile(string pathfile, ref List<ASTM_Message> messages)
        {
            // Đường dẫn file bạn muốn lưu (có thể thay đổi đường dẫn này)
            string filePath = pathfile;

            //mở file theo chế độ viết nội dung vào cuối file không ghi đè nội dung
            StreamWriter writer = new StreamWriter(filePath, append: true);

            // Tạo StreamWriter để ghi dữ liệu vào file (chế độ ghi đè file cũ)
            using (writer)
            {
                // Lặp qua các đối tượng ASTM_Message trong danh sách messages
                foreach (ASTM_Message message in messages)
                {
                    writer.WriteLine("Message:");
                    SaveRecordData(message, writer);

                    // Lưu thông tin bệnh nhân (Patient Records)
                    foreach (ASTM_Patient patient in message.patientRecords)
                    {
                        writer.WriteLine("\tPatient:");
                        SaveRecordData(patient, writer);

                        // Lưu thông tin đơn hàng (Order Records) của bệnh nhân
                        foreach (ASTM_Order order in patient.orderRecords)
                        {
                            writer.WriteLine("\t\tOrder:");
                            SaveRecordData(order, writer);

                            // Lưu thông tin kết quả (Result Records) của đơn hàng
                            int is_first = 0;
                            foreach (ASTM_Result result in order.resultRecords)
                            {
                                if (is_first == 0)
                                {
                                    writer.WriteLine("\t\t\tResult:");
                                    is_first = 1;
                                }
                                SaveRecordData(result, writer, 2);
                                writer.WriteLine("\n");
                            }
                        }
                    }

                    // Lưu thông tin yêu cầu (Request Records)
                    foreach (ASTM_Request request in message.requestRecords)
                    {
                        writer.WriteLine("\tRequest Order:");
                        SaveRecordData(request, writer);
                    }

                    // Lưu thông tin khoa học (Scientific Records)
                    foreach (ASTM_Scientific scientific in message.scientificRecords)
                    {
                        writer.WriteLine("\tScientific:");
                        SaveRecordData(scientific, writer);
                    }
                }
            }

            // Thông báo rằng dữ liệu đã được lưu thành công
            Console.WriteLine("Data has been saved to the file: " + filePath);

        }

        /*//hàm này để define các trường dữ liệu*/
        public void SaveRecordData(ASTM_Record r, StreamWriter writer, int fromIdx = 1)
        {
            // Lặp qua tất cả các trường của bản ghi
            for (int fi = fromIdx; fi <= r.fieldsCount(); fi++)
            {
                // Chỉ ghi các trường có giá trị không null hoặc không rỗng
                if (r.fieldValue(fi) != null && r.fieldValue(fi).Length > 0)
                {
                    if (r.fieldValue(1) == "H")
                    {
                        writer.WriteLine("\t" + r.fieldName(fi) + ": " + r.fieldValue(fi));
                    }
                    else if (r.fieldValue(1) == "P")
                    {
                        writer.WriteLine("\t\t" + r.fieldName(fi) + ": " + r.fieldValue(fi));
                    }
                    else if (r.fieldValue(1) == "O")
                    {
                        writer.WriteLine("\t\t\t" + r.fieldName(fi) + ": " + r.fieldValue(fi));
                    }
                    else if (r.fieldValue(1) == "R")
                    {
                        writer.WriteLine("\t\t\t\t" + r.fieldName(fi) + ": " + r.fieldValue(fi));
                    }

                }
            }

            // Ghi thông tin comments nếu có
            if (r.comments() != null)
            {
                foreach (ASTM_Comment c in r.comments())
                {
                    writer.WriteLine("\tComment:");
                    for (int fi = fromIdx; fi <= c.fieldsCount(); fi++)
                    {
                        if (c.fieldValue(fi) != null && c.fieldValue(fi).Length > 0)
                            writer.WriteLine("\t\t" + c.fieldName(fi) + ": " + c.fieldValue(fi));
                    }
                }
            }

            // Ghi thông tin manufacturer nếu có
            if (r.manufacturerInfo() != null)
            {
                foreach (ASTM_Manufacturer m in r.manufacturerInfo())
                {
                    writer.WriteLine("\tManufacturer Info:");
                    for (int fi = fromIdx; fi <= m.fieldsCount(); fi++)
                    {
                        if (m.fieldValue(fi) != null && m.fieldValue(fi).Length > 0)
                            writer.WriteLine("\t\t" + m.fieldName(fi) + ": " + m.fieldValue(fi));
                    }
                }
            }
        }

        static string ConArrToStr(string[] arr)
        {
            string strTemp = "";
            foreach (string str in arr)
            {
                strTemp += str;
            }
            return strTemp;
        }


        // ===================== Configurable ASTM Rules (TSREQ detection & barcode) =====================
        private static readonly object RulesLock = new object();
        private static AstmRules _cachedRules = null;
        private static DateTime _rulesLastReadUtc = DateTime.MinValue;
        private static Dictionary<string, AstmRules> _deviceOverrides = new Dictionary<string, AstmRules>(StringComparer.OrdinalIgnoreCase);

        private static string GetRulesPath()
        {
            try
            {
                // Unified decode rules file placed near other configs
                var baseDir = AppDomain.CurrentDomain.BaseDirectory;
                var candidate = Path.Combine(baseDir, "Ultils", "decode_rules.json");
                return candidate;
            }
            catch
            {
                return "decode_rules.json"; // last-resort
            }
        }

        private static AstmRules LoadDefaultRules()
        {
            return new AstmRules
            {
                tsreq = new TsreqRules
                {
                    detectors = new List<DetectorRule>
                    {
                        new DetectorRule { type = "record_present", record = "Q" },
                        // Only detect TSREQ when Q record is present
                    }
                },
                barcode = new BarcodeRules
                {
                    sources = new List<BarcodeSourceRule>
                    {
                        // Q-3 subcomponent 3 (1-based), trim spaces
                        new BarcodeSourceRule { record = "Q", field = 3, subcomponent = 3, trimSpaces = true },
                        // Fallback: O-3 as plain specimen id
                        new BarcodeSourceRule { record = "O", field = 3, trimSpaces = true }
                    }
                }
            };
        }

        private static AstmRules GetAstmRules()
        {
            lock (RulesLock)
            {
                try
                {
                    var path = GetRulesPath();
                    if (!File.Exists(path))
                    {
                        if (_cachedRules == null)
                            _cachedRules = LoadDefaultRules();
                        return _cachedRules;
                    }

                    var mtime = File.GetLastWriteTimeUtc(path);
                    if (_cachedRules != null && mtime <= _rulesLastReadUtc)
                    {
                        return _cachedRules; // return cached when not changed
                    }

                    var json = File.ReadAllText(path);
                    if (string.IsNullOrWhiteSpace(json))
                    {
                        _cachedRules = LoadDefaultRules();
                        _rulesLastReadUtc = DateTime.UtcNow;
                        return _cachedRules;
                    }

                    // Support unified file { "astm_rules": { ... }, ... } and legacy file with rules at root
                    AstmRules rulesObj = null;
                    var overrides = new Dictionary<string, AstmRules>(StringComparer.OrdinalIgnoreCase);
                    try
                    {
                        var tok = JToken.Parse(json);
                        var astmNode = tok["astm_rules"];
                        if (astmNode != null && astmNode.Type == JTokenType.Object)
                        {
                            rulesObj = JsonConvert.DeserializeObject<AstmRules>(astmNode.ToString());
                        }
                        else
                        {
                            rulesObj = JsonConvert.DeserializeObject<AstmRules>(json);
                        }
                        var ovNode = tok["astm_overrides"] as JObject;
                        if (ovNode != null)
                        {
                            foreach (var prop in ovNode.Properties())
                            {
                                try
                                {
                                    var ovRules = JsonConvert.DeserializeObject<AstmRules>(prop.Value.ToString());
                                    if (ovRules != null) overrides[prop.Name] = ovRules;
                                }
                                catch { }
                            }
                        }
                    }
                    catch
                    {
                        rulesObj = JsonConvert.DeserializeObject<AstmRules>(json);
                    }

                    _cachedRules = rulesObj ?? LoadDefaultRules();
                    _deviceOverrides = overrides;
                    _rulesLastReadUtc = mtime;
                    return _cachedRules;
                }
                catch
                {
                    // On any error, keep or load defaults
                    if (_cachedRules == null)
                        _cachedRules = LoadDefaultRules();
                    return _cachedRules;
                }
            }
        }

        private static bool DetectTsreqFromRules(IEnumerable<string> lines, AstmRules rules)
        {
            if (rules?.tsreq?.detectors == null || !rules.tsreq.detectors.Any()) return false;

            foreach (var det in rules.tsreq.detectors)
            {
                if (string.Equals(det.type, "record_present", StringComparison.OrdinalIgnoreCase))
                {
                    if (!string.IsNullOrEmpty(det.record) && lines.Any(l => l.StartsWith(det.record + "|")))
                        return true;
                }
                // ignore other detector types to avoid false TSREQ
            }
            return false;
        }

        private static string ExtractBarcodeFromRules(IEnumerable<string> lines, AstmRules rules)
        {
            if (rules?.barcode?.sources == null || !rules.barcode.sources.Any()) return string.Empty;

            foreach (var src in rules.barcode.sources)
            {
                if (string.IsNullOrWhiteSpace(src.record) || src.field <= 0) continue;
                foreach (var line in lines)
                {
                    if (!line.StartsWith(src.record + "|")) continue;
                    var cols = line.Split('|');
                    if (src.field - 1 >= cols.Length) continue;
                    var val = cols[src.field - 1] ?? string.Empty;
                    if (src.subcomponent > 0)
                    {
                        var parts = val.Split('^');
                        if (src.subcomponent - 1 < parts.Length)
                        {
                            val = parts[src.subcomponent - 1] ?? string.Empty;
                        }
                        else
                        {
                            continue; // no subcomponent at that index
                        }
                    }
                    val = NormalizeBarcode(val);
                    if (src.trimSpaces && !string.IsNullOrEmpty(val))
                    {
                        val = Regex.Replace(val, @"\s+", "");
                    }
                    if (!string.IsNullOrWhiteSpace(src.regex))
                    {
                        try
                        {
                            var m = Regex.Match(val, src.regex);
                            if (m.Success)
                            {
                                val = m.Groups.Count > 1 ? m.Groups[1].Value : m.Value;
                            }
                            else
                            {
                                continue;
                            }
                        }
                        catch { continue; }
                    }
                    if (!string.IsNullOrWhiteSpace(val))
                    {
                        return val;
                    }
                }
            }
            return string.Empty;
        }

        private static string NormalizeBarcode(string value)
        {
            if (string.IsNullOrWhiteSpace(value)) return string.Empty;

            var cleaned = Regex.Replace(value, @"[\u0000-\u001F]+", "");
            cleaned = cleaned.Trim();
            cleaned = cleaned.Trim('^', '|');
            return cleaned;
        }

        // Data structures for rules JSON
        private class AstmRules
        {
            public TsreqRules tsreq { get; set; }
            public BarcodeRules barcode { get; set; }
        }

        private class TsreqRules
        {
            public List<DetectorRule> detectors { get; set; }
        }

        private class DetectorRule
        {
            public string type { get; set; } // "record_present" | "header_contains"
            public string record { get; set; } // e.g. "Q"
            public string value { get; set; }  // e.g. "TSREQ"
        }

        private class BarcodeRules
        {
            public List<BarcodeSourceRule> sources { get; set; }
        }

        private class BarcodeSourceRule
        {
            public string record { get; set; }      // e.g. "Q" or "O"
            public int field { get; set; }          // 1-based field index
            public int subcomponent { get; set; }   // 1-based subcomponent index within '^' split, 0 or missing for none
            public bool trimSpaces { get; set; }    // remove spaces
            public string regex { get; set; }       // optional regex to extract from field/subcomponent
        }
        // ===================== End configurable rules =====================


        public string JsonAPI(string astmData, string deviceName, bool allowSplit = true)
        {
            if (allowSplit)
            {
                var sessions = SplitIntoSessions(astmData);
                if (sessions.Count > 1)
                {
                    var combined = new JArray();
                    foreach (var session in sessions)
                    {
                        try
                        {
                            var json = JsonAPI(session, deviceName, false);
                            if (string.IsNullOrWhiteSpace(json)) continue;
                            var token = JToken.Parse(json);
                            if (token is JArray arr)
                            {
                                foreach (var item in arr) combined.Add(item);
                            }
                            else
                            {
                                combined.Add(token);
                            }
                        }
                        catch { /* ignore malformed child session */ }
                    }

                    if (combined.Count > 0)
                    {
                        return JsonConvert.SerializeObject(combined, Formatting.Indented);
                    }
                }
            }

            string[] dataFil = CheckFormatData2(astmData);

            string barcode_id = "";

            //filter data
            string datafilter = ConArrToStr(dataFil);
            bool hasOrder = false;
            bool hasResult = false;
            bool isTsreq = false;

            // Build initial lines from filtered data (normalize CR to LF; strip ETB 0x17)
            datafilter = (datafilter ?? string.Empty)
                .Replace("\r\n", "\n").Replace("\r", "\n")
                .Replace("\u0017", "");
            var linesArr = datafilter.Split(new[] { "\n" }, StringSplitOptions.RemoveEmptyEntries);

            // Fallback: if no framed data extracted, sanitize raw input into ASTM-like lines
            if (linesArr.Length == 0)
            {
                string raw = astmData;
                // Remove common control characters
                raw = raw.Replace("\u0002", "").Replace("\u0003", "").Replace("\u0004", "").Replace("\u0005", "");
                raw = raw.Replace("\r\n", "\n").Replace("\r", "\n");
                var tmp = raw.Split(new[] { "\n" }, StringSplitOptions.RemoveEmptyEntries)
                             .Select(s => s.Trim())
                             .Where(s => s.Length > 0)
                             .ToArray();
                // Keep only plausible ASTM records when possible
                var filtered = tmp.Where(s => s.StartsWith("H|") || s.StartsWith("P|") || s.StartsWith("O|") || s.StartsWith("R|") || s.StartsWith("Q|"))
                                  .ToArray();
                linesArr = filtered.Length > 0 ? filtered : tmp;

            }

            // Scan lines for basic flags and quick barcode grabs
            for (int i = 0; i < linesArr.Length; i++)
            {
                var line = linesArr[i].Trim();
                if (line.StartsWith("O|"))
                {
                    var f = line.Split('|');
                    if (f.Length > 2)
                    {
                        // O-3 = Specimen ID = barcode để trần theo profile của bạn
                        barcode_id = NormalizeBarcode(f[2] ?? string.Empty);
                    }
                    hasOrder = true;
                }

                if (line.StartsWith("Q|"))
                {
                    var dataquery = line.Split('|');
                    if (dataquery.Length > 2)
                    {
                        var q3 = dataquery[2] ?? string.Empty;
                        var parts = q3.Split('^');
                        // Prefer subcomponent 3 when present; otherwise take last non-empty token
                        if (parts.Length > 2)
                        {
                            var candidate = NormalizeBarcode(parts[2] ?? string.Empty);
                            candidate = candidate.Replace(" ", "");
                            if (!string.IsNullOrWhiteSpace(candidate))
                            {
                                barcode_id = candidate;
                            }
                        }
                        if (string.IsNullOrWhiteSpace(barcode_id))
                        {
                            var last = parts.Reverse().FirstOrDefault(p => !string.IsNullOrWhiteSpace(p)) ?? string.Empty;
                            var candidate = NormalizeBarcode(last);
                            candidate = candidate.Replace(" ", "");
                            barcode_id = candidate;
                        }
                    }
                    isTsreq = true; // Q record indicates TSREQ
                }

                if (line.StartsWith("H|"))
                {
                }

                if (line.StartsWith("R|"))
                {
                    hasResult = true;
                }
            }

            // Xây JSON theo loại thông điệp
            var lines = linesArr.Select(l => l.Trim()).ToArray();

            // Apply external rules to override detection/extraction if configured
            var rules = GetEffectiveRules(deviceName, lines);
            try
            {
                var detectedByRules = DetectTsreqFromRules(lines, rules);
                _ = detectedByRules;
            }
            catch { /* ignore and fallback to hardcoded detection */ }

            try
            {
                var bcByRules = ExtractBarcodeFromRules(lines, rules);
                if (!string.IsNullOrWhiteSpace(bcByRules))
                {
                    barcode_id = NormalizeBarcode(bcByRules);
                }
            }
            catch { /* ignore and fallback to hardcoded extraction */ }

            if (string.IsNullOrWhiteSpace(barcode_id))
            {
                try
                {
                    var rawNorm2 = (astmData ?? string.Empty)
                        .Replace("\u0002", "").Replace("\u0003", "")
                        .Replace("\u0004", "").Replace("\u0005", "")
                        .Replace("\u0017", "")
                        .Replace("\r\n", "\n").Replace("\r", "\n");
                    var mBc = Regex.Match(rawNorm2, @"(\d{6,})\^[^^]*\^\|R\|");
                    if (mBc.Success)
                    {
                        var candidate = NormalizeBarcode(mBc.Groups[1].Value ?? string.Empty);
                        if (!string.IsNullOrWhiteSpace(candidate))
                        {
                            barcode_id = candidate.Replace(" ", "");
                        }
                    }
                }
                catch { }
            }

            // Prefer results flow when any result record/header is present; require actual Q-record for TSREQ
            var hasQ = lines.Any(l => l.StartsWith("Q|"));
            var hasR = lines.Any(l => l.StartsWith("R|"));
            var hasO = lines.Any(l => l.StartsWith("O|"));
            var joined = string.Join("\n", lines);
            try
            {
                if (!hasQ) hasQ = Regex.IsMatch(joined, @"(^|\s)Q\|");
                if (!hasR) hasR = Regex.IsMatch(joined, @"(^|\s)R\|");
                if (!hasO) hasO = Regex.IsMatch(joined, @"(^|\s)O\|");
            }
            catch { }

            var rawNorm = (astmData ?? string.Empty)
                .Replace("\u0002", "").Replace("\u0003", "")
                .Replace("\u0004", "").Replace("\u0005", "")
                .Replace("\u0017", "")
                .Replace("\r\n", "\n").Replace("\r", "\n");
            if (string.IsNullOrWhiteSpace(barcode_id))
            {
                try
                {
                    // Prefer barcode right before R| in same chunk (e.g., "1901142^BA^|R|")
                    var mBcAheadOfR = Regex.Match(rawNorm, @"(\d{6,})\^[^^]*\^\|R\|");
                    if (mBcAheadOfR.Success)
                    {
                        var candidate = NormalizeBarcode(mBcAheadOfR.Groups[1].Value ?? string.Empty);
                        if (!string.IsNullOrWhiteSpace(candidate))
                        {
                            barcode_id = candidate.Replace(" ", "");
                        }
                    }
                }
                catch { }
            }
            try
            {
                var qRaw = Regex.IsMatch(rawNorm, @"(^|\n)\s*Q\|");
                var rRaw = Regex.IsMatch(rawNorm, @"(^|\n)\s*R\|");
                var oRaw = Regex.IsMatch(rawNorm, @"(^|\n)\s*O\|");
                if (qRaw) hasQ = true;
                if (rRaw) hasR = true;
                if (oRaw) hasO = true;
            }
            catch { }
            bool tsreqDetected = hasQ && !hasR && !hasO;
            try { LogDev("info", deviceName, $"[JsonAPI] Flags -> hasQ={hasQ}, hasR={hasR}, hasO={hasO}, TSREQ={tsreqDetected}, barcode='{barcode_id}'"); } catch { }

            if (tsreqDetected)
            {
                // For TSREQ, always take barcode strictly from Q-3.3 (trim spaces)
                try
                {
                    string bcFromQ = string.Empty;
                    foreach (var line in lines)
                    {
                        if (!line.StartsWith("Q|")) continue;
                        var cols = line.Split('|');
                        if (cols.Length <= 2) continue;
                        var val = cols[2] ?? string.Empty; // field 3 (1-based)
                        var parts = val.Split('^');
                        if (parts.Length > 2)
                        {
                            bcFromQ = NormalizeBarcode(parts[2] ?? string.Empty).Replace(" ", "");
                        }
                        if (string.IsNullOrWhiteSpace(bcFromQ))
                        {
                            var last = parts.Reverse().FirstOrDefault(p => !string.IsNullOrWhiteSpace(p)) ?? string.Empty;
                            bcFromQ = NormalizeBarcode(last).Replace(" ", "");
                        }
                    }
                    if (!string.IsNullOrWhiteSpace(bcFromQ))
                    {
                        barcode_id = bcFromQ;
                        try { LogDev("debug", deviceName, $"[JsonAPI] TSREQ -> final barcode='{barcode_id}'"); } catch { }
                    }
                }
                catch { /* ignore and keep prior barcode_id */ }

                barcode_id = NormalizeBarcode(barcode_id);
                if (!string.IsNullOrEmpty(barcode_id))
                {
                    barcode_id = barcode_id.Replace(" ", "");
                }

                var device_req = new
                {

                    barcode_id = barcode_id,
                    analyzer_code = (GetAnalyzerCodeFromHeader(lines) ?? string.Empty).Trim().Length > 0
                        ? GetAnalyzerCodeFromHeader(lines)
                        : deviceName // dùng mã từ header nếu có, ngược lại dùng deviceName
                };

                var jsonTsreq = JsonConvert.SerializeObject(device_req, Formatting.Indented);
                try { LogDev("info", deviceName, $"[JsonAPI] Return TSREQ JSON. len={jsonTsreq?.Length ?? 0}"); } catch { }
                return jsonTsreq;
            }
            else
            {
                // Prefer barcode from the O-record nearest before the first R-record (RSUPL/results flow)
                try
                {
                    int rIdx = Array.FindIndex(lines, l => l.StartsWith("R|"));
                    if (rIdx >= 0)
                    {
                        for (int j = rIdx; j >= 0; j--)
                        {
                            var lj = lines[j];
                            if (!lj.StartsWith("O|")) continue;
                            var f = lj.Split('|');
                            if (f.Length > 2)
                            {
                                var bc = NormalizeBarcode(f[2] ?? string.Empty).Replace(" ", "");
                                if (!string.IsNullOrWhiteSpace(bc))
                                {
                                    barcode_id = bc;
                                }
                            }
                            break; // stop at the closest preceding O
                        }
                    }
                }
                catch { /* keep existing barcode_id on failure */ }

                barcode_id = NormalizeBarcode(barcode_id);
                if (!string.IsNullOrEmpty(barcode_id))
                {
                    barcode_id = barcode_id.Replace(" ", "");
                }

                // Return as JSON array to match StringCustom processing
                var result = new
                {
                    results = new
                    {
                        barcode = barcode_id,          // lấy trực tiếp từ Q/O
                        device_code = !string.IsNullOrWhiteSpace(deviceName)
                            ? deviceName  // Giữ nguyên device name từ server config (match với device_code trong DB)
                            : (GetAnalyzerCodeFromHeader(lines) ?? string.Empty).ToLowerInvariant().Replace(" ", "_"),
                        updated_at = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
                        data = new List<Dictionary<string, string>>()
                    }
                };

                foreach (var line in lines)
                {
                    if (!line.StartsWith("R|")) continue;

                    var cols = line.Split('|');
                    if (cols.Length <= 4) continue; // guard against malformed lines

                    // Lấy token đầu tiên không rỗng sau khi split '^' và làm sạch để loại bỏ phần hậu tố như '//not'
                    var rawToken = cols[2]
                        .Split('^')
                        .FirstOrDefault(tok => !string.IsNullOrEmpty(tok))
                       ?? "";
                    var tokenBeforeSlash = rawToken.Split('/')[0];
                    var m = Regex.Match(tokenBeforeSlash ?? string.Empty, @"^\d+");
                    var code = m.Success ? m.Value : tokenBeforeSlash;

                    var value = cols.Length > 3 ? cols[3].Trim() : "";
                    var unit = cols.Length > 4 ? cols[4].Trim() : "";

                    result.results.data.Add(new Dictionary<string, string>
            {
                { "lis_lab_indicator_id", code   },
                { "lab_indicator_value",  value  },
                { "unit",                 unit   }
            });
                    try { LogDev("trace", deviceName, $"[JsonAPI] Added result: code={code}, value='{value}', unit='{unit}'"); } catch { }
                }

                var listResult = new List<object> { result };
                var jsonRes = JsonConvert.SerializeObject(listResult, Formatting.Indented);
                try { LogDev("info", deviceName, $"[JsonAPI] Return RESULT JSON. len={jsonRes?.Length ?? 0}, items={result.results.data.Count}"); } catch { }
                return jsonRes;
            }
        }

        private static List<string> SplitIntoSessions(string astmData)
        {
            var sessions = new List<string>();
            if (string.IsNullOrEmpty(astmData)) return sessions;

            var builder = new StringBuilder();
            var collecting = false;

            foreach (var ch in astmData)
            {
                if (!collecting)
                {
                    if (ch == (char)STX)
                    {
                        collecting = true;
                        builder.Clear();
                        builder.Append(ch);
                    }
                    continue;
                }

                builder.Append(ch);

                if (ch == (char)EOT)
                {
                    sessions.Add(builder.ToString());
                    builder.Clear();
                    collecting = false;
                }
            }

            if (collecting && builder.Length > 0)
            {
                sessions.Add(builder.ToString());
            }

            return sessions;
        }
    }
}
