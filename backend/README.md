# LIS Backend API Server 🩺

Hệ thống cung cấp toàn bộ API, thao tác nghiệp vụ, quản lý bệnh nhân, cấu hình máy xét nghiệm và giao tiếp với hệ thống phần mềm HIS qua kiến trúc Node.js & TypeScript.

## 🌟 Yêu cầu hệ thống (Prerequisites)
- **Node.js**: Phiên bản 18.x hoặc 20.x trở lên.
- **MongoDB**: Hệ quản trị cơ sở dữ liệu (Có thể dùng Atlas MongoDB hoặc Local).

## 🚀 Hướng dẫn Cài đặt (Getting Started)

**1. Clone dự án và Cài đặt thư viện:**
```bash
git clone <your-repo-url>
cd backend
npm install
```

**2. Thiết lập Biến Môi Trường (.env):**
Dự án sử dụng cơ chế bảo mật tham số động. Đầu tiên hãy copy tệp mẫu:
```bash
cp .env.example .env
```
Tiếp theo, hãy mở file `.env` lên và điền các thông tin quan trọng:
- `MONGO_DB_URI`: Chuỗi kết nối đến cơ sở dữ liệu MongoDB.
- `JWT` và `JWT_REFRESH`: Chìa khoá bảo mật để tạo Token (Hãy gõ một chuỗi bất kì để tăng độ bảo mật, ví dụ: `my-super-secret-key-2026`).
- `PORT`: Mặc định là 8080.
- `HIS_ENDPOINT`: Hệ thống HIS liên kết hiện tại nếu có.

**3. Đổ dữ liệu mẫu khởi tạo (Database Seeding):**
Sau khi kết nối Database thành công, bạn cần khởi tạo các dữ liệu rễ bằng lệnh Seed:
```bash
npm run seed
```

**4. Khởi động Máy chủ ảo:**
Để làm việc trong môi trường phát triển (có tính năng Hot-reload tự khởi động lại khi đổi code):
```bash
npm run dev
```
Trình duyệt sẽ thông báo server chạy tại: `http://localhost:8080/api/` hoặc `http://localhost:8080/api/health`

## 🛠️ Các tập lệnh (Scripts) khác

- **`npm run build`**: Biên dịch toàn bộ code TypeScript sang thư mục `dist/` thành mã JavaScript chuẩn bị phát hành.
- **`npm start`**: Chạy server Producton thực sự (Chỉ chạy được sau khi gõ lệnh _build_ thành công).
- **`npm run lint`**: Quét toàn bộ code để tìm các lỗi văn phạm (ESLint).
- **`npm test`**: Kích hoạt bộ kiểm thử (Unit test) bằng thư viện Jest. Máy tính sẽ đánh giá độ che phủ Code (Coverage) tự động.

## 📚 Tài liệu tham khảo (Documentation)

Hệ thống đã được ghi chép và phân tích thiết kế cực kỳ kỹ lưỡng ở các tài liệu sau nằm trong mục **`docs/`**:
- 📐 **Kiến trúc Tổng quan**: Đọc [ARCHITECTURE.md](./docs/ARCHITECTURE.md) để hiểu cấu trúc MVC, luồng chạy thư mục và cách Database tương tác.
- 🗄️ **Sơ đồ Cơ sở Dữ liệu (ERD)**: Tra cứu kiến trúc Collections NoSQL, quan hệ tham chiếu Mongoose tại [DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md).
- 🔗 **Đặc tả API**: Mở [API.md](./docs/API.md) để tra cứu tham số tất cả RESTful Endpoints (Xác thực, Tạo phiếu bệnh, Cấu hình máy xét nghiệm,...).
