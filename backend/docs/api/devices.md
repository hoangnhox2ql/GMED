# Device Management (Quản lý Thiết Bị LIS) API

Quản lý tất cả máy xét nghiệm tự động 2 chiều, 1 chiều và hệ thống Trạm phân phối (Workstations).

## 1. Devices (Khai báo thiết bị xét nghiệm)
**Path:** `/api/devices`
Yêu cầu: `Authorization JWT`

- `GET /`: Danh sách máy móc (tên máy: Roche Cobas, Sysmex, cổng COM, IP mạng).
- `GET /:id` / `POST /` / `PUT /:id` / `DELETE /:id`: Chức năng CRUD cơ bản của máy.
- `POST /test-connection`: Kiểm tra kết nối TCP/COM thử nghiệm ngay lập tức (Ping Simulator máy ảo).
- `POST /:id/connect` & `POST /:id/disconnect`: Gởi lệnh cho Middleware thực hiện Mở cổng / Đóng cổng kết nối truyền nhận dữ liệu.
- `POST /:id/test-connection`: Ping kiểm tra đường truyền lại của máy đã lưu trong kho.
- `POST /:id/activate`: Kích hoạt đánh dấu thiết bị sẵn sàng làm việc.

**Device Test Index Mapping (Bản đồ Code máy -> Code LIS):** 
Mỗi một máy có quy chuẩn mã chất thử riêng, ta cần ép kiểu cho LIS hiểu.
- `GET /:id/test-indexes`: Lấy bảng quy đổi.
- `POST /:id/test-indexes`: Tạo mã map.
- `PUT /:id/test-indexes/:test_index_id`: Cập nhật mã map.
- `DELETE /:id/test-indexes/:test_index_id`: Xóa mã map.

## 2. Workstation (Biên dịch máy vào khu vực)
**Path:** `/api/workstations`
Yêu cầu: `Authorization JWT`

Máy phân tích được gán vật lý vào một Workstation (ví dụ: Bàn Máu 2).
- `GET /`: Lấy danh sách khu làm việc và số lượng máy trực.
- `POST /`: Đăng ký khu làm việc.
- `PUT /:id`, `DELETE /:id`: Sửa/xoá.

## 3. Keys (Bảo mật API cho máy Trạm)
**Path:** `/api/keys`
Yêu cầu: `Authorization JWT` (Quyền System Admin)

Để cho các phần mềm LIS Agent thu thập kết quả máy gửi dữ liệu, hệ thống chạy dựa trên Access Key chứ không đăng nhập bằng User thông thường.
- `GET /`: Liệt kê API Keys dùng để giao tiếp LIS.
- `POST /`: Khởi tạo một Access Key với Expiration Time.

## 4. Console (Tương tác Middleware Tự động)
**Path:** `/api/console`
*Endpoint đặc biệt dành cho LIS Client (Máy xét nghiệm). Yêu cầu chạy qua Middleware gắn API Key thay cho JWT.*

- `POST /workstations`: Middleware Client tự khai báo Workstation từ giao diện phần mềm Agent.
- `POST /test-results`: Middleware bắn mảng lớn kết quả phân tích nhận từ thiết bị.
- `POST /device-test-index`: Đọc / Cập nhật tham chiếu Mapping của máy.
