# BÁO CÁO KIỂM THỬ HỆ THỐNG

```md
*Dự án:* Kiểm tra toàn diện hệ thống FE, BE, CONSOLE APP
*Ngày thực hiện:* [27/12/2024] - [Ngày hoàn thành]
*Người thực hiện:* PM. Ngo Tam
```

## 1. Mục tiêu kiểm thử

Kiểm tra toàn diện hệ thống bao gồm:

**1. Chức năng của các module:**

- Quản lý tài khoản người dùng.
- Quản lý vai trò, phân quyền.
- Quản lý key workstation.
- Quản lý workstation.
- Quản lý thiết bị xét nghiệm.

**2. Đánh giá tính ổn định, hiệu năng, và bảo mật của hệ thống.**

**3. Đảm bảo các luồng nghiệp vụ hoạt động đúng yêu cầu.**

## 2. Phạm vi kiểm thử

- Hệ thống kiểm thử: Frontend (FE), Backend (BE), Console App.
- Các module được kiểm thử:

  **1. Quản trị hệ thống/người dùng:**

  - Trang quản lý
  - Quản lý tài khoản: Thêm/sửa/xóa tài khoản, chức năng đăng nhập, khôi phục mật khẩu.
  - Quản lý vai trò, phân quyền: Tạo mới vai trò, phân quyền, 2.kiểm tra quyền truy cập.

  **2. Quản lý key workstation:**

  - Trang quản lý
  - Tạo/xóa/gia hạn key.

  **3. Quản lý workstation:**

  - Trang quản lý
  - Tạo mới, chỉnh sửa thông tin workstation.
  - Kiểm tra trạng thái hoạt động.

  **4. Quản lý thiết bị xét nghiệm:**

  - Trang quản lý
  - Thêm mới/cập nhật thông tin thiết bị.
  - Khóa thiết bị.
  - Theo dõi trạng thái thiết bị.

## 3. Phương pháp kiểm thử

- Kiểm thử chức năng (Functional Testing):
  - Xác minh các tính năng hoạt động đúng như yêu cầu.
- Kiểm thử phi chức năng (Non-Functional Testing):
  - Hiệu năng (Performance): Đánh giá tốc độ phản hồi và khả năng chịu tải.
  - Bảo mật (Security): Kiểm tra phân quyền và bảo vệ dữ liệu.
- Kiểm thử hồi quy (Regression Testing):
  - Đảm bảo các tính năng cũ không bị ảnh hưởng sau khi chỉnh sửa/sửa lỗi.
