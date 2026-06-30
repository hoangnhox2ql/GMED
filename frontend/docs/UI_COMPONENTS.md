# Hệ thống UI Components & Form

Giao diện (UI System) tại dự án tập trung vào quản lý RBAC (Phân quyền) và kiểm duyệt chuỗi chuẩn. Dưới đây là phân tích về cách triển khai tại nhóm `layout/components` và `layout/forms`.

## 1. Cơ chế Quản lý quyền nút bấm (RBAC Buttons) 
Dự án áp dụng Pattern bọc lớp giao diện kiểm tra quyền nội suy của Frontend.

*Cấu trúc tại `GenericButton.tsx`:*
- Mọi thao tác tương tác API (Thêm, Xóa, Lưu) liên kết vào Component chung là `GenericButton`.
- Lớp component này tích hợp `useUserContext()` để trích dữ liệu `user.permissions`.
- GenericButton chấp nhận prop chuỗi ví dụ `permissions={['CREATE_USER']}`. Khi giá trị prop không thoả mãn với dữ liệu User từ Context API, Element Node sẽ return giá trị `null`, hệ thống ngừng cấu tạo UI element mà không cần cấu trúc rẽ nhánh rườm rà.

## 2. Tiêu chuẩn thành phần Component Abstraction
Hệ thống chia tách UI cơ sở ra thành các tệp tin nút chuẩn chung:
- **`SaveButton.tsx`**, **`DeleteButton.tsx`**, **`CancelButton.tsx`**: Các lớp Wrapper đóng gói UI định sẵn.
- **`SearchFilter.tsx`**: Khối giao diện cung cấp logic truy vấn cho Table.
- **`ConfirmDialogComponent.tsx`**: Khung thao tác yêu cầu thông báo trạng thái trước khi tương tác.

## 3. Kiến trúc Form & Validation 
Cấu trúc Form nội bộ, đặc biệt là phần Test Request và Nhận diện Barcode sử dụng kiến trúc State chia tách. Ưu tiên trong thư mục `layout/forms`:
- Dự án áp dụng `React Final Form` giúp kiểm soát giá trị Data Payload không bị phát sinh cơ chế re-render hệ thống đối với danh mục có hàng trăm inputs.
- Phối hợp với module `zod`: Cấu trúc Form Frontend tích hợp cú pháp logic giống hệt quy trình mô định `zod` Backend, đảm bảo Validation Schema nhất quán. Form tiến hành cảnh báo chặn Submit trước khi truyền bất cứ dữ liệu nào ra mạng. 

Những nguyên tắc này mang lại một kho tham chiếu độc lập, đảm bảo hiệu suất Maintain của Frontend.
