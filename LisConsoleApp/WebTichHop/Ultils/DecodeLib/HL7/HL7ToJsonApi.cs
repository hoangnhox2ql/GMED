using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Net.Sockets;
using System.Text;

namespace HL7Decoder
{
    public class PatientInfo
    {
        public string BarcodeId { get; set; }
        public string AnalyzerCode { get; set; }
        public double UpdatedAt { get; set; }
        public List<LabResult> Data { get; set; } = new List<LabResult>();

        // Tạo ACK message theo chuẩn HL7
        public static string CreateACKMessage(string originalMessage)
        {
            string[] lines = originalMessage.Trim().Split(new[] { "\r\n", "\n", "\r" }, StringSplitOptions.RemoveEmptyEntries);
            
            // Tìm MSH segment
            string mshSegment = lines[0];
            string[] mshParts = mshSegment.Split('|');
            
            // Tạo ACK message
            string ackMessage = $"MSH|{string.Join('|', mshParts[1..11])}|ACK|{mshParts[11]}||ACK|{DateTime.Now.ToString("yyyyMMddHHmmss")}||ACK^R01|{Guid.NewGuid()}|P|2.3\r";
            ackMessage += $"MSA|AA|{mshParts[9]}|\r";
            
            return ackMessage;
        }



        // Phương thức xử lý HL7 message và tạo ACK
        public static (PatientInfo, string) ProcessHL7Message(string hl7Message, string devicename)
        {
            var patientInfo = ParseHL7Message(hl7Message, devicename);
            var ackMessage = CreateACKMessage(hl7Message);
            return (patientInfo, ackMessage);
        }

        public class LabResult
        {
            public string LisLabIndicatorId { get; set; }
            public string LabIndicatorValue { get; set; }
        }

        //Hàm xử lý giải mã HL7 messages
        public static PatientInfo ParseHL7Message(string hl7Message, string devicename)
        {
            var patientInfo = new PatientInfo
            {
                BarcodeId = "",
                AnalyzerCode = devicename,
                UpdatedAt = DateTimeOffset.Now.ToUnixTimeSeconds()
            };

            string[] lines = hl7Message.Trim().Split(new[] { "\r\n", "\n", "\r" }, StringSplitOptions.RemoveEmptyEntries);

            foreach (var line in lines)
            {
                var parts = line.Trim().Split('|');
                if (parts.Length == 0) continue;

                switch (parts[0])
                {
                    case "MSH":
                        if (parts.Length >= 4)
                        {
                            patientInfo.AnalyzerCode = parts[3].Split('^')[0].Trim();
                        }
                        break;
                    case "PID":
                        if (parts.Length >= 4)
                        {
                            patientInfo.BarcodeId = parts[3].Split('^')[0].Trim();
                        }
                        break;

                    case "OBX":
                        if (parts.Length >= 7)
                        {
                            var labResult = new LabResult
                            {
                                LisLabIndicatorId = parts[3].Trim(),
                                LabIndicatorValue = parts[5].Trim() + parts[6].Trim(),
                            };
                            patientInfo.Data.Add(labResult);
                        }
                        break;

                    default:
                        break;
                }
            }

            return patientInfo;
        }
        // Chuyển kết quả về dạng json (Hỗ trợ MLLP và xuất mảng JSON)
        private static List<string> ExtractHL7Messages(string input)
        {
            const char START = (char)0x0B; // VT
            const char END = (char)0x1C;   // FS
            const char CR = (char)0x0D;    // CR
            var msgs = new List<string>();
            int idx = 0;
            while (true)
            {
                int start = input.IndexOf(START, idx);
                if (start < 0) break;
                int end = input.IndexOf(END, start + 1);
                if (end < 0) break;
                string msg = input.Substring(start + 1, end - start - 1);
                if (msg.EndsWith(CR.ToString()))
                    msg = msg.Substring(0, msg.Length - 1);
                msgs.Add(msg);
                idx = end + 1;
            }
            return msgs;
        }

        public static string ParseHL7MessageToJson(string hl7Message, string devicename)
        {
            // Tách các thông điệp HL7 theo MLLP
            var msgs = ExtractHL7Messages(hl7Message);
            if (msgs.Count == 0)
                msgs.Add(hl7Message); // fallback nếu không có framing

            var results = new List<PatientInfo>();
            foreach (var msg in msgs)
            {
                var (patientInfo, ackMessage) = ProcessHL7Message(msg, devicename);
                results.Add(patientInfo);
            }

            return JsonConvert.SerializeObject(results, Formatting.Indented);
        }
    }
}