## WebTichHop — Kiến trúc xử lý kết quả và TSREQ (Factory Pattern)

Tài liệu này mô tả kiến trúc hiện tại của WebTichHop sau khi refactor: tách nhỏ trách nhiệm, sử dụng Factory Pattern cho decoder, và tự động nạp decoder mới. Mục tiêu là dễ mở rộng khi thêm thiết bị, dễ bảo trì và quan sát qua log.

## Tổng quan kiến trúc

- StringCustom: chịu trách nhiệm timer “im lặng” và kích hoạt xử lý file tạm; mỏng, chỉ liệt kê file .log và ủy quyền cho ResultFileProcessor.
- ResultFileProcessor: luồng xử lý cho từng file (.log) gồm:
  - Xác định deviceName (đổi tên file Unknown, hợp nhất,…)
  - Cập nhật đường dẫn log theo thiết bị; refresh cờ check theo IP/thiết bị
  - Chọn decoder qua ResultDecoderFactory và giải mã ra JSON chuẩn
  - Phân nhánh: JSON kết quả hoặc TSREQ
  - Gửi dữ liệu lên server; lưu SQLite; xóa file tạm
- ResultDecoderFactory: chọn decoder theo mapping và/hoặc heuristic.
- DecoderRegistry: tự động quét tất cả lớp IResultDecoder trong assembly và nạp vào Factory (không cần đăng ký thủ công).
- Các helper/tiện ích:
  - AstmHeaderAnalyzer: nhận diện analyzer từ header ASTM khi file tên là IP
  - DeviceCheckResolver: làm mới cờ check dựa trên DictionaryPublic/Dictionary_custorm
  - DeviceCommandSender: gửi lệnh về thiết bị (TCP server/client hoặc Serial)

Sơ đồ trách nhiệm rút gọn:

Temp .log → StringCustom (timer) → ResultFileProcessor
  ↳ DeviceCheckResolver, AstmHeaderAnalyzer
  ↳ ResultDecoderFactory (↔ DecoderRegistry → các IResultDecoder)
  ↳ TSREQ handler (gọi server → dựng ASTM → DeviceCommandSender)
  ↳ Persist (log thiết bị, HTTP gửi server, SQLite) → Xóa file

## Dòng xử lý 1 file kết quả

1) StringCustom.OnTimeoutElapsed: quét thư mục `ConfigEnvLogger.LinkTempData` tìm *.log; khởi tạo SQLite nếu có; gọi `ResultFileProcessor.ProcessAsync(path, file, sqlite)` cho từng file.
2) ResultFileProcessor:
   - Xác chuẩn deviceName: đổi `Unknown` sang tên thực (từ Dictionary_custorm hoặc mặc định `Erba_lyte`), hợp nhất file nếu trùng.
   - Ánh xạ log thiết bị: `Ultils\Device\{device}.log`.
   - Làm mới cờ check theo IP hoặc tên thiết bị.
   - Chọn decoder bằng `_decoderFactory.Resolve(deviceName, raw, fileName)`; gọi `DecodeToJson()` để có JSON chuẩn.
   - Nếu JSON là JArray: lặp phần tử, thêm field `check`, log, gửi server, lưu SQLite từng metric, tiếp tục.
   - Nếu JSON là JObject: kiểm tra TSREQ (có `barcode_id` và `analyzer_code` nhưng không có `results`).
   - Sau khi xử lý xong: xóa file *.log tương ứng.

## Decoder (Factory + Auto-Discovery)

- Interface: `Services/Decoders/IResultDecoder.cs`
  - `string Name { get; }`
  - `bool CanHandle(string rawData, string deviceName, string fileName)`
  - `string DecodeToJson(string rawData, string deviceName)`
- Các decoder mặc định: ASTM, HL7, Dekaphan Laura, Erba Lyte.
- `Services/Decoders/DecoderRegistry.cs`: tự động tìm mọi lớp cài đặt `IResultDecoder` có constructor rỗng.
- `StringCustom` tạo `ResultDecoderFactory(new DecoderMappingService(), DecoderRegistry.GetAllDecoders())` nên không cần sửa mã khi thêm decoder mới.
- Tài liệu chi tiết: xem `Services/Decoders/README.md`.

