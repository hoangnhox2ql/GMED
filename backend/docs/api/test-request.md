# Test Requests & Results (Kho Dữ Liệu Khám Chữa Bệnh) API

Phân hệ quan trọng nhất xử lý toàn bộ luồng thông tin phiếu khám, kết quả xét nghiệm, và thông tin bệnh nhân.

## 1. Quản lý Yêu cầu thử nghiệm (Test Requests)
**Path:** `/api/test-requests`  

| Phương thức | Endpoint | Thuộc tính |
| :--- | :--- | :--- |
| `GET` | `/` | Lấy danh sách phiếu. Query cho phép pagination (page, size) và lọc trạng thái. |
| `GET` | `/overview` | Báo cáo nhanh cho Dashboard (SLL phiếu Mới, Cập nhật, Hoàn tất). |
| `GET` | `/stats` | Bảng số liệu thống kê phiếu. |
| `GET` | `/services-ratio` | Tỷ lệ phần trăm các dịch vụ xét nghiệm. |
| `GET` | `/:id` | Thông tin gốc của Phiếu yêu cầu |
| `GET` | `/:id/details` | Đọc toàn bộ chi tiết kết quả con bên trong phiếu. |
| `GET` | `/:id/export` | Gọi trigger kết xuất file dạng PDF hoặc Docx. |
| `GET` | `/sample/:sampleCode` | Lấy phiếu dựa theo Barcode dán trên ống nghiệm mẫu. |
| `POST` | `/` | Khởi tạo phiếu xét nghiệm thủ công trên LIS. |
| `PUT` | `/:id` | Cập nhật thông tin phiếu. |
| `POST` | `/cancel-test-list`| Lệnh huỷ bỏ hàng loạt các chỉ định. |

## 2. Đồng bộ Hệ thống HIS
**Path API Của LIS:** `/api/test-requests` và `/api/his`
 
- `POST /api/test-requests/his`: Nhận tín hiệu khởi tạo chỉ định xét nghiệm từ phần mềm HIS của bệnh viện bắn sang.
- `GET /api/his/:hisCode`: Truy xuất trực tiếp ngược vào buồng HIS để tìm thông tin hành chính của bệnh nhân qua mã HIS CODE.

## 3. Bệnh nhân (Patients)
**Path:** `/api/patients`

Khi bệnh nhân tái khám, thông tin sẽ được lưu giữ.
- `GET /`: Danh sách toàn bộ bệnh nhân từng thực hiện lấy máu/mẫu.
- `GET /code/:patient_code`: Lấy hồ sơ y tế bệnh nhân qua mã y tế (PID).

## 4. Quản lý Kết quả Phân tích (Test Results)
**Path:** `/api/test-results`

Kết quả do con người gõ bằng tay hoặc tự động đổ từ thiết bị.
- `GET /`: Liệt kê tất cả Result Logs.
- `POST /`: Tạo dòng kết quả thủ công.
- `PUT /:id/update-lab-indicators`: Nhập hàng loạt chỉ số sinh hoá, máu vào hệ thống và kích hoạt quy trình cảnh báo Cờ (Flag) nếu ngoài giá trị bình thường.
