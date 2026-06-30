# Rà Soát System Management

## Summary
- Có vấn đề cần sửa. Auth/RBAC đã được gắn trên phần lớn route quản trị, nhưng boundary giữa admin thường và super-admin chưa đủ chặt.
- Rủi ro chính: leo thang quyền qua gán role `grant_all`, import CSV có thể update dữ liệu với permission tạo mới, guard "last admin" chưa đúng, session không bị revoke khi khóa user, audit log có thể ghi PHI/định danh nhạy cảm, report template metadata có thể dẫn tới thao tác file không an toàn.
- Hiệu năng: list/search trong module có thể trả toàn bộ dữ liệu nếu không truyền `page`/`limit`; index cho các query shape chính chưa migration-backed.
- Đã đọc toàn bộ source trong `backend/src/modules/system-management` và các file nền liên quan: middleware auth/permission/access log, `BaseRepository`, `FindQuerySchema`, file-download route, export/report flow, env config.
- GitNexus: `gitnexus context SystemConfigService` và `AccessHistoryService` trả context hợp lệ; `gitnexus query` vẫn báo `FTS indexes missing` sau khi chạy lại, nên audit dùng source code trực tiếp và kết quả agent làm nguồn chính.
- Chưa implement code runtime trong lượt này. File này là audit artifact và kế hoạch implement.

## Đầu Mục Kiểm Tra
- [x] Route/RBAC/API exposure: agent `Wegener`.
- [x] User management integrity: agent `Kepler`.
- [x] Role/permission integrity: agent `Darwin`.
- [x] System config/report templates: agent `Pascal`.
- [x] Access history/audit trail: agent `Rawls`.
- [x] Validation/error handling/performance/indexes: agent `Dewey`.

## Source Coverage
- Controllers: `access-history.controller.ts`, `permission.controller.ts`, `role.controller.ts`, `system-config.controller.ts`, `user.controller.ts`.
- Routes: `access-history.route.ts`, `permission.route.ts`, `role.route.ts`, `system-config.route.ts`, `user.route.ts`.
- Services: `access-history.service.ts`, `permission.service.ts`, `role.service.ts`, `system-config.service.ts`, `user.service.ts`.
- Repositories: `access-history.repository.ts`, `permission.repository.ts`, `role.repository.ts`, `user.repository.ts`.
- Models/interfaces: `access-history.model.ts`, `permission.model.ts`, `role.model.ts`, `system-config.model.ts`, `user.model.ts`, và các interface tương ứng.
- Validations/utils: `auth.validation.ts`, `permission.validation.ts`, `role.validation.ts`, `system-config.validation.ts`, `user.validation.ts`, `access-history-redaction.util.ts`, `csv-export.util.ts`, `date-parse.util.ts`, `system-management-indexes.util.ts`, `text-search.util.ts`.
- File ngoài module nhưng ảnh hưởng trực tiếp: `access_log.middleware.ts`, `permission.middleware.ts`, `auth.middleware.ts`, `find-query.validation.ts`, `base.repository.ts`, `upload.middleware.ts`, `error-handler.middleware.ts`, `file-download.route.ts`, `file-download.controller.ts`, `env.validation.ts`.

## Key Findings

### Critical
1. User có quyền `ADD_USER` hoặc `EDIT_USER` có thể gán role bất kỳ, kể cả role `grant_all`.
   - Evidence: `user.route.ts:62`, `user.route.ts:82`, `user.service.ts:135`, `user.service.ts:210`, `permission.middleware.ts:31`.
   - Impact: admin thường có thể tự hoặc gián tiếp tạo super-admin nếu biết role ID.
   - Cần sửa: thêm quyền/guard riêng cho gán role nhạy cảm, chỉ actor `grant_all` hoặc permission chuyên biệt mới gán được role `grant_all`; chặn self-escalation.

2. CSV import cho user/role/permission dùng quyền tạo mới nhưng có thể update record hiện có.
   - Evidence: `user.route.ts:31`, `role.route.ts:31`, `permission.route.ts:31`, `user.service.ts:407`, `role.service.ts:350`, `permission.service.ts:284`.
   - Impact: người có quyền import/create có thể sửa status, roles, permissions hoặc `grant_all` qua CSV.
   - Cần sửa: tách create-only import và update import, hoặc yêu cầu đủ `ADD` + `EDIT` + `CHANGE_STATUS`; validate per-row theo thao tác thực tế.

