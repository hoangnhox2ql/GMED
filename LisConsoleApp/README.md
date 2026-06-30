<img width="1829" height="859" alt="image" src="https://github.com/user-attachments/assets/0091820d-88cb-4e0b-bd07-8f97d07dc89d" /># LisConsoleApp

## Giới thiệu

Bộ giải pháp .NET thu thập, giải mã và lưu trữ dữ liệu xét nghiệm từ các thiết bị y tế, bao gồm ba ứng dụng chính:

- **FormDesktop** (Windows Forms): Giao diện người dùng trên Windows để hiển thị kết quả và quản lý thiết bị.
- **WebTichHop** (Console / Web Service): Dịch vụ tích hợp, giải mã và lưu trữ dữ liệu.
- **console_config_linux** (CLI cho Linux): Công cụ dòng lệnh cấu hình thiết bị và gửi dữ liệu.

## Mục lục
- [Giới thiệu](#giới-thiệu)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Tổng quan các thành phần](#tổng-quan-các-thành-phần)
- [Yêu cầu & Cài đặt](#yêu-cầu--cài-đặt)
- [Cấu hình & Môi trường](#cấu-hình--môi-trường)
- [Hướng dẫn sử dụng](#hướng-dẫn-sử-dụng)
- [License](#license)

---

## 📁 Cấu trúc thư mục

```
LisConsoleApp/
├── .gitignore
├── APIConfig.txt           # Cấu hình endpoint/device
├── Ultils/                 # Thư mục tạm (TempDataFolder,…)
├── FormDesktop/            # Ứng dụng Windows Forms
│   ├── FormDesktop.csproj
│   ├── Program.cs
│   ├── Form1.cs/.Designer
│   └── README.md
├── WebTichHop.sln          # Solution cho WebTichHop
├── WebTichHop/             # Dịch vụ tích hợp và decode
│   ├── WebTichHop.csproj
│   ├── Program.cs
│   ├── Controllers/        # API endpoint nếu cần
│   ├── Services/           # Xử lý SQLite, CRUD, xóa dữ liệu cũ
│   ├── Ultils/             # Decode HL7/ASTM/Custom
│   ├── appsettings*.json
│   ├── logger_config.txt
│   └── nlog.config
├── console_config_linux/   # CLI cấu hình cho Linux
│   ├── app_debug.csproj
│   ├── Program.cs
│   └── README.md
├── config/                 # (dự phòng)
└── publish/                # Thư mục xuất bản (bin/release)
```

---

## 🚀 Tổng quan các thành phần

### 1. FormDesktop
- **Mục đích**: Giao diện Windows Forms cho phép:
  - Hiển thị danh sách thiết bị cùng kết quả xét nghiệm (từ SQLite).
  - Chọn thiết bị, barcode, gửi request qua mạng.
  - Tự động xóa dữ liệu cũ (Timer 24h + xóa ngay tại khởi động).
- **Cấu hình**:
  - Đọc `WebTichHop/Ultils/config.json` để lấy đường dẫn DB.
  - API endpoint trong `APIConfig.txt`.
- **Công nghệ**: .NET 6.0, `System.Text.Json`, `Microsoft.Data.Sqlite`.

### 2. WebTichHop
- **Mục đích**: Dịch vụ xử lý, giải mã, lưu trữ dữ liệu xét nghiệm và gửi kết quả xét nghiệm tới Server.
- **Các module chính**:
  - **Controllers**: (chạy dưới dạng web API) nhận request, forward đến Services.
  - **Services/SQLiteHelper.cs**:
    - Tạo/kiểm tra schema (`Tests`, `TestMetrics`).
    - CRUD, xóa bản ghi >1 tuần (`DeleteOldData()`).
  - **Ultils/DecodeLib**:
    - **HL7**: chuyển HL7 → JSON → `PatientInfo`.
    - **ASTM**: parse ASTM theo chuẩn.
    - **Custom**: Dekaphan, ErbaLyte…  
  - **Config & Logging**:
    - `appsettings.json` / `appsettings.Development.json`
    - `logger_config.txt` + `nlog.config`
- **Chạy & kiểm thử**:
  ```bash
  dotnet build WebTichHop/WebTichHop.csproj
  dotnet run --project WebTichHop/WebTichHop.csproj
  ```
- **Gửi HTTP**: tham khảo file `WebTichHop.http` trong thư mục.

### 3. console_config_linux
- **Mục đích**: CLI cho Linux (không hỗ trợ WinForms) để:
  - Cấu hình workstation.
  - Gửi request đến server qua console.
- **Sử dụng**:
  ```bash
  dotnet build console_config_linux/app_debug.csproj
  dotnet run --project console_config_linux/app_debug.csproj
  ```

---

## 📋 Yêu cầu & Cài đặt

1. **Yêu cầu**  
   - .NET 6.0 SDK trở lên  
   - Windows (FormDesktop) hoặc Linux (console_config_linux)  
   - Quyền đọc/ghi thư mục chứa DB SQLite  

2. **Cài đặt**  
   ```bash
   git clone <repo-url>
   cd LisConsoleApp
   ```

3. **Cấu hình**  
   - Mở `WebTichHop/Ultils/config.json`, chỉnh `Database.Path`  
   - Cập nhật `APIConfig.txt` (đường dẫn, port, SSL…)  
   - (Tùy chọn) Chỉnh `appsettings*.json`, `logger_config.txt`  

4. **Chạy dự án**  
   - Mở `WebTichHop.sln` trong Visual Studio hoặc dùng CLI  
   - Đặt **FormDesktop** hoặc **WebTichHop** làm Startup Project và F5 (Windows)  
   - Hoặc chạy `dotnet run` từng project như trên  

---

## 🔧 Cấu hình & môi trường

- **APIConfig.txt**: định nghĩa endpoint/device cho FormDesktop  
- **config.json** (`WebTichHop/Ultils`): đường dẫn DB SQLite  
- **logger_config.txt**, **nlog.config**: cài đặt logging  
- **publish/**: chứa bản build sẵn để triển khai

---

## Hướng dẫn sử dụng

### I. Tạo workstation

1. Chọn **Quản lý khóa kết nối** trong phần **Quản lý kết nối máy trạm**.
2. Chọn khóa chưa sử dụng và nhấn **Sao chép khóa**.
<img width="975" height="470" alt="image" src="https://github.com/user-attachments/assets/9c090e38-3f21-4085-9595-ed428f09b59d" />
3. Mở `FormDesktop.exe` để khởi chạy Lis Config Server.
<img width="975" height="552" alt="image" src="https://github.com/user-attachments/assets/5a5c5cac-095c-44e6-8061-f7090e6d705f" />
4. Nhập thông tin:
 <img width="975" height="677" alt="image" src="https://github.com/user-attachments/assets/4ed0e48c-3b8b-4a78-8ef5-86516711ae16" />
   - **Kiểu kết nối**: Wifi hoặc Ethernet (địa chỉ IP:Port, thay đổi trong `logger_config.txt`).
<img width="975" height="551" alt="image" src="https://github.com/user-attachments/assets/53e2cffb-e36d-420f-b05f-fa5bc1df5d1c" />
<img width="975" height="574" alt="image" src="https://github.com/user-attachments/assets/c3d2c3a6-4bd4-46cc-b5d5-94eee77b053c" />
   - **Tên máy trạm**.
   - **Khóa**: Key đã sao chép.
   - **API quản lý máy trạm**.
   - **API trả kết quả**.
   - **API lấy thông tin bệnh nhân** (cho thiết bị hai chiều).
<img width="975" height="677" alt="image" src="https://github.com/user-attachments/assets/46992a58-8d0a-4bf9-9437-f5167af61265" />
<img width="975" height="346" alt="image" src="https://github.com/user-attachments/assets/9e23d32a-3fdf-4133-a8ba-5a863a38733f" />
   - **SSL**: chọn https:// nếu cần (còn lại http://).
6. Nhấn **Kết nối**. Khi thành công, sẽ hiển thị: “Send to server success!” và máy trạm xuất hiện trong danh sách.

**Lỗi thường gặp:**
- Lỗi kết nối: kiểm tra tường lửa, đảm bảo hai IP có thể ping được.
- Lỗi trùng key: chọn key khác.
- Lỗi không tìm thấy IP: kiểm tra lại thông tin.

### II. Tạo thiết bị xét nghiệm

1. Chọn **Quản lý kết nối TBXn** trong phần **Quản lý thiết bị xét nghiệm**.
2. Nhấn **Thêm kết nối**.
<img width="975" height="443" alt="image" src="https://github.com/user-attachments/assets/bd205444-5ed0-4dc1-9229-2e868d3dc739" />
3. Nhập thông tin:
   - **Mã thiết bị** (ví dụ: Erba Lyte, Dekaphan Laura, Xn100…).
   - **Loại kết nối** (TCP Server, etc).
 <img width="975" height="438" alt="image" src="https://github.com/user-attachments/assets/7a168fc3-13ca-40c2-8035-7c925436b576" />
   - **Máy trạm**: chọn máy trạm đã tạo ở mục I.
<img width="975" height="438" alt="image" src="https://github.com/user-attachments/assets/526a1469-74db-4d3a-87ae-441c68b1c912" />
4. Nếu chọn TCP Server:
   - Mở Port trên App thử nghiệm (Hercules) và nhấn **Listen**.
   - Nhập **Địa chỉ IP** của máy chạy Hercules.
   - Nhập **Port** (cùng Port vừa mở).
<img width="975" height="846" alt="image" src="https://github.com/user-attachments/assets/ebe6941f-a9f6-4602-b68f-8008c8b90030" />
5. Nhấn **Kiểm tra kết nối**.
6. Nhập tin nhắn thử nghiệm và nhấn **Send**.
   - Xem danh sách tin nhắn tại: [Google Sheets](https://docs.google.com/spreadsheets/d/1Qy2rnwqkmMYh-d3dH5pxw_SHvBk4ufK1w16mHvhHqPY/edit?gid=0).
<img width="975" height="365" alt="image" src="https://github.com/user-attachments/assets/4e2fd175-d78c-41e5-8210-ad78939c11f5" />
<img width="975" height="546" alt="image" src="https://github.com/user-attachments/assets/54e1f40e-2277-4d3f-855c-0724bd8f1862" />
7. Khi thành công, thiết bị hiển thị trong **Danh sách thiết bị xét nghiệm**.
<img width="974" height="848" alt="image" src="https://github.com/user-attachments/assets/3b8c47a7-8b97-46b8-af34-27744ab5587d" />
<img width="975" height="682" alt="image" src="https://github.com/user-attachments/assets/437c842f-e9d4-4eae-8aa0-d514cc5be1d5" />
<img width="1829" height="859" alt="image" src="https://github.com/user-attachments/assets/0dbc9238-fe1c-4cdb-a763-37f04aa6cb13" />
8. Để kích hoạt:
   - Nhấn **Sửa**, chọn **Kích hoạt** và nhấn **Cập nhật**.
<img width="1817" height="872" alt="image" src="https://github.com/user-attachments/assets/b7b49e07-5892-486e-bcd1-3b8b6465cf6d" />
<img width="975" height="473" alt="image" src="https://github.com/user-attachments/assets/af741885-134c-4b99-b442-45c21b302fbb" />
<img width="975" height="429" alt="image" src="https://github.com/user-attachments/assets/fc148eef-cb30-41d7-bbb1-986242c3579c" />
9. Với TCP Server, bật thiết bị trước, sau đó mới bật Hercules.
   - Kiểm tra kết nối trên web trước.

**Lỗi thường gặp:**
- Lỗi không kết nối: khởi động lại ứng dụng, xóa log, thử lại.
- Xóa `log/device` để xóa cấu hình thiết bị.
- Xóa `APIConfig.txt` để xóa cấu hình máy trạm.

**Lỗi có thể xảy ra khi thử nghiệm kết nối:**
- Một máy chỉ có thể sử dụng 2 IP để thử là 127.0.0.1 và Ip mạng của chính nó, nếu thử nhiều hơn có thể sẽ không hoạt động được.

**Tính năng mới**
- **Minimize to Tray**: Khi thu nhỏ cửa sổ, ứng dụng sẽ ẩn vào system tray. Click chuột phải trên icon để chọn “Mở” hoặc “Thoát”.
![alt text](image.png)
![alt text](image-1.png)
- **Xác nhận đóng**: Khi đóng ứng dụng, hiển thị hộp thoại xác nhận thoát; nếu chọn “Yes”, process WebTichHop cũng sẽ tự động đóng.
![alt text](image-2.png)