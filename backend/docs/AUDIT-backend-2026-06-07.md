# Báo cáo Kiểm toán Backend LIS

> **Hệ thống:** Laboratory Information System (LIS) — Express 4 + TypeScript + Mongoose 8 (MongoDB)
> **Phạm vi:** rà soát tĩnh `backend/src` (~38k LOC, 8 module, 283 file TS)
> **Ngày:** 2026-06-07 · **Người thực hiện:** Claude (review đa tác tử + kiểm chứng thủ công)

## 0. Phương pháp & cảnh báo độ tin cậy

Báo cáo sinh từ workflow đa tác tử (8 agent review theo module + 6 agent chuyên đề: bảo mật, hiệu năng, observability, kiến trúc/deps, kiểm thử) → tổng hợp. **182 phát hiện thô** (1 critical / 34 high / 66 medium / 70 low / 11 info).

⚠️ **Quan trọng:** pha kiểm chứng đối nghịch tự động KHÔNG gắn được verdict (agent verify trả null), nên các severity dưới đây **phần lớn do agent gán và CHƯA được kiểm chứng độc lập**. Tôi (người tổng hợp) đã **tự đọc code kiểm chứng nhóm Nghiêm trọng/Cao nhất** và hiệu chỉnh — xem mục 1. Các mục gắn nhãn 🔶 cần **spot-check lại trước khi sửa**.

**Chú thích nhãn độ tin cậy:**

- ✅ **Đã kiểm chứng thủ công** — tôi đã đọc code xác nhận là thật.
- 🛠️ **Đã hiệu chỉnh** — thật nhưng severity bị gán sai, tôi đã chỉnh lại.
- ❌ **False positive** — tôi đọc code và xác định KHÔNG đúng/không khai thác được.
- 🔶 **Agent báo cáo, chưa kiểm chứng** — hợp lý nhưng chưa được tôi xác minh độc lập.

## 1. Hiệu chỉnh sau kiểm chứng thủ công

| Mục agent báo | Thực tế sau khi đọc code | Điều chỉnh |
|---|---|---|
| 🔴 Secret JWT/HMAC bị commit vào `.env` | `.env` đã gitignore (`backend/.gitignore:30`); chỉ `.env.example` placeholder được track | **CRITICAL → HIGH**, đổi khung vấn đề |
| 🟠 `updateProfile` mass-assignment → nâng quyền | Controller truyền dữ liệu đã `zod.parse` (auth.controller.ts:151); zod mặc định strip key lạ | **FALSE POSITIVE — loại** |
| 🟠 JWT không ghim algorithm | Đúng, nhưng HS256 đối xứng → alg-confusion không khả thi | **HIGH → MEDIUM** (defense-in-depth) |
| 🟠 Không có health endpoint | `/health` có tồn tại (index.route.ts:50) | Sai một phần — chỉ còn nghi vấn DB-readiness |

## 2. Bảng điểm theo hạng mục (sau hiệu chỉnh)

| Hạng mục | Điểm | Lý do |
|---|---|---|
| Bảo mật | **6.5/10** | RBAC/revocation/HMAC/sanitize tốt; thiếu ràng buộc độ mạnh secret, refresh-token plaintext, key không ràng host |
| Hiệu năng | **5.5/10** | Index hợp lý; PDF chặn event loop, list không giới hạn, autoIndex bật ở prod |
| Ổn định | **6/10** | Có transaction; còn race read-modify-write ngoài session ở vài flow lõi |
| Bảo trì/Mở rộng | **6.5/10** | Phân lớp nhất quán; còn `as any` ở auth, file thần ~1379 dòng, module `test` rỗng, rate-limit in-memory không scale |
| Observability | **4.5/10** | access-history + redaction tốt; thiếu metrics, readiness DB-check, correlation-id ra HIS, audit before/after |
| Kiểm thử | **4/10** | Có integration/regression; nhưng KHÔNG CI, không enforce coverage, test xóa data trên Mongo thật |

**Rủi ro tổng thể: TRUNG BÌNH–CAO.** Nền tảng vững và đã được hardening nhiều; rủi ro còn lại tập trung ở vài lỗ hardening trên lõi auth + khoảng trống vận hành (CI, observability, scaling).

## 3. Danh mục đầy đủ phát hiện (182 mục)


### 🟠 CAO (35)

#### H1. axios 1.7.9 pulls vulnerable range (<1.16.0): SSRF NO_PROXY bypass, MITM/credential-leak via proxy prototype-pollution, ReDoS

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** dependencies · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/package.json:axios: ^1.7.9`
- **Bằng chứng:** npm audit: axios 'range':'1.0.0 - 1.15.2', 8 advisories, fixAvailable:true
- **Tác động:** `npm audit --omit=dev` reports axios resolved to 1.x <1.16.0 with 8 advisories, including high-severity GHSA-pjwm-pj3p-43mv (NO_PROXY/SSRF bypass, CVSS 8.6), GHSA-35jp-ww65-95wh (full MITM via config.proxy prototype pollution, CVSS 8.7), GHSA-hfxv-24rg-xrqf (ReDoS via cookie-name injection, 7.5), and Proxy-Authorization credential leak across redirects. axios is the outbound HTTP client used to ca…
- **Khắc phục:** Bump axios to >=1.16.0 (run `npm update axios` / pin `^1.16.0`). Confirm fix via `npm audit`.

#### H2. mongoose 8.7.0 vulnerable to NoSQL injection via improper $nor sanitization (GHSA-wpg9-53fq-2r8h)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** dependencies · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/package.json:mongoose: ^8.7.0`
- **Bằng chứng:** npm audit: mongoose 'range':'8.0.0 - 8.22.0', severity high, fixAvailable:true
- **Tác động:** Caret-pinned mongoose resolved within the affected range 8.0.0–8.22.0. Mongoose's sanitizeFilter does not properly sanitize $nor, allowing NoSQL injection (CVSS 7.5, CWE-74). Combined with express-mongo-sanitize only stripping $-prefixed keys at the top level, filter objects built from query params could smuggle operators.
- **Khắc phục:** Upgrade mongoose to >8.22.0 (the patched line). Re-run npm audit. Also continue building all Mongoose filters from typed/whitelisted fields rather than spreading req.query.

#### H3. multer pinned to 1.4.5-lts.1 — the deprecated/EOL 1.x line with known DoS CVEs

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** dependencies · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/package.json:multer: ^1.4.5-lts.1`
- **Bằng chứng:** package.json dependency 'multer': '^1.4.5-lts.1'; used in src/middleware/upload.middleware.ts and system-config.route.ts
- **Tác động:** multer 1.x is deprecated by maintainers and carries known advisories (unhandled-exception / memory DoS on malformed multipart, e.g. CVE-2025-7338 family). It is reachable on several authenticated upload routes (avatar upload, CSV import, DOCX template upload). 1.x will not receive further security fixes.
- **Khắc phục:** Migrate to multer 2.x (the actively maintained line) and re-test the upload middleware (memoryStorage/diskStorage APIs are largely compatible). Verify file-size and fileFilter behavior after upgrade.

#### H4. No health/readiness check verifies DB connectivity; only a static liveness response

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** high
- **Vị trí:** `backend/src/routes/index.route.ts:49-58`
- **Bằng chứng:** GET /health returns {status:'ok'} unconditionally: res.status(200).json({status:'ok',message:'Server is running',timestamp:...}). It never inspects mongoose.connection.readyState.
- **Tác động:** A pod whose Mongo connection is down (readyState!=1) still reports healthy, so orchestrators (k8s/load balancers) keep routing patient/test traffic to a broken instance. There is no separate readiness vs liveness distinction.
- **Khắc phục:** Add a readiness endpoint that checks mongoose.connection.readyState===1 (and optionally a lightweight db.admin().ping()) and returns 503 when not connected; keep a trivial liveness endpoint separate. Wire it into the deployment's readiness probe.

#### H5. Correlation/request id is not propagated to downstream HIS / outbound HTTP calls

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** high
- **Vị trí:** `backend/src/utils/send-request.ts:33-39`
- **Bằng chứng:** sendRequest sets only headers:{ 'Content-Type':'application/json' } and never forwards X-Request-Id. AxiosHttpClient.get (backend/src/shared/http/http-client.ts:50-60) likewise sends no correlation header. Grep shows requestId/X-Request-Id appears only in request-id middleware, error handler, and access-log middleware …
- **Tác động:** A request that fans out to the HIS or a device cannot be correlated end-to-end; when HIS returns an error there is no shared id to join LIS logs with HIS logs, making cross-system incident triage very hard.
- **Khắc phục:** Thread req.requestId into the service layer (e.g. via an AsyncLocalStorage request context or explicit param) and add it as an X-Request-Id header in sendRequest and AxiosHttpClient. Also include requestId in service-level error logs.

#### H6. No tamper-resistant audit trail with actor + before/after for security-relevant changes

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** high
- **Vị trí:** `backend/src/middleware/access_log.middleware.ts:88-152`
- **Bằng chứng:** The only audit mechanism is AccessHistory, which records method/api/actor/status and a redacted request_body. For role/permission/user/config routes the body is reduced to field NAMES only (summarizeBodyFields), and for /api/auth,/api/users,/api/config,/api/console it is fully replaced with {redacted:true}. There is no…
- **Tác động:** For a clinical system, you cannot answer 'who granted user X the admin role and what permissions changed' or 'who changed hisEndpoint from A to B'. Privilege escalation and config tampering are not reconstructable from logs - an investigation and most compliance regimes (audit of access-control changes) cannot be satisfied.
- **Khắc phục:** Add an explicit audit record for security-relevant mutations (role/permission/user/config/login) in the service layer capturing actor, action, target id, and a before/after diff of the specific changed fields (redacting secrets/password hashes). Store separately from the high-volume access log, ideally append-only with longer retention than 90 days.

#### H7. Synchronous DOCX read + execSync PDF conversion blocks the Node event loop for every report export

- **Độ tin cậy:** ✅ **Đã kiểm chứng thủ công**
- **Hạng mục:** performance · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:773, 790-825`
- **Bằng chứng:** const content = fs.readFileSync(templatePath, "binary"); ... const topdf = require("docx2pdf-converter"); topdf.convert(tempDocxPath, tempPdfPath). The converter (node_modules/docx2pdf-converter/index.js:65 execSync(command)) shells out to LibreOffice synchronously.
- **Tác động:** Each /:id/export?format=pdf request blocks the single Node event loop while LibreOffice converts the document (often hundreds of ms to seconds). A few concurrent exports stall ALL requests for every user, including auth and result entry. fs.readFileSync also blocks on every export.
- **Khắc phục:** Move PDF conversion off the request thread: use an async child_process (execFile with soffice --headless) wrapped in a promise, a worker thread, or a queue; cache the template in memory at startup (read once) instead of readFileSync per request; add a concurrency limit/timeout on conversions.
- **Ghi chú kiểm chứng:** ĐÃ KIỂM CHỨNG (test-request.service.ts:773-820, fs.readFileSync + docx2pdf-converter.convert đồng bộ). Giữ HIGH.

