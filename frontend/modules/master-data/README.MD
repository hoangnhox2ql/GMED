# Master Data Module

## Overview

"Master Data" là các dữ liệu nền tảng, dùng làm cơ sở cho các nghiệp vụ khác.

## Các Module

### Test Indicators

- Quản lý các chỉ số xét nghiệm
- Định nghĩa các thông số và giá trị tham chiếu
- Cấu hình các đơn vị đo lường

### Sample Type

- Quản lý các loại mẫu bệnh phẩm
- Phân loại và mô tả các loại mẫu
- Cấu hình quy trình xử lý mẫu

### Test Service Management

- Quản lý các dịch vụ xét nghiệm
- Cấu hình quy trình xét nghiệm
- Thiết lập các gói xét nghiệm

### Test Catalogue

- Danh mục các xét nghiệm
- Phân loại và nhóm các xét nghiệm
- Cấu hình thông tin chi tiết của xét nghiệm

## Cấu trúc và Tổ chức

### Custom Hooks

- `useTestCatalogue`: Xử lý logic API và state liên quan đến dữ liệu
- `useTestCatalogueForm`: Xử lý logic form và validation

### Components

- `TestCatalogueTable`: Component hiển thị bảng dữ liệu
- `TestCatalogueForm`: Component xử lý form thêm/sửa

## Các nguyên tắc và tối ưu

### State Management

- Gộp các state liên quan đến filter thành một object duy nhất
- Sử dụng custom hooks để quản lý state và logic

### Performance Optimization

- Sử dụng useCallback cho các hàm xử lý sự kiện
- Tách các component con để tránh re-render không cần thiết

### Code Structure

- Tách biệt rõ ràng giữa logic và UI
- Dễ dàng bảo trì và mở rộng
- Giảm duplicate code

### Error Handling

- Xử lý lỗi tập trung trong custom hooks
- Hiển thị thông báo lỗi nhất quán

### Type Safety

- Sử dụng TypeScript interfaces cho tất cả các props và state
- Giảm khả năng xảy ra lỗi runtime

### Clean Code

- Code ngắn gọn và dễ đọc hơn
- Mỗi component và hook có một trách nhiệm rõ ràng
- Dễ dàng test và debug
