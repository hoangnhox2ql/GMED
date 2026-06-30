# Audit Test Request Management

## Summary
- Có vấn đề cần sửa. Module đã có auth/RBAC cho đa số route chính, nhưng đang có 2 lỗ hổng public nghiêm trọng: export report và HIS ingest.
- Rủi ro lớn nhất nằm ở bảo mật PHI, lifecycle result/test list, và toàn vẹn dữ liệu embedded `test_lists`/`result_value`.
- Hiệu năng list/search hiện có pagination tối đa nếu client gửi `limit`, regex đã escape ở một số path, nhưng nhiều aggregation filter muộn sau `$lookup/$group`, sort chưa allowlist và index chưa khớp query chính.
- Đã đọc toàn bộ source trong `backend/src/modules/test-request-management`, kiểm tra `ReportTemplate.docx` package/placeholders, các middleware liên quan, migrations và tests liên quan.
- Audit được chia 7 đầu mục và đã spawn 7 agents độc lập; kết quả đã được tổng hợp bên dưới.

## Audit Headings
1. API surface, auth/RBAC, controllers/routes, response/error exposure.
2. Validation/input contracts, query parsing, payload bounds.
3. Test request lifecycle and data integrity.
4. Test result lifecycle and data integrity.
5. Patient/medical record/appointment integrity.
6. Repository aggregation performance, search/sort/index needs.
7. Model/schema constraints, indexes, migrations, and test coverage gaps.

## Module Inventory
- Controllers/routes: patient, test request, test result.
- Services: patient, test request, test result.
- Repositories: appointment, medical record, patient, test request, test result.
- Models: appointment, medical record, patient, test request, test result.
- Validations: patient, test request, update test request, test result.
- Interfaces/templates: interfaces and `ReportTemplate.docx`.

## Agent Results
- Heading 1 API/auth/RBAC: agent `Leibniz` completed.
- Heading 2 validation/input: agent `Hilbert` completed.
- Heading 3 test request lifecycle: agent `Aquinas` completed.
- Heading 4 test result lifecycle: agent `Helmholtz` completed.
- Heading 5 patient/medical record/appointment: agent `Popper` completed.
- Heading 6 repository performance: agent `Godel` completed.
- Heading 7 model/schema/index/test gaps: agent `Schrodinger` completed.

## Critical Findings

### 1. Public report export leaks PHI/lab reports
- Ref: `routes/test-request.route.ts:80`
- `GET /api/test-requests/:id/export` has `authMiddleware`, `accessHistoryMiddleware`, and permission middleware commented out.
- `exportDoc` renders patient name, DOB, gender, address, insurance, diagnosis, doctor, sample collection, and lab values.
- Impact: anyone with a request ObjectId can download a clinical report and the access is not logged.
- Fix: restore auth + access log + `Permissions.GET_TEST_REQUEST`, or add a dedicated `EXPORT_TEST_REQUEST` permission. If external download is needed, use short-lived signed links.

### 2. Public HIS ingest can create/update clinical records
- Ref: `routes/test-request.route.ts:122`, `services/test-request.service.ts:301`
- `POST /api/test-requests/his` has an empty middleware array but creates/updates patients, samples and test requests.
- Impact: public state-changing endpoint can pollute clinical data and consume DB resources.
- Fix: protect HIS ingest with machine auth, preferably HMAC/API key/mTLS, replay protection, idempotency on external id, and access logging.

## High Findings

### 3. Manual result APIs bypass lifecycle state guards
- Ref: `services/test-result.service.ts:43`, `services/test-result.service.ts:151`, `services/test-result.service.ts:281`
- Manual create/update only verifies sample/result existence, then writes result and advances test list state.
- Impact: can enter results for uncollected, canceled, rejected, approved, or wrong-state samples.
- Fix: enforce a transition matrix. Create should require collected/analyzed/current sample and result-accepting test list state. Edit should be blocked after reviewed/sent/terminal states.

