using System;
using System.Text.RegularExpressions;
using ASTMDecode;

namespace WebTichHop.Services.Decoders
{
    public class AstmResultDecoder : IResultDecoder
    {
        public string Name => "ASTM";

        public bool CanHandle(string rawData, string deviceName, string fileName)
        {
            if (string.IsNullOrEmpty(rawData)) return false;

            // Controls: STX + (ETX or EOT)
            bool hasStx = rawData.Contains("\x02");
            bool hasEtx = rawData.Contains("\x03");
            bool hasEot = rawData.Contains("\x04");
            bool looksLikeAstmRecords = Regex.IsMatch(rawData, @"(^|\r\n)(H\||P\||O\||R\|)");
            return (hasStx && (hasEtx || hasEot)) || looksLikeAstmRecords;
        }

        public string DecodeToJson(string rawData, string deviceName)
        {
            var decode = new ASTMDecodeLib();
            return decode.JsonAPI(rawData, deviceName);
        }
    }
}
