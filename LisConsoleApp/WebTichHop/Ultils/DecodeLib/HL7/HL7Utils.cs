using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace HL7Decoder
{
    public static class HL7Utils
    {
        // Kiểm tra xem message có phải HL7 không
        public static bool IsHL7Message(string message)
        {
            return !string.IsNullOrEmpty(message) && message.Trim().StartsWith("MSH|");
        }

        // Tạo MLLP framing cho HL7 message
        public static byte[] CreateMllpFrame(string hl7Message)
        {
            var mllpMessage = new List<byte>();
            mllpMessage.Add(0x0B); // VT (start)
            mllpMessage.AddRange(Encoding.ASCII.GetBytes(hl7Message));
            mllpMessage.Add(0x1C); // FS (end)
            mllpMessage.Add(0x0D); // CR
            return mllpMessage.ToArray();
        }

        // Tạo MLLP framing dạng string
        public static string CreateMllpFrameString(string hl7Message)
        {
            return $"\x0B{hl7Message}\x1C\x0D";
        }

        // Tách HL7 messages từ MLLP stream
        public static List<string> ExtractHL7MessagesFromMllp(string input)
        {
            const char START = (char)0x0B; // VT
            const char END = (char)0x1C;   // FS
            const char CR = (char)0x0D;    // CR
            
            var messages = new List<string>();
            int idx = 0;
            
            while (true)
            {
                int start = input.IndexOf(START, idx);
                if (start < 0) break;
                
                int end = input.IndexOf(END, start + 1);
                if (end < 0) break;
                
                string message = input.Substring(start + 1, end - start - 1);
                if (message.EndsWith(CR.ToString()))
                    message = message.Substring(0, message.Length - 1);
                    
                messages.Add(message);
                idx = end + 1;
            }
            
            return messages;
        }

        // Kiểm tra xem response có phải HL7 ACK không
        public static bool IsHL7Ack(string response)
        {
            return !string.IsNullOrEmpty(response) && 
                   (response.Contains("MSA|AA|") || 
                    response.Contains("MSA|AE|") || 
                    response.Contains("MSA|AR|"));
        }

        // Kiểm tra ACK status
        public static HL7AckStatus GetAckStatus(string ackResponse)
        {
            if (string.IsNullOrEmpty(ackResponse))
                return HL7AckStatus.Unknown;

            if (ackResponse.Contains("MSA|AA|"))
                return HL7AckStatus.ApplicationAccept;
            else if (ackResponse.Contains("MSA|AE|"))
                return HL7AckStatus.ApplicationError;
            else if (ackResponse.Contains("MSA|AR|"))
                return HL7AckStatus.ApplicationReject;
            
            return HL7AckStatus.Unknown;
        }

        // Tạo HL7 ACK message
        public static string CreateAckMessage(string originalMessage)
        {
            try
            {
                string[] lines = originalMessage.Trim().Split(new[] { "\r\n", "\n", "\r" }, StringSplitOptions.RemoveEmptyEntries);
                
                if (lines.Length == 0 || !lines[0].StartsWith("MSH|"))
                    return string.Empty;

                // Parse MSH segment
                string mshSegment = lines[0];
                string[] mshParts = mshSegment.Split('|');
                
                if (mshParts.Length < 12)
                    return string.Empty;

                // Tạo ACK message
                string timestamp = DateTime.Now.ToString("yyyyMMddHHmmss");
                string controlId = Guid.NewGuid().ToString("N")[..10]; // Short control ID
                
                string ackMessage = $"MSH|{string.Join('|', mshParts[1..11])}|ACK|{mshParts[11]}||ACK|{timestamp}||ACK^R01|{controlId}|P|2.3\r";
                ackMessage += $"MSA|AA|{mshParts[9]}|\r";
                
                return ackMessage;
            }
            catch
            {
                return string.Empty;
            }
        }

        // Tạo HL7 ACK với status cụ thể
        public static string CreateAckMessage(string originalMessage, HL7AckStatus status)
        {
            string ack = CreateAckMessage(originalMessage);
            if (string.IsNullOrEmpty(ack))
                return ack;

            string statusCode = status switch
            {
                HL7AckStatus.ApplicationAccept => "AA",
                HL7AckStatus.ApplicationError => "AE", 
                HL7AckStatus.ApplicationReject => "AR",
                _ => "AA"
            };

            // Replace MSA status
            return ack.Replace("MSA|AA|", $"MSA|{statusCode}|");
        }
    }

    public enum HL7AckStatus
    {
        Unknown,
        ApplicationAccept,  // AA
        ApplicationError,   // AE
        ApplicationReject   // AR
    }
}
