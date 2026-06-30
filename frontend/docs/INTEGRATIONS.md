# Tích hợp Thiết bị Ngoại vi LIS (Integrations) 

Tài liệu dưới đây mô tả cách Front-end quản lý khả năng giao tiếp với các thiết bị ngoại vi tại phòng Lab (Ví dụ: Máy in nhiệt, Đầu quét mã vạch). Mã nguồn tích hợp đặt tại thư mục `modules/printer`.

## 1. Trình tạo Mã vạch (`JsBarcode`)
Frontend phụ trách khởi tạo mã vạch nội suy thông qua trình duyệt.
- Phương pháp: Sử dụng `jsbarcode` hiển thị dưới định dạng SVG.
- Module cho phép tạo và vẽ biểu đồ mã vạch bằng đồ họa Vector theo nhiều mã định dạng thuộc quy chuẩn y tế, như `CODE128`, `EAN13` hay `PHARMACODE`.
- Tính năng Export hỗ trợ serialize thành blob SVG phục vụ cho việc lưu trữ.

## 2. In ấn Máy nhiệt (`react-to-print`)
In nhãn yêu cầu cài đặt khung viền giấy chuyên biệt. Dự án triển khai việc chèn tham số `@page` CSS động.

Tại tệp `HighResBarcodeGenerator.tsx`, dự án áp dụng `useReactToPrint`, với thuộc tính in nội bộ cho trình duyệt:
```css
@page {
  /* Kích thước trang in */
  size: ${selectedPrinter.labelWidth}mm ${selectedPrinter.labelHeight}mm;
  margin: 0mm;
}
@media print {
  /* Khóa thiết lập chế độ tương phản mặc định của máy in */
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
```
**Quy trình In Nhãn Liên Tục:**
- Xác định biến `labelWidth * maxLabelsPerRow` tuân thủ kích thước tổng từ danh mục `printer.config.ts`.
- Mở quy trình delay trong hàm `onBeforePrint` nhằm bù đắp thời lượng render DOM trước khi tải lên Web Dialog Print.

## 3. Lộ trình triển khai tĩnh QZ-Tray
Bộ module `qz-tray` đã tồn tại trong danh mục phụ thuộc `package.json`. Phương án hiện hành cho ứng dụng in qua phương thức Web Dialog. Kiến trúc QZ Tray được định hướng để triển khai quy trình Bypass System Print Dialog, liên kết cổng Local 8182 socket TCP nếu thiết bị phần cứng bổ trợ.

## 4. Tích hợp Quản lý Trạng thái 
- Dữ liệu Request gửi về API luôn được đối chiếu với định dạng Object Schema thư viện `zod` để bảo mật cấu hình, tránh thiếu biên môi trường khi xuất ra Production.