### 4. Wrong sample-to-test-list matching can advance unrelated test lists
- Ref: `services/test-result.service.ts:60`, `services/test-result.service.ts:314`
- Filter uses `test_execution.length > 0 || last.sample_code === sampleCode`, so every test list with any execution passes.
- Impact: result for one sample can mark unrelated test list rows as `CHECKED`/`APPROVED`.
- Fix: guard empty arrays and match current/latest execution with `&&`; later status updates must also match both `test_list` and `sample_code`.

### 5. Embedded test list status updates are index-based and race-prone
- Ref: `repositories/test-request.repository.ts:85`
- `updateMultipleTestListStatus` writes paths like `test_lists.${index}.status`; callers compute indexes from stale reads.
- Impact: concurrent add/remove can shift array positions and update the wrong embedded test list.
- Fix: replace with conditional positional updates using `arrayFilters` keyed by `test_list`, current `sample_code`/sample id, and expected current status.

### 6. Test lists can be canceled after sampling/results
- Ref: `services/test-request.service.ts:1173`
- Guard blocking cancel after `SAMPLED` is commented out.
- Impact: can leave canceled test list rows with live samples/results.
- Fix: block direct cancel after `SAMPLED`; define separate reject/void flow if lab needs terminal cancellation after work has started.

### 7. Result payload can persist invalid or unknown indicator rows
- Ref: `validations/test-result.validation.ts:18`, `validations/test-result.validation.ts:87`, `repositories/test-result.repository.ts:76`
- `CreateTestResult` accepts arbitrary indicator ids and currently dedupes silently. `UpdateResultValueSchema` allows id-only update; repository can push `lab_indicator_value: ""`.
- Impact: bogus clinical result rows can be persisted and hidden from report/detail views.
- Fix: trim/max values, require `.min(1)`, reject duplicate ids, require value/status on update, validate ids against expected test index codes for the sample before writing.

### 8. Request test list arrays are unbounded and recursive expansion is not cycle-safe
- Ref: `validations/test-request.validation.ts:132`, `validations/test-request.validation.ts:175`, `services/test-request.service.ts:190`, `services/test-request.service.ts:917`
- Create/HIS/update lack max count and uniqueness. Child expansion has no visited set/depth/count guard.
- Impact: large payloads or category cycles can amplify DB work, duplicate embedded services, or loop.
- Fix: cap input count, dedupe before DB work, add visited set and max expansion count/depth, reject cycles.

## Medium Findings

### 9. Access history can store PHI and lab values
- Ref: `access_log.middleware.ts:73`, `access-history-redaction.util.ts:7`
- Access logs store sanitized request body, but full redaction only covers auth/users/config/console.
- Impact: patient demographics, insurance, diagnosis, sample codes and result values can be persisted in access-history.
- Fix: fully redact or field-summarize `/api/test-requests`, `/api/test-results`, and `/api/patients`.

### 10. Test result list uses test request permission
- Ref: `routes/test-result.route.ts:30`, `permissions.enum.ts:108`
- `GET /api/test-results` uses `Permissions.LIST_ALL_TEST_REQUESTS`; enum has no list-result permission.
- Impact: cannot grant/list result worklist independently from test request list.
- Fix: add `LIST_ALL_TEST_RESULTS = "test_result.list_all"` and migrate/seed roles/tests.

### 11. Raw populated device internals may be exposed by test request detail
- Ref: `repositories/test-request.repository.ts:52`
- `GET /api/test-requests/:id` populates sample `devices` and `test_result` without projection.
- Impact: users with request read permission may receive internal analyzer connection fields not needed for this endpoint.
- Fix: return DTOs with allowlisted fields; populate devices with display fields only or omit them.

### 12. Unknown patient_code creates a new Patient with caller-supplied identity
- Ref: `services/test-request.service.ts:93`, `services/test-request.service.ts:161`
- If `patient_code` is provided but not found, service creates a new patient using that code.
- Impact: mistyped/external codes bypass LIS `PT...` sequence and split records.
- Fix: for LIS path, reject unknown `patient_code`; for HIS path, store external patient code separately and generate LIS code.