3. `backend/.env.example` đang được Git theo dõi và chứa `MONGO_DB_URI` dạng URI thật, không phải placeholder.
   - Verification an toàn: file tracked, `MONGO_DB_URI` có scheme MongoDB và dấu `@`; giá trị không được in ra báo cáo.
   - Impact: nguy cơ lộ credential qua git history hoặc clone repo.
   - Cần sửa ngay: rotate credential, thay `.env.example` bằng placeholder, audit git history và thêm secret scanning.

### High
4. `grant_all` role status có thể bị bật/tắt bởi user không phải `grant_all`.
   - Evidence: `role.service.ts:226`, `role.service.ts:351`, `role.service.ts:358`.
   - Cần sửa: chỉ actor `grant_all` được đổi status/import/update role `grant_all`.

5. Guard "last admin" đếm active role `grant_all`, không đếm active user đang giữ role đó.
   - Evidence: `role.repository.ts:32`, `role.service.ts:125`, `user.service.ts:244`, `user.service.ts:261`.
   - Impact: có thể khóa hoặc gỡ role của user admin cuối cùng trong khi role vẫn active.
   - Cần sửa: guard theo active users có active `grant_all` role; áp dụng cho đổi status user, đổi roles user, đổi status role, import.

6. Khóa user không revoke session/token.
   - Evidence: `user.service.ts:249`, `user.service.ts:271`, `user.repository.ts:101`.
   - Impact: token cũ có thể tiếp tục hợp lệ nếu user được bật lại trước khi token hết hạn.
   - Cần sửa: khi chuyển user sang inactive hoặc đổi role nhạy cảm, clear refresh token và tăng `token_version`.

7. `reportTemplates[].filename` có thể được ghi trực tiếp qua system config và sau đó dùng để `unlink`.
   - Evidence: `system-config.validation.ts:3`, `system-config.validation.ts:23`, `system-config.controller.ts:145`, `system-config.service.ts:716`.
   - Impact: metadata template không qua normalization của upload path, có rủi ro thao tác file ngoài vùng mong muốn nếu path resolve không được kiểm soát chặt.
   - Cần sửa: không cho update `reportTemplates` qua `/config/system`, filename phải basename-only, validate realpath/path containment trước khi đọc/xóa.

8. Upload report template cho phép `.doc`, `.pdf`, `.xlsx` trong khi export report render như DOCX.
   - Evidence: `system-config.route.ts:52`, `system-config.controller.ts:82`, `test-request.service.ts:773`.
   - Impact: template default có thể làm export lỗi runtime.
   - Cần sửa: chỉ cho `.docx` trong scope hiện tại hoặc thêm renderer riêng cho từng type.

9. List endpoints có thể trả toàn bộ dữ liệu nếu thiếu `page`/`limit`.
   - Evidence: `find-query.validation.ts:45`, `base.repository.ts:34`, `user.service.ts:170`, `role.service.ts:173`, `permission.service.ts:159`, `access-history.service.ts:45`.
   - Impact: hiệu năng kém, rủi ro bulk export dữ liệu user/role/audit history.
   - Cần sửa: default `page=1`, `limit=50`, cap skip/page; access history nên dùng cursor hoặc date range bắt buộc.

10. Access history có thể lưu path parameter và body nhạy cảm.
    - Evidence: `access-history-redaction.util.ts:32`, `access_log.middleware.ts:55`, `access-history-redaction.util.ts:109`.
    - Impact: HIS code, sample code, patient/order identifiers, device/config data có thể đi vào audit log.
    - Cần sửa: lưu route template thay vì raw URL, hash/omit identifier, body logging default-deny và chỉ lưu summary theo route.

### Medium
11. `function_name` trong access history dễ bị rỗng do middleware đọc trước khi permission middleware set metadata.
    - Evidence: `access_log.middleware.ts:58`, `permission.middleware.ts:27`.
    - Cần sửa: finalizer đọc metadata ở `res.finish`, hoặc chuẩn hóa order và route metadata.

12. Actor audit cho non-user flow yếu.
    - Evidence: access log fallback sang `req.body.username`; console key-auth route không dùng access history; HIS auth chạy sau access log ở một số route.
    - Cần sửa: thêm `actor_type`, `actor_id`, `actor_display`; populate sau user/key/HIS auth; không tin `body.username`.

13. Public config và file download đang lộ thông tin không cần thiết.
    - Evidence: `system-config.route.ts:103`, `system-config.service.ts:546`, `file-download.route.ts:17`.
    - Cần sửa: public DTO allowlist tối thiểu; không trả `hisEndpoint`/template metadata nếu frontend không thật sự cần; cân nhắc signed download hoặc auth.

14. Bulk status update có thể partial success rồi mới throw.
    - Evidence: `user.service.ts:271`.
    - Cần sửa: pre-validate tất cả IDs hoặc chạy transaction/per-row result rõ ràng.

