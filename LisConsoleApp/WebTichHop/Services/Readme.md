# Services Call Flow (from StringCustom)

Mục tiêu
- Mô tả tuần tự các lời gọi: từ lúc nhận dữ liệu → gom file → chọn decoder → giải mã → gửi/ghi → dọn dẹp.

Luồng gọi tổng quát
1) Bên ngoài đẩy dữ liệu thô vào inbound pipeline
   → WebTichHop.Services.StringCustom.FilterData(datain, check)

2) StringCustom.FilterData
   → Set cờ tĩnh: StringCustom.Check = check
   → Escape control-chars (chỉ để log)
   → StringCustom.StartTimer() (debounce 1 giây)

3) StringCustom.StartTimer
   → đảm bảo _instance tồn tại
   → _instance.StartTimerInstance()

4) StringCustom.StartTimerInstance
   → _timeoutTimer.Stop()
   → _timeoutTimer.Start()  // AutoReset=false (đợi 1 giây im lặng)

5) Khi không có dữ liệu mới ≥ 1s
   → _timeoutTimer.Elapsed
   → StringCustom.OnTimeoutElapsed(sender, e)

6) StringCustom.OnTimeoutElapsed
   → pathfolder = ConfigEnvLogger.LinkTempData
   → files = new DirectoryInfo(pathfolder).GetFiles("*.log")
   → if (!files.Any()) return
   → (khởi tạo) var sqlite = new SQLiteHelper()  // DB theo Ultils/config.json
   → (khởi tạo) var factory = _decoderFactory    // ResultDecoderFactory(new DecoderMappingService, DecoderRegistry.GetAllDecoders)
   → (khởi tạo) var processor = new ResultFileProcessor(factory, httpsend, StringCustomlogger)
   → foreach (var f in files)
       → await processor.ProcessAsync(pathfolder, f, sqlite)

7) ResultFileProcessor.ProcessAsync(pathfolder, file, sqlite)
   → OldestFile = file.Name
   → FileName = Path.GetFileNameWithoutExtension(OldestFile)
   → deviceName = FileName

   7.1) Xác định/tinh chỉnh deviceName
   → Nếu deviceName == "Unknown"/"UnknownDevice"
     → thử map từ Dictionary_custorm.TCPDictionary hoặc logic nội bộ
     → nếu vẫn Unknown → có thể gán mặc định (ví dụ “Erba_lyte”) và/hoặc đổi tên file
   → Nếu FileName là IP:
     → tra DictionaryPublic.dicti (tcp) để lấy tên thiết bị
   → Nếu có nhiều IP/khóa:
     → chọn theo clientKey (tcp/serial)
   → Nếu deviceName vẫn là IP:
     → đọc header ASTM: AstmHeaderAnalyzer.ExtractAnalyzerFromAstmHeader(Data) để suy ra tên máy
   → _logger.ChangeFileTargetPath("DeviceLog", $"{ConfigEnvLogger.LinkDevice}\\{deviceName}.log")

   7.2) Đọc nội dung file
   → Data = File.ReadAllText(Path.Combine(pathfolder, OldestFile))

   7.3) Làm mới cờ check (tùy logic)
   → DeviceCheckResolver.TryRefresh(deviceName, ref checkValue)

   7.4) Chọn decoder (gọi ResultDecoderFactory)
   → var decoder = _decoderFactory.Resolve(deviceName, Data, FileName)

   7.5) Nhánh chọn decoder (chi tiết ở mục 8)
   → nếu decoder == null:
     → _logger.LogSystem("info", "No suitable decoder")
     → File.Delete(Path.Combine(pathfolder, OldestFile))
     → return

   7.6) Giải mã dữ liệu
   → DataJson = decoder.DecodeToJson(Data, deviceName) // chuẩn JSON text

   7.7) Phân nhánh theo JSON
   → token = JToken.Parse(DataJson)

   - Nếu token là JArray (nhiều kết quả):
     → for each item in token:
       → build payload { check, results = item }
       → _httpSender.SendDataToServer(payload)        // URL/Key/Timeout từ Ultils/config.json
       → nếu sqlite != null:
         → testId = sqlite.InsertTest(deviceName, barcode, device_code, updated_at)
         → duyệt results.data → sqlite.InsertMetric(testId, lis_lab_indicator_id, lab_indicator_value)
       → _logger.LogDevice(deviceName, payload)

   - Nếu token là JObject (một kết quả hoặc TSREQ):
     → Nếu có barcode_id + analyzer_code và KHÔNG có results → coi là TSREQ
       → orderJson = await _httpSender.SendDeviceToServerReturn(token)
       → astmOrder = Cobas6000AstmMinimal.BuildOrder(orderJson)  // helper trong WebTichHop.Ultils.DecodeLib.ASTM
       → await DeviceCommandSender.SendToDeviceAsync(deviceName, astmOrder)
       → File.Delete(Path.Combine(pathfolder, OldestFile))
       → return
     → Ngược lại (kết quả bình thường):
       → payload { check, results = token }
       → _httpSender.SendDataToServer(payload)
       → nếu sqlite != null: lưu tương tự JArray
       → _logger.LogDevice(deviceName, payload)

   7.8) Dọn dẹp
   → File.Delete(Path.Combine(pathfolder, OldestFile))

