using System.Text.RegularExpressions;
using HL7Decoder;

namespace WebTichHop.Services.Decoders
{
    public class Hl7ResultDecoder : IResultDecoder
    {
        public string Name => "HL7";

        public bool CanHandle(string rawData, string deviceName, string fileName)
        {
            if (string.IsNullOrEmpty(rawData)) return false;
            return Regex.IsMatch(rawData, @"^MSH\|");
        }

        public string DecodeToJson(string rawData, string deviceName)
        {
            return PatientInfo.ParseHL7MessageToJson(rawData, deviceName);
        }
    }
}
