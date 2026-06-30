<h1>Kiến trúc của trang add-device</h1>

## 1. Entry Page (Next.js App Router)
- File: `app/(main)/device_managements/add-device/page.tsx`
- Vai trò: Khung trình bày. Render breadcrumb, Toast vùng cha, thẻ card và nhúng component chính `AddDevicePipeline`.
- Không chứa logic nghiệp vụ hay state form.

## 2. Component điều phối chính
- File: `components/device/AddDevicePipeline.tsx`
- Chịu trách nhiệm: 
  * Quản lý tiến trình 3 bước (Steps PrimeReact).
  * Quản lý toàn bộ state form đa bước.
  * Fetch dữ liệu chọn (workstations, sample types).
  * Gọi validate và submit API.
  * Ghép dữ liệu tạm + lựa chọn thành cấu trúc cuối trước khi gửi.

## 3. Các bước (Step Components)
- Folder: `components/device/PipelineForm/`
  * DeviceInfoForm.tsx (Bước 1): Nhập mã, tên, hãng, chọn mẫu xét nghiệm, máy trạm, loại kết nối.
  * ConnectionParametersForm.tsx (Bước 2): Nhập thông số kỹ thuật theo protocol (TCP Client/Server hoặc Serial).
  * ConfirmDeviceForm.tsx (Bước 3): Hiển thị lại toàn bộ thông tin tổng hợp trước khi tạo.
- Các form con thuần UI + gọi callback từ cha, không giữ state nghiệp vụ.

## 4. State & Data Model
- Định nghĩa trong `interfaces/device-form.interfaces.ts`:
  * `DevicePipelineFormState`: Trạng thái cốt lõi (device_code, device_name, supplier, device_protocol*, sample_type*, workstation*, technical_link draft…).
  * `TechnicalLinkDraft`: Thông số kết nối (tcp_client / tcp_server / serial) ở dạng “draft” (optional fields).
  * `SelectOption` generic cho Dropdown.
  * Props interfaces cho từng bước để tách bạch hợp đồng.
- Trong `AddDevicePipeline`:
  * formData (core fields, chưa gồm selections suy diễn).
  * connectionType (protocol hiện tại – tách riêng để điều khiển bước 2).
  * technicalLink (các thông số kết nối tạm).
  * selectedWorkstation, selectedSampleType (id được chọn).
  * workstations[], sampleTypes[] (options đã map {label,value}).
  * validationErrors (Record<string,string>).
  * submittedStep1/2 (cờ hiển thị lỗi).
  * creating (trạng thái submit).
  * completed[] (đánh dấu bước đã hợp lệ để cho phép quay lại/nhảy).

## 5. Luồng xử lý
- Mount: useEffect song song fetch Workstations + SampleTypes → chuẩn hóa về options.
- Chuyển bước: `handleNext` chạy validate cho bước hiện tại; nếu pass → đánh dấu completed và tăng activeIndex.
- Hợp nhất dữ liệu: `mergeFormAndSelections()` tạo object dùng cho validate + preview (thêm device_protocol_name, sample_type_code, sample_type_name, connection_type phục vụ hàm validate, technical_link).
- Validate: `validateDeviceForm(...)` (zod) trả về `{errors}` -> map lại key dạng dot (vd: technical_link.tcp_client.ip_address).
- Submit: dựng payload tối giản (loại bỏ field chỉ phục vụ UI), gọi `CreateDevice`, báo Toast và điều hướng.

6. Validation
- Dựa trên schema zod (file validation hiện hành) yêu cầu: device_code, device_name, device_protocol, sample_type, workstation (đã set required), technical_link.* theo protocol.
- Field `connection_type` giữ lại tạm thời để tương thích util validate (có thể gom về device_protocol sau).

7. API & Hằng số
- API: `ListWorkstations`, `ListSampleTypes`, `CreateDevice`.
- Constants: `CONNECTION_TYPE_OPTIONS`, `DEVICE_FORM_LABELS`, `DEVICE_FORM_PLACEHOLDERS`, `TOAST_MESSAGES`, `API_ENDPOINTS`.
- Enum: `DeviceProtocol`, `DeviceType`, `DeviceStatus`.

8. Hiển thị & UX
- UI: PrimeReact (Steps, Dropdown, InputText), Toast; nút điều hướng ở footer (Quay lại / Tiếp tục / Xác nhận).
- Bước 3 chỉ đọc; thông số kết nối điều kiện theo protocol.
- Loading options: disable dropdown + placeholder “Đang tải…”.

9. Xử lý lỗi & Thông báo
- Fetch lỗi: Toast lỗi chung.
- Validate lỗi: inline dưới Input / kỹ thuật (dựa vào submittedStepX).
- Submit lỗi: Toast (message backend hoặc mặc định).

10. Phân tách concern
- UI thuần trong step components.
- Nghiệp vụ (state + validate + merge + submit) tập trung một nơi (`AddDevicePipeline`).
- Kiểu dữ liệu dùng chung chuyển ra `interfaces/`.
- Entity & dữ liệu domain dài hạn vẫn ở device.types.ts.

11. Điểm có thể tối ưu tiếp
- Loại bỏ trường tạm `connection_type` (dùng lại `device_protocol` thống nhất).
- Chuẩn hoá type cho kết quả `mergeFormAndSelections()` thay vì ép `as any`.
- Thêm loading overlay khi submit.
- Bổ sung guard rời trang nếu có thay đổi chưa lưu.
- Viết custom hook (useAddDevicePipeline) để giảm kích thước component chính.

12. Tóm tắt nhanh
- Pattern: Container (stateful) + Presentational (3 steps).
- State hợp nhất, validation tập trung, payload tối giản.
- Tách interface riêng giúp tránh “any” và cô lập form state khỏi UI.