### 13. Request patient snapshot can diverge from canonical Patient
- Ref: `services/test-request.service.ts:1113`
- `PUT /api/test-requests/:id` updates embedded `patient_infor` only, while create path updates canonical `Patient`.
- Impact: future requests/patient lookup can disagree with edited request snapshot.
- Fix: decide whether request patient info is immutable snapshot or master projection. If master projection, update `Patient` in the same transaction.

### 14. Adding test list can reuse collected/completed sample but keep new row waiting
- Ref: `services/test-request.service.ts:955`, `services/test-request.service.ts:1047`
- Existing samples are reused for same sample type regardless of lifecycle state, but new test list row is initialized as `WAITINGFORSAMPLING`.
- Impact: new test list can get stuck because sample is already collected and cannot be recorded again.
- Fix: reuse only uncollected samples for waiting rows, or initialize new row to the actual current sample lifecycle state.

### 15. Request can be updated into empty/invalid test_lists state
- Ref: `update-test-request.validation.ts:38`, `services/test-request.service.ts:1075`, `models/test-request.model.ts:159`
- Update allows `test_lists: []`; schema has no array-level min.
- Impact: request may have no services/samples, breaking details/export/result assumptions and stats.
- Fix: compute final active test list count and reject zero; add schema validator for non-empty `test_lists`.

### 16. Inactive test lists can be ordered
- Ref: `services/test-request.service.ts:181`, `services/test-request.service.ts:418`, `services/test-request.service.ts:910`
- Create/update/HIS fetch test lists by id/code without checking active status.
- Impact: inactive master data can enter live clinical requests.
- Fix: validate requested and expanded test lists are active.

### 17. TestResult.status is not advanced to REVIEWED
- Ref: `models/test-result.model.ts:44`, `services/test-result.service.ts:287`, `services/test-result.service.ts:407`
- Approval sets embedded test list/request state but `TestResult.status` stays `IN_REVIEW`.
- Impact: downstream code cannot trust result status and terminal-state protections are weak.
- Fix: set `TestResult.status = REVIEWED` when all required indicators are approved; block edits after reviewed/sent.

### 18. Result audit fields are overwritten
- Ref: `services/test-result.service.ts:263`, `repositories/test-result.repository.ts:53`
- Update/approve overwrites `entered_by`/`entered_at`.
- Impact: original result entry user/time is lost.
- Fix: set entry metadata only on insert/value entry; set review metadata only on review transition; add edit history if required.

### 19. List endpoints can be unbounded and sort is not allowlisted
- Ref: `validation/find-query.validation.ts:45`, `repositories/base.repository.ts:33`, `services/test-request.service.ts:563`, `services/test-result.service.ts:223`
- `limit` is optional; `buildSortQuery` supports allowlist but callers do not pass one.
- Impact: authenticated callers can request large result sets or expensive sorts.
- Fix: default `page=1`, `limit=50` or require limit; pass endpoint-specific sort allowlists.

### 20. Aggregations filter late and sort before count facet
- Ref: `repositories/test-request.repository.ts:146`, `repositories/test-request.repository.ts:364`, `repositories/test-request.repository.ts:1088`, `repositories/test-request.repository.ts:1275`
- `findSamplesByStatus` and `findAllTestResultWithTestRequest` apply sample/date/type filters after fan-out/lookups/grouping. `$sort` occurs before `$facet`, so count also sorts.
- Impact: poor performance as data grows; existing indexes cannot reduce early.
- Fix: drive sample/result list from `samples` or `testresults` when filtering by sample/date/type; move `$sort/$skip/$limit` into data facet only.

### 21. Indexes/migrations do not fully cover uniqueness and query shape
- Ref: `models/patient.model.ts:8`, `models/test-request.model.ts:124`, `models/test-result.model.ts:30`, `migrations/1777600001000_AddSampleManagementIndexes.ts:23`
- Some uniqueness is model-only. Main request list sorts root `priority/status/request_date`, while migration index is embedded `test_lists.status/priority/created_at`.
- Impact: production migration path may miss critical unique indexes and list queries may not use intended compound indexes.
- Fix: add migration with duplicate preflight and named unique indexes for identifiers; add query-shape indexes such as root `{ priority: -1, status: 1, request_date: 1 }`, stats date indexes, and sample/result lookup indexes.

