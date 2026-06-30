# WebTichHop – Luồng dữ liệu tích hợp thiết bị (Serial/TCP)

## Mục tiêu

- Tóm tắt kiến trúc và luồng chạy end-to-end của ứng dụng `LisConsoleApp/WebTichHop`.
- Chỉ ra điểm móc khởi động, API điều khiển, pipeline nhận dữ liệu, decode, gửi lên server và lưu lịch sử.

---

## 1) Tổng quan kiến trúc

- Ứng dụng ASP.NET Core Web API chạy trong `LisConsoleApp/WebTichHop`.
- Hỗ trợ 3 kênh giao tiếp thiết bị:
  - Serial (COM) qua `Services/Serial_Port.cs` (class `SerialPortManager`).
  - TCP Client (app kết nối tới thiết bị) qua `Services/TcpIpManager.cs`.
  - TCP Server (thiết bị kết nối tới app) qua `Services/TcpServerManager.cs`.
- Pipeline inbound hợp nhất: mọi dữ liệu nhận được đều đi qua `Ultils/DecodeLib/ASTM/InboundCommon.HandleInbound` để:
  - Ghi dấu kênh inbound theo tên thiết bị (để gửi phản hồi đúng đường).
  - Ghi System Log và Device Log.
  - Append vào file tạm `Ultils/TempDataFolder/<device>.log`.
  - Khởi timer 1s; khi idle sẽ decode và đẩy server (xem mục 4).
- Decode tự động ASTM/HL7 hoặc theo cấu hình `Ultils/decode_rules.json`; có decoder tuỳ biến (DEKAPHAN_LAURA, ERBALYTE).
- Sau decode: gửi JSON lên API LIS và lưu SQLite (`Ultils/TempDataFolder/results.db`).
- Gửi ACK ASTM ngược lại thiết bị theo kênh inbound (Serial/TCP) – ưu tiên qua `TransportHub`.

Thư viện điều phối gửi thống nhất: `Services/Transport/*` với `TransportHub` bọc các adapter Serial/TcpClient/TcpServer.

---

## 2) Khởi động ứng dụng (Program.cs)

File: `LisConsoleApp/WebTichHop/Program.cs`

- Đăng ký DI: Controllers + `SerialPortManager`, `TcpServerManager`, `TcpIpManager`, `DeviceList`, `DictionaryLogger`, `AutoConnectManager`, `DeviceDisconnectService`.
- Khởi tạo `TransportHub` với 3 adapter: Serial, TcpClient, TcpServer.
- Tạo scope khởi động: gọi `AutoConnectManager.AutoConnectFromLogs()` để tự kết nối lại từ các file log trong `./logs_device`:
  - `SerialDictionary.log` → Configure + Open những COM có `check=false` và còn khả dụng.
  - `TcpClientDictionary.log` → Connect những TCP client có `check=false`.
  - `ServerDevice.log` + `TcpServerDictionary.log` → Configure + Start TCP Server.
- Cổng API đọc từ `logger_config.txt` (key `APIConfigPort=`); nếu thiếu file sẽ được tạo với mặc định.

---

## 3) API điều khiển (Controllers)

### SerialPortController (`Controllers/SerialPortController.cs`) – route: `/api/SerialPort`

- `POST /open` { PortName } → mở COM (log vào `SerialDictionary.log`).
- `POST /close` { PortName } → đóng COM, huỷ listen, xoá log + xoá key dictionary.
- `POST /write` { PortName, Message } → gửi chuỗi ra COM.
- `GET /GetAvailablePorts` → liệt kê COM khả dụng.

### TcpIpController (`Controllers/TcpIpController.cs`) – route: `/api/tcp`

- `POST /connect` { server, port } → kết nối tới Analyzer (client → server thiết bị), cập nhật dictionary và `TcpClientDictionary.log`.
- `POST /disconnect` { server, port } → ngắt kết nối, dọn log + dictionary.
- `POST /send` { server, port, message } → gửi chuỗi tới server thiết bị.

### TcpServerController (`Controllers/TcpServerController.cs`) – route: `/api/TcpServer`

- `POST /listen` { ports: number[] } → Configure + Start các listener, ghi `TcpServerDictionary.log`.
- `POST /stop` → Stop listener, đóng client đang kết nối, clear `TcpServerDictionary.log`.
- `POST /write` { server: `client-ip`, message } → gửi chuỗi đến client có IP tương ứng (thiết bị kết nối vào app).

### SystemConfig (`Controllers/GetLinkSaveFile.cs`) – route: `/api/configsys`

