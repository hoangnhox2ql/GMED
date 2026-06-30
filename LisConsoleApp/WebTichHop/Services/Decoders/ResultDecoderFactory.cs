using System;
using System.Collections.Generic;
using System.Linq;
using WebTichHop.Services.Decoders;

namespace WebTichHop.Services.Decoders
{
    /// <summary>
    /// Factory to resolve an appropriate decoder based on device mapping and/or content heuristics.
    /// </summary>
    public class ResultDecoderFactory
    {
        private readonly DecoderMappingService _mappingService;
        private readonly List<IResultDecoder> _decoders;

        public ResultDecoderFactory(DecoderMappingService mappingService, IEnumerable<IResultDecoder> decoders)
        {
            _mappingService = mappingService;
            _decoders = decoders.ToList();
        }

        /// <summary>
        /// Resolve a decoder. Priority:
        /// 1) Explicit mapping from DecoderMappingService
        /// 2) First decoder whose CanHandle returns true in provided list order
        /// </summary>
        public IResultDecoder Resolve(string deviceName, string rawData, string fileName)
        {
            // 1) Mapping
            try
            {
                var mapped = _mappingService.ResolveDecoderForDevice(deviceName);
                if (!string.IsNullOrWhiteSpace(mapped))
                {
                    var pick = _decoders.FirstOrDefault(d => string.Equals(d.Name, mapped, StringComparison.OrdinalIgnoreCase));
                    if (pick != null) return pick;
                }
            }
            catch
            {
                // ignore and fallback
            }

            // 2) Heuristics in priority order: ASTM, HL7, Dekaphan, ErbaLyte (order configured by caller)
            foreach (var d in _decoders)
            {
                if (d.CanHandle(rawData, deviceName, fileName)) return d;
            }

            return null;
        }
    }
}
