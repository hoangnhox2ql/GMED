# Backlog — các mục để quay lại sau

Danh sách việc đã phát hiện nhưng cố ý hoãn (không chặn chức năng hiện tại).
Mỗi mục ghi rõ vị trí, hiện trạng, lý do hoãn và hướng xử lý đề xuất.

---

## UX-1 · Không sửa được Ngày sinh (dob) ở chế độ Edit user

- **Vị trí:** [UserDialog.tsx:141](frontend/modules/users/components/UserDialog.tsx#L141) — ô Calendar `dob` bọc trong `{!isEditing && ( ... )}`.
- **Hiện trạng:** Ô Ngày sinh chỉ render khi **tạo mới** user; khi **sửa** user thì ẩn hoàn toàn → không thể đổi dob lúc edit. Giá trị dob cũ vẫn nằm trong form state và được gửi kèm khi lưu (giờ đã được backend chấp nhận sau khi sửa lỗi validate ISO datetime).
- **Lý do hoãn:** Đây là quyết định UX/thiết kế, tách biệt với lỗi validate `"Ngay sinh khong hop le"` đã fix. Không chặn luồng update.
- **Hướng xử lý:** Quyết định có ý đồ — hoặc (a) cho render ô dob cả khi edit để sửa được, hoặc (b) giữ create-only một cách rõ ràng. Nếu chọn (a): đảm bảo gửi đúng `YYYY-MM-DD` qua `formatDateWithoutTimezone` như luồng create (backend cũng đã nhận ISO datetime nên an toàn cả hai chiều).
- **Độ lớn:** nhỏ.

---

## SEED-1 · Seed test catalogue ra 0 mục ("no valid test lists")

- **Vị trí:** [setup.ts](backend/src/scripts/setup.ts) — bước seed Test Catalogue.
- **Hiện trạng:** Khi seed DB dev, log báo `❌ No valid test lists found for test catalogue ...` cho hàng loạt danh mục → `✅ 0 new test catalogues added`. Các `testlists` nền (9 mục) vẫn được tạo, nhưng lớp nhóm danh mục cha rỗng.
- **Lý do hoãn:** Chỉ ảnh hưởng dữ liệu mẫu dev; không phải lỗi app runtime.
- **Hướng xử lý:** Kiểm tra thứ tự seed / mapping mã test list trong CSV danh mục so với test list thực tế được tạo; sửa nguồn dữ liệu hoặc thứ tự bước seed.
- **Độ lớn:** nhỏ–vừa.

## SEED-2 · Lỗi tạo test-result mẫu khi seed

- **Vị trí:** [setup.ts:1184](backend/src/scripts/setup.ts#L1184) — `createTestResult`.
- **Hiện trạng:** Khi seed test request mẫu: `❌ Lỗi khi tạo test request: TypeError: testList.populate is not a function`. Một test request mẫu bị thiếu kết quả; các mục khác vẫn tạo được, script vẫn hoàn tất.
- **Lý do hoãn:** Bug trong script seed (không phải code app). Chỉ ảnh hưởng dữ liệu mẫu.
- **Hướng xử lý:** Tại line 1184, `testList` là plain object (đã `.lean()` hoặc tương tự) nên không có `.populate`. Dùng query populate đúng cách trên model, hoặc `Model.populate(doc, ...)`.
- **Độ lớn:** nhỏ.

---

## Tham chiếu — mục đã được theo dõi ở nơi khác

- **H25 · Race TOCTOU trong `updateTestRequest`** (read ngoài transaction → có thể trùng test-list entry, đồng thời gây flaky CI test `test-request-update-concurrency`). Đã ghi đầy đủ tại [AUDIT-backend-2026-06-07.md](backend/docs/AUDIT-backend-2026-06-07.md) mục **H25** (kèm cách sửa). Module TestRequest đang để sau.
