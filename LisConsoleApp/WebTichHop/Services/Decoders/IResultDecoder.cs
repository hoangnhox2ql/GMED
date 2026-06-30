using System;

namespace WebTichHop.Services.Decoders
{
    /// <summary>
    /// Contract for data decoders that transform instrument payloads into LIS JSON.
    /// </summary>
    public interface IResultDecoder
    {
        /// <summary>
        /// Stable decoder key, e.g. "ASTM", "HL7", "DEKAPHAN_LAURA", "ERBALYTE".
        /// </summary>
        string Name { get; }

        /// <summary>
        /// Lightweight heuristic to check if this decoder can handle given input.
        /// Should be side-effect free and fast.
        /// </summary>
        bool CanHandle(string rawData, string deviceName, string fileName);

        /// <summary>
        /// Perform actual decoding and return normalized JSON string.
        /// Throw exception with context on failure; caller will handle logging.
        /// </summary>
        string DecodeToJson(string rawData, string deviceName);
    }
}
