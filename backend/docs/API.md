# Mục Lục API Hệ thống LIS

Thư mục `api` chứa đặc tả chi tiết cho toàn bộ các API của Backend LIS. Để tránh việc dồn mọi thứ vào một file quá dài, tài liệu đã được phân loại theo từng Module nghiệp vụ:

## Cấu trúc Response và Convention
Tất cả các requests (trừ API File Download) đều phản hồi về chung dạng JSON định hướng:
```json
// Phản hồi thành công
{
  "status": "success",
  "data": { ... },
  "message": "Nội dung thông báo (Tùy chọn)"
}

// Phản hồi lỗi
{
  "status": "error",
  "message": "Lý do xảy ra lỗi"
}
```

## Utility Endpoints (API Công cụ Nhỏ)
Nằm ở ngay router gốc `/api`:
- `GET /api/` : Trả về chuỗi Ping cơ bản kèm theo logs Enum mức độ ưu tiên. Cần JWT Token.
- `GET /api/health` : Trả độ trễ Server và trạng thái Ping `{"status": "ok"}`. API này là ngoại lệ **Public**, không cần Token, chuyên dùng cho CI/CD hoặc Docker Load Balancer check health.

## Danh sách Phân hệ API Chức Năng

1. **[Tài khoản & Xác Thực (Auth API)](./api/auth.md)**: Login, Logout, Đổi mật khẩu, Cập nhật Avatar.
2. **[Hồ sơ Xét Nghiệm &HIS (Test Requests & Results)](./api/test-request.md)**: Bao gồm Khởi tạo Phiếu cầu, Cập nhật Kết Quả (Test Results), Đồng bộ HIS Server và quản lý dữ liệu Bệnh Nhân (Patients).
3. **[Quản lý Hệ Thống (System Management API)](./api/system-management.md)**: Hệ thống Lưu log tập trung (Access History), Phân quyền Role-based, Cấu hình giao diện và Tài khoản Nhân viên.
4. **[Quản lý Danh mục Xét nghiệm (Category Management)](./api/category-management.md)**: Khai báo Danh mục cha, Các bài Test và cấu hình tham chiếu biên độ (Chỉ số bình thường) của Test Index.
5. **[Quản lý Bệnh phẩm (Sample Management)](./api/sample-management.md)**: Đặt màu nắp ống nghiệm, phân loại chất hoá học dung môi và Quét nhận mẫu dựa trên Barcode.
6. **[Kết nối Thiết bị & Trạm điều khiển (Devices Integration)](./api/devices.md)**: Thiết lập IP Port máy chạy tự động, tạo API Key cho trạm Middleware và Receive Result.
7. **[Trình xuất Tệp (File Download System)](./api/file-download.md)**: Quản lý Template Word/PDF và xuất in báo cáo trả kết quả cho người bệnh.

---
*Lưu ý: Bất kỳ Request nào (với CRUD) cần gắn Header bảo mật chuẩn:*
`Authorization: Bearer <your_access_token>`
