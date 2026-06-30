# Authentication (Xác thực) API

**Tên Base Path:** `/api/auth`

| Phương thức | Endpoint | Auth | Mục đích |
| :--- | :--- | :--- | :--- |
| `POST` | `/login` | ❌ | Đăng nhập hệ thống bằng `username` và `password`. Phản hồi chứa token sử dụng. |
| `GET` | `/me` | ✅ | Truy xuất bản thân người dùng từ session đang hoạt động cùng với Mảng Quyền hạn. |
| `POST` | `/refresh-token` | ❌ | Làm mới token hết hạn. Payload truyền lên chuỗi `refreshToken`. |
| `POST` | `/logout` | ✅ | Hủy bỏ session hiện tại. |
| `POST` | `/check-password` | ✅ | Gửi thử `password` để hệ thống kiểm chứng ngầm trước khi làm các hành động nhạy cảm. |
| `PUT` | `/change-password` | ✅ | Cung cấp mật khẩu cũ và mới để đổi mật khẩu. |
| `PUT` | `/update-profile` | ✅ | Chỉnh sửa thông tin cá nhân. |
| `PUT` | `/change-avatar` | ✅ | Upload hình đại diện qua form `multipart/form-data`. Field chứa file là `avatar`. |
