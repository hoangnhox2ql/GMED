# Bộ giải mã kết quả (Factory Pattern + Auto-discovery)

Thư mục này chứa các “decoder” cắm thêm để chuyển payload từ máy xét nghiệm về JSON chuẩn trước khi gửi server. Hệ thống sử dụng Factory Pattern và tự động nạp (auto-discovery) các decoder mới, không cần đăng ký thủ công.

## Cấu trúc thư mục

- IResultDecoder.cs — Interface cho decoder
- AstmResultDecoder.cs — Xử lý ASTM (khung, bản ghi)
- Hl7ResultDecoder.cs — Xử lý HL7
- DekaphanLauraDecoder.cs — Xử lý Dekaphan Laura
- ErbaLyteResultDecoder.cs — Xử lý Erba Lyte
- ResultDecoderFactory.cs — Chọn decoder theo mapping/heuristic
- DecoderRegistry.cs — Tự động quét và nạp tất cả decoder (constructor rỗng)

Được sử dụng bởi:
- `Services/StringCustom.cs` — khởi tạo Factory bằng `DecoderRegistry.GetAllDecoders()` và ủy quyền decode
- `Services/Processing/ResultFileProcessor.cs` — gọi `Resolve()` + `DecodeToJson()` trong luồng xử lý một file

## Giao diện (interface) IResultDecoder

```csharp
public interface IResultDecoder
{
    string Name { get; }
    bool CanHandle(string rawData, string deviceName, string fileName);
    string DecodeToJson(string rawData, string deviceName);
}
```

- Name: tên hiển thị/ngắn gọn của decoder (ví dụ: "ASTM", "HL7", "ERBA_LYTE").
- CanHandle: nhận diện nhanh, không gây tác dụng phụ (không side effects), không I/O, không ném ngoại lệ; chỉ dựa vào vài dấu hiệu trong raw/deviceName/fileName.
- DecodeToJson: trả về chuỗi JSON hợp lệ (UTF-8) theo format thống nhất của hệ thống.

Gợi ý JSON đầu ra:
- Kết quả xét nghiệm: thường là một `JObject` hoặc `JArray` các đối tượng có trường `barcode_id`, `analyzer_code`, `device_name`, `updated_at`, và danh sách chỉ số (results/metrics) theo chuẩn nội bộ hiện có.
- TSREQ (Test Request): `JObject` có `barcode_id` và `analyzer_code`, không có `results`.

Lưu ý: Việc phân nhánh TSREQ/kết quả xảy ra ở `ResultFileProcessor`. Bạn chỉ cần đảm bảo JSON có đủ trường để nhận diện theo quy ước trên.

## Thêm decoder mới (rất dễ)

Bạn chỉ cần:
1) Tạo một class mới cài đặt `IResultDecoder` trong thư mục này.
2) Viết `CanHandle(raw, deviceName, fileName)` thật nhanh và an toàn (không throw, không I/O).
3) Viết `DecodeToJson(raw, deviceName)` trả về chuỗi JSON hợp lệ theo chuẩn nội bộ.

Auto-discovery yêu cầu:
- Lớp phải `public`, không `abstract`, có constructor mặc định (không tham số).
- File nằm trong assembly của WebTichHop (thư mục này đáp ứng sẵn).

Ví dụ skeleton:
```csharp
using System;

namespace WebTichHop.Services.Decoders
{
    public class MyAnalyzerDecoder : IResultDecoder
    {
        public string Name => "MYANALYZER";

        // Nhận diện nhanh theo deviceName/fileName hoặc một vài token đặc trưng
        public bool CanHandle(string rawData, string deviceName, string fileName)
            => (deviceName?.Contains("MYA", StringComparison.OrdinalIgnoreCase) == true)
               || (fileName?.Contains("MYA", StringComparison.OrdinalIgnoreCase) == true)
               || (rawData?.IndexOf("MYA|", StringComparison.OrdinalIgnoreCase) >= 0);

        // Chuyển raw về JSON thống nhất; tránh side-effect (không ghi file, không gửi mạng)
        public string DecodeToJson(string rawData, string deviceName)
        {
            // TODO: Parse raw và map sang JSON LIS chuẩn (ví dụ 1 đối tượng/hoặc 1 mảng đối tượng)
            // Trả về chuỗi JSON hợp lệ
            return "{\"device_name\":\"MYANALYZER\",\"analyzer_code\":\"my\"}";
        }
    }
}
```

Chỉ cần thêm file mới là hệ thống sẽ tự nhận khi build/run (không cần chạm vào StringCustom/Factory).

## Ưu tiên chọn decoder trong Factory

Factory áp dụng thứ tự:
1) Mapping rõ ràng từ `DecoderMappingService` (nếu cấu hình thiết bị → tên decoder tồn tại)
2) Duyệt lần lượt danh sách decoder đã auto-load, gọi `CanHandle()`, decoder nào trả `true` đầu tiên sẽ được chọn

Nếu cần buộc một thiết bị dùng decoder cụ thể, thêm cấu hình mapping trong `DecoderMappingService`.

## Quy ước và lưu ý khi viết CanHandle()

- Rẻ và nhanh: ưu tiên `StartsWith/Contains/IndexOf` thay vì regex nặng.
- Không side-effect: không ghi log ồn ào, không chạm I/O, không gọi network.
- An toàn: không ném exception; nếu không chắc, trả `false`.
- Chỉ nhận diện “đủ dùng” để vào đúng decoder; phần parse thực hiện trong `DecodeToJson()`.