- `GET /status` → health API.
- `POST /tcp/listdevice` { IP, DeviceName, check } → cập nhật danh sách thiết bị theo IP (dictionary + `ServerDevice.log`).
- `POST /serial/listdevice` { PortName, BaudRate, Parity, DataBits, StopBits, DeviceName, check } → cấu hình Serial (chưa mở port).

### LogController (`Controllers/AutoConnectController.cs`) – route: `/api/Log`

- `POST /autoconnect` → chạy lại `AutoConnectFromLogs`.
- `POST /DisconnectAll` → đóng tất cả Serial + toàn bộ TCP clients.
- `POST /update-check/tcp|serial` { DeviceName, NewCheckValue } → cập nhật "check" trong các log.
- `GET /devices` → danh sách thiết bị (gộp tên) và trạng thái connected.
- `GET /connected-devices` → danh sách endpoint đang kết nối chi tiết (Serial COM, TCP client IP:Port, TCP server client IP).
- `POST /disconnect` { protocol: "serial"|"tcp", key: "COMx"|"IP"|"IP:Port" } → ngắt đúng loại qua `DeviceDisconnectService`.

### DeleteLogController (`Controllers/DeleteLogController.cs`) – route: `/api/DeleteLog`

- `DELETE /serial` { DeviceName }
- `DELETE /tcp` { DeviceName } → xoá block log và dọn dictionary liên quan.

---

## 4) Pipeline inbound, decode và output

Nơi nhận dữ liệu:

- Serial: `SerialPortManager.ListenForData`.
- TCP Client: `TcpIpManager.ListenForData`.
- TCP Server: `TcpServerManager.HandleClient`.

Pipeline chung: `Ultils/DecodeLib/ASTM/InboundCommon.HandleInbound(deviceName, channel, key, raw)`

- Ghi dấu inbound: `Dictionary_custorm.InboundByDevice[deviceName] = {Channel, Key}`.
- `SystemLog`: Received from …; `DeviceLog`: RECV …
- Append raw vào `Ultils/TempDataFolder/<safe-device-name>.log`.
- Reset Timer 1s (`StringCustom.StartTimer`).

Decode + gửi server: `Services/StringCustom.cs` (sự kiện Timer → `OnTimeoutElapsed`)

- Đọc file tạm; xác định `deviceName` (fix “Unknown” nếu có thể).
- Tìm giá trị `check` cho thiết bị từ dictionary (ưu tiên TCP/Serial phù hợp). Lưu ý: dự án dùng quy ước `check=false` là “đang kết nối/hoạt động”.
- Mapping decoder từ `Ultils/decode_rules.json` (qua `DecoderMappingService`); nếu không có thì tự phân loại ASTM/HL7; hỗ trợ decoder custom.
- Sau khi có JSON:
  - Ghi DeviceLog 1 file/thiết bị/ngày.
  - Gửi JSON lên server LIS qua `HttpReturnResuilt.SendDataToServer` (URL lấy từ `APIConfig.txt`).
  - Lưu SQLite: bảng `Tests` và `TestMetrics`.
- Xoá file tạm đã xử lý.

ACK ASTM

- Sau khi nhận được inbound, các manager gọi `Ultils/DecodeLib/ASTM/ASTMAck.*` để gửi ACK lại thiết bị – ưu tiên qua `TransportHub`.
- Serial có thêm flow gửi ENQ/Frame/EOT và chờ ACK nếu gửi lệnh xuống thiết bị (`SerialPortManager.SendAstmWithHandshakeAsync`).

TSREQ (Order download)

- Nếu JSON là yêu cầu TSREQ (có `barcode_id` và `analyzer_code`):
  1) Gửi TSREQ lên server (endpoint `Patient_Info` trong `APIConfig.txt`) để lấy danh sách chỉ số.
  2) Parse ACN từ JSON trả về; build bản tin ASTM Order (`Cobas6000AstmMinimal`).
  3) Gửi xuống thiết bị qua `SendToDeviceAsync` (ưu tiên kênh inbound → TCP server → TCP client → Serial).

---

## 5) Dictionary & trạng thái "check"

Module: `Ultils/Dictionary.cs` (`Dictionary_custorm`)

- `ComDictionary` (Serial) và `TCPDictionary` (TCP) lưu NameDevice, Port/IP, `check`, …
- `InboundByDevice`: ghi nhớ kênh inbound gần nhất theo tên thiết bị để route phản hồi/gửi lệnh.
- `DictionaryLogger` đồng bộ ra file `./logs_device/*.log` (Serial/TcpClient/TcpServer/ServerDevice).
- Quy ước đang dùng: `check=false` ~ connected/đang hoạt động (một số chỗ dùng `isConnected = !(check)`).

---

## 6) TransportHub – gửi thống nhất

