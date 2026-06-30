using System;
using ErbaLyteDecode;

namespace WebTichHop.Services.Decoders
{
    public class ErbaLyteResultDecoder : IResultDecoder
    {
        public string Name => "ERBALYTE";

        public bool CanHandle(string rawData, string deviceName, string fileName)
        {
            var dev = (deviceName ?? string.Empty).ToUpperInvariant();
            var fn = (fileName ?? string.Empty).ToUpperInvariant();
            return (dev.Contains("ERBA") && dev.Contains("LYTE")) || (fn.Contains("ERBA") && fn.Contains("LYTE"));
        }

        public string DecodeToJson(string rawData, string deviceName)
        {
            var decode = new ErbaLyteDec();
            return decode.DataToJson(rawData, deviceName);
        }
    }
}