## Kiểm thử nhanh (sample)

```csharp
using WebTichHop.Services.Decoders;

var decoders = DecoderRegistry.GetAllDecoders();
var mapping = new DecoderMappingService();
var factory = new ResultDecoderFactory(mapping, decoders);

string deviceName = "COBAS-01";
string fileName = "192.168.1.10.log";
string raw = File.ReadAllText(pathToTempLog);

var decoder = factory.Resolve(deviceName, raw, fileName);
string json = decoder?.DecodeToJson(raw, deviceName) ?? string.Empty;

Console.WriteLine(decoder?.Name);
Console.WriteLine(json);
```

## Ví dụ: thêm một decoder mới end-to-end

Giả sử có thiết bị giả định "ACME Chem" gửi về raw đơn giản dạng dòng văn bản:

Raw mẫu:
```
ACME|ANALYZER|CHEM
BARCODE|1234567890
RESULT|GLU|5.6|mmol/L
RESULT|URE|3.2|mmol/L
```

JSON mong đợi (rút gọn minh họa):
```json
[
  {
    "device_name": "ACME_CHEM",
    "analyzer_code": "acme",
    "barcode_id": "1234567890",
    "updated_at": "2025-11-12T08:30:00Z",
    "results": [
      {"acn": "GLU", "value": "5.6", "unit": "mmol/L"},
      {"acn": "URE", "value": "3.2", "unit": "mmol/L"}
    ]
  }
]
```

Lớp decoder tối thiểu:
```csharp
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json;

namespace WebTichHop.Services.Decoders
{
    public class AcmeChemDecoder : IResultDecoder
    {
        public string Name => "ACME_CHEM";

        public bool CanHandle(string rawData, string deviceName, string fileName)
        {
            if (string.IsNullOrEmpty(rawData)) return false;
            // Nhận diện nhẹ: header bắt đầu bằng ACME|ANALYZER
            return rawData.AsSpan().TrimStart().StartsWith("ACME|ANALYZER", StringComparison.OrdinalIgnoreCase)
                   || (deviceName?.Contains("ACME", StringComparison.OrdinalIgnoreCase) == true);
        }

        public string DecodeToJson(string rawData, string deviceName)
        {
            var lines = rawData.Replace("\r", string.Empty).Split('\n', StringSplitOptions.RemoveEmptyEntries);
            string barcode = string.Empty;
            var results = new List<Dictionary<string, string>>();

            foreach (var line in lines)
            {
                var parts = line.Split('|');
                if (parts.Length == 0) continue;

                if (parts[0].Equals("BARCODE", StringComparison.OrdinalIgnoreCase) && parts.Length >= 2)
                {
                    barcode = parts[1].Trim();
                }
                else if (parts[0].Equals("RESULT", StringComparison.OrdinalIgnoreCase) && parts.Length >= 4)
                {
                    results.Add(new Dictionary<string, string>
                    {
                        ["acn"] = parts[1].Trim(),
                        ["value"] = parts[2].Trim(),
                        ["unit"] = parts[3].Trim()
                    });
                }
            }

            var obj = new Dictionary<string, object?>
            {
                ["device_name"] = string.IsNullOrWhiteSpace(deviceName) ? Name : deviceName,
                ["analyzer_code"] = "acme",
                ["barcode_id"] = barcode,
                ["updated_at"] = DateTime.UtcNow.ToString("o", CultureInfo.InvariantCulture),
                ["results"] = results
            };

            // Có thể trả về một mảng nếu cần đồng bộ với pipeline chung
            var arr = new object[] { obj };
            return JsonSerializer.Serialize(arr);
        }
    }
}
```

Kiểm thử nhanh bằng Factory (sẽ tự nhận decoder mới nhờ auto-discovery):
```csharp
var raw = "ACME|ANALYZER|CHEM\nBARCODE|1234567890\nRESULT|GLU|5.6|mmol/L\n";
var decoders = DecoderRegistry.GetAllDecoders();
var factory = new ResultDecoderFactory(new DecoderMappingService(), decoders);

var decoder = factory.Resolve("ACME_CHEM", raw, "temp.log");
Console.WriteLine(decoder?.Name); // ACME_CHEM
Console.WriteLine(decoder?.DecodeToJson(raw, "ACME_CHEM"));
```

## Liên kết mã nguồn có liên quan

- `Services/StringCustom.cs` — tạo `ResultDecoderFactory` từ `DecoderRegistry` và kích hoạt xử lý
- `Services/Processing/ResultFileProcessor.cs` — gọi `Resolve()`, `DecodeToJson()`; phân nhánh TSREQ/kết quả; gửi server; lưu SQLite
- `Services/Decoders/DecoderRegistry.cs` — auto-discovery decoder
- `Services/Decoders/ResultDecoderFactory.cs` — chọn decoder
- `Services/Decoders/DecoderMappingService.cs` — cấu hình ép mapping (nếu cần)

## Troubleshooting

- Không thấy decoder mới hoạt động: kiểm tra class `public`, có constructor rỗng, namespace đúng, build lại.
- `CanHandle` không khớp: thêm nhiều tiêu chí nhận diện nhẹ theo deviceName/fileName/raw.
- JSON trả về không đúng: dùng validator (ví dụ Newtonsoft.Json) trong quá trình phát triển để đảm bảo chuỗi JSON hợp lệ.
