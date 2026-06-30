using System;
using DEKAPHAN_LAURA_Decode;

namespace WebTichHop.Services.Decoders
{
    public class DekaphanLauraDecoder : IResultDecoder
    {
        public string Name => "DEKAPHAN_LAURA";

        public bool CanHandle(string rawData, string deviceName, string fileName)
        {
            if (string.IsNullOrEmpty(rawData)) return false;
            var up = rawData.ToUpperInvariant();
            if (up.Contains("DEKAPHAN LAURA")) return true;
            var fn = (fileName ?? string.Empty).ToUpperInvariant();
            return fn.Contains("DEKAPHAN") || fn.Contains("LAURA");
        }

        public string DecodeToJson(string rawData, string deviceName)
        {
            var decode = new Dekaphan_laura();
            return decode.StringToJsonDeKALAURA(rawData, deviceName);
        }
    }
}
