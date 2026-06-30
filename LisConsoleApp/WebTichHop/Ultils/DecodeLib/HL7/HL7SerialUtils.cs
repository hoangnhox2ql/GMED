using System;
using System.IO.Ports;
using System.Text;
using System.Threading.Tasks;

namespace HL7Decoder
{
    public static class HL7SerialUtils
    {
        // Gửi HL7 message qua Serial với MLLP framing
        public static async Task<bool> SendHL7WithMllpAsync(SerialPort serialPort, string hl7Message, int timeoutMs = 2000)
        {
            if (serialPort == null || !serialPort.IsOpen)
                return false;

            try
            {
                byte[] mllpFrame = HL7Utils.CreateMllpFrame(hl7Message);
                serialPort.Write(mllpFrame, 0, mllpFrame.Length);
                return true;
            }
            catch
            {
                return false;
            }
        }

        // Gửi HL7 ACK qua Serial với MLLP framing
        public static async Task<bool> SendHL7AckAsync(SerialPort serialPort, string ackMessage)
        {
            if (serialPort == null || !serialPort.IsOpen)
                return false;

            try
            {
                byte[] mllpFrame = HL7Utils.CreateMllpFrame(ackMessage);
                serialPort.Write(mllpFrame, 0, mllpFrame.Length);
                return true;
            }
            catch
            {
                return false;
            }
        }

        // Đợi và đọc HL7 ACK response
        public static async Task<(bool success, string response)> WaitForHL7AckAsync(SerialPort serialPort, int timeoutMs = 2000)
        {
            if (serialPort == null || !serialPort.IsOpen)
                return (false, string.Empty);

            var deadline = DateTime.UtcNow.AddMilliseconds(timeoutMs);
            var responseBuffer = new StringBuilder();

            while (DateTime.UtcNow < deadline)
            {
                try
                {
                    if (serialPort.BytesToRead > 0)
                    {
                        string data = serialPort.ReadExisting();
                        responseBuffer.Append(data);

                        string response = responseBuffer.ToString();
                        if (HL7Utils.IsHL7Ack(response))
                        {
                            var status = HL7Utils.GetAckStatus(response);
                            return (status == HL7AckStatus.ApplicationAccept, response);
                        }
                    }
                    await Task.Delay(50);
                }
                catch
                {
                    return (false, string.Empty);
                }
            }

            return (false, responseBuffer.ToString());
        }

        // Xử lý HL7 message nhận được và tạo ACK response
        public static string ProcessIncomingHL7Message(string rawMessage)
        {
            if (!HL7Utils.IsHL7Message(rawMessage))
                return string.Empty;

            return HL7Utils.CreateAckMessage(rawMessage);
        }
    }
}