## TSREQ (Test Request) — Từ máy hỏi chỉ định xuống Host/LIS

- Nhận diện TSREQ: JSON có `barcode_id` và `analyzer_code`, không có `results`.
- Xử lý trong `ResultFileProcessor`:
  - Gọi `HttpReturnResuilt.SendDeviceToServerReturn(tsreqJson)` lấy chỉ định.
  - Thu ACNs từ phản hồi: ưu tiên `data.lis_lab_indicator`; fallback quét các trường như `lis_lab_indicator_id`, `acn`, `indicator_code`; chuẩn hóa unique, non-empty.
  - Dựng ASTM tối giản đúng profile cobas 6000 bằng `Ultils/DecodeLib/ASTM/ASTMToDevice.cs (Cobas6000AstmMinimal)`, ví dụ:
    ```csharp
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
    var astmOrder = Cobas6000AstmMinimal.BuildOrder(opt);
    ```
  - Gửi lệnh về thiết bị bằng `DeviceCommandSender` theo kênh sẵn có; log kết quả gửi; xóa file TSREQ.

## Gửi dữ liệu kết quả lên server và lưu SQLite

- Với JSON kết quả (không phải TSREQ):
  - Log hệ thống + log thiết bị (theo barcode + device + updated_at).
  - Gửi dữ liệu tới server qua `HttpReturnResuilt.SendDataToServer(updatedJson)`.
  - Lưu vào SQLite (bảng test + các metric) qua `Services/SQLiteHelper.cs`.

## Nhật ký và đường dẫn quan trọng

- Thư mục tạm chứa *.log: `ConfigEnvLogger.LinkTempData`
- Log thiết bị: `Ultils/Device/{device}.log`
- Log hệ thống: theo `nlog.config` và `logger_config.txt`

## Cách thêm thiết bị/định dạng mới

1) Tạo file decoder mới trong `Services/Decoders/` cài đặt `IResultDecoder`.
2) Viết `CanHandle` để nhận diện nhanh; `DecodeToJson` trả về JSON chuẩn.
3) Build lại — `DecoderRegistry` sẽ tự nạp decoder mới; không cần đăng ký thủ công.
4) Nếu muốn ép buộc mapping theo thiết bị, cấu hình trong `DecoderMappingService`.

Xem thêm ví dụ và hướng dẫn chi tiết tại `Services/Decoders/README.md`.

## Cách build/chạy nhanh (PowerShell)

```powershell
# Build solution
dotnet build "d:\lis\LisConsoleApp\WebTichHop.sln" -c Debug

# Chạy WebTichHop (nếu áp dụng)
dotnet run --project "d:\lis\LisConsoleApp\WebTichHop\WebTichHop.csproj" -c Debug
```

## Chất lượng hiện tại

- Build: PASS (đã xác nhận)
- Lint/Nullability: Còn nhiều cảnh báo lịch sử; không ảnh hưởng chạy. Có thể dọn dần sau.
- Tests: Chưa có.

## Tệp nguồn chính

- `Services/StringCustom.cs` — Timer, quét file, ủy quyền xử lý.
- `Services/Processing/ResultFileProcessor.cs` — Xử lý từng file: chọn decoder, TSREQ/result, gửi server, lưu SQLite, xóa file.
- `Services/Decoders/*` — Interface + decoders + factory + registry.
- `Ultils/DecodeLib/ASTM/ASTMToDevice.cs` — Builder ASTM gửi thiết bị (Cobas6000AstmMinimal).
- `Services/Processing/DeviceCheckResolver.cs` — Làm mới cờ check.
- `Services/Processing/AstmHeaderAnalyzer.cs` — Rút analyzer từ header ASTM.
- `Services/Processing/DeviceCommandSender.cs` — Gửi lệnh về thiết bị.