15. Unique/conflict handling cho `user_code` chưa rõ ràng.
    - Evidence: unique index ở `user.model.ts:7`, create service chỉ pre-check username.
    - Cần sửa: pre-check `detail_user.user_code` và map `E11000` về 409.

16. Inactive roles/permissions vẫn có thể được tham chiếu.
    - Evidence: `findByIds` không filter status trong gán roles/permissions; auth chỉ lọc active khi populate.
    - Impact: re-activate role/permission có thể cấp quyền cho user đã được gán từ trước.
    - Cần sửa: chỉ cho assign active role/permission, và khi re-activate role nhạy cảm cần review affected users hoặc revoke sessions.

17. System config từ env chưa được validate đầy đủ.
    - Evidence: `system-config.service.ts` đọc `FONT_SIZE`, `CATEGORY_PREFIX`, `KEY_EXPIRATION`, `HIS_ENDPOINT`, `REPORT_TEMPLATE`; `env.validation.ts` chưa định nghĩa đầy đủ.
    - Cần sửa: đưa các env này vào schema với min/max/format.

18. Export CSV có rủi ro lỗi sau khi đã write response.
    - Evidence: controllers set header/write stream trực tiếp; `error-handler.middleware.ts` luôn trả JSON.
    - Cần sửa: preflight trước khi set header, handle stream error riêng khi `headersSent`.

19. CSV import dùng parse sync toàn file và lookup theo từng row.
    - Evidence: `upload.middleware.ts:24`, `user.service.ts:338`, `role.service.ts:294`, `permission.service.ts:256`.
    - Cần sửa: streaming parse, cap row count/error count, cache role/permission lookup.

20. Index cho query/sort chính chưa migration-backed.
    - Evidence: model có text/basic index và script `ensure-system-management-indexes`, nhưng chưa thấy migration system-management tương ứng.
    - Cần sửa: migration tạo/preflight index cho users, roles, permissions, access histories, system configs.

### Low
21. `password_reset_required` được set khi import nhưng flow login/auth chưa enforce rõ.
22. Self profile validation yếu hơn user validation chính, một số string chưa trim/max thống nhất.
23. Avatar upload tin MIME type và lưu base64 trong document user, nên cần magic-byte validation và cân nhắc object storage nếu ảnh lớn/nhiều.
24. Access-history retention hard-code 90 ngày; cleanup redaction là script thủ công.
25. Một số permission delete tồn tại trong enum nhưng không có route/service delete tương ứng, cần quyết định bỏ hoặc implement đúng guard.

## Kế Hoạch Implement

### Phase 0: Secret Hygiene Trước Khi Code
- Rotate credential tương ứng `MONGO_DB_URI` đang lộ trong `.env.example`.
- Thay toàn bộ secret trong `.env.example` bằng placeholder.
- Chạy secret scan trên working tree và git history.
- Không commit giá trị secret mới.

### Phase 1: RBAC Và Session Integrity
- Trước khi sửa: chạy GitNexus impact cho `UserService.createUser`, `UserService.updateUserById`, `UserService.importUsersFromCsv`, `UserService.changeUserStatus`, `RoleService.updateRole`, `RoleService.changeRoleStatus`, `RoleService.importRolesFromCsv`.
- Thêm helper kiểm tra actor có được gán role/permission nhạy cảm không.
- Chặn gán role `grant_all` nếu actor không `grant_all` hoặc không có permission chuyên biệt.
- Chặn self role escalation và self disable nếu làm mất admin cuối.
- Sửa guard last-admin theo active users giữ active `grant_all` role.
- Khi khóa user hoặc đổi role nhạy cảm: clear refresh token, tăng `token_version`.

### Phase 2: Import/Export Và Referential Integrity
- Tách import create-only/update-capable hoặc yêu cầu permission theo mutation thực tế.
- Pre-validate toàn bộ CSV trước khi ghi, cap số dòng và số lỗi trả về.
- Chỉ cho gán active roles/permissions.
- Map duplicate key `E11000` về 409 cho username/user_code/role/permission.
- Chuẩn hóa export CSV: preflight trước header, stream error handling khi response đã bắt đầu.

### Phase 3: System Config Và Report Template
- Trước khi sửa: chạy GitNexus impact cho `SystemConfigService.updateSystemConfig`, `uploadReportTemplate`, `deleteReportTemplate`, `setDefaultReportTemplate`, `getPublicSystemConfig`.
- Không cho client update trực tiếp `reportTemplates` qua config chung, hoặc giới hạn bằng schema rất chặt.
- Template filename phải basename-only, extension `.docx` trong scope hiện tại, ID/filename unique, tối đa một default.
- Validate realpath/path containment trước khi đọc/xóa file.
- Public config chỉ trả field thật sự public; bỏ `hisEndpoint` và template metadata nếu không cần.
- Đưa env system config vào `EnvSchema`.