8) Cách ResultDecoderFactory.Resolve chọn decoder
   → Ưu tiên 1: Mapping tường minh
     - name = DecoderMappingService.ResolveDecoderForDevice(deviceName)
     - nếu có name → trả về decoder có d.Name == name
   → Ưu tiên 2: Heuristics
     - duyệt danh sách DecoderRegistry.GetAllDecoders() theo thứ tự cấu hình
     - chọn decoder đầu tiên mà d.CanHandle(rawData, deviceName, fileName) == true
   → Nếu không có → return null

9) Ví dụ decoder: AstmResultDecoder
   - Name = "ASTM"
   - CanHandle:
     - phát hiện STX (0x02) và (ETX 0x03 hoặc EOT 0x04) hoặc
     - regex record ASTM: (^|CRLF)(H|/P|/O|/R|)
   - DecodeToJson:
     - dùng ASTMDecodeLib.JsonAPI(rawData, deviceName) → chuỗi JSON

10) Cấu hình liên quan (Ultils/config.json)
   - Database.Path: đường dẫn SQLite (vd: Ultils/TempDataFolder/results.db) → SQLiteHelper
   - Server.Url, Server.Key → HttpReturnResuilt
   - Network.Timeout, RetryCount, RetryDelaySeconds → HttpReturnResuilt (timeout/retry)

11) File/Namespace chính trong luồng
   - WebTichHop.Services.StringCustom
   - WebTichHop.Services.Processing.ResultFileProcessor
   - WebTichHop.Services.Decoders.ResultDecoderFactory
   - WebTichHop.Services.Decoders.IResultDecoder (+ Astm/Hl7/DekaphanLaura/ErbaLyte)
   - WebTichHop.Ultils.DecodeLib.ASTM (AstmHeaderAnalyzer, Cobas6000AstmMinimal)
   - WebTichHop.Services.DeviceCommandSender
   - WebTichHop.Services.Transport.HttpReturnResuilt
   - WebTichHop.Ultils.SQLiteHelper
   - WebTichHop.Ultils.Custom_Logger
   - WebTichHop.Ultils.ConfigEnvLogger (LinkTempData, LinkDevice)

Gợi ý ổn định hóa luồng
- OnTimeoutElapsed: gọi qua hàm async có try/catch và flag chống xử lý chồng.
- Kiểm tra Directory.Exists(LinkTempData) trước khi GetFiles("*.log").
- Xóa using thừa ở StringCustom.cs để tránh hiểu nhầm “gọi trực tiếp decoder”.