### 22. Date validation and services-ratio contract are inconsistent
- Ref: `validations/test-request.validation.ts:226`, `validations/test-result.validation.ts:75`, `validations/test-request.validation.ts:340`
- Request/result list queries accept `end_date <= start_date`; `/services-ratio` requires `groupBy` but does not use it.
- Impact: confusing API contract and silent empty/misleading results.
- Fix: add date range refinement; remove unused `groupBy` or implement grouped ratio.

### 23. MedicalRecord/Appointment integrity is weak if used
- Ref: `models/medical-record.model.ts:16`, `models/patient.model.ts:27`, `models/appointment.model.ts:33`, `models/appointment.model.ts:38`
- MedicalRecord references patient by code and Patient has separate `medical_record` array. Appointment uses free-form status/codes and is separate from active test-list appointment fields.
- Impact: future use can create orphan/drifted links.
- Fix: either archive unused models or add service-level existence checks, enums, indexes, and transactional bidirectional updates.

## Low Findings

### 24. Missing-resource errors in cancel flow become 500
- Ref: `services/test-request.service.ts:1157`
- `cancelTestList` throws plain `Error` for missing request/list.
- Fix: use `NotFoundError`/`BadRequestError`.

### 25. Result status logs can disagree with stored state
- Ref: `services/test-result.service.ts:162`, `services/test-result.service.ts:185`
- Manual create builds a `COMPLETED` log while storing `CHECKED`.
- Fix: log the exact state written through a typed status-log helper.

## No Issue Noted
- Patient routes have auth/RBAC in place.
- Auth middleware rechecks token, user status, token version, roles and permissions.
- Global error handler does not expose stack in production.
- Create request transaction covers patient/sample/request writes; partial create failure should abort.
- Sample list query now escapes regex for search/patient/sample code.
- Create-time validation for required patient demographics and non-empty create `test_lists` exists.
- Enum constraints are present for patient gender, request priority/status and result status.

## Implementation Plan
1. **Security first**
   - Restore auth/RBAC/access logging for report export.
   - Protect HIS ingest with machine auth and access logging.
   - Redact access-history request bodies for LIS clinical endpoints.
   - Add `LIST_ALL_TEST_RESULTS` permission and route mapping.

2. **Result/test-list lifecycle integrity**
   - Fix sample/test list matching from `||` to guarded current-sample matching.
   - Add transition matrix for result create/edit/review and test-list cancel.
   - Set `TestResult.status` to `REVIEWED` when fully approved.
   - Preserve entry/review audit metadata.
   - Replace index-based embedded status writes with conditional array-filter writes.

3. **Validation hardening**
   - Trim/min/max all patient/doctor/request/result strings.
   - Cap and dedupe `test_lists`; add child expansion visited set/depth/count limits.
   - Reject duplicate and unknown result indicators.
   - Add date range validation to request/result list queries.
   - Default or require pagination limit; pass sort allowlists.

4. **Master data and patient integrity**
   - Reject unknown LIS `patient_code`; model external HIS patient code separately.
   - Decide snapshot vs canonical behavior for request patient edits and implement consistently.
   - Block inactive test lists from create/update/HIS expansion.
   - Reject update that leaves zero active test lists.

5. **Performance and indexes**
   - Refactor sample/result list aggregations to filter early.
   - Move `$sort/$skip/$limit` into `data` facet branch.
   - Add migration-backed unique indexes and query-shape indexes with duplicate preflight.
   - Align schema index names with migrations or make migrations authoritative.

6. **Tests**
   - Security route tests: export requires auth; HIS ingest rejects unauthenticated/invalid machine auth.
   - Lifecycle negative tests: result before sample/analyze, wrong sample in multi-sample request, cancel after sampled/resulted, edit after reviewed.
   - Validation tests: duplicate/unknown indicators, empty/id-only update, date range, default pagination/sort allowlist.
   - Integrity tests: unknown patient code, inactive test list, empty final test_lists, child cycle/dedupe.
   - Performance/repository tests: aggregation pipeline order and facet sort placement.