- `Services/Transport/*Adapter.cs` triển khai `ITransportAdapter` cho Serial/TcpClient/TcpServer.
- `TransportHub` bọc các adapter, cung cấp API gửi theo `ChannelType` mà không cần biết manager bên dưới.
- Được khởi tạo trong `Program.cs` và dùng trong nhiều luồng (ACK, gửi lệnh…).

---

## 7) Logging & cấu hình

- `Ultils/Logger.cs` dùng NLog; đọc/ghi `logger_config.txt` (tự tạo nếu thiếu) với các path log và `APIConfigPort`.
- File `APIConfig.txt` (đường dẫn do Logger target) chứa:
  - Dòng 1: URL API nhận kết quả xét nghiệm.
  - Dòng 2: `api-key` (header khi gửi).
  - Dòng label `Patient_Info: <url>` cho API nhận TSREQ.
- Log theo ngày cho `System`, `Usr`, `Device` (mỗi thiết bị 1 file/ngày trong `Ultils/Device/yyyy/MM/dd/`).

---

## 8) SQLite lưu lịch sử

- `Services/SQLiteHelper.cs` tạo DB tại `Ultils/TempDataFolder/results.db`.
- Bảng:
  - `Tests(Id, DeviceName, Barcode, DeviceCode, UpdatedAt)`
  - `TestMetrics(Id, TestId, IndicatorId, IndicatorValue)`
- Có helper truy vấn danh sách barcode theo thiết bị, metrics theo barcode, dọn dữ liệu cũ 1 tuần.

---

## 9) Thao tác nhanh (REST)

- Khai báo thiết bị:
  - TCP: `POST /api/configsys/tcp/listdevice { "IP": "192.168.1.10", "DeviceName": "Cobas6000", "check": false }`
  - Serial: `POST /api/configsys/serial/listdevice { "PortName": "COM4", "BaudRate": 9600, "Parity": 0, "DataBits": 8, "StopBits": 1, "DeviceName": "ErbaLyte", "check": false }`
- Kết nối:
  - Serial: `POST /api/SerialPort/open { "PortName": "COM4" }`
  - TCP client: `POST /api/tcp/connect { "server": "192.168.1.10", "port": 23 }`
  - TCP server: `POST /api/TcpServer/listen { "ports": [5001] }`
- Gửi lệnh:
  - TCP client: `POST /api/tcp/send { "server": "192.168.1.10", "port": 23, "message": "<ASTM>" }`
  - TCP server: `POST /api/TcpServer/write { "server": "192.168.1.100", "message": "<ASTM>" }`
  - Serial: `POST /api/SerialPort/write { "PortName": "COM4", "Message": "<ASTM>" }`
- Kiểm tra:
  - `GET /api/configsys/status`
  - `GET /api/Log/devices`
  - `GET /api/Log/connected-devices`
- Ngắt kết nối:
  - `POST /api/Log/disconnect { "protocol": "serial", "key": "COM4" }`
  - `POST /api/Log/disconnect { "protocol": "tcp", "key": "192.168.1.10:23" }` hoặc `{ "protocol": "tcp", "key": "192.168.1.100" }`

---

## 10) Tệp/Thư mục quan trọng

- `Program.cs` – đăng ký DI, TransportHub, AutoConnect, chọn port.
- Controllers: `Controllers/*.cs` – Serial/TcpClient/TcpServer/Config/Log/Delete.
- Services: `Serial_Port.cs`, `TcpIpManager.cs`, `TcpServerManager.cs`, `AutoConnectManager.cs`, `DeviceDisconnectService.cs`, `DeviceList.cs`.
- Transport: `Services/Transport/*` – adapters + `TransportHub`.
- Utils: `Ultils/Logger.cs`, `Ultils/Dictionary.cs`, `Ultils/DictionaryLogger.cs`.
- Decode: `Ultils/DecodeLib/ASTM/*`, `Ultils/DecodeLib/HL7/*`, custom decoders.
- Data temp/DB: `Ultils/TempDataFolder/*` (log tạm, `results.db`).
- Cấu hình: `logger_config.txt`, `APIConfig.txt`, `Ultils/decode_rules.json`.

---

## 11) Lưu ý & edge-cases

- `check=false` đang được hiểu là “đang connected”; nhiều nơi dùng `isConnected = !(check)`.
- Khi file tạm có tên `Unknown(.log)`, code cố gắng map ra `NameDevice`; nếu không được sẽ gán mặc định `Erba_lyte` và chuyển/merge file tạm.
- TCP Client keys lưu trong `ClientManager` dạng `IP:Port`; trong dictionary có cả key `IP` (server/metadata) và `IP:Port` (client).
- Gửi ASTM qua Serial có hàm handshake: ENQ → ACK → STX..ETX (+checksum+CR) → ACK → EOT.