#### H8. Samples-by-status listing is unbounded when page/limit are omitted

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/sample-management/controllers/sample.controller.ts:30-46`
- **Bằng chứng:** getSamplesByStatus parses FindSamplesByStatusQuerySchema where page and limit are BOTH optional (FindQuerySchema). The service passes them straight through, and findSamplesByStatus (test-request.repository.ts:482-493) only applies $skip/$limit when `page && limit` are truthy; otherwise the $facet data stage is `[{ $sor…
- **Tác động:** A caller hitting GET /samples with no limit triggers a heavy multi-stage aggregation ($unwind test_lists, two $lookup into samples + sampletypes, double $group, multiple $regex matches) over the entire test-request collection and streams ALL results (including patient_infor PII) into memory and the response. This is a denial-of-service / memory-pressure and data-exfiltration amplifier as data grow…
- **Khắc phục:** Enforce a server-side default and maximum limit (e.g. default 20, cap 100) in the service/repository even when the client omits limit; never run the data branch without a $limit. The controller's `pages: limit ? ... : undefined` already signals limit can be undefined.

#### H9. Unbounded list endpoints: no default limit means GET / returns ALL documents

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/category-management/repositories/test-list.repository.ts:13-29 (and base.repository.ts:33-37, test-catalogue.service.ts:46-51, test-list.service.ts:165-170)`
- **Bằng chứng:** BaseRepository.findAll: `if (page && limit) { ... query.skip().limit(limit); }`. In find-query.validation.ts both `page` and `limit` are optional with no default. So GET /test-lists or /test-catalogues with no query params skips pagination entirely and runs an unbounded `model.find(filter)` returning every document, ea…
- **Tác động:** A single unauthenticated-by-permission-but-authorized request (LIST_ALL_TEST_LISTS) returns the entire collection with N populated joins. As catalogues/lists grow this becomes an O(N) memory + N+1-style populate fan-out per request, a DoS / latency vector and large response payloads.
- **Khắc phục:** Apply a default limit (e.g. limit=20, max 100 already enforced) in FindQuerySchema or in the service, and always paginate. Never run find() without a hard cap. Consider `.select()` projection on the list query to avoid returning test_indices/description blobs in list views.

#### H10. autoIndex not disabled in production; Mongoose defaults to building indexes on every model at startup

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** high
- **Vị trí:** `backend/src/config/mongoose.ts:13-17`
- **Bằng chứng:** connect(envConfig.MONGO_DB_URI, { serverSelectionTimeoutMS, maxPoolSize, minPoolSize }) — no `autoIndex` option, and there is no global `set("autoIndex", false)` anywhere (grep for autoIndex returns nothing). Models declare 70+ indexes (e.g. test-request.model.ts has 9, access-history.model.ts has 10).
- **Tác động:** With autoIndex defaulting to true, every process boot triggers ensureIndexes across all collections. On large collections (test_requests, access_history, samples) this causes foreground/background index builds and extra write load on startup and after deploys, and can mask schema/index drift. In prod this is a latency and resource risk.
- **Khắc phục:** Set `autoIndex: !isProductionEnv()` in the connect options (or `set("autoIndex", false)` for prod) and manage index creation explicitly via a migration/`syncIndexes` step run out-of-band. There is already a system-management-indexes.util.ts pattern to build on.

#### H11. No caching for hot reference data; getSystemConfigDTO reads ALL config docs on every report export

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/system-management/services/system-config.service.ts:295-297, 553-565, 602-604`
- **Bằng chứng:** loadAllConfigDocuments() does `SystemConfigModel.find()` (no filter, no .lean()), called by getSystemConfigDTO()/getDefaultReportTemplateFilename(), which TestRequestService.resolveReportTemplatePath() calls on every exportDoc. test-index, roles/permissions, categories are likewise re-read from Mongo on each request wi…
- **Tác động:** Every DOCX/PDF export, and every request that resolves config/test-index/permission reference data, hits Mongo for data that changes rarely. Under load this is needless round-trips and full-collection reads on system_configs returning hydrated (non-lean) docs.
- **Khắc phục:** Introduce a small in-process TTL cache (or cache-aside with invalidation on writes) for system-config, test-index, and roles/permissions reference data. At minimum add `.lean()` to loadAllConfigDocuments() and the getAllConfigs() read.

#### H12. Refresh-token lookup is an unindexed collection scan on every token refresh

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/system-management/repositories/user.repository.ts:155-161`
- **Bằng chứng:** findUserByRefreshToken() does findOne({ refresh_token: refreshToken, status: true }). user.model.ts declares indexes on status, roles, detail_user.name, and a text index — but NONE on refresh_token.
- **Tác động:** Each /auth/refresh forces a full users collection scan filtered by an unindexed string field. As the user base grows, refresh latency degrades linearly and refresh is on the hot auth path.
- **Khắc phục:** Add a (sparse) index on refresh_token, or — better — stop matching by the raw token (see security finding) and look up by userId from the verified JWT then compare a stored token hash.

#### H13. Synchronous fs + blocking docx2pdf conversion on the request thread for report export

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:773-825`
- **Bằng chứng:** exportDoc(): fs.readFileSync(templatePath, "binary"); Docxtemplater render in-memory; for PDF: fs.mkdtempSync, fs.writeFileSync(tempDocxPath, buffer), `const topdf = require("docx2pdf-converter"); topdf.convert(...)` (synchronous module load + external converter), then fs.readFileSync(tempPdfPath). Controller (test-req…
- **Tác động:** DOCX/PDF generation blocks the Node event loop (sync fs reads/writes) and the PDF path invokes a heavy external converter inline with no concurrency limit or backpressure. Concurrent exports can stall the whole API. Large reports are fully materialized in memory then sent in one buffer.
- **Khắc phục:** Move PDF/DOCX generation off the request path (job queue / worker) or at least use async fs (fs.promises) and stream the result with createReadStream(...).pipe(res). Add a concurrency limiter for the converter and lazy-require it once at module load, not per-request.

#### H14. Memory-heavy, multi-$lookup aggregations over test_lists arrays run per request with no result cap

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/repositories/test-request.repository.ts:498-1189 (getTestRequestFullDetails), 1411-1834 (getTestRequestDetailsWithSample)`
- **Bằng chứng:** $facet with up to 4 sub-pipelines; each $unwind's test_lists then test_lists.test_execution then test_indices, with $lookup into samples, sampletypes, testlists, testresults, users (x2). getTestRequestFullDetails matches a single _id (bounded), but the $unwind x3 fan-out per nested array plus repeated $lookup builds la…
- **Tác động:** For test requests with many test_lists / executions / indices, the cartesian unwind fan-out and repeated per-document $lookups are CPU- and memory-intensive. The $lookup on testresults/samples uses sub-pipelines with $expr equality that cannot use indexes the same way as localField/foreignField.
- **Khắc phục:** Where possible, replace $expr-pipeline $lookups with indexed localField/foreignField lookups, project away unused fields early, and consider pre-aggregating/denormalizing report data. Ensure samples.sample_code and testresults.sample_code are indexed (testresults.sample_code is unique — good; verify samples lookups resolve by _id).

#### H15. Weak/default JWT and HIS HMAC secrets shipped in .env and .env.example with no strength enforcement

- **Độ tin cậy:** 🛠️ **Đã hiệu chỉnh severity (kiểm chứng thủ công)**
- **Hạng mục:** security · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** high
- **Vị trí:** `backend/.env.example:14-33`
- **Bằng chứng:** .env.example ships JWT=change-me-access-secret, JWT_REFRESH=change-me-refresh-secret, HIS_HMAC_SECRET=change-me-his-secret. The committed backend/.env has JWT/JWT_REFRESH values that are only 17-18 chars and match a weak default pattern. env.validation.ts validates JWT only as z.string() with no min length and no check…
- **Tác động:** If these defaults (or any short/guessable secret) reach a deployed environment, an attacker can forge access/refresh JWTs (full authentication bypass, impersonate SuperAdmin) and forge HIS HMAC signatures. JWTs are HS256-symmetric, so the secret is the only thing protecting every session.
- **Khắc phục:** Enforce a minimum entropy/length (e.g. z.string().min(32)) on JWT, JWT_REFRESH, HIS_HMAC_SECRET in EnvSchema; in production fail-fast if the value equals any known 'change-me-*' placeholder. Rotate the committed secret immediately and remove real secrets from the repo (.env should be gitignored). Treat the committed .env JWT secrets as compromised.
- **Ghi chú kiểm chứng:** ĐÃ KIỂM CHỨNG. Hạ CRITICAL→HIGH: `.env` ĐÃ được gitignore (backend/.gitignore:30); chỉ `.env.example` (placeholder) được track — đúng chuẩn, KHÔNG có secret bị lộ trong repo. Vấn đề thực = thiếu ràng buộc độ mạnh secret để chặn secret yếu lọt vào deployment.

#### H16. Refresh tokens stored in plaintext and looked up by exact match in DB

- **Độ tin cậy:** ✅ **Đã kiểm chứng thủ công**
- **Hạng mục:** security · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/system-management/models/user.model.ts:41 (refresh_token), repositories/user.repository.ts:155-161 findUserByRefreshToken; services auth.service.ts:75-77,146-149`
- **Bằng chứng:** refresh_token: { type: String, default: null, select: false }; findUserByRefreshToken({ refresh_token: refreshToken, status: true }).
- **Tác động:** A full refresh JWT (long-lived, default 1d) is persisted verbatim in the users collection. Any read access to the DB (backup leak, log of a document, Mongo compromise) yields directly replayable session tokens for every active user. Best practice is to store only a hash of the refresh token.
- **Khắc phục:** Store a SHA-256 hash of the refresh token (or its jti) instead of the raw token; compare by hashing the incoming token. Keep select:false.
- **Ghi chú kiểm chứng:** ĐÃ KIỂM CHỨNG. `select:false` đã chặn lộ qua response, nhưng vẫn plaintext at-rest + tra cứu exact-match không index + xoay không atomic (không phát hiện reuse). Giữ HIGH.

#### H17. Workstation/IP binding of API keys is disabled, allowing key reuse from any host

- **Độ tin cậy:** ✅ **Đã kiểm chứng thủ công**
- **Hạng mục:** security · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/device-management/middleware/key-auth.middleware.ts:72-79`
- **Bằng chứng:** The client-IP vs workstation-IP check is commented out: `// if (clientIP !== workstationIP) { throw new UnauthenticatedError(...) }` with a note `!!! Giải pháp không phù hợp !!!`. The middleware only verifies the key exists, is USED, and its assigned workstation is ACTIVE.
- **Tác động:** An attacker who obtains a valid device/console key (UUID) can authenticate to console endpoints (POST /api/console/test-results, /api/console/device-test-index) from ANY IP, not just the bound workstation. Keys are long-lived (default 60 days) bearer credentials with no origin binding, so a leaked key grants full console access until manually deleted/expired.
- **Khắc phục:** Bind each key to its workstation's network identity (source IP allowlist, mTLS, or a per-workstation signed token) and enforce it in the middleware. If raw IP comparison is unreliable behind proxies, validate a trusted X-Forwarded-For against a configured CIDR per workstation instead of removing the control entirely.
- **Ghi chú kiểm chứng:** ĐÃ KIỂM CHỨNG (key-auth.middleware.ts:72-79, IP check bị comment có chủ đích). Giữ HIGH; là tradeoff team đã biết (IP workstation động) — cần host-binding lại hoặc TTL ngắn + xoay.

#### H18. Machine API keys can authenticate via plaintext key_value match (legacy plaintext storage)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:console` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/device-management/repositories/key.repository.ts:13-22`
- **Bằng chứng:** findKeyByKeyValue runs KeyModel.findOne({ $or: [{ key_hash: keyHash }, { key_value: normalizedKey }] }). The key model (key.model.ts:9-11) stores key_value as a plain String with no select:false. extractKeyFromHeader reads the raw 'api-key' header (utils/util.ts:14-16).
- **Tác động:** The whole console auth surface (createWorkstation, createTestResult, getDeviceTestIndex) trusts a key that may exist in the DB as plaintext. Any DB read access (backup, log, dump, compromised read replica) yields usable, full-power analyzer credentials. The hash branch is good, but the OR fallback keeps accepting plaintext keys, so the hashing migration provides no security guarantee while plainte…
- **Khắc phục:** Drop the key_value branch from the auth lookup so only key_hash is matched; backfill key_hash for all rows then remove/stop persisting raw key_value. Mark key_value select:false. Treat the api-key header as a bearer secret: compare via constant-time hash only.

#### H19. Production env validation does not require JWT secrets to be present/strong or CORS to be non-localhost

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** high
- **Vị trí:** `backend/src/config/env.config.ts:134-167`
- **Bằng chứng:** validateEnv() only fails-fast in production for HIS_HMAC_SECRET/HIS_HMAC_CLIENT_ID (lines 150-157). There is no production guard that JWT/JWT_REFRESH are long/random, that they differ from each other, or that ALLOWED_ORIGINS is not http://localhost. allowPrivateNetworks for outbound HTTP silently defaults to true in no…
- **Tác động:** A prod deployment can boot with a trivially-weak or default JWT secret and/or localhost CORS origin without any boot-time failure, undermining the whole auth model. Inconsistent guard coverage (HIS guarded, JWT not) gives false confidence.
- **Khắc phục:** In validateEnv(), when isProductionEnv: assert JWT and JWT_REFRESH are >=32 chars, differ from each other and from placeholder defaults, and that no ALLOWED_ORIGINS entry is a localhost/127.0.0.1/http (non-TLS) URL. Fail-fast on violation.

#### H20. CSP scriptSrc contains an invalid host token 'trusted-cdn.com' (placeholder), weakening the policy

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** high
- **Vị trí:** `backend/src/config/csp.config.ts:11`
- **Bằng chứng:** scriptSrc: ["'self'", "'trusted-cdn.com'"]. The value is wrapped in single quotes, which makes it a CSP keyword token, not a host source. 'trusted-cdn.com' is not a valid CSP keyword, so browsers will ignore (or drop) that source expression. It is clearly a leftover placeholder, not a real CDN.
- **Tác động:** The script-src directive is effectively just 'self' (best case) or malformed/ignored (worst case), and ships a meaningless placeholder into the security header. If a real CDN was intended it is not actually allowed; if not, the placeholder is dead/confusing config. No 'unsafe-inline' is present which is good, but the malformed token signals the CSP was never validated against a real frontend.
- **Khắc phục:** Remove the placeholder. List only real, correctly-formatted host sources (e.g. https://cdn.example.com without surrounding single quotes) or drop scriptSrc to inherit defaultSrc 'self'. Add baseUri 'self', frameAncestors 'none', and formAction 'self' to harden further. Validate the deployed CSP with a report-only pass.

#### H21. JWT access/refresh secrets have no minimum-length or distinctness validation

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:security-xcut` · **Confidence (agent):** high
- **Vị trí:** `backend/src/validation/env.validation.ts:37-44`
- **Bằng chứng:** JWT: z.string({ required_error: 'JWT secret is required' }), ... JWT_REFRESH: z.string({ required_error: ... }) - no .min() length check and no refinement that JWT !== JWT_REFRESH.
- **Tác động:** A short, low-entropy, or accidentally-reused (access==refresh) JWT secret passes startup validation. A weak HS256 secret is brute-forceable offline, letting an attacker forge arbitrary access tokens (any userId/roles/grant_all) and fully bypass authN/authZ. Identical access+refresh secrets let a refresh token be accepted as an access token.
- **Khắc phục:** Require JWT and JWT_REFRESH to be e.g. .min(32) (ideally >=256 bits of entropy) and add a top-level .refine() asserting the two secrets differ; enforce in production.

#### H22. JWT/HMAC secrets have no minimum-length or strength validation in env schema

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/src/validation/env.validation.ts:37-44, 147-148`
- **Bằng chứng:** JWT: z.string({ required_error: 'JWT secret is required' }) // no .min ; HIS_HMAC_SECRET: z.string().optional().default('')
- **Tác động:** `JWT`, `JWT_REFRESH`, `HIS_HMAC_SECRET` are declared as plain `z.string()` with no `.min()` and HIS secret even defaults to an empty string. A deployer can run production with a 1-char or trivially guessable signing secret; the .env.example ships literal placeholders ('change-me-access-secret'). A weak HS256 secret is brute-forceable offline, enabling full auth-token forgery (account takeover) and…
- **Khắc phục:** Add `.min(32)` (ideally a high-entropy requirement) to JWT, JWT_REFRESH, and HIS_HMAC_SECRET, and reject known placeholder values in production within validateEnv(). Document secret-generation in README_CONFIG.

#### H23. Refresh tokens stored in plaintext and matched by equality

- **Độ tin cậy:** ✅ **Đã kiểm chứng thủ công**
- **Hạng mục:** security · **Agent nguồn:** `sweep:security-xcut` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/system-management/repositories/user.repository.ts:155-167`
- **Bằng chứng:** findUserByRefreshToken filters { refresh_token: refreshToken }; updateUserRefreshToken stores the raw JWT string in user.refresh_token (select:false).
- **Tác động:** A DB read leak (backup, log, injection, insider) exposes live refresh tokens that can be replayed to mint access tokens until expiry. Storing the raw long-lived credential is weaker than necessary.
- **Khắc phục:** Store only a SHA-256 hash of the refresh token (consistent with key-secret.util) and look it up by hash. Preserves the single-active-session model while removing plaintext credential storage.
- **Ghi chú kiểm chứng:** ĐÃ KIỂM CHỨNG. `select:false` đã chặn lộ qua response, nhưng vẫn plaintext at-rest + tra cứu exact-match không index + xoay không atomic (không phát hiện reuse). Giữ HIGH.

#### H24. Refresh tokens stored in plaintext and matched by equality

- **Độ tin cậy:** ✅ **Đã kiểm chứng thủ công**
- **Hạng mục:** security · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/system-management/models/user.model.ts:41`
- **Bằng chứng:** refresh_token: { type: String, default: null, select: false }. AuthService.refreshToken() / UserRepository.findUserByRefreshToken() match the raw token value directly against the DB.
- **Tác động:** A database read (backup, dump, log, or limited injection) exposes live refresh tokens that can be replayed to mint access tokens. select:false reduces accidental exposure but the at-rest value is still the bearer secret.
- **Khắc phục:** Store only a hash (e.g. SHA-256) of the refresh token; on refresh, verify the JWT, load the user by userId, and compare the presented token's hash to the stored hash. This also enables the indexed-lookup fix above.
- **Ghi chú kiểm chứng:** ĐÃ KIỂM CHỨNG. `select:false` đã chặn lộ qua response, nhưng vẫn plaintext at-rest + tra cứu exact-match không index + xoay không atomic (không phát hiện reuse). Giữ HIGH.

#### H25. updateTestRequest computes add/remove/sample-reuse from a snapshot read OUTSIDE the transaction (non-atomic read-modify-write)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:967-1299`
- **Bằng chứng:** const existingTestRequest = await this.testRequestRepository.findById(testRequestId).lean(); is read before session.startTransaction() (line 981). All decisions (testListsToAdd, testListsToRemove, hasCompletedTest, sample reuse) derive from this stale snapshot; the subsequent $push/$pull/$set updateById calls are NOT g…
- **Tác động:** Two concurrent updates (or an update racing a sample-collection/result transition) can both pass the hasCompletedTest/status checks on stale data and then both write, e.g. adding duplicate samples, removing a test list that was just sampled, or overwriting patient_infor/doctor_infor. Lost-update and inconsistent state on the largest, most-edited document.
- **Khắc phục:** Read existingTestRequest inside the session (with session option), and make the mutating writes conditional (match on _id + expected test_lists statuses, or a version/updated_at guard) and verify matchedCount, aborting with ConflictError on mismatch, mirroring the pattern already used in cancelTestList/createTestResult.
- **Cập nhật 2026-06-15 (kiểm chứng thủ công ✅):** Xác nhận race. Read `findById(...).lean()` tại `test-request.service.ts:958` nằm **trước** `session.startTransaction()` (959→973); `testListsToAdd` (979-982) tính từ snapshot cũ; `$push test_lists` tại line 1157 trong transaction. **Manifest:** test `backend/src/__tests__/integration/lis/test-request-update-concurrency.integration.test.ts` (thêm ở commit `7fc40031`) **flaky-fail trên CI** với `Expected 1 / Received 2` (trùng test-list entry). Lý do flaky: write-conflict của transaction chỉ abort được khi 2 write **chồng thời gian**; khi 2 PUT xen kẽ tuần tự (T1 read→T2 read→T1 commit→T2 commit) thì T2 không xung đột, vẫn `$push` `second` lần nữa → trùng. Đây là **nguyên nhân CI đỏ ở commit `45e90662`** (commit đó chỉ đụng file Docker, không gây ra bug — chỉ phơi bày). Sửa theo "Khắc phục" trên sẽ làm test hết flaky **và** đóng race thật.

#### H26. Non-atomic device status transitions enable race conditions and CHECKING-guard bypass

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/device-management/services/device.service.ts:175-337`
- **Bằng chứng:** connectDevice/disconnectDevice/activateDevice and testConnectionExistingDevice read the device with findDeviceById, branch on `device.status`, perform external HTTP side-effects, then call `updateDeviceStatus(id, status)` unconditionally. The transition is a read-modify-write with no optimistic lock or conditional upda…
- **Tác động:** Two concurrent requests (e.g. test-connection + connect, or two test-connection calls) can both pass the `status !== CHECKING` guard and issue conflicting serial/TCP open/close commands to the same physical device, leaving the device record and the workstation hardware in inconsistent states. The CHECKING guard meant to prevent concurrent probing is bypassable.
- **Khắc phục:** Use a conditional atomic update for the state transition, e.g. findOneAndUpdate({ _id, status: <expectedSource> }, { status: CHECKING }) and treat a null result as 'already in progress'. Only perform the external connect/disconnect side-effects after winning the transition.

#### H27. updateSampleAppointment performs no status / state validation before mutating appointment dates

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/sample-management/services/sample.service.ts:437-512`
- **Bằng chứng:** updateSampleAppointment builds matches via findCurrentSampleMatches but never calls any ensureValid*State guard, and the conditional update is issued WITHOUT a fromStatuses guard (matches.map(match => ({ testListId, sampleCode, set: setUpdates }))). It only checks sample.sample_date is set. So appointments can be rewri…
- **Tác động:** A user with sample.edit can move near/far appointment dates on already-completed or canceled tests. Because there is no fromStatuses on the conditional update, the optimistic-concurrency check (matchedCount === matches.length) cannot detect a concurrent status change, so appointment edits race against record/analyze/cancel flows and may apply to stale state. Business invariant 'only adjust appoint…
- **Khắc phục:** Add a state guard (e.g. reject when status >= COMPLETED / == CANCELED) and pass fromStatuses with the expected current statuses into updateTestListsConditionally so the conditional bulkWrite enforces the precondition atomically, mirroring recordSample/analyzeSample/cancelSample.

#### H28. Sequence plugins invoked without seqId — all sequences keyed on undefined/null seqId document

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/category-management/models/test-list.model.ts:90-97 (test-catalogue.model.ts:36-44; consumed at sequence-plugin.ts:41-42 and dynamic-sequence-plugin.ts:45-46)`
- **Bằng chứng:** Models register `plugin(sequencePlugin, { fields: { test_list_code: {...} } })` with NO `seqId` option. The plugin calls `SequenceModel.incrementSequence($options.seqId, key)` so seqId is `undefined`, producing `findOneAndUpdate({ seqId: undefined }, { $inc: { seq_test_list_code: 1 } }, { upsert })`. Every model lackin…
- **Tác động:** All counters for all models that omit seqId live in a single Sequence doc, distinguished only by field key (`seq_test_list_code`, `seq_test_catalogue_code`, etc.). Field-key namespacing avoids cross-model number collisions, but it is fragile: a single hot document becomes a write hotspot/contention point for every code-generating model, and the upsert-on-null is unconventional and easy to break (a…
- **Khắc phục:** Pass an explicit unique `seqId` (e.g. `seqId: 'TestList'`) for every plugin registration, or make the plugin derive seqId from the collection/model name and fail fast if undefined. Verify the existing single shared doc is migrated correctly.

#### H29. Re-submitting device results duplicates device_value unboundedly and desyncs completion logic

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:console` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/console/services/console.service.ts:496-513`
- **Bằng chứng:** On the existing-result path: filteredResults = [...existingDeviceValues, ...filteredResults] (502), but the update pushes mappedResults, not filteredResults: $push: { device_value: { $each: mappedResults } } (506-507). mappedResults is the full unfiltered payload (built at 421-429) and is appended every call with no de…
- **Tác động:** An analyzer that re-sends results for the same barcode/sample (retry, duplicate transmission, operator re-run) appends duplicate indicator entries to device_value every time, growing the array without bound. Because the document is read-modify-write across two stores, two concurrent submissions can both read the same existingTestResult and both push, double-writing. device_value (mappedResults) an…
- **Khắc phục:** Decide one canonical set to persist and reuse it for both the $push and the completion check. De-duplicate by lis_lab_indicator_id (e.g. replace-by-key or $pull-then-$push within the transaction, or model device_value keyed by indicator). Guard against re-submission of an already-COMPLETED sample. assertTestResultCanReceiveDeviceValue only blocks REVIEWED/SENT, not repeated IN_REVIEW writes.

#### H30. Reference-integrity usage checks run OUTSIDE the transaction in updateTestIndexById, creating a TOCTOU race that can corrupt denormalized index_name

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:test-index` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-index/services/test-index.service.ts:146-208`
- **Bằng chứng:** validateUniqueTestIndexCode + getUsage (lines 164-172) run BEFORE session.startTransaction() (line 175). syncTestListIndexName (line 192-198) updates denormalized index_name on TestListModel inside the transaction, but the read of which TestLists reference this index is not serialized against concurrent test-list edits…
- **Tác động:** Two concurrent operations (e.g. a test-list adding this index + an index_name update, or a code-change guarded by getUsage) can interleave: the usage check can pass while a referencing document is being created, so a code change proceeds on a now-referenced index, or a newly-added test_indices subdocument keeps a stale index_name. Denormalized reference data drifts out of sync. The transaction onl…
- **Khắc phục:** Perform the uniqueness and usage checks inside the same session/transaction (read with the session) and rely on a consistent snapshot, or re-validate usage after acquiring the transaction. For the code-change guard, treat the read+write as one atomic unit under the session.

#### H31. uncaughtException/unhandledRejection handler force-exits the process on every rejection and has wrong signature

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** high
- **Vị trí:** `backend/src/server.ts:32-56`
- **Bằng chứng:** unExpectedErrorHandler returns (error: Error) => { logger.error(...); exitHandler(server); } and is registered for BOTH 'uncaughtException' and 'unhandledRejection'. exitHandler closes the HTTP server, closes Mongo, and calls process.exit(0).
- **Tác động:** Any single unhandled promise rejection anywhere in the app (e.g. a transient DB hiccup, a background .catch that was missed) tears down the entire server with exit(0), causing availability loss / crash-loops in prod. The 'unhandledRejection' callback actually receives (reason, promise), not an Error, so logging may lose context. exit(0) (success code) on a crash also defeats process-manager restar…
- **Khắc phục:** For unhandledRejection, log with the correct (reason, promise) signature and do NOT necessarily exit (or exit with non-zero). Reserve hard shutdown for uncaughtException. Use distinct handlers; on fatal shutdown exit with code 1, and add a watchdog timeout so server.close() hanging cannot block shutdown forever.

#### H32. Integration/regression/smoke tests run destructive deleteMany against a real, non-isolated Mongo (no in-memory DB, no enforced test DB)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** high
- **Vị trí:** `backend/src/__tests__/helpers/db.ts:7-11`
- **Bằng chứng:** connectTestDb() does `mongoose.connect(env.MONGO_DB_URI)`; jest.env.ts only sets NODE_ENV="dev". A committed .env has an active MONGO_DB_URI (line 4 uncommented). Cleanup helpers run `deleteMany({ ... new RegExp(`^${runId}`) })` plus `created_by: {$in: trackedUserIds}` across TestRequest/Sample/Patient/Device/User/etc.
- **Tác động:** All ~14 DB-backed suites connect to whatever MONGO_DB_URI resolves to and issue real deletes. If that URI ever points at a shared/staging/clinical DB, running the suite mutates/deletes production-like data. There is no mongodb-memory-server dependency and no separate TEST_MONGO_DB_URI, so isolation depends entirely on a developer's local .env.
- **Khắc phục:** Add mongodb-memory-server (devDependency) and spin it up in a globalSetup, OR require a dedicated TEST_MONGO_DB_URI and hard-fail in jest.env.ts if it is missing or equals the prod URI. Never let tests fall back to MONGO_DB_URI.

#### H33. Coverage is collected but never enforced — no coverageThreshold gate

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** testing · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** high
- **Vị trí:** `backend/jest.config.ts:19-24`
- **Bằng chứng:** `collectCoverage: true` and `coverageDirectory: 'coverage'` are set, but there is no `coverageThreshold` key anywhere (grep for coverageThreshold returns nothing). package.json has a `test:coverage` script but no minimum.
- **Tác động:** Coverage numbers are produced but a regression that drops coverage (e.g. a new untested security branch) passes CI/local runs silently. Collecting coverage on every default `jest` run also slows the suite for no enforced benefit.
- **Khắc phục:** Add a `coverageThreshold` (e.g. global 70-80% plus higher per-path thresholds for src/middleware and src/services/auth.service.ts). Consider turning off collectCoverage by default and only enabling it in the test:coverage script.

#### H34. No CI workflow and no functioning pre-commit hook — tests/lint are never automatically enforced

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** testing · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** high
- **Vị trí:** `backend/package.json:12-19`
- **Bằng chứng:** package.json declares `"prepare": "husky install"` and husky is a devDependency, but there is no `.husky/` directory in backend or repo root, no git core.hooksPath configured, and `.github/` contains only ISSUE_TEMPLATE (no workflows). No .gitlab-ci.yml exists.
- **Tác động:** Nothing runs `npm test` or `npm run lint` automatically before commit, push, or merge. The high-quality regression/security suites only protect the codebase if a developer remembers to run them manually. Security-hardening regressions can be reintroduced without detection.
- **Khắc phục:** Add a CI workflow (GitHub Actions) that runs lint + `npm run test:coverage` against an ephemeral Mongo service, and either commit working `.husky/pre-commit` (lint + targeted unit tests) or remove the misleading `prepare` hook.

#### H35. HMAC HIS-auth negative cases (bad signature, replay/nonce reuse, clock skew, missing headers) are not tested

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** testing · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** high
- **Vị trí:** `backend/src/__tests__/integration/his/his-flow.integration.test.ts:223-463`
- **Bằng chứng:** All HIS tests sign requests correctly via signHisRequest() and assert business outcomes (200/201/404/409). No test sends a tampered x-his-signature (expect 401 "Chu ky HIS khong hop le"), reuses a nonce (expect 401 "HIS nonce da duoc su dung"), uses a stale timestamp (>5min skew), an invalid client id, or omits HMAC he…
- **Tác động:** The replay-protection and signature-verification logic — the entire security boundary for the unauthenticated HIS ingestion endpoint that creates clinical test requests — has no regression guard. A change that weakens timingSafeEqual, drops the nonce uniqueness write, or widens clock skew would pass the suite.
- **Khắc phục:** Add HIS negative tests: tampered signature -> 401, duplicate nonce within TTL -> 401, timestamp outside MAX_CLOCK_SKEW_MS -> 401, malformed nonce, and missing headers. Assert the replay nonce document is persisted on success.


### 🟡 TRUNG BÌNH (65)

#### M1. God file: test-request.service.ts (1379 lines) mixes querying, template data prep, DOCX render and PDF conversion

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** architecture · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:760-847 (exportDoc), 849+ (prepareTemplateData)`
- **Bằng chứng:** wc -l = 1379; exportDoc + prepareTemplateData handle file I/O and rendering inline.
- **Tác động:** A single service owns repository orchestration, report template resolution, Docxtemplater rendering, and shelling out to docx2pdf-converter. High complexity, hard to test, and couples report generation to core test-request business logic. test-result.service.ts (635 lines) and device.service0.ts (634) show the same accretion pattern.
- **Khắc phục:** Extract a dedicated ReportRenderingService (DOCX+PDF) and keep test-request.service.ts focused on domain orchestration.

#### M2. unique index on optional code field without sparse/partial filter

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** data-modeling · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/category-management/models/test-catalogue.model.ts:7 (test-list.model.ts:44-47)`
- **Bằng chứng:** `test_catalogue_code: { type: String, unique: true }` and `test_list_code: { type: String, unique: true }`. Both fields are optional in the zod schema (`.optional()`), and the code is only populated by the pre('save') sequence plugin.
- **Tác động:** If any document is ever created on a path that bypasses the pre-save hook (e.g. insertMany without the plugin firing, bulk migration, or a future create that sets code undefined and the hook is skipped), a non-sparse unique index treats missing code as `null` and rejects the SECOND null with E11000. The current design 'works' only because the plugin always fills the field; it is one refactor away …
- **Khắc phục:** Add `sparse: true` (or a partialFilterExpression on `{ code: { $exists: true } }`) to the unique index to make the constraint robust to absent values, and document that codes are mandatory-by-plugin.

#### M3. Express 4 + body-parser used while Express 5 is current; @types/express pinned to v5 (type/runtime mismatch)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** dependencies · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/package.json:express: ^4.21.1, body-parser: ^1.20.3, devDependencies @types/express: ^5.0.0`
- **Bằng chứng:** npm audit: express 'range':'4.21.0 - 4.22.1' via qs; package.json has express ^4 but @types/express ^5.
- **Tác động:** Runtime is Express 4.x (resolves into the qs DoS advisory GHSA-q8mj-m7cp-5q26, moderate) but the type definitions are @types/express ^5.0.0, a known-mismatched combination that can mask real API differences and produce subtly wrong types. Standalone body-parser is redundant in Express 4.16+ (express.json/urlencoded exist) and is a second copy of qs.
- **Khắc phục:** Either upgrade to Express 5 (and align @types/express) or pin @types/express to ^4 to match the 4.x runtime. Drop the standalone body-parser dependency in favor of express.json/express.urlencoded (middleware.ts already uses express.json).

#### M4. Pervasive 'as any' and untyped actor/userId plumbing in security-critical service layer

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/system-management/services/user.service.ts:206-211,250-256,287-289,472-473 (and role.service.ts:170-176, permission.service.ts:137-141, repositories cast via 'as any')`
- **Bằng chứng:** const repository = this.userRepository as any; createUser = async (actorInput:any, ...); importUsers(userId:any,...); 'typeof repository.findX === "function"' feature-detection.
- **Tác động:** Authorization decisions (grantAll, permission sets, last-admin guards) flow through any-typed values and runtime feature-detection of repository methods. A typo or a missing method silently degrades a security check to a no-op (e.g. assertKeepsActiveGrantAllUser returns early if the method is absent). This is fragile for code that gates privilege escalation.
- **Khắc phục:** Type ActorContext end-to-end, declare the repository methods on the class/interface, and remove the 'typeof x === function' guards so missing methods are compile errors rather than silent skips.

#### M5. createTestRequest and createTestRequestFromHIS are ~210 near-duplicate lines; updateTestRequest is a 330-line method with deep nesting

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:195-643, 960-1299`
- **Bằng chứng:** createTestRequest (195-422) and createTestRequestFromHIS (424-643) duplicate the entire sample-grouping/test-list-expansion/test-request-assembly logic with only the patient-resolution and code-source differing. updateTestRequest (960-1299) mixes status gating, diff computation, sample reuse, and patient update in one …
- **Tác động:** High change-risk: a fix to sample assignment or status logging must be made in 2-3 places and can drift (e.g. createTestRequest sets created_by on samples, the HIS variant does not). Hard to test and reason about; bugs like the stale-snapshot race are easy to miss.
- **Khắc phục:** Extract shared private helpers (buildTestListAndSampleData, assembleTestRequestDoc) used by both create paths; split updateTestRequest into addTestLists/removeTestLists/updateMeta/updatePatient helpers. Replace `any[]` test-list params with the existing ITestListDoc types.

#### M6. Dead duplicate legacy service device.service0.ts with weaker, divergent logic

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/device-management/services/device.service0.ts:1-635`
- **Bằng chứng:** device.service0.ts defines a second full `DeviceService` class that is imported nowhere (grep for 'service0' returns no importers). It uses non-transactional createDevice (single create + separate workstation update, lines 241-254), lacks the busy/used-by-sample guards present in device-crud.service.ts, and has subtly …
- **Tác động:** Two diverging implementations of the same domain logic invite a developer to wire up or copy the unsafe version, reintroducing the data-integrity bugs (orphaned device without workstation back-reference) that the live transactional version was written to fix. It also doubles the maintenance/review surface.
- **Khắc phục:** Delete device.service0.ts (it is fully superseded by device.service.ts + the device-*.service.ts split). If kept for reference, move it out of src/ so it cannot be imported or compiled.

#### M7. Wrong/misleading permission used on sample listing endpoints

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/sample-management/routes/sample.route.ts:24,34`
- **Bằng chứng:** GET '/' and GET '/device-usage-stats' both require Permissions.LIST_ALL_TEST_REQUESTS ('test_request.list_all') rather than a sample-scoped permission. A SAMPLE-scoped LIST permission would be expected here.
- **Tác động:** Permission coupling: granting visibility of the sample worklist and device-usage analytics is tied to the test-request listing permission, so a role designed to see samples but not raw test requests cannot be expressed, and vice-versa. Reviewers and admins are misled about what the route gates.
- **Khắc phục:** Introduce/assign a sample-specific list permission (e.g. SAMPLE.LIST or LIST_ALL_SAMPLES) for these routes, or confirm intentionally shared and document it.

#### M8. Service methods pass Mongoose documents as 'any' and reach into populated fields untyped

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:console` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/console/services/console.service.ts:74-97, 342-348, 440-453`
- **Bằng chứng:** assertDeviceBelongsToKeyWorkstation(device: any, ...), getCurrentSampleTestLists(testRequest: any, ...) and getCurrentSampleTestLists each filter/map over testList: any. existingDevice from findExtendedDeviceByDeviceCode is consumed with workstation.workstation_link / technical_link without a typed populated shape; tes…
- **Tác động:** Type-safety holes mean a schema change (renaming workstation_link, test_execution shape, status field) compiles cleanly but fails at runtime on machine traffic. The optional-chaining in assertDeviceBelongsToKeyWorkstation (device.workstation?._id?.toString?.()) silently degrades to a ForbiddenError rather than surfacing a real data problem.
- **Khắc phục:** Introduce populated interfaces (like sample.repository's IDevicePopulated/ISamplePopulated) for device, testRequest and testLists, and type the private helpers. Replace 'any' with those types so refactors are caught at compile time.

#### M9. Access-history audit logging is per-route opt-in and writes fire-and-forget; monkey-patches res.json

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/middleware/access_log.middleware.ts:111-152`
- **Bằng chứng:** res.json is monkey-patched per request to capture the body; on 'finish' it calls accessHistoryService.createAccessHistory(...).catch(...) fire-and-forget. The middleware is added per-route, not globally.
- **Tác động:** Audit-trail completeness is not guaranteed: any route that forgets the middleware logs nothing, and any DB write failure for the audit row is swallowed (only logged), so audit gaps are invisible. Buffering the full response body in memory for every request adds overhead for large responses.
- **Khắc phục:** Apply access logging globally in configureMiddleware (after auth populates req.userData) rather than per-route, or enforce via a route factory. Avoid buffering full response bodies. Surface audit-write failures to monitoring, not just a log line.

#### M10. Dead empty 'test' module (5 zero-byte files) committed to src

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test/:controllers/test.controller.ts, services/test.service.ts, models/test.model.ts, routes/test.routes.ts, config/test.config.ts (all 0 bytes)`
- **Bằng chứng:** wc -l reports 0 for all five files; no imports reference the test module.
- **Tác động:** An entire scaffolded module is empty and not wired into index.route.ts. It is pure dead code that pollutes the module tree, confuses the layered-pattern reading, and risks someone wiring an unguarded router later.
- **Khắc phục:** Delete backend/src/modules/test/ entirely.

#### M11. Dead duplicate device service: device.service0.ts (634 lines) is never imported

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/device-management/services/device.service0.ts:1-634`
- **Bằng chứng:** grep for 'device.service0'/'DeviceService0' returns no importers; device.controller.ts imports DeviceService from device.service.ts which constructs DeviceCRUDService.
- **Tác động:** Only device.service.ts (which delegates to device-crud.service.ts) is wired into device.controller.ts. device.service0.ts is an older monolithic copy of the same CRUD/connection logic with its own `as any` casts and query-building, never referenced in src or tests. It is the largest single file in the module and duplicates business rules that can silently drift from the live code.
- **Khắc phục:** Delete device.service0.ts. If any logic there is newer than device-crud.service.ts, port it first, then remove.

#### M12. Pervasive `as any` to dodge populated-document typing (65 occurrences outside tests)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/src/services/auth.service.ts:69, 95-96, 178; plus device-crud.service.ts 122-189, role/permission/user.service.ts repository casts, auth.middleware.ts:47`
- **Bằng chứng:** const payload = jwt.verify(token as string, jwtconfig.accessSecret) as any; ... user.roles.map(r => (r as any).name)
- **Tác động:** JWT payloads (`jwt.verify(...) as any`) and populated Mongoose docs are repeatedly cast to any, defeating strict mode for exactly the auth/role data that drives authorization. Mistyped role/permission access (e.g. `(r as any).grant_all`) would compile even if the shape changed, risking silent authZ bugs. Several services also cast the whole repository to any (`this.userRepository as any`) to call …
- **Khắc phục:** Define a typed JwtAccessPayload interface and use `jwt.verify(...) as JwtAccessPayload`. Type populated results with Mongoose generics (HydratedDocument / lean<T>) and add the missing repository methods to the base/derived interface instead of casting to any.

#### M13. GET /samples (list-by-status) is the only sample route without accessHistoryMiddleware

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/sample-management/routes/sample.route.ts:20-27`
- **Bằng chứng:** this.router.get('/', [authMiddleware, permissionMiddleware([LIST_ALL_TEST_REQUESTS])], ...) — accessHistoryMiddleware is omitted here, whereas /device-usage-stats (line 30-37) and every mutation route include it, and the entire sample-type router attaches it on all routes.
- **Tác động:** Reads of the full sample worklist (which include patient PII via patient_infor) leave no entry in the access-history audit trail, creating an audit gap and inconsistency with the rest of the module. In a clinical/LIS context, who viewed patient-linked sample data is typically auditable.
- **Khắc phục:** Add accessHistoryMiddleware to the GET '/' route for consistency and audit completeness, or document why list reads are intentionally excluded.

#### M14. No service-level logging for state-changing or failed category operations

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/category-management/services/test-catalogue.service.ts:64-131 (entire file; test-list.service.ts entire file)`
- **Bằng chứng:** createTestCatalogue / update / delete and the test-list create/update/delete (including transaction abort at test-list.service.ts:237-242, 361-366) contain no logger calls. On `catch (error) { await session.abortTransaction(); throw error; }` the abort is silent.
- **Tác động:** Audit trail for who created/updated/deleted catalogues relies solely on the generic access_log middleware (which records the HTTP request) — there is no domain-level log of the transaction abort reason, the affected catalogue IDs, or the membership ($addToSet/$pull) changes. Debugging a failed multi-document write or a partial integrity issue has no contextual log.
- **Khắc phục:** Add winston logging (with requestId from req) at least on transaction abort and on delete/update of catalogues, including the entity id and userId. The access middleware covers the request envelope but not the business-level outcome.

#### M15. No domain logging on console state-changing actions (workstation creation, result ingestion, device connect/disconnect)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `mod:console` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/console/services/console.service.ts:252-318, 320-596`
- **Bằng chứng:** createWorkstationFromConsole, createTestResultFromConsole and the close/activate flows contain no logger calls; errors are only re-thrown (catch { abortTransaction; throw }). The only record is the generic access_log.middleware entry (status + sanitized body field names). A leftover console.log is commented at 558.
- **Tác động:** When a result write conflicts (ConflictError at 583), a workstation call times out (BadGatewayError), or a key is reused, there is no structured, correlated log of which device/sample/key/workstation was involved. Incident triage on machine integration depends solely on the access-history row, which redacts the body to field names. Audit trail for who wrote which result is thin.
- **Khắc phục:** Add winston logs (with req.requestId / key prefix-suffix, device_code, sample_code) at key transitions: workstation created, result accepted/rejected, device check started/finished, external workstation call failures. Keep the existing key masking; never log the raw api-key.

#### M16. Access-log directory computed once at boot, so daily rotation breaks for long-lived processes; no file logs in dev

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** high
- **Vị trí:** `backend/src/config/logger.ts:116-121,284-308`
- **Bằng chứng:** todayLogDir is computed once at module load (lines 116-121) and passed as the fixed path to the rotating access.log stream (lines 284-287). File transports are only added when isProduction (lines 189-198).
- **Tác động:** A long-running process keeps writing access logs into the start-day folder even after the date rolls over, silently breaking daily partitioning. No file logs in dev means local incident forensics are console-only/ephemeral.
- **Khắc phục:** Use the rotating-file-stream date templating (filename function/%DATE%) instead of a precomputed todayLogDir so rotation follows wall-clock, not boot time. Optionally enable file logging in dev at lower retention.

#### M17. Access-log skip for health checks never matches the real path (double logging + audit noise)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** high
- **Vị trí:** `backend/src/config/logger.ts:305-308`
- **Bằng chứng:** accessLogger = morgan(logFormat, { stream, skip: (req) => req.path === '/health' }). The router is mounted at app.use('/api/', rootRouter), so the health endpoint is /api/health; at the app-level morgan middleware req.path is '/api/health', so the skip predicate is always false.
- **Tác động:** Every health/liveness probe (often once per second per probe) is written to access.log, inflating log volume and rotation churn. The intended noise-suppression does not work.
- **Khắc phục:** Match the actual mounted path: skip when req.path==='/api/health' (and the root probe), or use req.originalUrl. Consider also skipping in the access-history DB middleware.

#### M18. Failed and successful logins are not distinctly auditable; auth bodies fully redacted so actor is 'anonymous'

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** high
- **Vị trí:** `backend/src/services/auth.service.ts:116-169`
- **Bằng chứng:** login() throws ForbiddenError on bad credentials and emits no auth-specific log. The generic access-log middleware fully redacts /api/auth bodies (FULL_REDACT_API_PREFIXES includes '/api/auth') and, for a failed login, resolveAccessActor returns {type:'anonymous', display:'Unknown'} because req.userData is unset. So a …
- **Tác động:** Brute-force / credential-stuffing detection and 'which account is being targeted' analysis are impossible from logs. Successful vs failed authentication cannot be reliably distinguished or attributed to a username.
- **Khắc phục:** Emit a dedicated structured auth event (login_success / login_failure) in AuthService.login with the attempted username, source ip, requestId, and outcome (without logging the password). Feed it into the audit trail so security monitoring/alerting can act on it.

#### M19. Errors are logged centrally but also re-logged in services before rethrow (duplicate log entries)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/system-management/services/system-config.service.ts:666-771`
- **Bằng chứng:** Several service methods do logger.error('Error ...', error); throw error; (e.g. getReportTemplates 669-672, setDefaultReportTemplate 700-703, deleteReportTemplate 745-748, saveReportTemplateLegacy 767-770). The error then propagates to errorHandlerMiddleware (backend/src/middleware/error-handler.middleware.ts:60-64) wh…
- **Tác động:** The same error appears twice in logs, once without request context (no requestId/route) and once with - noisy, and the duplicate makes error-rate metrics double-count. The central handler is the single correct place to log.
- **Khắc phục:** Remove the service-level logger.error+rethrow for errors that bubble to the global handler; let errorHandlerMiddleware be the single logging point (which already attaches requestId/method/url). Reserve service logs for cases that are caught and swallowed.

#### M20. No metrics/Prometheus endpoint; no RED/uptime instrumentation

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** high
- **Vị trí:** `backend/src/routes/index.route.ts:49-84`
- **Bằng chứng:** Only /api/health exists. No prom-client, /metrics endpoint, request-duration histogram, or error-counter is present anywhere (grep for prom-client/prometheus/metrics returns only health and rate-limit references). Response time is computed per-request in the access-log middleware (process.hrtime) but only logged, never…
- **Tác động:** No request-rate/error-rate/latency (RED) metrics for dashboards or alerting; operators cannot see p95 latency, error spikes, or saturation without scraping logs. DB pool saturation and outbound HIS latency are invisible.
- **Khắc phục:** Add prom-client with a default-metrics collector and a histogram around requests (method/route/status), exposed on an internal-only /metrics endpoint. Optionally export Mongo pool and outbound-call latency metrics.

#### M21. Dev console transport dumps full log metadata, which can include request bodies / PII

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/config/logger.ts:125-128`
- **Bằng chứng:** consoleFormat: const metaStr = Object.keys(metadata).length ? `\nMetadata: ${JSON.stringify(metadata, null, 2)}` : ''. The Console transport is enabled when !isProduction and pretty-prints ALL metadata. The access-log middleware (debug) and file-download controller (logger.debug with bodyKeys/contentType) pass request-…
- **Tác động:** In any non-prod environment that handles real patient data (staging/UAT commonly does), arbitrary metadata including request fields is rendered to the console/terminal and CI logs, risking PII leakage outside the redaction path that only protects the DB access-history.
- **Khắc phục:** Apply the same redaction/allow-list to logger metadata as to access-history, or cap/whitelist metadata keys rendered to console. Ensure staging is treated as production for redaction purposes.

#### M22. Audit-trail write failures are swallowed and not covered by any test

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/middleware/access_log.middleware.ts:147-152`
- **Bằng chứng:** `this.accessHistoryService.createAccessHistory(accessData).catch((error) => { logger.error("Failed to write access history", error); })` — a failed audit write only logs and never surfaces. No test asserts behavior when createAccessHistory rejects, and no alerting path exists.
- **Tác động:** For a clinical/lab system the access-history collection is the audit trail. A persistent write failure (e.g. validation error, DB pressure) silently produces gaps in the audit log with no test or alert detecting it. The redaction logic is well-tested, but audit completeness/failure handling is not.
- **Khắc phục:** Add a unit test that injects a rejecting createAccessHistory and asserts the request still completes and the error is logged with request_id/context. Consider a metric/counter on audit-write failures rather than a bare logger.error.

#### M23. Default list/result pagination falls back to unbounded-ish limits and no hard server cap on limit

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:645-685`
- **Bằng chứng:** listAllTestRequests uses page ?? DEFAULT_PAGE (1) and limit ?? DEFAULT_LIMIT (50) but the limit comes from FindQuerySchema; if a large limit is allowed by that schema there is no per-module ceiling. The heavy findAllTestResultWithTestRequest / getTestRequestFullDetails aggregations $unwind test_lists and test_execution…
- **Tác động:** A large client-supplied limit (or unbounded aggregation feeding the $facet) on these multi-$unwind/$lookup pipelines can scan and materialize large result sets in memory on the DB and app, degrading latency for everyone. The getTestRequestFullDetails pipeline is run per export and per details view with several nested $lookups on users/samples/sampletypes.
- **Khắc phục:** Enforce a hard max limit (e.g. 100-200) server-side in FindQuerySchema or per controller; verify indexes back each $lookup foreignField; consider precomputing/denormalizing the report projection to avoid the repeated heavy aggregation on every details/export call.

#### M24. List endpoints perform unbounded .find() when limit is omitted

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/device-management/services/device-crud.service.ts:81-100`
- **Bằng chứng:** listAllDevices/listAllWorkstations/listAllKeys pass page/limit straight to BaseRepository.findAll, which only applies skip/limit when BOTH page and limit are truthy (base.repository.ts:34 `if (page && limit)`). The Find query schema makes limit optional with no default. A request without ?limit returns the entire colle…
- **Tác động:** An authenticated caller can fetch every device/workstation/key in one query (each with multiple .populate() joins), causing large memory/CPU spikes and slow responses as the data grows. For /keys this also dumps every key row.
- **Khắc phục:** Enforce a default and maximum page size in the service or schema (e.g. default limit=20, always apply skip/limit), so no list endpoint can return an unbounded result set.

#### M25. Workstation list eagerly populates full devices array (N+1 / large fan-out)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/device-management/repositories/workstation.repository.ts:19-25`
- **Bằng chứng:** findAll chains `.populate('devices')` with no field projection and no limit, in addition to populating key. Combined with the unbounded-list issue above, listing workstations hydrates every device document for every workstation in the page.
- **Tác động:** For workstations with many devices, this multiplies query cost and payload size and ships full device documents (including technical_link with IPs/ports) in a list view that likely only needs counts or summaries.
- **Khắc phục:** Project only needed device fields (or replace with a count via aggregation) and never populate devices in unbounded list responses.

#### M26. createTestList re-validates/re-fetches referenced docs outside the transaction; validation queries not session-bound

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/category-management/services/test-list.service.ts:200-234 (update: 280-358)`
- **Bằng chứng:** validateSampleType / validateTestCatalogues / buildTestIndexDocs run via Promise.all BEFORE `startSession`, then the transaction does create + updateByIds($addToSet). The existence checks are not part of the transaction.
- **Tác động:** Between validation and commit a referenced test_catalogue or test_index could be deleted, so the transaction can write a TestList referencing now-missing catalogues, or write to catalogues that were concurrently removed. Referential integrity is best-effort, not transactional. (deleteTestCatalogue does guard via existsByCatalogueId, which mitigates the delete side but not concurrency.)
- **Khắc phục:** Either pass the session into the validation reads (read-your-writes consistency) or accept the window and document it. At minimum the catalogue-membership $addToSet/$pull and the create should be the only thing that can fail; consider verifying catalogue existence inside the transaction.

#### M27. findTestRequestBySampleCode and findExtendedDeviceByDeviceCode load full non-lean documents on the hot machine path

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `mod:console` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/console/services/console.service.ts:326-329, 431-434, 625-628`
- **Bằng chứng:** createTestResultFromConsole calls findExtendedDeviceByDeviceCode (3 populates, no .lean(), no projection: device.repository.ts:59-69) and findTestRequestBySampleCode (full doc, no projection/lean: test-request.repository.ts:82-86). getDeviceTestIndexFromConsole repeats findSampleByCodeWithDevice + findTestRequestBySamp…
- **Tác động:** Every analyzer result/device-test-index call hydrates a full TestRequest (potentially large nested arrays) plus a 3-level-populated Device into Mongoose documents with getters/setters, then iterates them in JS. Under bench/analyzer fan-out this is meaningful CPU/GC on the request thread and extra wire bytes that are never written back.
- **Khắc phục:** Use .lean() and projections on these read paths (only test_lists fields needed + filter test_execution server-side). The query on 'test_lists.test_execution.sample_code' should be backed by a matching index; verify it exists on TestRequest.

#### M28. Mongoose connection does not set autoIndex:false in production; indexes auto-built on every prod boot

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** high
- **Vị trí:** `backend/src/config/mongoose.ts:13-17`
- **Bằng chứng:** connect() is called with only serverSelectionTimeoutMS, maxPoolSize, minPoolSize. No autoIndex option is passed, so Mongoose's default autoIndex:true applies. No grep hit for autoIndex/autoCreate anywhere in src/.
- **Tác động:** On every production startup Mongoose attempts to build all schema indexes against the live DB. On large collections this causes startup latency, background index build load, and can mask missing-index issues. It is the documented Mongoose anti-pattern for production.
- **Khắc phục:** Pass autoIndex: !isProductionEnv() (or false in prod) to connect(), and manage index creation via an explicit migration/syncIndexes step. Also consider setting socketTimeoutMS and connectTimeoutMS explicitly.

#### M29. findSamplesByStatus aggregation does early $unwind/$lookup before facet pagination and uses regex search on unindexed nested fields

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/repositories/test-request.repository.ts:264-495`
- **Bằng chứng:** Pipeline $unwinds test_lists, $lookup samples, $lookup sampletypes, double $group, then post-group $match with $regex on patient_infor.patient_name / patient_infor.patient_code / test_request_code / sample_code (case-insensitive), and only then $facet with $sort/$skip/$limit. The search/patient_code/sample_code $match …
- **Tác động:** List endpoint processes the full filtered+grouped working set before applying search and pagination. Case-insensitive $regex on these fields cannot use an index, so search degrades to a scan of the post-group stream. On a large test_requests collection this is a slow list query.
- **Khắc phục:** Push the most selective $match (priority/date/canceled and anchored search) to the very first stage so it can use indexes, narrow before $unwind, and prefer prefix-anchored regex or a text index for search. Add an index supporting patient_infor.patient_name lookups.

#### M30. No index supporting patient_name search used by sample/test-request list aggregations

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/models/patient.model.ts:44-50`
- **Bằng chứng:** patient.model.ts declares only a unique index on patient_code (implicit) and a sparse index on external_patient_code. test-request.model.ts indexes patient_infor.patient_code and patient_infor.external_patient_code but NOT patient_infor.patient_name, which is regex-searched in listAllTestRequests (buildSearchFilter on …
- **Tác động:** Name-based search across test requests/samples cannot use an index and scans matched documents. Bounded by other filters but still a recurring slow path on a primary listing screen.
- **Khắc phục:** Add a text index (or at least a regular index for prefix search) covering patient_infor.patient_name on test-request, consistent with the existing user_text_search_idx / access_history_text_search_idx pattern, and switch search to it.

#### M31. BaseRepository.findAll always populates created_by/updated_by on every list query

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** high
- **Vị trí:** `backend/src/repositories/base.repository.ts:39-50`
- **Bằng chứng:** findAll() unconditionally chains .populate(created_by) and .populate(updated_by) for every list endpoint (test-index, test-request, access-history, users, etc.), even when the caller does not need audit-user names.
- **Tác động:** Each list page triggers two extra populate round-trips (an $in query into users) regardless of need. For high-traffic list endpoints (access-history especially) this doubles/triples the query count per page.
- **Khắc phục:** Make the created_by/updated_by populate opt-in (a parameter) so endpoints that don't render those fields skip it. access-history list in particular does not need user-doc population.

#### M32. Access-log middleware buffers the entire JSON response body in memory for every request

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/middleware/access_log.middleware.ts:112-152`
- **Bằng chứng:** res.json is monkey-patched to capture responseBody=body for every request, retained until res 'finish'. Only responseBody?.message is later persisted, but the whole body object is held in memory meanwhile.
- **Tác động:** For large list/export responses this keeps a second reference to the full payload until the response finishes, increasing peak memory and GC pressure under load, while almost none of it is used (only .message).
- **Khắc phục:** Capture only what is needed: wrap res.json to read body?.message (or a small status field) instead of retaining the entire body reference; or skip capture entirely for GET responses where message isn't used.

#### M33. Synchronous fs.readFileSync of report template blocks the event loop per report request

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:773 (fs.readFileSync(templatePath, 'binary')), also 797 writeFileSync / 817 readFileSync in PDF path`
- **Bằng chứng:** const content = fs.readFileSync(templatePath, 'binary'); ... fs.writeFileSync(tempDocxPath, buffer); buffer = fs.readFileSync(tempPdfPath);
- **Tác động:** exportDoc runs on the request thread and uses synchronous fs reads/writes for the template and temp PDF files. Under concurrent report generation this serializes the Node event loop, degrading latency for ALL requests, not just report ones. PizZip parsing and Docxtemplater render are also CPU-bound on the main thread.
- **Khắc phục:** Use fs.promises (await readFile/writeFile) and consider offloading DOCX→PDF and heavy rendering to a worker thread or queue. Cache the parsed template buffer keyed by template path/mtime.

#### M34. JWT verification does not pin the signing algorithm (algorithm-confusion exposure)

- **Độ tin cậy:** 🛠️ **Đã hiệu chỉnh severity (kiểm chứng thủ công)**
- **Hạng mục:** security · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/middleware/auth.middleware.ts:44-47 (and src/services/auth.service.ts:69,178; src/utils/jwt.ts:8-10)`
- **Bằng chứng:** jwt.verify(token, jwtconfig.accessSecret) as any — no { algorithms: [...] } option; signJwt() also does not set algorithm.
- **Tác động:** jsonwebtoken accepts any algorithm the token header declares. If a token with alg:none or an unexpected algorithm is crafted, or if the access/refresh secrets are ever reused in an RS/HS-mixed context, verification can be bypassed. This is the security-critical auth core for the whole LIS.
- **Khắc phục:** Explicitly pass { algorithms: ['HS256'] } to every jwt.verify call and set algorithm:'HS256' in signJwt options. Reject tokens whose header alg differs.
- **Ghi chú kiểm chứng:** ĐÃ KIỂM CHỨNG. Hạ HIGH→MEDIUM: secret là HS256 đối xứng nên alg-confusion (RS→HS) không khả thi và `alg:none` bị từ chối mặc định. Vẫn nên pin `algorithms:['HS256']` (defense-in-depth, rất rẻ).

#### M35. Self status/role lockout guard bypassable in CSV import via duplicate username rows interacting with self-check by username only

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/system-management/services/user.service.ts:660-707 (importUsersHardened update branch)`
- **Bằng chứng:** Self-role-change is blocked only when actor.userId === existingUser._id and roleColumnPresent; status self-lock is NOT blocked in CSV import at all (the changeManyUserStatus/changeUserStatus self-guards are not replicated here). A row matching the actor's own username with a Trang thai column can deactivate the actor's…
- **Tác động:** An admin (or attacker with EDIT_USER+CHANGE_STATUS_USER) can disable their own or the last admin's account through import-csv, partially circumventing the self-lock protections enforced on the dedicated status endpoints. assertKeepsActiveGrantAllUser mitigates the last-admin case but per-row self-deactivation is still allowed.
- **Khắc phục:** Replicate the self-status/self-disable guard from changeUserStatus inside the CSV import update branch (reject status change on a row whose resolved user is the actor).

#### M36. setConfig falls back to case-insensitive regex match enabling unintended overwrite of differently-cased keys

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/system-management/services/system-config.service.ts:504-509`
- **Bằng chứng:** existingConfig = findOne({ key }); if(!existingConfig) existingConfig = findOne({ key: { $regex: new RegExp('^'+escapeRegExp(key)+'$','i') } });
- **Tác động:** A request for key 'Foo' will silently update an existing 'foo' document. Combined with assertCustomConfigKey allowing [A-Za-z0-9_.-], this lets a caller overwrite a config they did not name and produces non-deterministic key collisions. escapeRegExp is applied (good), so no ReDoS/injection, but the case-insensitive overwrite is a correctness/authorization-scoping hazard.
- **Khắc phục:** Drop the case-insensitive fallback; treat keys as case-sensitive and rely on the unique index + upsert. If case-insensitivity is desired, normalize keys to a canonical case before storage.

#### M37. Access-history list response retains full request_body for non-redacted API prefixes

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/system-management/utils/access-history-redaction.util.ts:5-18,73-136 and services/access-history.service.ts:79`
- **Bằng chứng:** Only FULL_REDACT_API_PREFIXES (/api/auth,/api/users,/api/config,/api/console) get MULTIPART_REDACTED_BODY; FIELD_SUMMARY_API_PREFIXES get field-name summary; any API not in either list also returns MULTIPART_REDACTED_BODY. But the lists are prefix-based and maintained by hand.
- **Tác động:** If a state-changing route outside these hardcoded prefixes ever logs a body containing secrets (tokens, HMAC, patient PII), the access-history listing (visible to anyone with LIST_ALL_ACCESS_HISTORY) and the stored document will expose it. The redaction allowlist is fragile and not centralized with the route registry.
- **Khắc phục:** Default to full redaction for ALL bodies and explicitly opt specific safe routes into field-summary; drive the mapping from the route table rather than string prefixes so new routes are redacted by default.

#### M38. No ownership/tenant/department scoping on PHI reads (broad IDOR within an authenticated role)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/routes/test-request.route.ts:61-101`
- **Bằng chứng:** GET /:id, /:id/details, /:id/export, /sample/:sampleCode and patient /code/:patient_code are gated only by coarse permissions (GET_TEST_REQUEST / GET_PATIENT). Controllers/services pass the id straight through with no created_by/department/branch filter (e.g. getTestRequestById -> findExtendedTestRequestById(testReques…
- **Tác động:** Any user holding the permission can read/export ANY patient's full medical record, lab results and insurance info by iterating sequential codes (test_request_code/patient_code/sample_code are predictable sequences: TR/PT/sample). For a hospital LIS this is a PHI confidentiality exposure if the deployment expects per-department/per-branch isolation.
- **Khắc phục:** If multi-department/branch isolation is required, add an ownership/scope filter (created_by, department, or branch on the document) to the read queries and enforce it server-side. If single-tenant by design, document that explicitly. At minimum rate-limit and audit bulk sequential access.

#### M39. HIS ingestion endpoint bypasses all RBAC and creates patients/requests with only shared-secret HMAC trust

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/routes/test-request.route.ts:123-127`
- **Bằng chứng:** router.post("/his", [accessHistoryMiddleware, hisAuthMiddleware], ...createTestRequestFromHIS). hisAuthMiddleware validates a single shared HIS_HMAC_SECRET/client id; createTestRequestFromHIS creates/updates Patient and TestRequest documents with no created_by and full trust of external_patient_code mapping.
- **Tác động:** Anyone who obtains the single HMAC secret can create/modify patient demographics and test orders at will (no per-user attribution; created_by is null for HIS-created patients/requests). Compromise of one secret = full write access to the order/patient store. Patient merge keyed on attacker-supplied external_patient_code can poison/overwrite existing patient demographics.
- **Khắc phục:** Treat the HIS secret as a high-value credential (rotation, per-source keys, IP allowlist). Record provenance (source/client_id) on created Patient/TestRequest docs for audit. Consider constraining which patients an external source may mutate, and alert on demographic overwrites.

#### M40. Key expiry (end_at) not enforced on the create=true (workstation activation) path

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/device-management/middleware/key-auth.middleware.ts:48-86`
- **Bằng chứng:** The `end_at` expiry check (`if (keyExists.end_at && keyExists.end_at < new Date())`) is only inside the `if (!create)` block. For `create=true` (POST /api/console/workstations) only `status === USED` is checked; an UNUSED key with a passed exp is still accepted.
- **Tác động:** An UNUSED key whose intended validity window has lapsed can still be consumed to provision a new workstation. Combined with the long default expiration, this weakens the lifecycle guarantees the key system is meant to provide.
- **Khắc phục:** Apply a consistent freshness/expiry check on the create path as well (e.g., reject keys older than a configured grace window), or document why activation deliberately ignores expiry.

#### M41. No state-change rate limiting / idempotency on sample mutation endpoints (mass status churn)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/sample-management/routes/sample.route.ts:66-101`
- **Bằng chứng:** analyze/:id, /record, /update-appointment, /cancel are all guarded only by authMiddleware + permissionMiddleware([EDIT_SAMPLE]). There is no per-resource ownership concept in the schema (single-tenant by design, acceptable), but any holder of the single coarse sample.edit permission can record/analyze/cancel ANY sample…
- **Tác động:** The whole sample lifecycle collapses to one permission (sample.edit). A compromised or over-privileged technician account can cancel or analyze arbitrary samples lab-wide. Blast radius is the entire sample collection.
- **Khắc phục:** If the lab model requires it, split permissions (record vs analyze vs cancel) so destructive cancel is separately grantable; at minimum document that sample.edit is intentionally lab-wide. Consider auditing cancel separately given it is the destructive path.

#### M42. key-auth middleware does not bind the key to the request's target device/workstation; ownership is only enforced later in the service

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:console` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/device-management/middleware/key-auth.middleware.ts:54-86`
- **Bằng chứng:** For create=false the middleware validates key status, workstation ACTIVE and end_at, but the commented-out client-IP-vs-workstation check (72-79) is disabled ('Giải pháp không phù hợp'). Tenant binding relies entirely on assertDeviceBelongsToKeyWorkstation in the service (console.service.ts:74-88, called at 333/393/623…
- **Tác động:** Any valid, in-date key for ANY active workstation passes the middleware for /test-results and /device-test-index. Cross-workstation access is blocked only because the service compares device.workstation against keyData.assigned_workstation. If a future endpoint forgets that service-level check (the pattern is easy to miss), a key from workstation A can act on workstation B. There is no network-lev…
- **Khắc phục:** Keep the service ownership checks (good defense in depth) but also bind the key to an origin: either re-enable a workstation-IP/allowlist check at the middleware, or require the device_code's workstation to equal assigned_workstation centrally. Remove the dead commented IP block or replace it with a real implementation.

#### M43. CORS allows credentials while permitting requests with no Origin

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/config/cors-options.ts:8-27`
- **Bằng chứng:** isOriginAllowed returns true when origin is undefined (`!origin || ...`) AND corsOptions sets credentials:true. Methods list omits OPTIONS (line 24 commented). The allowlist is matched by exact string includes() against ALLOWED_ORIGINS which in the committed env is http://localhost:3000 (non-TLS).
- **Tác động:** Allowing no-Origin requests is generally fine for non-browser clients, but combined with credentials:true and cookie-based auth it means any tool that omits the Origin header is treated as same-origin for credentialed flows. With a localhost/http origin in prod config, cookies could be sent over plaintext.
- **Khắc phục:** Keep credentials:true only with a strict, non-empty, HTTPS-only allowlist enforced at boot (see env finding). Consider rejecting credentialed requests with no Origin where cookies are involved. Confirm preflight (OPTIONS) is handled; document the no-Origin allowance intent.

#### M44. helmet initialized twice (CSP off then CSP on); HSTS/CORP posture relies on undocumented defaults

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/config/middleware.ts:44-49`
- **Bằng chứng:** app.use(helmet({ contentSecurityPolicy: false })) followed by app.use(helmet.contentSecurityPolicy(cspOptions)). crossOriginResourcePolicy/COEP lines are commented out (45-48) on the assumption they are 'built in'; no explicit strictTransportSecurity config.
- **Tác động:** Calling helmet() twice is redundant and fragile - the second call only sets CSP. The commented-out CORP/COEP lines and absence of explicit HSTS max-age mean actual security headers depend entirely on helmet defaults, easy to silently regress on a helmet major upgrade.
- **Khắc phục:** Configure a single helmet() call passing { contentSecurityPolicy: cspOptions, hsts: { maxAge: 15552000, includeSubDomains: true }, crossOriginResourcePolicy: ... } explicitly rather than two calls plus commented lines. Pin the security-header expectations in a test.

#### M45. Rate limiter global default 10000/15min is permissive; keying on req.ip depends on TRUST_PROXY correctness; auth limiter skips successful requests

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/middleware/rate-limit.middleware.ts:14-30`
- **Bằng chứng:** globalRateLimiter max defaults to env.rateLimit.max || 10000 per 15 min. authRateLimiter uses skipSuccessfulRequests:true with authMax default 100. The limiter keys on req.ip, only trustworthy if TRUST_PROXY is correctly set (default 'false').
- **Tác động:** 10000 req/15min global is weak protection. skipSuccessfulRequests:true means only FAILED logins count; 100 failures/15min/IP is still generous for brute-force. Behind a proxy without TRUST_PROXY set, either every user shares the proxy IP (false positives) or spoofable X-Forwarded-For evades limits.
- **Khắc phục:** Lower the global default and tune per-route. For login, key on username+IP, keep counting failures, and add account lockout/backoff. Document and enforce TRUST_PROXY correctness in prod (fail-fast if unset behind a known proxy).

#### M46. JWT verification does not pin algorithm or issuer/audience and casts payload to any

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/middleware/auth.middleware.ts:44-47`
- **Bằng chứng:** jwt.verify(token, jwtconfig.accessSecret) as any - no { algorithms: ['HS256'] }, no issuer/audience, no clockTolerance. Payload is cast to any then payload.userId/jti/tokenVersion used directly.
- **Tác động:** Relying on library defaults for the algorithm allowlist is fragile and not defense-in-depth. The `as any` cast disables type safety on the payload, allowing silent shape drift; payload.userId is passed to the repo lookup without ObjectId validation.
- **Khắc phục:** Pass { algorithms: ['HS256'] } (and issuer/audience if minted) to jwt.verify. Type the payload with a Zod schema or interface instead of `as any` and validate userId is a valid ObjectId before the repository lookup.

#### M47. express-mongo-sanitize registered before body parser, likely a no-op for request bodies; library is unmaintained

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/config/middleware.ts:40`
- **Bằng chứng:** app.use(ExpressMongoSanitize()) is at line 40, BEFORE express.json()/urlencoded() at lines 58-65. The sanitizer mutates req.body/req.query/req.params, but req.body is not populated until the parser runs afterward.
- **Tác động:** Body payloads may not be sanitized, leaving NoSQL-operator injection ($gt/$ne/$where via nested values) possible where controllers spread req.body/req.query into Mongoose filters. buildSearchFilter escapes regex (good) but exactMatchFields/$in values are taken as-is. express-mongo-sanitize@2.2.0 is unmaintained.
- **Khắc phục:** Register ExpressMongoSanitize AFTER express.json()/urlencoded() so it can sanitize parsed bodies, or replace it. Best: validate every body/query with Zod and never spread req.body/req.query directly into Mongoose filters.

#### M48. Outbound SSRF check misses IPv6 private/ULA/link-local ranges and is DNS-rebinding susceptible

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:security-xcut` · **Confidence (agent):** high
- **Vị trí:** `backend/src/utils/outbound-http-policy.ts:9-66`
- **Bằng chứng:** isPrivateIpHost only parses dotted-quad IPv4 (parts.length !== 4 => returns false) plus a fixed METADATA_HOSTS set; fc00::/7, fe80::/10 and IPv4-mapped IPv6 (::ffff:10.x) are not blocked. Validation is on the URL hostname, not the resolved IP.
- **Tác động:** When no host allowlist is configured (the default outside production; only console.warn in production), an attacker controlling a workstation_link/device technical link could target an internal IPv6 address or a hostname that resolves to an internal IP (DNS rebinding) and reach internal services from the server.
- **Khắc phục:** Make OUTBOUND_HTTP_ALLOWED_HOSTS mandatory in production; extend isPrivateIpHost to reject IPv6 loopback/ULA/link-local and IPv4-mapped IPv6; where feasible resolve the host and validate the resolved IP to defeat rebinding.

#### M49. Weak password policy: minimum length only 6 characters, no complexity

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:security-xcut` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/system-management/validations/user.validation.ts:73-76`
- **Bằng chứng:** CreateUserSchema password: z.string().min(6); UpdateUserSchema password .min(6).optional(); ChangeOldPasswordSchema newPassword .min(6) in auth.validation.ts.
- **Tác động:** For a clinical LIS, a 6-char minimum with no complexity/breach check makes accounts (including ones assignable to admin roles) susceptible to credential guessing/brute force, only partially offset by the auth rate limiter.
- **Khắc phục:** Raise the minimum to >=12 for new/changed passwords; optionally add complexity or a breached-password (k-anonymity) check; keep the auth rate limiter.

#### M50. docx2pdf-converter loaded via require() at request time for PDF export (RCE/command-exec surface)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:799 (const topdf = require('docx2pdf-converter'); topdf.convert(...))`
- **Bằng chứng:** const topdf = require('docx2pdf-converter'); const conversionResult = topdf.convert(tempDocxPath, tempPdfPath);
- **Tác động:** docx2pdf-converter is a low-maintenance package that typically wraps an external office/LibreOffice binary or native conversion; converting attacker-influenced report content (patient/test fields) to PDF on the server is a known template-injection/command-exec risk surface. It is also require()'d lazily inside a method, hiding the dependency from static analysis and from the lockfile-integrity rev…
- **Khắc phục:** Move the import to the top of the module (or behind a feature flag), pin and audit docx2pdf-converter, and sandbox/limit the conversion process. Prefer a maintained, sandboxed PDF pipeline (e.g. headless LibreOffice via a constrained subprocess or a managed service).

#### M51. No test asserts a minimum length/strength on JWT and JWT_REFRESH secrets; env validation allows trivially weak secrets

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/validation/env.validation.ts:37-44`
- **Bằng chứng:** `JWT: z.string({ required_error: ... })` and `JWT_REFRESH: z.string({...})` have no `.min()` constraint, so a 1-character signing secret passes validation. env.config.test.ts covers HIS/Mongo/pool parsing but no test guards JWT secret strength.
- **Tác động:** Weak-crypto config (e.g. JWT='x') would deploy with no failure. A unit test pinning the validation contract would catch accidental weakening of secret requirements — important for an auth system protecting clinical data.
- **Khắc phục:** Add `.min(32)` (or similar) to JWT and JWT_REFRESH in env.validation, and add a test asserting that short/empty secrets are rejected by validateEnv.

#### M52. Refresh-token rotation is a non-atomic read-modify-write enabling token-reuse race / lost sessions

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/services/auth.service.ts:67-114 (refreshToken)`
- **Bằng chứng:** verify -> isTokenBlocked -> findUserByRefreshToken -> generateTokens -> updateUserRefreshToken(user._id, newRefreshToken). No transaction, no atomic compare-and-set on the stored token. Two concurrent refreshes with the same valid token both pass the find and both write, last write wins.
- **Tác động:** Concurrent clients (or a stolen+legit token used in parallel) can race: one client's new refresh token is overwritten, silently logging it out; there is no detection of refresh-token reuse (a hallmark of theft). Old refresh tokens remain valid until natural expiry because they are not blocklisted on rotation.
- **Khắc phục:** Make rotation atomic: findOneAndUpdate({_id, refresh_token: oldHash}, {$set:{refresh_token:newHash}}) and treat a no-match as reuse (revoke all sessions). Blocklist/burn the old refresh jti on every rotation.

#### M53. test_request_code / patient uniqueness checked with read-then-write instead of relying on unique index (TOCTOU race)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:206-217, 433-444`
- **Bằng chứng:** findTestRequestByCode(code) then later createWithTransaction(...). The unique index exists on test_request_code (model line 127-130) but the code relies on the prior findOne to produce a friendly ConflictError; the find is not part of an atomic guarantee.
- **Tác động:** Concurrent creates with the same client-supplied test_request_code both pass the existence check and one fails at the DB unique index with a raw E11000 (code 11000) that is not translated to ConflictError here, surfacing a 500 instead of a clean 409. Bounded (DB index prevents actual duplication) but produces poor errors and noisy 500s.
- **Khắc phục:** Catch error.code === 11000 around the create and rethrow as ConflictError (as the HIS nonce path already does), and treat the unique index as the source of truth rather than the pre-read.

#### M54. createWorkstation cross-collection uniqueness checks run outside the transaction (TOCTOU)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/device-management/services/workstation.service.ts:62-118`
- **Bằng chứng:** findKeyByKeyValue, validateWorkstationExistence (name/link duplicate checks) all execute before `session.startTransaction()`. Only the create + key update are transactional. The duplicate-name/link guard is a separate read, and the unique index on name/workstation_link is the only true backstop.
- **Tác động:** Concurrent createWorkstation calls with the same name/link can both pass the pre-transaction duplicate check; the second insert then fails on the unique index with a raw Mongo duplicate-key error rather than the intended friendly ConflictError. The key-consumption is protected by the conditional update (good), but the name/link path surfaces an unhandled DB error.
- **Khắc phục:** Catch Mongo error code 11000 and translate to ConflictError, and/or move the existence checks to rely on the unique index inside the transaction. The atomic key update (updateWithFilter with status+assigned_workstation filter) is the correct pattern—apply the same rigor to name/link.

#### M55. getDeviceUsageStats mutates caller-supplied Date objects in place

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/sample-management/services/sample.service.ts:423-435`
- **Bằng chứng:** if (startDate) { startDate.setHours(0,0,0,0); } if (endDate) { endDate.setHours(23,59,59,999); } — the Date instances parsed by zod (z.coerce.date()) are mutated directly rather than cloned.
- **Tác động:** Side-effecting input arguments is a latent bug: if these Date objects are ever reused after the call (e.g. logging, response echo, future refactor that passes the same object elsewhere), they silently carry the boundary-shifted time. The DeviceUsageStatsQuerySchema endDate>startDate refinement runs before this, so correctness is currently masked, but the pattern is fragile.
- **Khắc phục:** Clone before mutating: `const start = startDate ? new Date(startDate) : undefined; start?.setHours(0,0,0,0);` and pass the copies to the repository.

#### M56. Non-atomic check-then-create / check-then-update on unique code (TOCTOU race)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/category-management/services/test-catalogue.service.ts:68-82 (and 89-113); test-list.service.ts:190-198, 256-271`
- **Bằng chứng:** createTestCatalogue first does `find({ test_catalogue_code })` then `create(...)`; updateTestCatalogueById does `find(...)` then `updateById(...)`. Two concurrent requests with the same code both pass the existence check before either writes.
- **Tác động:** Under concurrency the conflict check is racy. For test_catalogue_code/test_list_code the DB `unique` index is the real guard, so the second write throws a Mongo E11000 — but that surfaces as an unhandled 500 (generic error) instead of the friendly 409 ConflictError the code intends, and the service logic gives a false sense of safety.
- **Khắc phục:** Rely on the unique index as the source of truth and translate E11000 (code 11000) into ConflictError in a centralized error handler, rather than the pre-check. Keep the pre-check only as a fast-path UX optimization.

#### M57. device_value persists raw, untransformed payload while comment shows result_value intentionally disabled

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:console` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/console/services/console.service.ts:404-429, 480-525`
- **Bằng chứng:** resultItems = results.data ?? []; mappedResults applies deviceTestIndexMap.get(...)! (non-null assertion, 421-428). filteredResults is narrowed to allIndexCodes (480-482) but device_value is stored from mappedResults (the wider set), and result_value writes are commented out (508, 521). The mapping uses the non-null '!…
- **Tác động:** Indicators that are mapped on the device but not part of any active test list still get written into device_value, so device_value can contain results that no test list consumes, while result_value is never populated by this path. Downstream review/printing that reads result_value sees nothing from device submissions. The '!' will throw a TypeError at runtime if the unmapped-filter is ever bypasse…
- **Khắc phục:** Persist the filtered, mapped set consistently and remove the dead commented result_value lines or wire them in deliberately. Replace the non-null assertion with an explicit guard so a mapping miss is a controlled ConflictError, not a thrown '!'.

#### M58. External workstation HTTP calls (close/activate) run outside the result transaction and can leave device state inconsistent

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:console` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/console/services/console.service.ts:335-367`
- **Bằng chứng:** In the check=true branch, closeConnection() and activateDevice() perform multiple sequential sendRequest() calls to the workstation, then updateDeviceByCode flips status. There is no transaction/compensation: if activateDevice succeeds partially (serial opened) then a later TCP step throws BadGatewayError (lines 154-16…
- **Tác động:** A flaky workstation leaves the device half-connected physically while the DB still shows CHECKING (status update at 358 never runs) or an inconsistent old_status. Operators must manually reconcile. Because these are side-effectful POSTs, a client retry re-runs open/close sequences.
- **Khắc phục:** Make the connection sequence idempotent and add compensation: on failure, attempt to close what was opened and persist a deterministic device status. Consider recording an intermediate 'transition failed' state and log each external step outcome.

#### M59. createTestIndex has a check-then-create race; relies only on unique index but surfaces it as a generic 11000 message, not the Vietnamese ConflictError

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:test-index` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-index/services/test-index.service.ts:134-144`
- **Bằng chứng:** validateUniqueTestIndexCode (line 138) does findOne then create (line 140) with no transaction or upsert. Two concurrent creates with the same code both pass the check, then the DB unique index (testindices_code_unique_idx) rejects one with E11000.
- **Tác động:** The race itself is safely caught by the unique index, but the second request returns the generic error-handler 11000 message (`test_index_code đã tồn tại trong hệ thống`) instead of the intended domain ConflictError (`Ma chi so xet nghiem da ton tai`), giving inconsistent error messaging. Functionally safe, cosmetically/observability inconsistent.
- **Khắc phục:** Catch the 11000 duplicate-key error in the service and rethrow as ConflictError for consistent messaging, or rely solely on the DB constraint and remove the pre-check to avoid the redundant query.

#### M60. sequencePlugin insertMany hook increments the sequence per document sequentially with await-in-loop

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/utils/sequence-plugin.ts:71-87 (insertMany), 33-55 (setFieldsValue)`
- **Bằng chứng:** The insertMany pre-hook loops `for (let i...) await setFieldsValue($docs[i], ...)`, and setFieldsValue itself awaits SequenceModel.incrementSequence per field. The atomic $inc is correct, but each doc is a separate sequential findOneAndUpdate.
- **Tác động:** Bulk creation (e.g. createMany of samples in test-request creation) serializes one atomic counter round-trip per document inside the request transaction, lengthening transaction hold time. Correctness is fine (counter is atomic), but it adds latency proportional to batch size.
- **Khắc phục:** For batch inserts, reserve a block of sequence numbers in a single atomic $inc (increment by N, then assign N consecutive codes) instead of one increment per document.

#### M61. Access-history write failures are only logged, silently dropping audit records

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/middleware/access_log.middleware.ts:147-151`
- **Bằng chứng:** this.accessHistoryService.createAccessHistory(accessData).catch((error)=>{ logger.error('Failed to write access history', error); }). The write happens in res.on('finish') (fire-and-forget) with no retry, buffering, or alerting.
- **Tác động:** If Mongo is briefly unavailable or the write throttles, audit/access records for that window are lost with only an error line - the audit trail has silent gaps exactly when the system is under stress, which undermines its evidentiary value.
- **Khắc phục:** At minimum increment a metric/alert on audit-write failure; consider a bounded retry or a fallback append to a local durable file so audit gaps are detectable and recoverable.

#### M62. TOCTOU race in uniqueness checks (read-then-write) across service layer

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/sample-management/services/sample-type.service.ts:42-69 (validateUnique: findSampleTypeByCode / find by type_name then later create/update)`
- **Bằng chứng:** if (existingCode && (!currentId || (existingCode as any)._id.toString() !== currentId)) throw new ConflictError(...)
- **Tác động:** Services validate uniqueness with a find() and throw ConflictError before writing, but the check and the write are not atomic and not transactional. Two concurrent creates can both pass the check and insert duplicates. This pattern repeats in test-catalogue, test-list, role, user services (the `(existing as any)._id.toString() !== currentId` idiom). Correctness depends entirely on a DB unique inde…
- **Khắc phục:** Rely on unique indexes as the source of truth and translate 11000 to ConflictError (the error handler already does this for the generic case); treat the pre-check as advisory only. Ensure every uniqueness-validated field actually has a unique index in its model.

#### M63. auth.middleware unit test omits the most security-relevant branches (token_version mismatch, disabled user, password-reset gate, missing token)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** testing · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** high
- **Vị trí:** `backend/src/__tests__/unit/middleware/auth.middleware.test.ts:39-71`
- **Bằng chứng:** Only two cases: (1) verify-before-blocklist ordering, (2) blocked jti. Untested branches in auth.middleware.ts: missing token -> 401 (line 35-41), user not found -> 403 (60), `!user.status` -> 403 (64), `payload.tokenVersion !== currentTokenVersion` -> 403 (70-73), and the password_reset_required path gate (92-97).
- **Tác động:** The token-version revocation and account-deactivation checks are the core of session invalidation. The integration suite exercises status/version via auth-rbac.integration.test.ts, but there is no fast unit guard for the password-reset path gate (allowed-path allowlist) or the missing-token branch.
- **Khắc phục:** Extend the unit test to cover each rejection branch, especially password_reset_required + non-allowlisted path -> 403, and tokenVersion mismatch -> 403.

#### M64. Tests mutate process.env globally and depend on --runInBand ordering; parallel scripts can leak state

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** testing · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** high
- **Vị trí:** `backend/src/__tests__/integration/his/his-flow.integration.test.ts:24-30`
- **Bằng chứng:** At module scope his-flow sets `process.env.HIS_HMAC_CLIENT_ID/SECRET/MOCK_ENABLED` then `resetEnvConfigForTests()`; negative-permissions.test.ts:16-18 does the same. env is a process-global singleton cache. The default `test` and `test:coverage` scripts use --runInBand (serial) which masks this, but `test:unit` and `te…
- **Tác động:** Test outcomes depend on execution mode/order. If suites are ever run without --runInBand (e.g. test:unit picking up a file that mutates HIS env, or a future CI parallelization), the shared env singleton causes cross-file flakiness that is hard to reproduce.
- **Khắc phục:** Isolate env mutation per-file with beforeAll/afterAll save-and-restore of process.env, or move HIS secrets into jest.env.ts so no test mutates globals. Standardize --runInBand (or maxWorkers:1) across all test scripts in jest.config.ts.

#### M65. Most domain services have no unit tests; correctness relies entirely on integration tests against a real DB

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** testing · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/services/test-result.service.ts:n/a`
- **Bằng chứng:** 22 *.service.ts files exist; only 7 have a matching *.service.test.ts. Untested at unit level include test-result.service, test-request.service, sample.service, patient.service, device.service/device-crud/device-validation/device-test-index, key.service, workstation.service, test-list/test-catalogue, sample-type, acces…
- **Tác động:** Result-correctness logic (unit conversion e.g. convert_to 0.0555 in the smoke test, reference-range flagging, status transitions) and device/sample business rules are only validated through slow, DB-coupled E2E flows. Edge cases (boundary values, null indicators, conversion rounding) are hard to cover at integration level and are largely unexercised. This matters most for clinical result correctne…
- **Khắc phục:** Add focused unit tests for result computation/unit-conversion/reference-range flagging in test-result.service and for sample/device validation rules, mocking repositories. These run fast and protect result correctness independent of DB state.


### 🟢 THẤP (70)

#### L1. Auth (login/refresh/logout/profile) lives outside the system-management module it conceptually belongs to

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** architecture · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/controllers/auth.controller.ts:whole file (and src/services/auth.service.ts, src/routes/auth.route.ts)`
- **Bằng chứng:** Auth controller/service/route sit in src/controllers, src/services, src/routes while consuming this module's UserRepository and validations/auth.validation.ts.
- **Tác động:** The security-critical auth flow is split from the module that owns the User model and validation, making the trust boundary harder to review and audit (e.g. the mass-assignment in updateProfile is easy to miss because it is not co-located with the other user write paths that are hardened).
- **Khắc phục:** Relocate auth controller/service/route into modules/system-management to co-locate the User trust boundary, or document the split explicitly.

#### L2. Controller layer instantiates a cross-module SampleService and orchestrates multi-service aggregation (leaky layering)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** architecture · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/controllers/test-request.controller.ts:20-26, 150-171`
- **Bằng chứng:** TestRequestController constructs SampleService directly and the overview handler does Promise.all over testRequestService + three sampleService counts, assembling the dashboard payload in the controller.
- **Tác động:** Business orchestration lives in the controller instead of a service, and the controller now depends on another module's service directly, increasing coupling and making the overview logic untestable without HTTP. Minor but inconsistent with the otherwise clean routes->controller->service->repo layering used elsewhere.
- **Khắc phục:** Move the overview aggregation into a service method (e.g. testRequestService.getOverview()) that depends on the sample service, keeping controllers thin.

#### L3. Read-only device-test-index lookup is exposed as POST and console module reuses other modules' controllers directly in routes

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** architecture · **Agent nguồn:** `mod:console` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/console/routes/console.route.ts:3-4, 37-42`
- **Bằng chứng:** getDeviceTestIndexFromConsole is a pure read but mounted as POST /device-test-index. The router also imports TestResultController and WorkstationController from sibling modules (3-4) though only ConsoleController is used in initRoutes, leaving dead imports.
- **Tác động:** POST-for-read prevents HTTP caching and muddies semantics (minor, and arguably needed to carry a body for the analyzer). The unused cross-module controller imports are dead code that couple the console route file to two other modules' surface and can mask real wiring mistakes.
- **Khắc phục:** Remove the unused TestResultController/WorkstationController imports. If analyzer constraints allow, keep POST but document why; otherwise model the lookup as a GET with query/body per the analyzer client's capability.

#### L4. BaseRepository hardcodes created_by/updated_by population and forces lean on findAll but not findById, creating inconsistent abstractions

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** architecture · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/repositories/base.repository.ts:39-50 (findAll always populates + lean), 56-58 (findById bare, no lean/populate)`
- **Bằng chứng:** findAll: query.populate(created_by).populate(updated_by).lean(isLean); findById(id){ return this.model.findById(id); }
- **Tác động:** findAll unconditionally populates created_by/updated_by and applies .lean(), while findById returns a non-lean hydrated doc with no projection/populate. Consumers get different shapes from the 'same' base, and the forced audit-field populate adds a query for every list even when callers don't need it. Modules also frequently bypass the base entirely (findAllWithPasswords, exportCursor, custom popu…
- **Khắc phục:** Make populate/lean opt-in parameters on both findAll and findById for a consistent contract; let callers request audit-field population explicitly. Document when to subclass vs. extend the base.

#### L5. interface/schema mismatch: ITestIndex.alias is non-optional and stray INormalValues interface; alias may be undefined at runtime

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** data-modeling · **Agent nguồn:** `mod:test-index` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-index/interfaces/test-index.interface.ts:3-18`
- **Bằng chứng:** ITestIndex declares `alias: string` (non-optional) but the schema (test-index.model.ts:14) defines alias with no `required`, and the validation (test-index.validation.ts:21,43) transforms empty to undefined. INormalValues (lines 3-7) is defined here but unrelated to TestIndex and only consumed by util.ts formatNormalVa…
- **Tác động:** Type says alias is always a string but it can be absent/undefined in the DB and in API responses, so downstream consumers doing testIndex.alias.something would hit a runtime TypeError that the compiler did not warn about. The misplaced INormalValues interface is a leaky abstraction / dead-in-context type.
- **Khắc phục:** Mark alias optional (`alias?: string`) in ITestIndex to match the schema and validation, and move INormalValues to a type file co-located with its only consumer (test-result/util domain).

#### L6. express-rate-limit 8.x transitively vulnerable via ip-address XSS, and ua-parser-js 1.x has prior supply-chain/ReDoS history

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** dependencies · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/package.json:express-rate-limit: ^8.4.1, ua-parser-js: ^1.0.39`
- **Bằng chứng:** npm audit: express-rate-limit via ip-address; new UAParser(userAgent) in access_log.middleware.ts:67 on req.headers['user-agent'].
- **Tác động:** express-rate-limit pulls ip-address <=10.1.0 (GHSA-v2v4-37r5-5v8g, moderate XSS in Address6 HTML methods — low practical impact server-side but flagged). ua-parser-js (used in access_log.middleware.ts on the attacker-controlled User-Agent header) is the package compromised in the 2021 supply-chain incident and has had ReDoS CVEs; parsing untrusted UA strings on every request is a latent ReDoS surf…
- **Khắc phục:** Update express-rate-limit to a release that resolves ip-address (>=8.5.x patched line / latest), and keep ua-parser-js current; consider a lighter, audited UA parser or capping UA length before parsing.

#### L7. Pervasive use of `any` on core domain objects defeats type safety in the result/update flows

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-request-management/services/test-result.service.ts:39-45, 86-92, 162-184, 587`
- **Bằng chứng:** ResultContext fields typed as `any` (sample: any; testRequest: any; sampleTestListDocs: any[]); getCurrentSampleTestLists((testList: any)); buildCompleted/ApprovedTestListUpdates iterate `(testList: any)`; non-null assertions like updatedTestResult!.result_value (test-result.service 338, 534).
- **Tác động:** Status-transition logic (the most correctness-sensitive code in the module) has no compile-time guarantees on field names/shapes; a typo in a status field or a null result_value would only fail at runtime, and the `!` assertions can throw if updateById returns null (e.g. doc deleted concurrently).
- **Khắc phục:** Type ResultContext and the test-list/result shapes with the existing interfaces (ITestRequestDoc/ITestListDoc/ITestResult); replace `!` with explicit null checks that throw a domain error.

#### L8. Pervasive `as any` casts and untyped connection-config params weaken type safety

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/device-management/services/device-connection.service.ts:119-338`
- **Bằng chứng:** All private connection helpers take `serial: any`, `tcp_client: any`, `tcp_server: any`; device-crud.service.ts uses `(deviceData as any).sample_type/workstation` repeatedly (107-167) and `updateData: any` (266); key-auth.middleware.ts casts assigned_workstation `as any` (88).
- **Tác động:** The strong ITechnicalLink/ITcpClientParameters interfaces are bypassed, so a typo in a config field name (e.g. data_bits vs DataBits) won't be caught by the compiler and silently produces a malformed payload to the workstation hardware API.
- **Khắc phục:** Type the helper parameters with ISerialParameters/ITcpClientParameters/ITcpServerParameters and remove the `as any` accesses by extending the Update schema/interface so sample_type/workstation are typed.

#### L9. Pervasive `as any` / untyped testRequest erode type safety in the sample service

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/sample-management/services/sample.service.ts:51-71,141-145`
- **Bằng chứng:** findCurrentSampleMatches(testRequest: any, ...) iterates testRequest.test_lists with no typing; recordSample casts the update filter `{ _id, sample_date: null } as any`. SampleTestListMatch.status is typed `number` loosely against the TestRequestTestListStatus enum.
- **Tác động:** `any` on the testRequest shape means a field rename in the test-request model (test_lists, test_execution, sample, sample_code) would not be caught at compile time in this consuming module, risking silent runtime breakage of the sampling state machine.
- **Khắc phục:** Type findCurrentSampleMatches against the populated test-request interface and replace the `as any` filter cast with a properly typed FilterQuery<ISample>.

#### L10. Repeated `(x as any)._id` casts and untyped `find` results across the module

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/category-management/services/test-list.service.ts:92, 119, 216-221, 229, 267, 307, 311; test-catalogue.service.ts:96`
- **Bằng chứng:** Numerous `(sampleType as any)._id`, `(item: any) => item._id`, `(existingCatalogue as any)._id.toString()`, `foundTestIndices.map((item: any) => ...)`. The repositories return loosely-typed lean/Document unions so the service erases types with `as any`.
- **Tác động:** Type-safety holes: refactors to interfaces won't be caught by the compiler, and `_id` access is unchecked. Bugs in id mapping (e.g. wrong field) would not be detected at build time.
- **Khắc phục:** Type repository return values (e.g. `findByIds(): Promise<HydratedDocument<ITestCatalogue>[]>`, give ITestCatalogue/ITestList an `_id: Types.ObjectId`) and drop the `as any` casts. Centralize the lean-vs-document typing in BaseRepository generics.

#### L11. Dead / setup-only repository methods kept in production repositories

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/category-management/repositories/test-catalogue.repository.ts:10-12 (test-list.repository.ts:35-37, 51-55)`
- **Bằng chứng:** findTestCatalogueByName and findTestListByName are referenced only from src/scripts/setup.ts; findManyExtendedTestListById is a thin pass-through that just calls super.findByIds(ids) and returns it (no extension), despite its 'Extended' name implying populate.
- **Tác động:** findManyExtendedTestListById is a leaky/misleading abstraction (name promises population it does not perform — callers in console.service.ts/test-result.service.ts may assume populated catalogue/sample_type that is absent). The name-finders are production surface area used only by seed scripts.
- **Khắc phục:** Either make findManyExtendedTestListById actually populate (to match its name and likely caller expectation) or rename it to findByIds and delete the wrapper. Move setup-only finders out of the production repo or annotate them.

#### L12. getUsage computes testIndexObjectId but passes the raw string id to the device query, and uses `as any` casts on _id

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:test-index` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-index/services/test-index.service.ts:54-68`
- **Bằng chứng:** Line 55 creates testIndexObjectId = new Types.ObjectId(id) but the device call on line 60 passes the raw string `id` (findDeviceByTestIndex(id)), while only TestListModel.exists uses the ObjectId. The device query in device.repository.ts:112 then matches `device_test_indexes.test_index` against a string. Also line 48 u…
- **Tác động:** Inconsistent type usage: one branch passes ObjectId, the other a string, relying on Mongoose casting on the device side. If device_test_indexes.test_index is ever queried without casting (e.g. aggregation), the string would silently fail to match, returning usedByDevice=false and allowing deletion/code-change of an in-use index. The `as any` defeats type safety.
- **Khắc phục:** Pass a consistent type (ObjectId) to both repository calls and type the repository params accordingly. Replace `(existingTestIndex as any)._id` with a properly typed return so _id is known.

#### L13. Empty/dead module scaffold — 5 files containing only an empty `//` comment, no implementation

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:test` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test/:all files: config/test.config.ts:1, controllers/test.controller.ts:1, models/test.model.ts:1, routes/test.routes.ts:1, services/test.service.ts:1`
- **Bằng chứng:** All 5 files == 2 bytes each, content `//` (verified by `wc -c`=2 and `xxd` showing `2f2f`). No imports of `modules/test/` anywhere in backend/src (grep returned nothing). No router registration of a `/test` base path for this module. Missing layer dirs: repositories, validations, interfaces, utils.
- **Tác động:** The module is entirely non-functional dead code. Each of the 5 files is exactly 2 bytes (hex `2f 2f`, i.e. the characters `//` with no newline and no following content) — zero lines of executable logic. Confirmed via `wc -c` (=2) and `xxd` (`00000000: 2f2f //`). There is no router mounting these routes, no controller/service/model body, and the standard layers `repositories/`, `validations/`, `int…
- **Khắc phục:** Either (a) delete the entire `backend/src/modules/test/` directory if the feature is abandoned, or (b) if it is a genuine work-in-progress, track it explicitly (TODO/issue) and complete it following the established layered pattern: routes with auth/permission middleware + zod validation on every state-changing endpoint, controllers that delegate to services, services that delegate to repositories,…

#### L14. isDev/isProduction captured at module-load time; logger duplicates env resolution

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/config/middleware.ts:16`
- **Bằng chứng:** const isDev = !isProductionEnv(); evaluated once at import. logger.ts computes isProduction at module load (line 101) and resolveLoggerConfig() (logger.ts:72-98) re-implements env access with a manual key allow-list separate from getEnvConfig().
- **Tác động:** Tests/tooling that set NODE_ENV after import see stale behavior; the logger's bespoke env-resolution path can diverge from getEnvConfig(). resetEnvConfigForTests() resets the cache but not the module-level booleans.
- **Khắc phục:** Resolve env-dependent flags inside function bodies (configureMiddleware already has envConfig) instead of at import time, and have the logger reuse getEnvConfig() consistently.

#### L15. Large unused module device.service0.ts (dead code)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:security-xcut` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/device-management/services/device.service0.ts:1-end`
- **Bằng chứng:** 21KB file; grep for imports of 'device.service0' across src returns no references outside the file itself.
- **Tác động:** Dead code increases maintenance burden and audit surface; a stale duplicate of device logic could be revived and bypass newer hardening in device.service.ts/device-crud.service.ts.
- **Khắc phục:** Delete device.service0.ts (and any other *0.ts duplicates) after confirming no dynamic require; rely on git history for recovery.

#### L16. extractTokenFromHeader returns boolean false typed/used as string

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:security-xcut` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/utils/util.ts:5-13`
- **Bằng chứng:** Returns false on no header; callers do `extractTokenFromHeader(req) as string` (auth.controller logout/changePassword) and `token as string` (auth.middleware).
- **Tác động:** Type-safety hole: a false value is cast to string and passed to token-blocklist/jwt logic. Currently masked (middleware checks !token first; logout runs after auth) but fragile.
- **Khắc phục:** Return string | undefined and have callers handle the undefined case explicitly instead of `as string` casts.

#### L17. Heavy use of `as any` / untyped actor inputs and a dead stub service

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test/services/test.service.ts; backend/src/modules/test-request-management/services/test-request.service.ts; user.service.ts:test.service.ts:1 (file is just `//`); test-request.service.ts:97-99,1036,1059; user.service.ts:206,250,472`
- **Bằng chứng:** test.service.ts contains only `//` (dead stub). ~59 `as any` occurrences across modules/services/repositories; service methods accept `actorInput: any` and cast repositories to `any` to feature-detect methods (e.g. `(this.userRepository as any)`).
- **Tác động:** Type-safety holes around authorization-relevant actor context and repository capabilities; the `as any` feature-detection (typeof repository.x === 'function') is a leaky abstraction that hides interface drift. Dead file adds confusion.
- **Khắc phục:** Remove the empty test.service.ts (or implement it), type ActorContext inputs at the controller boundary, and define repository interfaces so capability checks are compile-time rather than `as any` runtime probes.

#### L18. Raw console.* used instead of the structured logger in an app-reachable code path

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** high
- **Vị trí:** `backend/src/utils/get-category-prefix.ts:36`
- **Bằng chứng:** console.error('Error getting category prefix:', error). Also backend/src/config/env.config.ts:146/161/163 (console.warn/error during env validation, pre-logger, acceptable) and backend/src/config/cors-options.ts:11 (dead commented console.log). Most other console use is in src/scripts/* (acceptable).
- **Tác động:** get-category-prefix.ts runs at request time, so its console.error bypasses winston: no timestamp/level/requestId structure and no capture in production JSON file transports - an error-visibility gap.
- **Khắc phục:** Replace the runtime console.error in get-category-prefix.ts with logger.error. Document why env.config uses console (constructed before logger). Remove the dead commented console.log in cors-options.ts.

#### L19. tsconfig targets ES2016 and leaves noUnusedLocals/noImplicitOverride/noUncheckedIndexedAccess off

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** high
- **Vị trí:** `backend/tsconfig.json:target: 'es2016'; strict:true but all incremental strict flags commented out`
- **Bằng chứng:** "target": "es2016"; "strict": true; // noUnusedLocals etc all commented out
- **Tác động:** `strict:true` is enabled (good), but target ES2016 is dated for a Node 22 codebase (down-levels async/await iteration unnecessarily) and the extra safety flags (noUnusedLocals, noUnusedParameters, noImplicitReturns, noUncheckedIndexedAccess) are off — the same gaps the 65 `as any` casts and dead files exploit. The widespread `(arr)[0]`/index access without noUncheckedIndexedAccess hides possible u…
- **Khắc phục:** Raise target to ES2021/ES2022 (Node 22) and enable noUnusedLocals/noUnusedParameters/noImplicitReturns; consider noUncheckedIndexedAccess incrementally.

#### L20. Inconsistent module layout: console module lacks models/interfaces/repositories; some modules carry private middleware/utils, others don't

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/console/:console/ has only controllers, routes, services, validations`
- **Bằng chứng:** find src/modules/console: controllers, routes, services, validations only — no models/repositories/interfaces.
- **Tác động:** The layered pattern (controllers→services→repositories→models + validations) is followed well in most modules, but console-management has no repositories/models layer (it reuses device/sample ones via services) while device-management and system-management add module-local middleware/ and utils/. The divergence makes it non-obvious where cross-module coupling lives and where to add new persistence…
- **Khắc phục:** Document the canonical module skeleton and note intentional exceptions (e.g. console as a thin facade over device/sample services) in a module README to keep the pattern legible.

#### L21. Test infrastructure is duplicated across files instead of using the shared helpers

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** high
- **Vị trí:** `backend/src/__tests__/regression/negative-permissions.test.ts:32-101`
- **Bằng chứng:** createApp, createUser/createSuperAdmin, login, and cleanup are re-implemented inline in negative-permissions, his-flow, sequence-critical, auth-rbac, and test-result-lifecycle even though helpers/app.ts, helpers/auth.ts, and helpers/cleanup.ts already provide equivalents (used correctly by the smoke and several integra…
- **Tác động:** Divergent cleanup logic (each file deletes a slightly different model set) risks leftover documents in the shared DB and makes it easy for one copy to drift (e.g. miss deleting HisReplayNonce or TokenBlocklist), causing cross-test interference.
- **Khắc phục:** Consolidate on helpers/auth.ts, helpers/app.ts, and helpers/cleanup.ts (cleanupByRunId) across all suites; delete the per-file reimplementations.

#### L22. Failed login / authorization-denied events are not logged with actor/IP context

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/services/auth.service.ts:116-169 (login throws ForbiddenError on bad credentials with no logger call)`
- **Bằng chứng:** login throws ForbiddenError('Tài khoản hoặc mật khẩu không chính xác') without any logger.warn; permission.middleware.ts:43-47 throws ForbiddenError without logging the denied user/permission.
- **Tác động:** There is no security log of failed authentications or denied-permission attempts beyond the generic access-history row (which records status code but not the username attempted on a failed login, since req.userData is unset). This hampers brute-force / privilege-probe detection and incident response on the core auth surface.
- **Khắc phục:** Emit logger.warn on failed login (username attempted + req.ip + requestId) and on permission denial (userId + required permission + route), without logging secrets.

#### L23. State transitions and mutations are not logged; only failures in report generation are

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:195-1378`
- **Bằng chứng:** createTestRequest, updateTestRequest, cancelTestList, createTestResult, updateLabIndicatorValues perform clinically significant state changes (sample creation, result entry, approval, request completion) but emit no logger.info/audit entry with testRequestId/sampleCode/userId. Only exportDoc logs (warn/error). Status h…
- **Tác động:** Limited operational observability and audit trail for who changed what when at the service level; the access_log middleware records the HTTP call but not the business outcome (which test lists transitioned, conflict aborts, sample reuse). Harder to investigate disputed results or partial-failure rollbacks.
- **Khắc phục:** Add structured logger.info on successful create/update/cancel/approve with {requestId, testRequestId, sampleCode, userId, transition} and logger.warn on ConflictError aborts; ensure no PHI (patient name/insurance) is written into logs.

#### L24. Device hardware connect/disconnect/activate side-effects are not logged with context

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/device-management/services/device-connection.service.ts:1-339`
- **Bằng chứng:** The connection service issues outbound POSTs to workstation hardware endpoints (serial/TCP open/close/listen) but emits no application logs on success or failure; failures are flattened into a generic `BadGatewayError("Timeout khi kết nối...")` that discards the underlying error. There is no requestId/device correlatio…
- **Tác động:** When a physical device fails to connect, operators get only a generic gateway error with no record of which workstation URL/port/command failed, making field debugging of lab hardware difficult and losing an audit trail of state-changing hardware actions.
- **Khắc phục:** Log (at warn/error) the device id, workstation link, operation, and the original error before wrapping it, propagating req.requestId for correlation. Avoid logging full key/secret material.

#### L25. State-machine conflicts and not-found errors in the sample lifecycle are not logged with context

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/sample-management/services/sample.service.ts:105-247,290-400,514-581`
- **Bằng chứng:** recordSample/analyzeSample/cancelSample throw ConflictError/NotFoundError (e.g. 'Trang thai mau da thay doi, khong the ghi nhan' after a failed optimistic matchedCount check) but never log the sampleId/testRequestId/userId/expected-vs-actual state. The transaction abort path `catch (error) { await session.abortTransact…
- **Tác động:** When samples fail to record/analyze/cancel due to concurrent status changes or aborted transactions, there is no server-side breadcrumb (sample id, actor, attempted transition) to diagnose race conditions or repeated conflicts in production. The access-history middleware captures only the HTTP-level outcome/message, not the domain context.
- **Khắc phục:** Add winston logging (warn for state conflicts, error for transaction aborts) including userId, sampleId, testRequestId, attempted status transition and matchedCount before rethrowing.

#### L26. No domain-level logging of state-changing test-index operations (create/update/delete) with actor context

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `mod:test-index` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-index/services/test-index.service.ts:134-230`
- **Bằng chứng:** createTestIndex, updateTestIndexById (including the cross-collection syncTestListIndexName updateMany) and deleteTestIndexById perform writes and reference-integrity decisions but emit no logger.info/audit entry. The only record is the generic access_log middleware (route-level) which captures the HTTP call, not the bu…
- **Tác động:** For reference/master data feeding clinical test lists and devices, there is no business-level audit trail of who changed which index, what the old/new values were, or how many downstream documents were updated. Forensics rely solely on the generic access history, which lacks the count of affected test lists from the updateMany.
- **Khắc phục:** Add structured logger.info entries (with userId, testIndexId, changed fields, and updateMany matched/modified counts) for create/update/delete to give a domain audit trail with request-id correlation.

#### L27. Access-history write failures are swallowed (logged) but audit gaps are silent; audit log also depends on res.json being called

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/middleware/access_log.middleware.ts:115-152`
- **Bằng chứng:** res.json is monkey-patched to capture responseBody; the audit record is written in res.on('finish') and createAccessHistory(...).catch(logs error). Responses sent via res.send/res.end (e.g. exportDoc res.send(buffer), file streams) won't populate responseBody.message, and a failed audit insert only logs without alertin…
- **Tác động:** Binary/stream responses and error paths that bypass res.json produce audit entries with empty message context; transient Mongo failures drop audit rows silently. For a clinical/LIS system, audit completeness matters.
- **Khắc phục:** Capture status/message from res independent of res.json (also hook res.send/res.end), and emit a metric/alert (not just logger.error) when an audit write fails so gaps are detectable.

#### L28. Morgan access-log stream path is captured once at import and never rolls over at midnight

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** high
- **Vị trí:** `backend/src/config/logger.ts:100-121`
- **Bằng chứng:** The 'today' directory is computed once at import (todayLogDir, lines 116-121) and passed as path to createStream('access.log', { interval:'1d', path: todayLogDir }). Unlike the winston DailyRotateFile transports which use %DATE% in dirname, this path is fixed at process start.
- **Tác động:** A long-running process started before midnight keeps writing morgan access logs into the startup-day's dated folder; date-partitioned access logs become misfiled after the first midnight, complicating retention and log search by date.
- **Khắc phục:** Use a date-templated filename/path for the morgan rotating stream (rotating-file-stream supports a filename generator) instead of a path captured once at import, so access.log partitions roll over with the date like the winston transports.

#### L29. Combined/error/database file transports are disabled outside production

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/config/logger.ts:188-199`
- **Bằng chứng:** transports include the file transports only when isProduction; in dev only the Console transport is attached (exception/rejection handlers always write to flat files).
- **Tác động:** In staging/UAT (which may be NODE_ENV!=prod) there is no persisted application log to investigate incidents after the fact - only ephemeral console output. The all-or-nothing split means non-prod has no durable logs.
- **Khắc phục:** Drive transport selection by an explicit LOG_TO_FILE flag rather than strictly isProduction, so staging can persist logs; keep console only where a TTY is expected.

#### L30. Access-history redaction is purely route-prefix based; no field-name deny-list for secrets

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/system-management/utils/access-history-redaction.util.ts:58-113`
- **Bằng chứng:** Redaction decisions are made by sanitizeAccessHistoryApi prefix matching. Routes not in FULL_REDACT or FIELD_SUMMARY default to MULTIPART_REDACTED_BODY (safe), but for FIELD_SUMMARY prefixes summarizeBodyFields stores the field NAMES (Object.keys), and summarizeAccessHistoryQueryFields stores query field names. There i…
- **Tác động:** A field literally named password/token/authorization on a FIELD_SUMMARY route is revealed as a present key, and sensitive query parameter names are summarized. Protection depends entirely on the prefix lists staying exhaustive as new routes are added.
- **Khắc phục:** Add an explicit deny-list of sensitive field names (password, token, authorization, secret, refreshToken, patient identifiers) that are always dropped from field summaries and query summaries, as defense-in-depth independent of route prefix.

#### L31. Log level is derived solely from NODE_ENV; verbose debug logging in request paths can run in prod-like deploys

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/controllers/file-download.controller.ts:94-149`
- **Bằng chứng:** Multiple logger.debug calls per download request including 'Request body details for template download' with bodyKeys/content-type, plus a per-request debug line in access-log middleware (access_log.middleware.ts:143). Level is debug only when !isProduction, but resolveLoggerConfig falls back to NODE_ENV||'dev' when en…
- **Tác động:** If NODE_ENV is unset or misconfigured, the logger defaults to dev/debug, silently emitting high-volume per-request debug logs and body key names in a production-like deployment.
- **Khắc phục:** Introduce an explicit LOG_LEVEL env var defaulting to 'info', independent of NODE_ENV, failing safe to 'info' when env is ambiguous. Reduce per-request debug logging in hot paths.

#### L32. Full (sanitized) request bodies persisted to AccessHistory for every request — PII volume and redaction-coverage risk

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/middleware/access_log.middleware.ts:136-138 (request_body = truncateForAccessLog(sanitizeRequestBodyForAccessLog(req)))`
- **Bằng chứng:** sanitizeRequestBodyForAccessLog(req) then truncateForAccessLog stored in accessData.miscellany.request_body; redactLogData only matches sensitiveKeysList by key name.
- **Tác động:** Every request's body is stored in the access_history collection after passing a key-name-based redactor (redact-logs.ts / SensitiveKeys). Redaction is by exact lowercased key name only, so any sensitive field not enumerated (e.g. tokens nested under unlisted keys, free-text patient data) is persisted in clear. This is a large PII/medical-data store and a single redaction-list miss leaks sensitive …
- **Khắc phục:** Restrict stored bodies to an allowlist of fields per route (or store hashes/sizes), shorten retention, and add value-pattern redaction (JWT/UUID/email regexes) in addition to key-name matching. The repo already ships a redact-access-history script — make redaction allowlist-based by default.

#### L33. Auth middleware performs a populated, multi-collection user+roles+permissions read on every authenticated request

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/middleware/auth.middleware.ts:54-90 (findExtendedUserById with nested populate)`
- **Bằng chứng:** Every request re-loads the user, populates roles (match status), and populates each role's permissions, then rebuilds a permission Set.
- **Tác động:** Correct for revocation freshness, but it adds 1 find + 2 populate lookups per request with no caching. Under load this is a measurable per-request DB cost on the hottest path. token_version already enables revocation, so a short-TTL in-memory/Redis cache keyed by userId+token_version would remove most of these reads.
- **Khắc phục:** Cache the resolved {status, token_version, roles, permissions} per userId for a few seconds, invalidated by token_version; or only re-query on permission-gated routes.

#### L34. expandTestListTree issues one findChildren DB round-trip per tree depth level (bounded N queries)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:109-151`
- **Bằng chứng:** while loop calls await this.testListRepository.findChildren(idsToProcess).lean() once per depth, up to depth 10, on every create/update that adds test lists.
- **Tác động:** Up to 10 sequential DB queries per create/update request to resolve the test-list hierarchy (latency adds up under load). Bounded by the depth>10 guard and MAX_REQUESTED_TEST_LISTS, so not unbounded, but it is serial round-trips on the hot create path.
- **Khắc phục:** Acceptable given the depth cap; if profiling shows it matters, resolve the full subtree with a single $graphLookup aggregation instead of level-by-level queries.

#### L35. deleteSampleTypeById issues 3 sequential dependency-check queries before delete

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/sample-management/services/sample-type.service.ts:136-168`
- **Bằng chứng:** testListRepository.findBySampleType(id), then deviceRepository.findBySampleType(id), then sampleRepository.count({sample_type}) are awaited one after another, then deleteById.
- **Tác động:** Three serial round-trips on a low-frequency admin operation. Minor latency only; correctness is fine (any reference blocks deletion).
- **Khắc phục:** Run the three existence checks with Promise.all to cut latency; not critical for an admin-only delete.

#### L36. findTestIndexByCode and findById return full non-lean Mongoose documents with no projection

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `mod:test-index` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-index/repositories/test-index.repository.ts:10-12`
- **Bằng chứng:** findTestIndexByCode returns TestIndexModel.findOne({ test_index_code }) with no .lean() and no projection; BaseRepository.findById (base.repository.ts:56-58) likewise returns a hydrated document with no .lean(). validateUniqueTestIndexCode only needs _id; getTestIndexById returns the full hydrated doc to the controller…
- **Tác động:** Hydrating full Mongoose documents for an existence/uniqueness check (only _id used at service line 48) is wasteful. getTestIndexById serializes the full hydrated doc including created_by/updated_by ObjectIds with no .lean(), adding per-request overhead. Minor at current scale but inconsistent with findAll which uses .lean() and field projection.
- **Khắc phục:** Use .select('_id').lean() for findTestIndexByCode (only existence/_id is needed). For getTestIndexById, project audit fields consistently and use .lean() to match findAll.

#### L37. CSV user import performs per-row sequential DB lookups (bounded N+1)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/system-management/services/user.service.ts:589-743`
- **Bằng chứng:** Inside the per-row loop: findUserByUsername(username), per-role roleRepository.findRoleByName (cached via roleCache — good), assertUniqueUserCode -> findUserByUserCode, findExtendedUserById, updateById — each awaited sequentially per CSV row.
- **Tác động:** Importing the max 1000 rows issues several thousand sequential round-trips; an admin import can take many seconds and hold a request. Bounded by MAX_CSV_IMPORT_ROWS=1000 and admin-only, so impact is limited.
- **Khắc phục:** Batch existence checks (one $in query for usernames and user_codes up front) and consider bulkWrite for inserts/updates. The roleCache is already a good pattern to extend.

#### L38. Reference-data list reads return whole documents and are unpaginated

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/system-management/repositories/role.repository.ts:26-41; permission.repository.ts:30; system-config.service.ts:477-481`
- **Bằng chứng:** RoleRepository.findAllWithPermissions() = RoleModel.find({}).populate(...).lean() with no limit; SystemConfigService.getAllConfigs() = find({ key: { $nin: reserved } }) no lean/limit; permission list similarly find({}).
- **Tác động:** These are naturally small collections so the risk is low, but they fetch entire collections with full documents and multiple populates and will grow unbounded if roles/permissions/config keys proliferate.
- **Khắc phục:** Add .lean() where missing and a sane upper bound/pagination, or document these as intentionally small reference sets and cache them.

#### L39. device-test-index list aggregation runs the full pipeline twice (count + data)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:perf-data` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/device-management/services/device-test-index.service.ts:77-143`
- **Bằng chứng:** Builds pipeline ($match device _id, $unwind device_test_indexes, $lookup test_index, $unwind, optional search $match), then runs countPipeline = [...pipeline, {$count}] AND a second aggregate with project/sort/skip/limit — two passes over the same unwound+looked-up data.
- **Tác động:** Each paginated request executes the unwind+lookup work twice. Bounded by a single device's embedded array size, so impact is small, but it is avoidable duplicate work.
- **Khắc phục:** Use a single aggregation with $facet { metadata: [{$count}], data: [...] } as already done elsewhere (test-request.repository.ts), to compute total and page in one pass.

#### L40. collectCoverage enabled on the default jest run inflates every test invocation

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** performance · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** high
- **Vị trí:** `backend/jest.config.ts:19`
- **Bằng chứng:** `collectCoverage: true` is global, so plain `npm test` (and watch/unit/integration runs that don't override) instrument all code via ts-jest, slowing the already DB-bound serial suite.
- **Tác động:** Slower local/dev feedback loop with no enforcement benefit (no threshold). Coverage instrumentation on --runInBand integration tests against a real Mongo compounds runtime.
- **Khắc phục:** Default collectCoverage:false in jest.config.ts and rely on the dedicated `test:coverage` script (which already passes --coverage) for coverage runs.

#### L41. Password minimum length is only 6 characters with no complexity/breach checks

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/system-management/validations/user.validation.ts:71-74,87 (and auth.validation.ts:11-16)`
- **Bằng chứng:** password: z.string().min(6,...). bcrypt cost factor is 10 (auth.service.ts:228, user.service.ts:304).
- **Tác động:** 6-char minimum permits trivially guessable passwords for an LIS handling medical data; bcrypt cost 10 is acceptable but on the low side. Combined with auth rate limiting (100/15min) brute force risk is bounded but credential stuffing remains feasible.
- **Khắc phục:** Raise minimum to 12+ chars, add complexity or a denylist/HIBP check, and consider bcrypt cost 12.

#### L42. access_log middleware records full request body to access history before redaction relies solely on prefix matching at write time

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/middleware/access_log.middleware.ts:136-138`
- **Bằng chứng:** accessData.miscellany.request_body = truncateForAccessLog(sanitizeRequestBodyForAccessLog(req)); sanitize uses req.originalUrl prefix matching.
- **Tác động:** Redaction depends on req.originalUrl matching a hardcoded prefix at log time. For non-multipart POST/PUT to a route not covered by FULL_REDACT/FIELD_SUMMARY prefixes the body is still defaulted to redacted, but truncateForAccessLog stores a 4000-char preview of whatever sanitize returns — if a future route is added under an unredacted prefix, secrets persist. Tightly coupled to finding above; flag…
- **Khắc phục:** Centralize redaction so the stored request_body is redacted-by-default and only whitelisted routes store field summaries; add a unit test asserting auth/user/config bodies are never stored.

#### L43. exportDoc trusts configured template filename via basename only; relies on it being a safe directory

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** low
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:731-758`
- **Bằng chứng:** const configuredFilename = configuredTemplate ? path.basename(configuredTemplate) : null; const configuredTemplatePath = path.resolve(process.cwd(), 'uploads','templates', configuredFilename); if (fs.existsSync(...)) return it.
- **Tác động:** path.basename strips traversal so directory escape is prevented (good). Residual risk: whoever can set the system config report-template value can point exports at any *.docx in uploads/templates and the docxtemplater render runs on it; if that upload dir is attacker-writable elsewhere, a malicious template could be rendered. Bounded by upload controls in another module.
- **Khắc phục:** Confirm the system-config template setter validates extension/whitelists known templates and that uploads/templates is not user-writable without authz; consider verifying the resolved path stays within the templates dir with path.relative check in addition to basename.

#### L44. Key lookup $or matches stored masked key_value, an unreachable/confusing branch

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/device-management/repositories/key.repository.ts:13-22`
- **Bằng chứng:** findKeyByKeyValue queries `{ $or: [{ key_hash: keyHash }, { key_value: normalizedKey }] }`. But key_value is always stored masked (`prefix...suffix#hash8`, see buildKeyPersistenceFields), never the raw normalized UUID, so the key_value branch can never match a presented raw key.
- **Tác động:** Dead matching logic. Not currently exploitable, but it signals an inconsistent mental model of how keys are stored and could become a lookup-by-plaintext bug if key_value were ever populated with a raw value.
- **Khắc phục:** Drop the key_value branch and look up strictly by key_hash (which is unique-indexed), making the constant-work hash lookup the single source of truth.

#### L45. Sample-type read endpoints expose created_by/updated_by user references via BaseRepository default populate

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/sample-management/services/sample-type.service.ts:83-99`
- **Bằng chứng:** listAllSampleTypes -> sampleTypeRepository.findAll (BaseRepository.findAll, base.repository.ts:39-50) always populates created_by/updated_by with select 'id username'. getSampleTypeById returns findById(id) (raw doc) including created_by/updated_by ObjectIds. The select is limited to username (no password/secret leakag…
- **Tác động:** Internal user ids/usernames of who created/edited reference data are returned to anyone with sample_type.list_all/get. Low sensitivity here, but it is an unintended over-projection baked into the shared base repository rather than an explicit choice.
- **Khắc phục:** Confirm exposing creator/editor usernames on reference-data reads is intended; if not, add explicit projection. Note the broader concern lives in BaseRepository.findAll (always-on populate) and affects every module.

#### L46. exactMatch filter values flow into Mongoose filter; relies entirely on zod coercion upstream

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/utils/util.ts:64-98 (consumed by test-list.service.ts:155-159, test-catalogue.service.ts:36-40)`
- **Bằng chứng:** buildSearchFilter copies `exactMatchFields` values directly into `filter[field] = value`. For category-management the values (status:boolean, sample_type/test_catalogue:ObjectId-validated strings) come from zod-validated query schemas, so they are scalars — safe here. But the helper itself does no type guarding; an Arr…
- **Tác động:** No injection in THIS module because FindTestListQuerySchema/FindTestCatalogueQuerySchema validate every passed key (StrictBooleanQueryParam, ObjectIdString) to scalars before calling the helper. Flagged as defense-in-depth: the helper is a shared injection surface for callers that are less careful.
- **Khắc phục:** Add a guard in buildSearchFilter that rejects/ignores non-scalar (object) values for exact-match fields, so a future careless caller cannot pass an operator object. No change needed to category-management call sites.

#### L47. createWorkstationFromConsole spreads validated body but also re-persists key_value/key_hash from keyData verbatim

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:console` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/console/services/console.service.ts:265-304`
- **Bằng chứng:** Workstation is created with { ...workstationData, key: new Types.ObjectId(keyData._id) } - workstationData is strictly the zod-validated {name, workstation_link}, so no mass-assignment there (good). The key update then conditionally re-sets key_value/key_hash/key_prefix/key_suffix from keyData (291-300), where keyData.…
- **Tác động:** Re-writing key_value with the masked 'prefix...suffix#hash' representation onto the key document during activation is intentional but fragile: it overwrites whatever key_value existed, and couples persistence to the middleware's masking format. If the masking format changes, stored key_value becomes inconsistent. No injection, but a maintainability/data-consistency hazard around the credential rec…
- **Khắc phục:** Persist only key_hash/key_prefix/key_suffix as the durable representation and stop round-tripping a display-masked key_value into the DB. Centralize the key persistence shape in buildKeyPersistenceFields rather than reconstructing it from request-scoped keyData.

#### L48. index_name uniqueness is not enforced but is used as a denormalization key for cross-collection sync

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:test-index` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-index/models/test-index.model.ts:26-31`
- **Bằng chứng:** Only test_index_code has a unique index (line 26-29). index_name has a plain (non-unique) index (line 30). syncTestListIndexName (service line 70-92) propagates index_name into TestListModel.test_indices[].index_name keyed by test_index_id.
- **Tác động:** Not a direct vulnerability, but duplicate index_name values are allowed, and since index_name is denormalized into test lists for display, ambiguous/duplicate names can mislead clinical users selecting indices. Bounded data-quality concern in a lab context.
- **Khắc phục:** Decide intentionally whether index_name must be unique; if display-uniqueness matters clinically, add a unique constraint, otherwise document that duplicates are allowed.

#### L49. Error handler returns full stack trace in response body whenever NODE_ENV is not production

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** high
- **Vị trí:** `backend/src/middleware/error-handler.middleware.ts:74-76`
- **Bằng chứng:** if (!isProductionEnv()) { responseBody.stack = err.stack; } - stack is attached to the JSON response whenever NODE_ENV is not prod/production.
- **Tác động:** Correct for prod (no leak), but a misconfigured/staging deployment running NODE_ENV=dev will expose internal stack traces and file paths to clients. The check is env-string based, so a single mis-set var leaks.
- **Khắc phục:** Gate stack exposure behind an explicit DEBUG_ERRORS flag rather than just !production, so a stray dev NODE_ENV in a reachable environment doesn't leak internals.

#### L50. File upload validation trusts client-supplied MIME type only; no magic-byte check and memoryStorage buffers whole file

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/middleware/upload.middleware.ts:4-40`
- **Bằng chứng:** fileFilter checks file.mimetype against image/jpeg|png|jpg (and text/csv variants) only. Storage is multer.memoryStorage(). No content sniffing or extension validation.
- **Tác động:** MIME type is attacker-controlled (Content-Type header), so a malicious file can be uploaded by setting an allowed MIME while carrying other content; downstream image/CSV processing may mishandle it. memoryStorage holds the full file (2MB/5MB) in RAM per request, so concurrent uploads multiply heap usage. No path-traversal risk since memoryStorage writes no filename (good).
- **Khắc phục:** Validate actual file content (magic bytes via file-type) in addition to declared MIME, and validate/normalize the original filename if ever persisted. Consider streaming large CSVs to temp storage instead of buffering, and cap concurrent in-flight uploads.

#### L51. bcrypt cost factor fixed at 10 across all hashing sites

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:security-xcut` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/system-management/services/user.service.ts:304-305`
- **Bằng chứng:** const salt = await bcrypt.genSalt(10); same at auth.service.ts:228, user.service.ts:376,719, scripts/setup.ts:324.
- **Tác động:** Cost factor 10 is below 2026 OWASP guidance (>=12), lowering offline-cracking cost if hashes leak.
- **Khắc phục:** Centralize the cost factor in one constant/env var and raise to 12 (benchmark ~250ms). Update all five call sites.

#### L52. Only 4 of 22 zod schemas use .strict(); update/profile DTOs accept unknown keys

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:security-xcut` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/system-management/validations/user.validation.ts:84-90`
- **Bằng chứng:** UpdateUserSchema = z.object({...}) without .strict(); UpdateProfileSchema (auth.validation.ts) likewise. Mass-assignment is mitigated downstream by dot(profileData)+explicit field picks, but extra keys pass validation.
- **Tác động:** Defense-in-depth gap: unexpected fields are accepted at the boundary and rely on each service to strip them. A future service change that spreads the validated object could reintroduce mass assignment.
- **Khắc phục:** Add .strict() (or intentional .strip()) to body DTOs, especially user/profile/role/permission/test-result update schemas, so unknown fields are rejected at the edge.

#### L53. Password hashing uses bcryptjs at cost factor 10 rather than bcrypt/argon2id; cost factor is hardcoded

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/services/auth.service.ts:228 (bcrypt.genSalt(10)); also user.service.ts:304/376/719`
- **Bằng chứng:** const salt = await bcrypt.genSalt(10); const hashPassword = await bcrypt.hash(newPassword, salt); (repeated in user.service.ts)
- **Tác động:** bcryptjs is the pure-JS bcrypt (slower than native bcrypt, blocks the event loop more) and cost 10 is below current guidance (12+). The cost factor is duplicated as a literal in five places, so raising it is error-prone. Not exploitable on its own but weakens defense-in-depth for the user password store.
- **Khắc phục:** Centralize the cost factor in one constant/config, raise to >=12, and consider native bcrypt or argon2id for stronger, more future-proof hashing.

#### L54. logout responds 205 with a JSON body, violating HTTP semantics

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/controllers/auth.controller.ts:62`
- **Bằng chứng:** res.status(205).json();
- **Tác động:** 205 Reset Content must not carry a body; calling .json() with no argument sends 'undefined'/empty and some proxies/clients reject 205-with-body. Minor interoperability bug.
- **Khắc phục:** Use res.sendStatus(205) or return 204 with res.status(204).send().

#### L55. docx2pdf-converter is invoked even when its callback/promise contract is uncertain; original conversion error is swallowed

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:test-request-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/test-request-management/services/test-request.service.ts:799-846`
- **Bằng chứng:** const conversionResult = topdf.convert(...); if (conversionResult && typeof conversionResult.then === 'function') await conversionResult; ... catch swallows the real error: logger.error('Error converting report to PDF:', error); throw new Error('Error converting report to PDF'); and the outer catch rethrows generic 'Er…
- **Tác động:** If the converter is purely sync-throwing or relies on a LibreOffice binary that is missing, the real cause (e.g. soffice not found) is logged but the client and upstream only see a generic 'Error generating document', making prod diagnosis hard. Also require('docx2pdf-converter') at call time hides a missing-dependency failure until first PDF export.
- **Khắc phục:** Preserve and surface the underlying error context (error.message/code) in the thrown error or a correlation id; verify the converter binary at startup; move the require to module top to fail fast.

#### L56. deleteKey check-then-delete is non-atomic

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/device-management/services/key.service.ts:135-150`
- **Bằng chứng:** deleteKey loads the key, checks `status === USED || assigned_workstation`, then calls deleteById. A concurrent workstation-creation that consumes the key can slip between the read and the delete.
- **Tác động:** A key could be deleted in the same window it is being assigned to a new workstation, leaving the workstation pointing at a non-existent key (the key ref is required on Workstation). Low likelihood but it breaks referential integrity.
- **Khắc phục:** Use a conditional delete: deleteOne({ _id, status: UNUSED, assigned_workstation: { $exists: false } }) and treat deletedCount===0 as a ConflictError.

#### L57. Unreachable dead branches in deleteDevice status checks

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/device-management/services/device-crud.service.ts:211-231`
- **Bằng chứng:** Lines 211-218 already throw if status is ACTIVE or CHECKING, but lines 227-231 re-check `if (device.status === DeviceStatus.ACTIVE) throw ...` after that guard, which can never be reached.
- **Tác động:** Dead code that obscures intent and suggests a copy/paste error; harmless at runtime but a maintenance smell.
- **Khắc phục:** Remove the redundant second ACTIVE check.

#### L58. Disabled/dead count endpoints and their controller/service methods remain in the codebase

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/sample-management/routes/sample.route.ts:39-65`
- **Bằng chứng:** Three commented-out routes (count/not-sampled, count/not-analyzed, count/waiting-for-result) plus their live controller methods (sample.controller.ts:58-71) and service methods countSamplesNotCollected/NotAnalyzed/WaitingForResult (sample.service.ts:402-421) are unreachable dead code.
- **Tác động:** Dead code rots: the count queries use sample_date {$exists:false}/{$exists:true} and devices {$size:0} semantics that no longer match the recordSample flow (which sets sample_date and addToSet devices), so if re-enabled they would silently return wrong counts. Maintenance and review burden.
- **Khắc phục:** Either delete the commented routes and the orphaned controller/service methods, or re-enable them with corrected query semantics and tests.

#### L59. Sample sequence-counter uniqueness relies on pre-save plugin + unique index without retry on duplicate-key races

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** low
- **Vị trí:** `backend/src/modules/sample-management/models/sample.model.ts:9-58`
- **Bằng chứng:** sample_code is unique and generated by sequencePlugin pre('save') via SequenceModel.incrementSequence (atomic counter). The atomic increment makes collisions unlikely, but neither the model nor any sample-management writer wraps create in a duplicate-key (E11000) retry, and sample-management itself never creates Sample…
- **Tác động:** If two writers ever race on the same starting counter (e.g. counter doc reset / manual seed), the unique index throws E11000 with no retry, surfacing a raw 500. Low likelihood given the atomic increment.
- **Khắc phục:** Confirm the sample-creation path (outside this module) handles E11000 with a retry; document the atomic-counter guarantee. No change needed inside sample-management if creation is centralized and guarded.

#### L60. deleteTestCatalogueById does not clean up catalogue membership / has no transaction

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/category-management/services/test-catalogue.service.ts:115-131`
- **Bằng chứng:** It guards with existsByTestList (good), then `deleteById` with no session. The corresponding test-list delete/update carefully maintains the bidirectional test_catalogue.test_lists array, but catalogue delete is a single op.
- **Tác động:** Correct today because deletion is blocked while any test_list references the catalogue, so test_lists[] is necessarily empty. But the invariant is implicit; if the existsByCatalogueId guard ever diverges from the membership array, a delete could leave dangling references. Single-op delete is fine here, just fragile by coupling to the guard.
- **Khắc phục:** Add an assertion/comment documenting that test_lists must be empty at delete time, or defensively only allow delete when test_lists array is also empty.

#### L61. Promise.all bundles independent validations; first rejection leaves others uncancelled but errors are surfaced

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/category-management/services/test-list.service.ts:202-206`
- **Bằng chứng:** `const [sampleType, testCatalogues, testIndices] = await Promise.all([validateSampleType, validateTestCatalogues, buildTestIndexDocs])`. Each can throw NotFound/Conflict.
- **Tác động:** Minor: if two of the three reject, only the first rejection propagates (acceptable). No unhandled rejection because all are awaited together. Noted for completeness — no action strictly required.
- **Khắc phục:** Acceptable as-is. If granular error messages matter, validate sequentially or use Promise.allSettled and aggregate.

#### L62. Two-store write (test result + sample.test_result link) lacks a uniqueness guard against concurrent first-result creation

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:console` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/console/services/console.service.ts:514-533`
- **Bằng chứng:** When no existing test result, createWithTransaction builds a new TestResult then updates sample.test_result. test-result.model.ts:34-37 has sample_code unique, which protects the result doc, but two concurrent first-submissions for the same sample will both pass the findTestResultBySampleCode null check (488-491) insid…
- **Tác động:** Concurrent analyzer submissions for a brand-new sample produce an unfriendly E11000 duplicate-key error rather than a domain ConflictError, and the losing transaction's intended sample link is lost. Bounded (the unique index prevents corruption) but produces confusing 500s.
- **Khắc phục:** Catch duplicate-key (code 11000) and translate to a ConflictError, or use an upsert keyed on sample_code so the second writer merges instead of failing.

#### L63. exp-based expiry computed with unchecked arithmetic on keyData.exp

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:console` · **Confidence (agent):** low
- **Vị trí:** `backend/src/modules/console/services/console.service.ts:287-289`
- **Bằng chứng:** end_at: new Date(Date.now() + keyData.exp * 24 * 60 * 60 * 1000). keyData.exp comes from the key document (default 60) and is typed number, but there is no guard that it is finite/positive at this point.
- **Tác động:** A corrupted or manually-edited key with exp = NaN/negative/huge yields an Invalid Date or absurd expiry, silently disabling expiry enforcement (later end_at < new Date() check in middleware would then misbehave). Bounded because exp is normally seeded with a default.
- **Khắc phục:** Validate exp is a positive finite integer when issuing keys and clamp/validate before computing end_at.

#### L64. Multer error handler only maps two MulterError messages; other multer errors fall through to generic 500

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** high
- **Vị trí:** `backend/src/middleware/error-handler.middleware.ts:35-43`
- **Bằng chứng:** The MulterError branch only handles message === 'File too large' (413) and 'Unexpected field' (400). Any other MulterError (LIMIT_FILE_COUNT, LIMIT_FIELD_KEY, etc.) leaves statusCode at the default 500.
- **Tác động:** Client input errors (multipart issues) are reported as 500 server errors, polluting error metrics and confusing clients; a client-triggered condition is logged as a server fault.
- **Khắc phục:** Map MulterError by err.code to appropriate 4xx codes with a default 400 for any unhandled MulterError, rather than falling through to 500.

#### L65. Overlapping DB error handlers and exit paths; bootstrap try/catch around connectToDB is effectively dead

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/config/mongoose.ts:27-39`
- **Bằng chứng:** connectToDB catch calls process.exit(1) (line 38). connection.on('error') is registered both in mongoose.ts (line 27) and server.ts (67-70). bootstrap.ts also process.exit(1) on connectToDB rejection, but connectToDB never rejects because it exits internally. server.ts:69 logs err.no/err.code/err.syscall which may be u…
- **Tác động:** Duplicate/overlapping error handlers and exit paths make shutdown behavior hard to reason about; the bootstrap try/catch for DB connect is dead code, and the server.ts error log can emit 'undefined: undefined'.
- **Khắc phục:** Let connectToDB throw and centralize the exit decision in bootstrap/server. Register the connection 'error' handler exactly once. Guard err.no/code/syscall before logging.

#### L66. Single global body limit applied to every route including auth

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** low
- **Vị trí:** `backend/src/config/middleware.ts:57-65`
- **Bằng chứng:** express.json({ limit: bodyLimit }) and urlencoded with the same bodyLimit (default '1mb'). The same limit applies to every JSON route including login.
- **Tác động:** A single global body limit is reasonable, but lets an attacker send near-1mb bodies to the rate-limited login route; conversely CSV/import routes needing more must raise the GLOBAL limit, widening the DoS surface everywhere.
- **Khắc phục:** Keep a tight global default and override per-route (e.g. 100kb on auth, a larger limit only on import endpoints) rather than one global value.

#### L67. checkPassword and refreshToken controllers read req.body without schema validation

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `sweep:security-xcut` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/controllers/auth.controller.ts:97-146`
- **Bằng chứng:** checkPassword: const { password } = req.body; (no zod). refreshToken: const { refreshToken } = req.body; only a truthiness check. login/changePassword/updateProfile do call .parse().
- **Tác động:** Non-string/missing values reach the service layer (bcrypt.compare / jwt.verify on non-strings). Bounded by error handling, rate limiting and express-mongo-sanitize, but inconsistent and reliant on downstream coincidences.
- **Khắc phục:** Add small zod schemas ({ password: z.string() }, { refreshToken: z.string() }) and .parse() them, matching the other auth handlers.

#### L68. Single cached env config built at module load means rate-limit/Mongo/JWT settings can't change without restart and a bad .env crashes process exit mid-import

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `sweep:arch-deps` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/config/env.config.ts:51 (cachedEnvConfig), 134-167 (validateEnv); rate-limit.middleware.ts:12 calls getEnvConfig() at import`
- **Bằng chứng:** const env = getEnvConfig(); export const globalRateLimiter = rateLimit({ windowMs: env.rateLimit.windowMs, ... }); mongoose.ts: process.exit(1) on failure.
- **Tác động:** getEnvConfig() is memoized once and rate-limit.middleware.ts evaluates env at import time, so the rate limiter is fixed at first import. Combined with mongoose.ts calling process.exit(1) on connect failure, env/config problems surface as hard crashes rather than graceful degradation. Low severity but worth noting for operability.
- **Khắc phục:** Acceptable for a cached config, but evaluate env lazily inside middleware factories where possible and prefer throwing/handled shutdown over process.exit in library code so tests and orchestrators can react.

#### L69. Audit-history assertions rely on real-time setTimeout polling, a latent flaky pattern

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** testing · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/__tests__/integration/system-management/auth-rbac.integration.test.ts:20-29`
- **Bằng chứng:** waitForAccessHistory loops 10x with `setTimeout(resolve, 25)` waiting for the async res.on('finish') audit write; logout/change-password tests also use ad-hoc `setTimeout(resolve, 50)`. Audit writes are fire-and-forget (access_log.middleware.ts:147).
- **Tác động:** On a slow CI box or loaded DB the fixed 250ms/50ms windows can expire before the async audit write lands, producing intermittent failures unrelated to the code under test.
- **Khắc phục:** Replace fixed-sleep polling with a longer bounded retry/backoff or an explicit await on the audit-write completion (e.g. expose a test hook/event), and centralize it in the helper rather than per-test magic numbers.

#### L70. No negative-case test for expired access token returning 401 vs other auth failures

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** testing · **Agent nguồn:** `sweep:testing-quality` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/__tests__/integration/system-management/auth-rbac.integration.test.ts:459-494`
- **Bằng chứng:** auth.middleware.ts:101-103 maps TokenExpiredError -> 401 'TokenExpired' (distinct from the 403 revocation paths). The suite covers deactivated-user 403, blocklist 403, and missing-token 401, but no test forges/uses an actually-expired JWT to assert the 401 'TokenExpired' branch and that it is not conflated with revocat…
- **Tác động:** The 401-vs-403 distinction (client should refresh on 401 expiry, but log out on 403 revoke) is unguarded; a regression collapsing them would break client refresh logic without a failing test.
- **Khắc phục:** Add a test that signs a token with a past expiry (or uses a short-lived secret config) and asserts /api/auth/me returns 401 with message 'TokenExpired'.


### ⚪ INFO / QUAN SÁT (12)

#### I1. DeviceTestSchema and several validators are declared but unused

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/device-management/validations/device.validation.ts:122-126`
- **Bằng chứng:** DeviceTestSchema is exported and imported into device.controller.ts but never used (testConnection uses CreateDeviceSchema). validateDeviceData in device-validation.service.ts also redundantly calls validateDeviceNameUniqueness AND then re-queries findDeviceByName (lines 35-41).
- **Tác động:** Minor dead code / duplicated validation work (two identical name-uniqueness queries per createDevice).
- **Khắc phục:** Remove unused schema imports and the duplicate name lookup in validateDeviceData.

#### I2. Stray double semicolon and commented-out dead config

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** maintainability · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** high
- **Vị trí:** `backend/src/bootstrap.ts:25`
- **Bằng chứng:** bootstrap.ts ends with '};;' (double semicolon). middleware.ts has commented-out helmet lines (45-48); cors-options.ts has commented allowedHeaders/console.log (lines 11,25); index.route.ts has a commented deviceTestIndexRouter (line 64).
- **Tác động:** Cosmetic/dead code adds noise and signals incomplete cleanup; the commented allowedHeaders means CORS uses cors() defaults for request headers, which is fine but undocumented.
- **Khắc phục:** Remove the double semicolon and dead commented blocks; if allowedHeaders matters, set it explicitly.

#### I3. No logging/audit trail because no actions exist yet

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `mod:test` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test/services/test.service.ts:1`
- **Bằng chứng:** services/test.service.ts is 2 bytes (`//`); no functions, no logger usage.
- **Tác động:** There are no important actions, errors, or state changes to log, and consequently no audit-trail completeness concerns and no risk of PII/secret leakage into logs — the service file is empty. This is an observation, not a defect, given the empty state.
- **Khắc phục:** When implemented, ensure significant actions and caught errors are logged with context (winston) at appropriate levels, with request-id/correlation propagation, and without leaking PII/secrets, consistent with the other modules.

#### I4. Morgan access log does not include the request-id, breaking cross-log correlation

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:core-infra` · **Confidence (agent):** high
- **Vị trí:** `backend/src/config/logger.ts:302-308`
- **Bằng chứng:** The morgan logFormat (line 302) logs method/url/status/time/user-agent but not the X-Request-Id. The structured winston logger and error-handler do include req.requestId.
- **Tác động:** The file-based morgan access.log cannot be correlated by request-id with the structured error/app logs, hampering end-to-end tracing.
- **Khắc phục:** Add a morgan token for the request-id (req.requestId / res X-Request-Id) to the access log format for correlation.

#### I5. Production startup only warns (does not fail) when outbound HTTP allowlist is empty

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:security-xcut` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/config/env.config.ts:137-145`
- **Bằng chứng:** if (isProductionEnv && allowedHosts.length === 0) console.warn('... allowlist is not enforced.'); whereas missing HIS secrets correctly throw.
- **Tác động:** In production the SSRF allowlist can be silently absent, leaving only the (incomplete, per the IPv6 finding) IP-range heuristic to protect server-side fetches to workstation links.
- **Khắc phục:** In production treat an empty OUTBOUND_HTTP_ALLOWED_HOSTS as a hard error (throw) like the HIS secret check, or document an explicit opt-out flag.

#### I6. Access-history retention is a single 90-day TTL; no longer/separate retention for security events

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** observability · **Agent nguồn:** `sweep:observability` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/system-management/models/access-history.model.ts:70-71`
- **Bằng chứng:** AccessHistorySchema.index({created_at:1},{expireAfterSeconds:90*24*60*60}). File logs rotate at maxFiles:'14d' (logger.ts:147-148).
- **Tác động:** All access/audit data is purged after 90 days and operational file logs after 14 days. For a clinical system, security-relevant events (auth, privilege changes) typically require substantially longer retention; one TTL on the whole high-volume collection forces the same short window on everything.
- **Khắc phục:** Separate security/audit events into their own collection with a much longer (or no) TTL, and confirm 14d/90d windows meet applicable clinical/regulatory retention requirements.

#### I7. updateProfile performs unbounded dotted mass-assignment via non-strict schema + dot()

- **Độ tin cậy:** ❌ **FALSE POSITIVE — đã loại**
- **Hạng mục:** security · **Agent nguồn:** `mod:system-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/services/auth.service.ts:270-293 (with validations/auth.validation.ts:23-32 UpdateProfileSchema)`
- **Bằng chứng:** updateProfile = (userId, updateData:any) => userRepository.update({_id:userId},{ $set:{ ...dot(updateData), updated_by:userId }}). UpdateProfileSchema is NOT .strict(), so unknown top-level keys survive zod and are flattened by dot() into arbitrary $set paths.
- **Tác động:** A self-service /api/auth/update-profile request body such as {"roles":["<adminRoleId>"]} or {"status":true,"password_reset_required":false} is passed through (zod strips only declared-but-unknown nested keys, not unknown top-level keys when the object isn't strict) and dot() turns nested objects into dotted Mongo paths. This enables self privilege escalation / writing arbitrary user fields the use…
- **Khắc phục:** Make UpdateProfileSchema .strict(), build the $set payload from an explicit allowlist (only detail_user.name/dob/address/gender), and never spread dot(rawBody) into $set. Do not type updateData as any.
- **Ghi chú kiểm chứng:** ❌ FALSE POSITIVE (ĐÃ KIỂM CHỨNG). Controller dùng `UpdateProfileSchema.parse(req.body)` rồi mới truyền (auth.controller.ts:151); zod MẶC ĐỊNH strip key lạ ở mọi cấp → `roles/status/...` không bao giờ tới `$set`. Không khai thác được.

#### I8. createKey returns raw key UUIDs in the response (by design) — ensure transport/audit handling

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:device-management` · **Confidence (agent):** medium
- **Vị trí:** `backend/src/modules/device-management/services/key.service.ts:88-96`
- **Bằng chứng:** createKey maps the generated rawKeys back into the response (`key_value: rawKeys[index]`). This is the intended one-time reveal; the DB only stores hash+mask. The access-log redaction util fully redacts request bodies for non-listed prefixes, and /api/keys POST body (only {quantity}) is non-sensitive.
- **Tác động:** No leak in storage or logs was found (response bodies are not persisted to access history). Flagged only so reviewers confirm the response is delivered over TLS and that clients do not log it.
- **Khắc phục:** Document the one-time-reveal contract and confirm clients never persist the raw key. No code change required.

#### I9. Mongoose/NoSQL injection surface is well contained in this module

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:sample-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/sample-management/services/sample.service.ts:105-581`
- **Bằng chứng:** All ids are validated as ObjectId strings via zod (ObjectIdString) and wrapped in new Types.ObjectId before use; search/patient_code/sample_code are escaped with escapeRegExp in the repository; no $where, no raw req.body spread into queries, updates use explicit $set/$addToSet on whitelisted fields. createSampleType/up…
- **Tác động:** No injection or mass-assignment vector found in sample-management itself.
- **Khắc phục:** None — maintain the pattern. (The unbounded list and appointment-state gaps above remain the real issues.)

#### I10. created_by/updated_by populated and returned in responses (low-sensitivity user identifiers)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:category-management` · **Confidence (agent):** high
- **Vị trí:** `backend/src/repositories/base.repository.ts:39-50 (returned via list/get controllers)`
- **Bằng chứng:** findAll always populates created_by/updated_by with `select: 'id username'`. getTestListById populates sample_type and test_catalogue fully.
- **Tác động:** Only id+username are exposed (no password/token), so this is acceptable. Noted because list responses leak the set of usernames that created records to any user with LIST permission — minor information disclosure, no secrets.
- **Khắc phục:** Acceptable. If username enumeration is a concern for low-privilege roles, gate the populate behind a permission or expose display name only.

#### I11. No security surface present — module is empty (no routes, controllers, auth, or DB access to audit)

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** security · **Agent nguồn:** `mod:test` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test/routes/test.routes.ts:1`
- **Bằng chứng:** routes/test.routes.ts is 2 bytes (`//`); no Router instance, no middleware, no handlers defined; module not imported/mounted anywhere.
- **Tác động:** Because routes/test.routes.ts is empty and the module is not mounted in the Express app, there are currently NO reachable endpoints, no authentication/authorization to verify, no req.body flowing into Mongoose (no mass-assignment), no filter objects (no NoSQL/$where injection), no IDOR surface, and no response serialization that could leak secrets. The requested security review (authZ on state-cha…
- **Khắc phục:** No action required for the empty state. IMPORTANT for future work: if/when these routes are implemented, every state-changing endpoint MUST attach the project's authentication + permission middleware and a zod validation schema before reaching the controller, and the controller must avoid spreading raw req.body into Mongoose (mass-assignment) and must enforce ownership/tenant scoping (IDOR). Re-ru…

#### I12. compactUpdateData uses Object.fromEntries(Object.entries(...)) losing precise typing and could pass through unexpected keys if schema widened

- **Độ tin cậy:** 🔶 Agent báo cáo — *chưa kiểm chứng thủ công*
- **Hạng mục:** stability · **Agent nguồn:** `mod:test-index` · **Confidence (agent):** high
- **Vị trí:** `backend/src/modules/test-index/services/test-index.service.ts:94-100`
- **Bằng chứng:** compactUpdateData strips undefined values from the zod-validated UpdateTestIndexSchema output. Currently safe because input is already zod-parsed (controller line 62) to a fixed shape, but the function returns a loosely-typed Record that is spread into updateById.
- **Tác động:** No current mass-assignment risk because the controller parses req.body through UpdateTestIndexSchema before this runs (only test_index_code, index_name, alias survive). Flagged as a latent risk: if the schema is later loosened (e.g. .passthrough()), arbitrary body keys would flow into findByIdAndUpdate.
- **Khắc phục:** Keep the strict zod schema as the boundary; optionally type compactUpdateData's return as Partial<Pick<ITestIndex,...>> to make the allow-list explicit at compile time.

## 4. Điểm mạnh đã ghi nhận

- system-management: Strong revocation model: every authenticated request re-validates user status, token_version, and per-user jti blocklist (auth.middleware.ts:49-73), so stale/revoked tokens and disabled users cannot continue acting even with a valid signature.
- system-management: Robust last-admin / privilege-escalation guards: assertKeepsActiveGrantAllUser, assertActorCanAssignRoles, assertCanMutateGrantAll, and assertStatusChangeKeepsAdmin consistently prevent demoting the final active super-admin and prevent non-grant_all actors from assigning sensitive admin permissions/roles (user.service.ts, role.service.ts, permission.service.ts).
- system-management: Sort/search inputs are safely constrained: buildAllowedSortQuery enforces a regex + allowlist of sortable fields and $text search terms are sanitized (quotes/backslashes stripped), avoiding NoSQL/operator injection through query params; ObjectId params validated via strict 24-hex schema.
- system-management: Password and refresh-token fields use select:false at the schema level and createUser/import explicitly delete password from responses, so password hashes are not exposed in API output.
- system-management: CSV export/import is hardened: export row cap, formula-injection neutralization (neutralizeCsvFormula), streaming cursor with .lean(), import row/error caps, and an explicit rule rejecting password columns in user import.
- system-management: Report-template upload defends against zip-bomb/polyglot abuse: extension + MIME allowlist, magic-byte signature check, PizZip entry/compression-ratio/size limits, and path-traversal protection via resolveManagedTemplatePath.
- system-management: System-config writes use optimistic compare-and-set (saveSystemConfigStateWithCas) with retry, an in-process async lock for report templates, and a transaction-or-fallback helper, showing real attention to concurrency/atomicity.
- system-management: Good index hygiene: query shapes (status, roles, text search, actor_type+created_at, api+created_at) are backed by matching indexes, and access-history has a 90-day TTL index to bound log growth.
- system-management: All state-changing system-management routes are consistently protected by authMiddleware + granular permissionMiddleware, and every controller parses input through a dedicated zod schema before touching the service layer.
- test-request-management: Strong HIS integration security: HMAC-SHA256 over a canonical (method, path, timestamp, nonce, bodyHash) string, constant-time signature comparison via crypto.timingSafeEqual with length check, clock-skew window, nonce format validation, and replay protection via a unique (client_id,nonce) index plus TTL collection (his-auth.middleware.ts, his-replay-nonce.model.ts). Body hash is computed from the captured rawBody, preventing tampering.
- test-request-management: All state-changing routes are protected with authMiddleware + granular permissionMiddleware (ADD/EDIT/GET) and access logging; the HIS write route is gated by the dedicated HMAC middleware. No state-changing endpoint was found unprotected.
- test-request-management: Consistent input validation with zod on every endpoint (body, params via idSchema/SampleCodeSchema, and query schemas), including bounded array sizes (MAX_REQUESTED_TEST_LISTS), date-range cross-field refinements, and ObjectId validation.
- test-request-management: NoSQL-injection surface is well controlled: regex search inputs go through escapeRegExp (ReDoS/regex-injection safe), sort fields are allow-listed against a fixed set with a strict character regex (buildAllowedSortQuery), and user-supplied ids are converted to ObjectId. No $where or raw filter passthrough from req.body/req.query.
- test-request-management: Good use of MongoDB transactions (startSession/commit/abort/endSession) around all multi-document writes (create, update, cancel, result entry), and several flows use conditional bulkWrite with arrayFilters + matchedCount verification (updateTestListsConditionally) to enforce atomic optimistic status transitions and reject stale-state changes with ConflictError.
- test-request-management: Thoughtful state-machine enforcement for clinical correctness: cannot remove/cancel sampled test lists, cannot edit when a test list is COMPLETED, blocked statuses (REVIEWED/SENT) prevent result edits, and request auto-completes only when all test lists are APPROVED.
- test-request-management: Responses do not leak secrets: created_by/updated_by populates select only id+username, and the module never returns password hashes/tokens. Auth middleware re-validates user status, token version, and JTI blocklist on every request rather than trusting the JWT payload alone.
- test-request-management: Sensible indexing aligned to real query shapes (test_lists.status+priority, sample_code, patient_code, external_patient_code) and a unique index on test_request_code/patient_code/sample_code backing the sequence codes.
- device-management: Every device/key/workstation route is consistently protected by authMiddleware + a specific permissionMiddleware + accessHistoryMiddleware, and all :id params are validated with a strict 24-hex ObjectId schema before use.
- device-management: Keys are never stored in plaintext: only a sha256 key_hash plus a masked prefix...suffix#hash8 are persisted (key-secret.util.ts), and list/middleware responses mask the value and strip key_hash/key_prefix/key_suffix.
- device-management: Workstation creation consumes the key via an atomic conditional update (updateWithFilter with status:UNUSED + assigned_workstation null filter inside a transaction), correctly preventing double-spend of a key under concurrency.
- device-management: Multi-document writes (create/update/delete device, create/delete workstation) use Mongoose sessions/transactions with proper abort/endSession in finally blocks.
- device-management: Search filters use escapeRegExp to guard against ReDoS, sort fields are constrained to explicit allow-lists, and the device-test-index aggregation escapes user search input — no $where or raw unsanitized filter objects.
- device-management: Outbound workstation URLs are validated through a SSRF policy (validateOutboundUrl) that blocks cloud metadata hosts, private networks (configurable), embedded credentials, and non-http(s) schemes, and outbound calls use AbortController timeouts.
- device-management: Mongoose indexes are well aligned to the actual query shapes (key_hash unique, tcp_client/tcp_server compound sparse indexes matching findDeviceByTcpIp, device_test_indexes.test_index indexed).
- sample-management: State-changing endpoints (record/analyze/cancel/update-appointment) consistently use multi-document MongoDB transactions (startSession/startTransaction/commit/abort/endSession) with proper abort-on-error and finally endSession.
- sample-management: Optimistic concurrency is implemented correctly for record/analyze/cancel: updates go through updateTestListsConditionally with fromStatuses, and the service verifies statusUpdate.matchedCount === matches.length to detect concurrent state changes before committing.
- sample-management: Strong input validation: every route validates body/params/query with zod, all ObjectIds are validated via a reusable ObjectIdString refinement, and pagination/sort use a strict shared FindQuerySchema with a MAX_PAGE_LIMIT cap and an allow-listed sort-field whitelist (buildSortQuery).
- sample-management: Regex search inputs are escaped via escapeRegExp to mitigate ReDoS and regex injection in the sample worklist queries.
- sample-management: Clean layered architecture: controllers stay thin (parse + delegate + respond), business logic lives in services, DB access in repositories extending a shared BaseRepository — no DB calls leak into controllers.
- sample-management: Sample-type deletion enforces referential integrity by blocking deletion when referenced by test lists, devices, or existing samples, preventing orphaned references.
- sample-management: Uniqueness for sample_type_code/type_name is checked in the service AND backed by unique indexes at the schema level (defense in depth).
- sample-management: Appropriate database indexes are declared on the Sample model matching actual query shapes (sample_type+created_at, sample_date, updated_at, devices).
- sample-management: Device-for-analysis validation is thorough: confirms every device exists, is ACTIVE, and matches the sample's sample_type before allowing analysis.
- category-management: Every route in both test-catalogue.route.ts and test-list.route.ts attaches authMiddleware + permissionMiddleware + accessHistoryMiddleware, and every state-changing endpoint (POST/PUT/DELETE) has a distinct granular permission (ADD/EDIT/DELETE_*). No unprotected or unvalidated mutating endpoint.
- category-management: All input is validated with zod at the controller boundary: body via Create/Update schemas, :id via idSchema (ObjectId), and query via Find*QuerySchema with strict boolean/integer/ObjectId coercion and a hard MAX_PAGE_LIMIT of 100.
- category-management: Mongoose injection is well-contained: search uses escapeRegExp() before $regex (ReDoS-safe), sort fields are whitelisted against an allowlist with a regex guard (buildSortQuery), and exact-match filter values arriving in this module are all zod-validated scalars.
- category-management: No mass-assignment: services spread only the validated zod object and explicitly set created_by/updated_by from req.userData.userId; Mongoose strict mode plus the typed interfaces prevent arbitrary body keys (e.g. test_lists, _id) from being written.
- category-management: Multi-document writes in test-list create/update/delete correctly use mongoose sessions/transactions with abort-on-error and endSession in finally, and maintain the bidirectional TestCatalogue.test_lists membership via $addToSet/$pull computed from added/removed diffs.
- category-management: Referential-integrity guards before deletion: deleteTestCatalogue checks existsByCatalogueId, deleteTestList checks existsByTestListId, returning 409 ConflictError instead of orphaning references.
- category-management: Indexes are thoughtfully aligned to query shapes (status+name, status+code, sample_type+status, test_catalogue+status, created_at desc, and a named index on test_indices.test_index_id), and list reads use .lean() by default.
- category-management: Auth middleware re-validates the user on every request (status, token_version, jti blocklist, password_reset gate) rather than trusting the JWT payload alone — strong against stale/ revoked tokens.
- category-management: Validation expresses real business rules cleanly via zod .refine (sample_type required when test_indices present; exactly one of far_appointment_days/near_appointment_hours), and the service mirrors them defensively.
- console: All three console routes are consistently protected by keyAuthMiddleware plus accessHistoryMiddleware and validated with zod (CreateWorkstationSchema, CreateTestResultFromConsoleSchema discriminated union, GetDeviceTestIndexSchema) before any service logic runs - no unauthenticated or unvalidated state-changing endpoint.
- console: Strong tenant/ownership enforcement in the service: assertDeviceBelongsToKeyWorkstation is applied at every entry point (device lookup, sample device match, and device-test-index), comparing the device's workstation against the key's assigned_workstation to block cross-workstation IDOR.
- console: Outbound calls to the workstation go through sendRequest -> validateOutboundUrl, and workstation_link is validated by WorkstationLinkSchema (.url + validateOutboundUrl with metadata-host and private-network blocking), giving real SSRF protection on machine-supplied URLs.
- console: Multi-document writes use explicit Mongoose sessions/transactions with abort-on-error and endSession in finally (createWorkstationFromConsole, createTestResultFromConsole), and the key activation uses an atomic conditional updateWithFilter ({status: UNUSED, assigned_workstation null}) to prevent key-reuse races.
- console: Input is well-bounded and sanitized: trimmed strings with max lengths, result arrays capped at 500 with in-payload duplicate-indicator detection (ResultItemsSchema.superRefine), and the discriminated union cleanly separates check-only vs real-result payloads.
- console: Secrets are handled carefully on the response/log side: req.keyData.key_value is masked (maskKeyParts), keys are sha256-hashed (hashKeyValue) with a unique key_hash index, the api-key lives in a header (not logged), and the access-log redaction reduces request bodies to field names for sensitive APIs.
- console: The test-list completion transition uses an atomic conditional bulk update (updateTestListsConditionally with $expr/$in fromStatuses guards) and verifies matchedCount === updates.length, throwing a ConflictError on lost-update, which correctly prevents writing results onto already-advanced test lists.
- test-index: Every route in test-index.route.ts is protected by authMiddleware + a specific permissionMiddleware (LIST_ALL/GET/ADD/EDIT/DELETE) and accessHistoryMiddleware; no state-changing endpoint is unprotected or unvalidated.
- test-index: All inputs are validated with zod at the controller boundary: req.params via idSchema (strict 24-hex ObjectId), req.query via FindTestIndexQuerySchema (bounded page/limit/sort/search lengths), and req.body via Create/UpdateTestIndexSchema with trimmed, length-capped, non-empty strings — closing mass-assignment since only whitelisted fields reach Mongoose.
- test-index: Sort fields are constrained by an explicit allow-list (TEST_INDEX_SORT_FIELDS) and buildSortQuery additionally regex-validates field names, preventing sort-based injection; the unit test explicitly verifies disallowed/`$bad` fields are dropped.
- test-index: Search uses escapeRegExp before building the $regex filter (util.ts:60-77), mitigating ReDoS and regex-injection from the search query.
- test-index: updateTestIndexById wraps the index update + cross-collection syncTestListIndexName in a Mongoose transaction with proper commit/abort/endSession in try/catch/finally — correct atomicity for the multi-document denormalization write.
- test-index: Reference integrity is enforced before destructive actions: deleteById and code-change are blocked via getUsage() checks against both devices and test lists, with clear domain ConflictErrors.
- test-index: Defense in depth on uniqueness: a unique DB index (testindices_code_unique_idx) backs the application-level validateUniqueTestIndexCode check, and the global error handler maps E11000 to a 400.
- test-index: No sensitive data exposure: responses return only test-index fields; no secrets, tokens, or password hashes are handled in this module. findAll populates created_by/updated_by with only id+username projection.
- test-index: Pagination is supported and the controller computes pages safely; findAll uses .lean() with field projection on populated refs for list queries.
- test-index: Indexes (code unique, index_name, created_at desc) align with the actual query shapes (lookup by code, search/sort on name, default created_at ordering).
- test: No security, performance, or stability vulnerabilities exist in this module because there is no executable code — the empty state cannot be exploited or fail at runtime.
- test: The module is correctly NOT mounted/registered in the Express app, so the empty stub does not accidentally expose any unauthenticated or unvalidated endpoints (confirmed: no imports of `modules/test/` and no router mounting it anywhere in backend/src).
- test: The directory follows the project's conventional layered folder layout (config / controllers / models / routes / services), so if completed it can slot into the established architecture.
- core-infra: Graceful shutdown is implemented with an isShuttingDown guard, SIGTERM/SIGINT handlers, and ordered HTTP-then-Mongo close (server.ts:8-29,57-64).
- core-infra: Auth middleware re-fetches the user on every request and checks status, token_version, and a JTI blocklist, so revoked/stale SuperAdmin tokens cannot bypass revocation (auth.middleware.ts:53-73) - stronger than the typical stateless-JWT pattern.
- core-infra: Error handler does NOT leak stack traces in production (only attaches err.stack when !isProductionEnv) and logs stacks only for 5xx or non-prod, with correct status mapping for Zod/Mongoose Validation/Cast/duplicate-key errors (error-handler.middleware.ts:50-79).
- core-infra: Env config is validated with Zod at boot via getEnvConfig() invoked in bootstrap.ts, fails-fast on invalid vars, validates ALLOWED_ORIGINS as real URLs, and enforces HIS HMAC presence in production (env.config.ts:134-167, env.validation.ts).
- core-infra: Outbound HTTP has a real SSRF policy: blocks cloud metadata IP, rejects credentials-in-URL, restricts protocols, and (outside prod allowlist) blocks private/loopback ranges (outbound-http-policy.ts), enforced in the shared HttpClient (http-client.ts:54).
- core-infra: Request-id middleware validates an incoming X-Request-Id against a strict pattern before trusting it and otherwise generates a UUID, then echoes it back (request-id.middleware.ts).
- core-infra: Regex search input is escaped via escapeRegExp to mitigate ReDoS/regex injection, and buildSortQuery whitelists sortable fields against an allowed-field set (util.ts:27-62).
- core-infra: A separate, stricter authRateLimiter is applied to login/refresh/change-password routes for brute-force mitigation (auth.route.ts, rate-limit.middleware.ts:23-30).
- … (+40 mục nữa)

## 5. Phạm vi & hạn chế

- Đây là **rà soát tĩnh mã nguồn**, KHÔNG phải pentest động / fuzzing / kiểm thử tải thực tế.
- Pha kiểm chứng đối nghịch tự động không gắn được verdict → các mục 🔶 **chưa được xác minh độc lập**; hãy spot-check trước khi sửa.
- Tôi đã tự kiểm chứng thủ công nhóm CRITICAL/HIGH security trọng yếu (mục có nhãn ✅/🛠️/❌), không phải toàn bộ 182 mục.
- GitNexus index ở chế độ read-only trong phiên này → không dùng được full-text/impact của GitNexus; điều hướng bằng đọc file trực tiếp.
- File báo cáo agent gốc (chưa hiệu chỉnh): xem `/tmp/lis_audit_report.md`.

---

## 6. Cập nhật khắc phục & Backlog (2026-06-14)

Tổng hợp những gì đã **sửa & kiểm thử** sau audit, và backlog còn lại. Mọi symbol sửa đều chạy `gitnexus_impact` + `detect_changes` trước khi commit; toàn bộ test suite (255 test) xanh, `tsc` clean.

### 6.1. Đã khắc phục (có test, đã commit)

| Hạng mục | Nội dung | Commit |
|---|---|---|
| Batch 1 | Pin JWT HS256 (verify+sign); prod fail-fast khi secret yếu/placeholder/`JWT==JWT_REFRESH`; `MONGO_AUTO_INDEX` (mặc định off prod); CI workflow (tsc+jest+Mongo) | `297e82f0` |
| H2 | Refresh token lưu **hash SHA-256** at-rest + xoay atomic + **reuse detection** (revoke-all, RFC 6819) + migration hard-invalidation | `080835a3` |
| H4 | DOCX→PDF export chạy **async** (`execFile` + giới hạn đồng thời) thay `execSync` chặn event loop | `d0295012` |
| H5-N1 | **Unique-index backstop** cho check-then-create (testcatalogues/testlists/sampletypes) — vá luôn lỗ `autoIndex=off` | `e960bfd2` |
| H5-N2 | Chống **khoá admin/super-admin cuối** bằng serialized transaction + lock-doc + re-assert | `f0e7a1f4` |
| H5-N3a | `key.extendKey` atomic (`$inc`/`$dateAdd`); transition CHECKING của `testConnectionExistingDevice` atomic có điều kiện | `f65af32a` |
| H5-N3b-1 | `updateDevice` idle-guard atomic (`status:{$nin:[ACTIVE,CHECKING]}`) | `fdd5c07b` |
| H5-N3b-2 | Regression test invariant "không trùng test-list" khi `updateTestRequest` đồng thời | `7fc40031` |

**False-positive đã loại (kiểm chứng thực nghiệm / đọc code):** `updateTestRequest` & `updateLabIndicatorValues` đã được **transaction bảo vệ** — 2 request đồng thời write-conflict trên cùng document → đúng 1 commit, không hỏng dữ liệu (probe thực: `statuses=[200,500], secondCount=1`). Mục `updateProfile mass-assignment` (zod strip key) và vài "race" agent thổi phồng cũng đã loại.

### 6.2. Backlog (cần quyết định / thiết kế / domain input)

#### B1 — [HIGH] Device/Console API key không ràng buộc host (H3) — *cần quyết định sản phẩm*
- **Vị trí:** `device-management/middleware/key-auth.middleware.ts:72-79` (đoạn check IP bị comment).
- **Rủi ro:** key UUID bearer dài hạn (~`KEY_EXPIRATION` ngày) lộ ra dùng được từ **mọi host** để ghi kết quả máy.
- **Quyết định cần:** IP workstation **tĩnh** hay **động**?
  - Tĩnh → bật lại ràng buộc IP/workstation.
  - Động → **HMAC mỗi request + nonce/timestamp** (như cơ chế HIS đã có) **hoặc** TTL ngắn + xoay key + per-request token.

#### B2 — [MEDIUM] Console check-branch: external HTTP + ghi status không nhất quán — *cần compensation design*
- **Vị trí:** `console/services/console.service.ts:335-367` (nhánh `check===true`).
- **Vấn đề:** gọi `closeConnection`/`activateDevice` (HTTP máy) rồi `updateDeviceByCode(status)` **không transaction, không điều kiện** → nếu HTTP OK nhưng ghi DB lỗi (hoặc ngược lại), trạng thái máy thật ≠ DB.
- **Hướng:** (a) ghi status có điều kiện `{device_code, status: CHECKING}` chống clobber; (b) thiết kế compensation/saga cho phần external — **cần hiểu protocol máy** (code máy-facing nhận kết quả, không sửa mù).

#### B3 — [MEDIUM] CSV import chưa cover lock-doc invariant
- ✅ **ĐÃ FIX (B3):** invariant "admin USER cuối" — `changeUserStatus` & `updateUser` (user.service) đã bọc lock-doc + re-assert với session như N2 (test concurrency: 2 deactivation đồng thời → đúng 1 thành công).
- **CÒN LẠI:** `importRoles`/`importPermissions`/`importUsers` (nhánh deactivate trong CSV) chưa bọc lock-doc invariant — batch, tần suất thấp; cần refactor để truyền `session` qua vòng lặp import. Cũng nên áp cho `changeManyUserStatus` (batch).

#### B4 — [LOW] Nâng UX concurrency cho `updateTestRequest`/`updateLabIndicatorValues`
- Dữ liệu đã an toàn (transaction), nhưng kẻ thua race nhận **500 thô**. Chuyển manual `startTransaction` → `session.withTransaction()` để **auto-retry** → trả kết quả sạch hoặc lỗi nghiệp vụ rõ ràng.

#### B5 — [process] Lint toolchain hỏng
- `npm run lint` không chạy: `.eslintrc.json` tham chiếu `@typescript-eslint/*` nhưng thiếu trong `package.json` (fallback ESLint 6 global). CI hiện dùng `tsc + jest`. Khôi phục: thêm `eslint@^8` + `@typescript-eslint/parser` + `@typescript-eslint/eslint-plugin` vào devDependencies.

#### B6 — Phần lớn MEDIUM/LOW còn lại (xem Mục 3)
- Observability (metrics, readiness DB-check, correlation-id→HIS, audit before/after); nâng cấp dependency (multer 1.x, `npm audit`); enforce coverage/CI; dọn dead code (`modules/test` rỗng, `device.service0.ts`); `as any` ở lõi authz. Chưa xử lý đợt này — chi tiết theo severity ở **Mục 3**.
