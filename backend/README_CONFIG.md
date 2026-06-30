# Hướng dẫn cấu hình hệ thống LIS

## Thứ tự ưu tiên cấu hình

Hệ thống LIS sử dụng thứ tự ưu tiên sau để đọc cấu hình:

1. **Cơ sở dữ liệu (MongoDB)**: Ưu tiên cao nhất
2. **Biến môi trường (.env)**: Ưu tiên thứ hai
3. **Giá trị mặc định**: Ưu tiên thấp nhất

## Cấu hình qua biến môi trường

Thêm các biến môi trường sau vào file `.env` trong thư mục `backend`:

```.env
# System Configuration
FONT_SIZE=14
CATEGORY_PREFIX=CAT
KEY_EXPIRATION=30
HIS_ENDPOINT=http://localhost:8080/his/api
REPORT_TEMPLATE=/uploads/templates/default_template.docx
```

## Cấu hình qua giao diện người dùng

Truy cập trang cấu hình hệ thống tại đường dẫn `/system-config` để cấu hình các thông số sau:

1. **Cỡ chữ mặc định (Font Size)**: Cỡ chữ mặc định cho toàn bộ hệ thống (đơn vị: px)
2. **Tiền tố mã danh mục (Category Prefix)**: Tiền tố được sử dụng cho mã danh mục
3. **Hạn sử dụng khóa (Key Expiration)**: Thời gian hết hạn của khóa truy cập (đơn vị: ngày)
4. **Đường dẫn kết nối HIS (HIS Endpoint)**: URL để kết nối với hệ thống HIS
5. **Mẫu phiếu kết quả (Report Template)**: File mẫu để tạo phiếu kết quả xét nghiệm

## Bảo mật & vận hành (production)

Khi `NODE_ENV=prod`/`production`, server **fail-fast khi boot** nếu cấu hình bảo mật yếu:

- `JWT`, `JWT_REFRESH`, `HIS_HMAC_SECRET` phải có **độ dài ≥ 32 ký tự ngẫu nhiên** và **không chứa placeholder `change-me`**.
- `JWT` phải **khác** `JWT_REFRESH`.
- Sinh secret mạnh: `openssl rand -base64 48`.

Trong dev/test các ràng buộc này không áp dụng (để tiện phát triển).

### Mongo index (`MONGO_AUTO_INDEX`)

- Mặc định: **bật ở dev, tắt ở prod**. Có thể ghi đè bằng biến `MONGO_AUTO_INDEX=true|false`.
- Ở prod nên để **tắt** và tạo index qua migrations / script `npm run system-management:ensure-indexes` để tránh chi phí dựng index lúc khởi động. Khi tắt ở prod, server ghi một cảnh báo nhắc đảm bảo index đã được tạo.

## Lưu ý

- Cấu hình trong cơ sở dữ liệu sẽ ghi đè lên cấu hình từ biến môi trường
- Khi người dùng truy cập hệ thống, cấu hình sẽ được lưu vào localStorage của trình duyệt
- Cỡ chữ có thể được áp dụng ngay lập tức bằng cách nhấn nút "Áp dụng" mà không cần lưu cấu hình
- Để thay đổi cấu hình, nên sử dụng giao diện người dùng thay vì sửa trực tiếp biến môi trường
