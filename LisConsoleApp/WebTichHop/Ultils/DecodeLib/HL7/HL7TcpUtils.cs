using System;
using System.Net.Sockets;
using System.Text;
using System.Threading.Tasks;

namespace HL7Decoder
{
    public static class HL7TcpUtils
    {
        // Gửi HL7 message qua TCP với MLLP framing
        public static async Task<bool> SendHL7WithMllpAsync(NetworkStream stream, string hl7Message)
        {
            if (stream == null || !stream.CanWrite)
                return false;

            try
            {
                byte[] mllpFrame = HL7Utils.CreateMllpFrame(hl7Message);
                await stream.WriteAsync(mllpFrame, 0, mllpFrame.Length);
                await stream.FlushAsync();
                return true;
            }
            catch
            {
                return false;
            }
        }

        // Gửi HL7 ACK qua TCP với MLLP framing
        public static async Task<bool> SendHL7AckAsync(NetworkStream stream, string ackMessage)
        {
            if (stream == null || !stream.CanWrite)
                return false;

            try
            {
                byte[] mllpFrame = HL7Utils.CreateMllpFrame(ackMessage);
                await stream.WriteAsync(mllpFrame, 0, mllpFrame.Length);
                await stream.FlushAsync();
                return true;
            }
            catch
            {
                return false;
            }
        }

        // Đọc HL7 message từ TCP stream với MLLP framing
        public static async Task<string> ReadHL7MessageAsync(NetworkStream stream, int timeoutMs = 5000)
        {
            if (stream == null || !stream.CanRead)
                return string.Empty;

            try
            {
                var buffer = new byte[8192];
                var messageBuilder = new StringBuilder();
                var deadline = DateTime.UtcNow.AddMilliseconds(timeoutMs);

                while (DateTime.UtcNow < deadline)
                {
                    if (stream.DataAvailable)
                    {
                        int bytesRead = await stream.ReadAsync(buffer, 0, buffer.Length);
                        if (bytesRead > 0)
                        {
                            string data = Encoding.ASCII.GetString(buffer, 0, bytesRead);
                            messageBuilder.Append(data);

                            // Kiểm tra xem đã nhận đủ MLLP frame chưa
                            string fullData = messageBuilder.ToString();
                            var messages = HL7Utils.ExtractHL7MessagesFromMllp(fullData);
                            if (messages.Count > 0)
                            {
                                return messages[0]; // Trả về message đầu tiên
                            }
                        }
                    }
                    await Task.Delay(50);
                }

                return string.Empty;
            }
            catch
            {
                return string.Empty;
            }
        }

        // Xử lý HL7 message và gửi ACK response qua TCP
        public static async Task<bool> ProcessAndAckHL7MessageAsync(NetworkStream stream, string hl7Message)
        {
            if (!HL7Utils.IsHL7Message(hl7Message))
                return false;

            try
            {
                string ackMessage = HL7Utils.CreateAckMessage(hl7Message);
                if (!string.IsNullOrEmpty(ackMessage))
                {
                    return await SendHL7AckAsync(stream, ackMessage);
                }
                return false;
            }
            catch
            {
                return false;
            }
        }

        // Tạo MLLP payload cho TCP transmission
        public static string CreateMllpPayload(string message)
        {
            if (HL7Utils.IsHL7Message(message))
            {
                return HL7Utils.CreateMllpFrameString(message);
            }
            return message; // Không phải HL7, trả về message gốc
        }
    }
}
