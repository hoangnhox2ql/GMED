using System.Net;
using Newtonsoft.Json.Linq;
// Domain decoders namespaces referenced via concrete decoder implementations, not needed here
using WebTichHop.Ultils;
using WebTichHop.Services.Decoders;
using WebTichHop.Ultils.DecodeLib.ASTM;

namespace WebTichHop.Services.Processing
{
    public class ResultFileProcessor
    {
        private readonly ResultDecoderFactory _decoderFactory;
        private readonly HttpReturnResuilt _httpSender;
        private readonly Custom_Logger _logger;
        private readonly string TAG = "ResultFileProcessor: ";

        public ResultFileProcessor(ResultDecoderFactory decoderFactory, HttpReturnResuilt httpSender, Custom_Logger logger)
        {
            _decoderFactory = decoderFactory;
            _httpSender = httpSender;
            _logger = logger;
        }

        public async Task ProcessAsync(string pathfolder, FileInfo file, SQLiteHelper sqlite)
        {
            string OldestFile = file.Name;
            string FileName = Path.GetFileNameWithoutExtension(OldestFile);
            string deviceName = FileName;

            // Replace Unknown device name if possible
            if (deviceName == "Unknown" || deviceName == "UnknownDevice")
            {
                foreach (var entry in Dictionary_custorm.TCPDictionary)
                {
                    if (!string.IsNullOrEmpty(entry.Value.NameDevice) && entry.Value.NameDevice != "Unknown")
                    {
                        deviceName = entry.Value.NameDevice;
                        _logger.LogSystem("info", TAG + $"Replacing Unknown with found device name: {deviceName}");
                        break;
                    }
                }
                if (deviceName == "Unknown" || deviceName == "UnknownDevice")
                {
                    deviceName = "Erba_lyte";
                    _logger.LogSystem("info", TAG + $"Using default device name: {deviceName}");
                }
            }

            // Resolve check flag by IP and/or device name
            bool checkValue = false;
            var deviceIps = new List<string>();
            if (IPAddress.TryParse(FileName, out _))
            {
                if (DictionaryPublic.dicti.CheckKey("tcp", FileName))
                {
                    checkValue = (bool)DictionaryPublic.dicti.ReturnValue(FileName, "check");
                    _logger.LogSystem("info", TAG + $"File IP {FileName}: check={checkValue}");
                    string foundDeviceName = DictionaryPublic.dicti.ReturnValue(FileName, "namedevice")?.ToString();
                    if (!string.IsNullOrEmpty(foundDeviceName))
                    {
                        deviceName = foundDeviceName;
                        _logger.LogSystem("info", TAG + $"IP {FileName} -> device {deviceName}");
                    }
                }
            }

            deviceIps = DictionaryPublic.dicti.GetKeysByValue("namedevice", deviceName) ?? new List<string>();
            if (deviceIps.Any())
            {
                string clientKey = deviceIps.FirstOrDefault(ip => !ip.Equals("127.0.0.1")) ?? deviceIps.FirstOrDefault();
                if (clientKey != null)
                {
                    if (DictionaryPublic.dicti.CheckKey("tcp", clientKey))
                    {
                        checkValue = (bool)DictionaryPublic.dicti.ReturnValue(clientKey, "check");
                    }
                    else if (DictionaryPublic.dicti.CheckKey("serial", clientKey))
                    {
                        checkValue = (bool)DictionaryPublic.dicti.ReturnValue(clientKey, "check");
                    }
                }
            }
            else
            {
                _logger.LogSystem("info", TAG + $"No IP found for device {deviceName}, default check=false");
            }

            bool shouldSendToServer = true;

            // Rename Unknown file
            if (FileName == "Unknown" || FileName == "UnknownDevice")
            {
                string newFileName = deviceName + ".log";
                string newFilePath = Path.Combine(pathfolder, newFileName);
                string oldFilePath = Path.Combine(pathfolder, OldestFile);

                if (File.Exists(newFilePath))
                {
                    string content = File.ReadAllText(oldFilePath);
                    File.AppendAllText(newFilePath, content);
                    File.Delete(oldFilePath);
                    OldestFile = newFileName;
                    _logger.LogSystem("info", TAG + $"Merged Unknown into {newFileName}");
                }
                else
                {
                    File.Move(oldFilePath, newFilePath);
                    OldestFile = newFileName;
                    _logger.LogSystem("info", TAG + $"Renamed {FileName}.log to {newFileName}");
                }
            }

            string deviceLogPath = Path.Combine(ConfigEnvLogger.LinkDevice, deviceName + ".log");
            _logger.ChangeFileTargetPath("DeviceLog", deviceLogPath);

            _logger.LogSystem("info", $"<<<<<<<<<< Start processing results from {OldestFile} >>>>>>>>>>");

            string Data = File.ReadAllText(Path.Combine(pathfolder, OldestFile));
            if (IPAddress.TryParse(deviceName, out _))
            {
                var headerDevice = AstmHeaderAnalyzer.ExtractAnalyzerFromAstmHeader(Data);
                if (!string.IsNullOrWhiteSpace(headerDevice))
                {
                    deviceName = headerDevice;
                    string deviceLogPath2 = Path.Combine(ConfigEnvLogger.LinkDevice, deviceName + ".log");
                    _logger.ChangeFileTargetPath("DeviceLog", deviceLogPath2);
                    DeviceCheckResolver.TryRefresh(deviceName, ref checkValue, _logger, TAG);
                }
            }
            else
            {
                DeviceCheckResolver.TryRefresh(deviceName, ref checkValue, _logger, TAG);
            }

            // Use factory
            var decoder = _decoderFactory.Resolve(deviceName, Data, FileName);
            if (decoder == null)
            {
                _logger.LogSystem("info", "DecoderFactory: No suitable decoder found for payload; deleting file.");
                File.Delete(Path.Combine(pathfolder, OldestFile));
                return;
            }
            try
            {
                _logger.LogSystem("info", $"DecoderFactory: Using decoder {decoder.Name} for device {deviceName}");
                Data = decoder.DecodeToJson(Data, deviceName);
                _logger.LogSystem("debug", $"Decoded JSON for {deviceName}: {Data}");
            }
            catch (Exception exDec)
            {
                _logger.LogSystem("error", $"DecoderFactory: Decoder {decoder.Name} failed for {deviceName}: {exDec.Message}");
                File.Delete(Path.Combine(pathfolder, OldestFile));
                return;
            }

            try
            {
                var jsonToken = JToken.Parse(Data);
                if (jsonToken is JArray jsonArray)
                {
                    foreach (var item in jsonArray)
                    {
                        var updatedItem = new JObject
                        {
                            { "check", checkValue },
                            { "results", item["results"] }
                        };
                        string updatedJson = updatedItem.ToString();
                        string barcode = item["results"]["barcode"].ToString();
                        string deviceNameClean = deviceName.Replace(" ", "_");
                        string updatedAt = item["results"]["updated_at"].ToString();
                        string logFileName = $"{barcode}.{deviceNameClean}.{updatedAt}";

                        _logger.LogDevice(updatedJson, "info", logFileName);

                        if (shouldSendToServer)
                        {
                            try
                            {
                                await _httpSender.SendDataToServer(updatedJson);
                                _logger.LogSystem("info", $"<<<<<<<<<< Sent data for barcode {barcode} to server >>>>>>>>>>");
                            }
                            catch (Exception ex)
                            {
                                _logger.LogSystem("error", $"Error sending data to server: {ex.Message}");
                            }
                        }

                        // Save to SQLite
                        try
                        {
                            JObject resultsObj = item["results"] as JObject;
                            if (resultsObj == null)
                            {
                                _logger.LogSystem("error", "Results object is null when saving to SQLite");
                                continue;
                            }

                            int testId = sqlite.InsertTest(
                                deviceNameClean,
                                barcode,
                                resultsObj["device_code"].ToString(),
                                long.Parse(resultsObj["updated_at"].ToString())
                            );

                            JArray dataArray = resultsObj["data"] as JArray;
                            if (dataArray != null)
                            {
                                foreach (var metric in dataArray)
                                {
                                    JObject metricObj = metric as JObject;
                                    if (metricObj != null)
                                    {
                                        string indicatorId = metricObj["lis_lab_indicator_id"].ToString();
                                        string indicatorValue = metricObj["lab_indicator_value"].ToString();
                                        if (!string.IsNullOrEmpty(indicatorId) && !string.IsNullOrEmpty(indicatorValue))
                                        {
                                            sqlite.InsertMetric(testId, indicatorId, indicatorValue);
                                        }
                                    }
                                }
                            }
                        }
                        catch (Exception ex)
                        {
                            _logger.LogSystem("error", $"Error saving to SQLite: {ex.Message}");
                            continue;
                        }
                    }
                }
                else if (jsonToken is JObject jsonObject)
                {
                    // TSREQ detection
                    bool isTsreq = (jsonObject["barcode_id"] != null && jsonObject["analyzer_code"] != null && jsonObject["results"] == null);
                    if (isTsreq)
                    {
                        string tsreqJson = jsonObject.ToString();
                        _logger.LogSystem("info", $"Detected TSREQ for {deviceName}: " + tsreqJson);
                        try
                        {
                            string? serverResponse = await _httpSender.SendDeviceToServerReturn(tsreqJson);
                            if (string.IsNullOrWhiteSpace(serverResponse))
                            {
                                _logger.LogSystem("error", $"TSREQ: Server response is null/empty for {deviceName}");
                                File.Delete(Path.Combine(pathfolder, OldestFile));
                                return;
                            }

                            List<string> acns = new List<string>();
                            void CollectAcns(JToken tok)
                            {
                                if (tok == null) return;
                                if (tok.Type == JTokenType.Object)
                                {
                                    foreach (var prop in ((JObject)tok).Properties())
                                    {
                                        if (prop.Name.Equals("lis_lab_indicator_id", StringComparison.OrdinalIgnoreCase) ||
                                            prop.Name.Equals("acn", StringComparison.OrdinalIgnoreCase) ||
                                            prop.Name.Equals("indicator_code", StringComparison.OrdinalIgnoreCase))
                                        {
                                            var val = prop.Value?.ToString();
                                            if (!string.IsNullOrWhiteSpace(val)) acns.Add(val);
                                        }
                                        CollectAcns(prop.Value);
                                    }
                                }
                                else if (tok.Type == JTokenType.Array)
                                {
                                    foreach (var child in (JArray)tok) CollectAcns(child);
                                }
                            }

                            var srvTok = JToken.Parse(serverResponse);
                            var idxTok = srvTok.SelectToken("data.device_test_indexes");
                            if (idxTok is JArray idxArr)
                            {
                                foreach (var v in idxArr)
                                {
                                    var s = v?.ToString();
                                    if (!string.IsNullOrWhiteSpace(s)) acns.Add(s);
                                }
                            }
                            var lstTok = srvTok.SelectToken("data.lis_lab_indicator");
                            if (lstTok is JArray list)
                            {
                                foreach (var v in list)
                                {
                                    var s = v?.ToString();
                                    if (!string.IsNullOrWhiteSpace(s)) acns.Add(s);
                                }
                            }
                            CollectAcns(srvTok);

                            acns = acns.Select(s => s?.Trim()).Where(s => !string.IsNullOrWhiteSpace(s)).Distinct().ToList();
                            if (acns.Count == 0)
                            {
                                _logger.LogSystem("error", $"TSREQ: No ACNs found in server response for {deviceName}");
                                File.Delete(Path.Combine(pathfolder, OldestFile));
                                return;
                            }

                            string barcode = jsonObject["barcode_id"]?.ToString() ?? jsonObject["barcode"]?.ToString() ?? string.Empty;
                            string analyzer = jsonObject["analyzer_code"]?.ToString() ?? "cobas6000";
                            if (string.IsNullOrWhiteSpace(barcode))
                            {
                                _logger.LogSystem("error", $"TSREQ: Missing barcode_id in request for {deviceName}");
                                File.Delete(Path.Combine(pathfolder, OldestFile));
                                return;
                            }

                            var opt = new Cobas6000AstmMinimal.Options
                            {
                                Barcode = barcode,
                                Acns = acns,
                                ReceivingApp = analyzer,
                                SendingApp = "host^LIS",
                                MessageType = "TSDWN^REPLY",
                                Priority = "R",
                                ActionCode = "N",
                                IncludeFraming = true,
                                IncludeCRInChecksum = true,
                                AppendEot = true
                            };
                            string astmOrder = Cobas6000AstmMinimal.BuildOrder(opt);

                            var sender = new DeviceCommandSender();
                            bool sent = await sender.SendToDeviceAsync(deviceName, astmOrder);
                            if (sent) _logger.LogSystem("info", $"TSREQ: Sent ASTM order to {deviceName}");
                            else _logger.LogSystem("error", $"TSREQ: Failed to send ASTM order to {deviceName}");

                            File.Delete(Path.Combine(pathfolder, OldestFile));
                            _logger.LogSystem("info", $"TSREQ: Deleted file {OldestFile} after processing");
                            return;
                        }
                        catch (Exception ex)
                        {
                            _logger.LogSystem("error", $"Error handling TSREQ for {deviceName}: {ex.Message}");
                            File.Delete(Path.Combine(pathfolder, OldestFile));
                            return;
                        }
                    }

                    JObject results = jsonObject["results"] as JObject;
                    if (results == null)
                    {
                        _logger.LogSystem("error", "Results object is null");
                        File.Delete(Path.Combine(pathfolder, OldestFile));
                        return;
                    }

                    var updatedItem = new JObject
                    {
                        { "check", checkValue },
                        { "results", results }
                    };
                    string updatedJson = updatedItem.ToString();
                    if (shouldSendToServer)
                    {
                        try
                        {
                            await _httpSender.SendDataToServer(updatedJson);
                            _logger.LogSystem("info", $"<<<<<<<<<< Sent data to server >>>>>>>>>>");
                        }
                        catch (Exception ex)
                        {
                            _logger.LogSystem("error", $"Error sending data to server: {ex.Message}");
                        }
                    }
                }
                else
                {
                    _logger.LogSystem("error", "Invalid JSON format");
                }
            }
            catch (Exception ex)
            {
                _logger.LogSystem("error", $"Error parsing JSON: {ex.Message}");
            }

            File.Delete(Path.Combine(pathfolder, OldestFile));
            _logger.LogSystem("info", $"<<<<<<<<<< Deleted file {OldestFile} from memory >>>>>>>>>>");
        }
    }
}