### Phase 4: Access History Hardening
- Trước khi sửa: chạy GitNexus impact cho `accessHistoryMiddleware`, `sanitizeAccessHistoryRequestBody`, `sanitizeAccessHistoryApi`, `AccessHistoryService.findAccessHistories`.
- Lưu route template thay vì raw URL; hash hoặc omit path identifiers.
- Body logging default-deny; chỉ route allowlist mới ghi summary đã sanitize.
- Thêm `actor_type`, `actor_id`, `actor_display`; hỗ trợ user, key/workstation, HIS client.
- Finalize audit record ở `finish` để lấy đúng `function_name`, status code, actor metadata.
- Định nghĩa audit coverage matrix và test fail nếu protected route thiếu audit.
- Cân nhắc append-only policy, hash chain hoặc record signature cho audit log.

### Phase 5: Validation, Pagination, Indexes, Performance
- Set default `page=1`, `limit=50`, max `limit=100`; cap `page` hoặc computed skip.
- Invalid sort field trả 400 thay vì silently drop.
- Dùng sort allowlist theo endpoint.
- Access history list yêu cầu date range hoặc cursor pagination.
- Thêm migration index:
  - `users`: `{ status: 1, created_at: -1, _id: 1 }`, `{ roles: 1, status: 1, created_at: -1 }`, `{ refresh_token: 1, status: 1 }` partial.
  - `roles`: `{ status: 1, created_at: -1 }`, `{ grant_all: 1, status: 1 }`, `{ updated_at: -1 }`.
  - `permissions`: `{ status: 1, created_at: -1 }`, `{ status: 1, updated_at: -1 }`.
  - `accesshistories`: `{ username: 1, created_at: -1 }`, plus các compound theo `api`, `function_name`, `method`, `response_status`, `created_at`.
  - `systemconfigs`: giữ unique `key`; nếu cần case-insensitive thì dùng normalized key hoặc collation-backed unique index.

## Test Plan
- Unit validation: trim/min/max user/role/permission/config fields, strict pagination/sort, template filename/extension, public config DTO.
- Unit service: role assignment guard, grant_all status guard, last active admin user guard, session revocation, CSV mutation permission, duplicate key mapping.
- Unit audit: route template sanitization, body default-deny, actor metadata cho user/key/HIS, middleware order lấy đúng `function_name`.
- Integration RBAC: admin thường không gán được `grant_all`, super-admin gán được, self-escalation bị chặn, không khóa được admin cuối.
- Integration CSV: import create-only không update existing; update import cần permission đủ; inactive role/permission bị reject.
- Integration system config: không inject được `reportTemplates.filename`, chỉ upload DOCX, xóa template không thoát khỏi uploads/templates, public config không lộ HIS/template.
- Integration access history: protected routes có audit, denied request vẫn log đúng actor/function, body/path sensitive không lộ.
- Performance/regression: list users/roles/permissions/access-history luôn paginated; sort invalid trả 400; index migration chạy sạch.
- Verification commands:
  - `rtk npx tsc --noEmit`
  - targeted unit/integration suites cho system-management, auth, access-history, file download, report export
  - `rtk npm test -- --runInBand`
  - `rtk gitnexus detect-changes --include-tests` trước khi commit

## Assumptions
- Không cascade delete dữ liệu quản trị/audit; ưu tiên block hoặc soft state transition an toàn.
- `grant_all` là super-admin boundary và phải được bảo vệ riêng, không chỉ dựa vào permission CRUD thông thường.
- Public system config chỉ dành cho thông tin hiển thị frontend thật sự cần, không phải endpoint cấu hình vận hành.
- Audit log nên ưu tiên không lộ PHI/secret hơn là ghi raw request đầy đủ.
# Implementation Status
- Đã implement hardening cho RBAC/session, CSV import, system config/report template, access history, pagination/sort/index và secret hygiene theo plan.
- Verification đã chạy: `rtk npx tsc --noEmit` pass; `rtk npm test -- --runInBand` pass 52 suites / 211 tests; `rtk gitnexus detect-changes --scope all` báo risk `critical` do phạm vi auth/RBAC/audit/config rộng đúng dự kiến.
- Lưu ý vận hành: `.env.example` đã được scrub placeholder trong working tree, nhưng credential đã từng xuất hiện trong history vẫn cần rotate và secret scan ngoài code.
