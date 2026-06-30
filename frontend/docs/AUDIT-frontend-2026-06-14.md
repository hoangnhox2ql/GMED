# Báo cáo Kiểm toán Frontend (Hệ thống Thông tin Phòng xét nghiệm — LIS)

Next.js 16 + React + TypeScript | Ngày: 2026-06-14 | Phạm vi: review tĩnh


## 0. Phương pháp & độ tin cậy

Sinh từ audit đa-tác-tử (6 agent chuyên đề: hiệu năng, kiến trúc, chất lượng code, bảo mật, tương thích Next 16, API-alignment + 5 agent review module: TestRequest, device-management, admin, master-data, users) → tổng hợp. **189 phát hiện thô** (2 nghiêm trọng / 40 cao / 79 trung bình / 59 thấp / 9 info), đã gộp & ưu tiên ở các mục dưới; danh mục đầy đủ ở **Phụ lục A**.

**Kiểm chứng thủ công (đọc code thật):**
- ✅ **Nghiêm trọng** — `GET /api/auth` trả refresh token cho JS (route.ts:28-38, tiêu thụ api.ts:70-80): đúng.
- ✅ **Cao** — `logout()` nhánh thành công bị comment (authApi.tsx:41-51): đúng, logout thường không xoá token/redirect.

Các phát hiện còn lại là **agent báo cáo (review tĩnh)** — spot-check trước khi sửa. Số liệu định lượng (363 `:any`, 26 `<img>`, 34 trang client…) lấy từ grep của agent, có thể dao động nhẹ. Một số finding module `TestRequest`/`master-data` là **latent** (code chết) — chỉ thành lỗi thật khi nối vào route live.


## Tom tat dieu hanh

Frontend có nền tảng kiến trúc App Router hợp lý (route groups `(main)`/`(full-page)`, axios tập trung với single-flight refresh, env validate bằng zod, TypeScript strict) nhưng đang bị suy yếu nghiêm trọng bởi các quyết định về bảo mật token và sự thiếu nhất quán trên toàn bộ tầng module. Vấn đề nặng nhất là một lỗ hổng bảo mật mức **Nghiêm trọng**: endpoint BFF `GET /api/auth` đọc refresh token từ cookie httpOnly rồi trả thẳng về cho JavaScript của client, vô hiệu hóa hoàn toàn mục đích của httpOnly và biến mọi lỗ XSS thành chiếm đoạt phiên vĩnh viễn trong một hệ thống xử lý PHI. Đi kèm là access token nằm trong `localStorage`, phân quyền client đọc từ ba nguồn người dùng tự sửa được, và `logout()` bị comment toàn bộ nhánh thành công nên không xóa token khi đăng xuất bình thường. Về kiến trúc, hầu như toàn bộ ứng dụng là Client Component (root layout `'use client'`, 34/34 trang), bỏ phí RSC/SSR, đồng thời tồn tại các module trùng lặp/chết (master-data vs sample-type vs test-catagolue, module `TestRequest` mồ côi ~820 LOC) và hai thư viện UI song song (PrimeReact + MUI/Emotion). Tin tốt cho phần backend: sau các commit hardening refresh token của backend, **frontend gần như không cần đổi code để tiếp tục hoạt động** — hợp đồng API được giữ nguyên và đường dẫn refresh-thất-bại đã xử lý đúng reuse/revocation; chỉ cần một lần buộc đăng nhập lại và một số chỉnh nhỏ để hiển thị thông báo lỗi 400/409 mới. **Đánh giá rủi ro tổng thể: Cao** — lý do: lỗ hổng làm rò refresh token httpOnly cộng với token trong localStorage và phân quyền client giả mạo được tạo thành con đường chiếm đoạt phiên trong môi trường lâm sàng có PHI.

## Diem so theo hang muc

| Hạng mục | Điểm /10 | Lý do ngắn gọn |
|---|---|---|
| Hiệu năng | 4 | Toàn bộ client-render, fetch trong useEffect không cache/SSR, 2 thư viện UI + nhiều theme CSS đầy đủ tải đồng thời, không code-splitting cho chart/print. |
| Kiến trúc | 4 | Tầng api/service/services không thống nhất giữa 13 module, module trùng lặp và chết, business code nằm trong `layout/`, lạm dụng `app/api/` cho axios wrapper. |
| Chất lượng code | 4 | 363 `: any` dù strict, 323 `console.*`, god component 700–1000+ dòng, logout bị comment, nhiều dead code và effect deps thiếu. |
| Bảo mật | 2 | Refresh token httpOnly bị trả về JS qua GET, access token trong localStorage, RBAC từ localStorage giả mạo được, không CSP/security headers, log PHI/mật khẩu ra console. |
| Tương thích (Next 16) | 6 | Async API (`cookies()`) dùng đúng, middleware idiomatic, metadata ở layout con đúng; nhưng root layout `'use client'`, `next.config.ts` lẫn ESM/CJS, `react-beautiful-dnd` deprecated, không error.tsx. |
| Accessibility | 4 | Nút icon-only không có aria-label/tooltip ở nhiều bảng, trạng thái bất thường chỉ thể hiện bằng màu, input/checkbox kết quả thiếu nhãn — đáng lo trong ngữ cảnh lâm sàng. |

## Phat hien uu tien

### Nghiêm trọng

**1. Refresh token httpOnly bị trả về cho JavaScript qua `GET /api/auth` — vô hiệu hóa toàn bộ bảo vệ httpOnly**
- File: `frontend/app/api/auth/route.ts:28-38` (handler), tiêu thụ tại `frontend/modules/admin/api/api.ts:70-80` (`const { refreshToken: oldRefreshToken } = await tokenData.json()`).
- Impact: Refresh token được lưu httpOnly đúng cách, nhưng GET handler đọc cookie server-side rồi `return new Response(JSON.stringify({ refreshToken }))`. Bất kỳ XSS nào trong SPA chỉ cần `fetch('/api/auth')` là lấy được refresh token sống lâu, cộng với access token trong localStorage → chiếm đoạt phiên vĩnh viễn của tài khoản lâm sàng xử lý PHI.
- Fix: Thực hiện refresh **hoàn toàn server-side**. Chuyển sang `POST /api/auth/refresh`: route đọc cookie httpOnly, gọi backend `/auth/refresh-token`, set cookie httpOnly mới, và **chỉ** trả về access token mới (hoặc đặt access token vào cookie httpOnly luôn). **Xóa hẳn GET handler** trả về token. Cập nhật `api.ts:70-93` để gọi route mới và không bao giờ chạm tới refresh token trong JS.

### Cao

**2. Access token lưu trong `localStorage`, đọc ở 10+ nơi (XSS rút được)**
- File: `frontend/modules/admin/api/api.ts:31-35, 85, 102`; gắn header thủ công thừa ở `modules/sample-type/services/sampleTypeService.ts:16-20`, `modules/test-indicators/services/testIndexService.ts:12-17`, `modules/master-data/hooks/useTestCatalogue.ts`.
- Impact: Mọi XSS đọc được `localStorage.getItem('accessToken')` và mạo danh người dùng với backend. Header `Authorization` thủ công còn re-read localStorage mỗi request, tạo hai nguồn sự thật cạnh tranh với interceptor.
- Fix: Giữ access token **chỉ trong bộ nhớ** (biến module/React state) hoặc cookie httpOnly do BFF set; xóa toàn bộ header `Authorization` thủ công trong service (interceptor đã tự inject). Tập trung truy cập token vào một chỗ để đổi chiến lược lưu trữ ở một điểm.

**3. Phân quyền client đọc từ ba nguồn người dùng tự sửa được → leo thang đặc quyền phía client**
- File: `frontend/app/api/RBAC.tsx:6-11` (cookie `grant_all`/`permissions`), `frontend/modules/config/utils/configUtils.ts:162` (localStorage `userPermissions`), `frontend/app/(main)/withPermissions.tsx` + `frontend/layout/context/usercontext.tsx:30-44` (context từ localStorage `user`).
- Impact: Người dùng có thể đặt `localStorage.user = JSON.stringify({grant_all:true})` qua devtools để vượt mọi cổng gating client và mở khóa UI admin. Ba nguồn rời rạc khiến các màn hình bất đồng về quyền của cùng một người dùng.
- Fix: Coi kiểm tra quyền phía client **chỉ là gợi ý UX**; backend phải tự authorize từng request nhạy cảm. Hợp nhất về một `<RequirePermission>`/hook lấy từ nguồn đã được server xác thực; bỏ phân kỳ cookie-vs-localStorage-vs-context. Loại bỏ pattern `RBAC()` imperative, thống nhất với HOC `withPermissions`.

**4. `logout()` nhánh thành công bị comment toàn bộ — không xóa token/redirect khi đăng xuất bình thường**
- File: `frontend/app/api/authApi.tsx:35-60` (cleanup tại dòng 47-51 bị comment).
- Impact: Sau khi backend logout thành công, `clearClientStorage()` và redirect không chạy (chỉ chạy ở nhánh catch). localStorage (gồm accessToken, `user`) không bị xóa, UserContext không reset → phiên vẫn tồn tại client-side trên máy trạm dùng chung trong phòng xét nghiệm.
- Fix: Luôn `clearClientStorage()` + `setUser(null)` + gọi `DELETE /api/auth` + redirect `/auth/login` trong khối `finally`, bất kể response backend. Xóa block comment chết và biến `result` không dùng.

**5. Middleware chỉ kiểm tra sự tồn tại của cookie, không xác thực**
- File: `frontend/middleware.ts:9-16`.
- Impact: Mọi cookie `refreshToken` không rỗng đều được coi là đã đăng nhập; cookie giả/hết hạn vẫn qua cổng, và không phát hiện được phiên đã thu hồi. Vì mọi dữ liệu thật fetch phía client, middleware chỉ là bảo vệ thẩm mỹ.
- Fix: Xác thực chữ ký/hạn của token trong middleware (hoặc introspection backend), hoặc tài liệu hóa rõ middleware là UX-only và đảm bảo backend authorize từng request. Không coi sự tồn tại cookie là xác thực.

**6. Access token bị rò sang HIS endpoint tùy ý do admin cấu hình**
- File: `frontend/app/api/HisApi.tsx:39-53`.
- Impact: `fetchExternalTestRequest` dùng instance `api` có interceptor gắn `Authorization` cho **mọi** URL (chỉ loại trừ `/auth/login`). `hisEndpoint` đọc từ system config localStorage, hoàn toàn do admin/attacker kiểm soát kể cả URL tuyệt đối host ngoài → token LIS bị gửi cross-origin. `externalCode` còn nối thẳng vào path không escape (SSRF/path control).
- Fix: Dùng instance axios **riêng không có interceptor auth** cho HIS, hoặc chỉ gắn token khi request trỏ tới `env.apiBaseUrl` (so origin). Allowlist host HIS và `encodeURIComponent` external code; lý tưởng là proxy qua backend.

**7. Root layout là Client Component, ép toàn bộ cây sang client và chặn root metadata**
- File: `frontend/app/layout.tsx:1-32`.
- Impact: `'use client'` ở root khiến không export được `metadata`/`generateMetadata`, mọi route thoát khỏi RSC/streaming, toàn bộ provider + global CSS ship sang client. Kéo theo 34/34 trang đều `'use client'`, RSC bị bỏ phí toàn dự án, tăng JS first-load và mất cơ hội server-fetch.
- Fix: Giữ root layout là Server Component; chuyển provider vào `app/providers.tsx` (`'use client'`) và render `<Providers>{children}</Providers>` trong `<body>`. Export `metadata`/`viewport` thay cho `<head><link>` thủ công. Trang shell tĩnh (report hub, error/access/notfound) chuyển về Server Component.

**8. Module `TestRequest` mồ côi/chết, bị nhân bản inline trong các trang `app/`**
- File: `frontend/modules/TestRequest/components/TestResultsTable.tsx:1-534` (toàn module ~820 LOC).
- Impact: Module lâm sàng "lớn nhất" không được route nào render; vá lỗi/hardening áp ở đây hoặc ở bản inline lặng lẽ phân kỳ. Hai bản triển khai phê duyệt kết quả song song tăng rủi ro bỏ sót khi thay đổi liên quan an toàn lâm sàng.
- Fix: Hoặc nối module vào trang `test_result`/`test_list` thay bản inline, hoặc xóa module (di chuyển logic riêng như group-approval batching vào trang live trước khi xóa).

**9. Module domain `master-data` chết, trùng với các module live song song**
- File: `frontend/modules/master-data/hooks/useTestCatalogue.ts:1-195` và toàn bộ `components/test-catalogue`, `sample-types`, `test-indicators`, các hook `useSampleTypes/useTestIndices/...`.
- Impact: master-data/README nhận sở hữu Test Indicators/Sample Type/Test Catalogue, nhưng tồn tại các module top-level `sample-type`, `test-catagolue`, `test-indicators` cùng domain. Ví dụ `master-data/hooks/useSampleTypes.ts` gọi `api.get` trực tiếp còn `sample-type/hooks/useSampleTypes.ts` gọi `sampleTypeService` — cùng tên hook, logic phân kỳ.
- Fix: Chọn một nơi sở hữu cho mỗi domain master-data và xóa module trùng; tài liệu hóa module canonical. Liên quan: hằng số endpoint mâu thuẫn (`master-data/constants/api_endpoint.ts:5` map `TEST_INDICATORS → /test-indices` vs `test-indicators/constants:43 → /api/test-indicators`) là 404 tiềm ẩn — cần tập trung hằng số endpoint về một module dùng chung.

**10. Tầng dữ liệu bị bỏ qua: trang và component chia sẻ import thẳng axios client; tầng api/service không nhất quán**
- File: `frontend/app/(main)/test_result/page.tsx:20` (18 file import thẳng `@/modules/admin/api/api`); cấu trúc layer khác nhau giữa các module trong `frontend/modules/`; `app/api/` chứa 15 axios wrapper client lẫn route handler.
- Impact: Endpoint string, request shaping và unwrap response nội tuyến trong page 900+ dòng; service layer bị bỏ qua, ranh giới server/client mờ, không đoán được một API call nằm ở đâu.
- Fix: Áp một template module chuẩn (`api/` cho axios wrapper, `services/` cho domain logic, `hooks/`, `components/`, `types/`); chuyển toàn bộ axios wrapper ra khỏi `app/api/` (chỉ giữ `route.ts`); cấm import raw axios ngoài tầng service bằng ESLint `no-restricted-imports`.

**11. TypeScript strict nhưng tràn ngập `any`: 363 `: any`, 99 generic-any, 34 `as any`**
- File: `frontend/modules/admin/api/api.ts:5-7` (và service signature, props, form data, error object khắp dự án).
- Impact: `strict:true` bị vô hiệu trên thực tế; refactor không an toàn, mất autocomplete, lỗi shape runtime (`error.response?.data.message`) không bắt được lúc compile.
- Fix: Dùng zod (đã có sẵn) để derive type qua `z.infer`; type props component và DTO response (mẫu `Base.ApiResponse<T>` đã có ở device-management). Thêm rule `@typescript-eslint/no-explicit-any` và giảm dần.

**12. State refresh mutable cấp module dùng chung mọi consumer, dễ kẹt**
- File: `frontend/modules/admin/api/api.ts:4-16, 53-114`.
- Impact: `isRefreshing/failedQueue` là global module; nếu refresh fetch throw ở nhánh bất ngờ, các promise xếp hàng có thể treo mãi; `window.location.href` chỉ chạy trong catch nên lỗi cục bộ có thể để `isRefreshing` kẹt `true`, chặn mọi retry 401 tiếp theo cho tới khi reload.
- Fix: Đóng gói refresh thành một in-flight Promise chia sẻ với `finally` luôn clear, thêm guard timeout, đánh dấu `config._retry` cho request xếp hàng trước khi retry, và guard `if (!config) return Promise.reject(error)`. Cân nhắc tách api client ra khỏi `modules/admin` (đây là mối quan tâm xuyên suốt).

**13. `next.config.ts` lẫn ESM `import` với CJS `module.exports`, không type**
- File: `frontend/next.config.ts:1, 34`.
- Impact: Next 16 nạp `next.config.ts` như ES module và mong `export default`; `module.exports` có thể bị bỏ qua (mất `reactStrictMode`, `allowedDevOrigins`, hook analyzer, `devIndicators`) hoặc build lỗi tùy loader. Hiện chỉ chạy nhờ fallback `interopDefault` mỏng manh.
- Fix: Đổi sang `export default nextConfig`, type bằng `import type { NextConfig } from 'next'`, bỏ callback webpack `any`. Tránh import `env.config` có thể throw lúc nạp config (đọc `process.env` trực tiếp).

**14. `react-beautiful-dnd` deprecated, không tương thích React 18 StrictMode (đang bật)**
- File: `frontend/app/(main)/role-permissions/components/PermissionManager.tsx:2`.
- Impact: Thư viện đã ngừng bảo trì; `<Droppable>` không đăng ký được dưới StrictMode (effect gọi đôi) → kéo-thả lặng lẽ ngừng hoạt động; không có đường lên React 19 → blocker nâng cấp.
- Fix: Chuyển sang `@hello-pangea/dnd` (fork drop-in, chỉ đổi import specifier) hoặc `@dnd-kit/core`; lazy-load vì chỉ dùng ở một route.

**15. PHI/PII và mật khẩu plaintext bị log ra console**
- File: `frontend/modules/admin/service/UserService.tsx:35, 39, 89, 94`; tương tự `frontend/layout/forms/TestRequest/ManuallyTestRequestForm.tsx:313`, `app/api/UserApi.tsx:21,32,43`, `app/(main)/user-info/page.tsx:212`.
- Impact: `createUser` log toàn bộ payload gồm mật khẩu plaintext và `detail_user` (tên, ngày sinh, địa chỉ, giới tính = PHI/PII); log không gated bởi `env.debug`, tồn tại trong console/log forwarder — vấn đề HIPAA/PHI.
- Fix: Xóa log request/response body hoặc gate sau `env.debug` và redact mật khẩu/PHI; thêm `compiler: { removeConsole: { exclude: ['error'] } }` cho production trong `next.config.ts`. Không bao giờ log mật khẩu plaintext.

**16. Lỗi clinical-safety trong `TestResultsTable` (nếu module được nối live)**
- File: `frontend/modules/TestRequest/components/TestResultsTable.tsx`.
- Impact: (a) Dòng được key/mutate theo `name` không duy nhất thay vì `lis_lab_indicator_id` (`97-103, 262-279`) → hai chỉ số trùng tên bị sửa/duyệt nhầm, có thể lưu sai giá trị lâm sàng. (b) `isOutsideReferenceRange` (`76-95`) phân loại sai số âm và đảo tính bao gồm biên → cờ "bất thường" (màu đỏ) sai. (c) Group approval bắn N PUT song song không giới hạn, rollback về snapshot cũ (`164-225, 214`).
- Fix: Key mọi lookup/state/row theo `lis_lab_indicator_id` (hoặc composite), truyền `dataKey` ổn định. Dùng regex parse range chuẩn (tái dùng `checkOutOfRange` ở `test_result/page.tsx`), xử lý số âm và range không parse được. Dùng `Promise.allSettled` reconcile theo từng kết quả, chụp snapshot rõ ràng trước optimistic update.

**17. Các thành phần stateful của module `TestRequest` thiếu `'use client'`**
- File: `frontend/modules/TestRequest/components/TestResultsTable.tsx:1-7` (và `SearchFilters.tsx`, `ExpandTable.tsx`).
- Impact: Latent do module hiện không dùng; ngay khi được import từ Server Component, build lỗi "needs useState". `PatientInfoCard` render `Date#toLocaleString` gây hydration mismatch.
- Fix: Thêm `'use client';` vào các file có hook; xử lý format ngày locale an toàn server/client.

**18. `KeyTable` index status lỗi với EXPIRED/unknown**
- File: `frontend/modules/device-management/components/key/KeyTable.tsx:61-73`.
- Impact: Index mảng `STATUS_OPTIONS` 2 phần tử chỉ đúng cho 0/1; key EXPIRED (status 2) render ô trống và cách một refactor là crash `Cannot read properties of undefined`.
- Fix: `STATUS_OPTIONS.find(o => o.value === status)` với nhãn mặc định và nhánh EXPIRED rõ ràng.

**19. Hai thư viện UI (PrimeReact + MUI/Emotion) ship song song cho ~3 file**
- File: `frontend/layout/components/TestIndexTransfer.tsx:3`, `frontend/layout/forms/TestService/TestServiceForm.tsx`, `TestResultSideBar.tsx`.
- Impact: `@mui/material` + `@mui/icons-material` + `@emotion/*` vào bundle chỉ cho vài primitive (Box/Typography/List/Divider) mà PrimeReact/PrimeFlex đã có; Emotion thêm style engine runtime; tăng hàng chục KB và khó áp CSP nghiêm.
- Fix: Thay primitive MUI bằng PrimeReact/PrimeFlex (Box→div, Divider→`<hr>`/p-divider) và gỡ `@mui/material`, `@mui/icons-material`, `@emotion/react`, `@emotion/styled` khỏi dependencies.

**20. Nhiều theme PrimeReact đầy đủ tải đồng thời**
- File: `frontend/app/(main)/logs/page.tsx:3-4` (import `lara-light-blue` + `lara-light-indigo` trong khi root layout đã `<link>` bootstrap4).
- Impact: Mỗi `theme.css` ~150-250KB; tải 2-3 theme lãng phí băng thông, xung đột biến CSS và phình payload CSS.
- Fix: Tải đúng **một** theme global qua `<link>` ở root; bỏ mọi import theme per-page/per-component (ví dụ `TestIndexDatatable.tsx:10-12`). Đổi theme runtime bằng cách swap `href` (AppConfig đã có `changeTheme`).

**21. `winston` (logger Node) là dependency frontend — rủi ro bundle Node logger vào client**
- File: `frontend/modules/logger/index.ts:1-2` (và transport Http cấu hình sai host ở `52-59`).
- Impact: `winston` phụ thuộc Node stream/fs, nặng; nếu client component import sẽ kéo winston + deps vào bundle. Hiện gần như chỉ được README tham chiếu → có thể là dead weight; transport Http nhận `host` là URL đầy đủ nên log không gửi đúng.
- Fix: Gỡ winston nếu không dùng, hoặc cô lập vào code server-only và thêm `import 'server-only'` vào module logger để import nhầm phía client thành lỗi build.

### Trung bình (tóm tắt theo nhóm)

- **Token-refresh cookie & BFF hardening**: `app/api/auth/route.ts:21,23,47` set cookie bằng chuỗi `Set-Cookie` thủ công, `SameSite=Strict`, không `Max-Age` (session cookie), `Secure` phụ thuộc `NODE_ENV` mong manh, không CSRF/Origin check, nhận refresh token từ body (session fixation). Fix: dùng `cookies().set()` với `maxAge`, `sameSite:'lax'`, `secure` theo HTTPS thật, kiểm Origin, không nhận token từ body.
- **Thiếu CSP/security headers**: `next.config.ts:9-32` không có `headers()`; thêm CSP, `X-Frame-Options/frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`, HSTS.
- **`NEXT_PUBLIC_DEBUG`**: mặc định `false`; không chạy BundleAnalyzer theo flag public runtime; bind analyzer `127.0.0.1`, `openAnalyzer:false`.
- **State management ad hoc**: Context + localStorage + react-final-form + hook bespoke trùng lặp (`usercontext.tsx:27-44`, `layoutcontext.tsx:147-156` value mới mỗi render, `registerLayoutConfigSetter` global mutable). Fix: TanStack Query cho server-state, memo context value, chọn một cách làm form.
- **Service & layer không nhất quán**: export service 4 kiểu (singleton/class/object/function), header `Authorization` thủ công thừa, business form nằm trong `layout/forms/*` (964 dòng), god component 700-1000+ dòng, hai pattern phân quyền (HOC vs `RBAC()`), barrel export chỉ 7/13 module.
- **Hiệu năng render & build**: thiếu `optimizePackageImports`/`modularizeImports`/images config; build ép `--webpack`; `<img>` thô (26 chỗ, 0 `next/image`); không `next/font`; không code-splitting chart/print; DataTable template inline mỗi render (`test_result/page.tsx:544-660`); device list double-fetch (`useDeviceManagement.ts:114-134`); dropdown fetch 1000 dòng.
- **Bug nhỏ & deps thiếu**: effect bỏ deps search/filter (stale data, double-fetch) ở nhiều hook (`useTestIndices.ts:74-106`, `users/page.tsx:86-90`, `useTestCatalogue.ts:20-62`); `checkBackendHealth` không check `res.ok` (`configUtils.ts:12-25`); `setTimeout` 15s không cleanup (`SystemConfigPage.tsx:415-488`); `WorkstationService` create/delete dùng PUT (dead/sai); ChatHeader dựng DOM bằng `innerHTML`; UserService read-modify-write GET trước PUT (lost update); `app/api/upload.ts` là Pages-Router chết — xóa.
- **Accessibility**: nút icon-only thiếu aria-label/tooltip (`KeyTable`, `admin/components/UserTable`, `TestCatalogueTable`); trạng thái bất thường chỉ bằng màu; input/checkbox kết quả thiếu nhãn; `onKeyPress` deprecated (IME tiếng Việt).
- **Bảo mật mức trung bình khác**: license key (`key_value`) render đầy đủ + copy clipboard không mask (`KeyTable.tsx:34-41`); form thiết bị ghi localStorage không xóa (`TestDeviceForm.tsx:121-122`); PHI parse bằng string split mong manh (`PatientInfoCard.tsx:24-39`); `qz-tray` không dùng nhưng vẫn khai báo.

### Low / Info (tóm tắt)

Khoảng 40 phát hiện thấp/info, gồm: `new Service()` trong render body; thiếu memo template/cột (re-render hotspot); icon set trùng (react-icons + primeicons + lucide-react dead); naming route lẫn snake_case/kebab-case và typo `test-catagolue`; ESLint tối thiểu (không enforce no-explicit-any/no-console/exhaustive-deps); env client fallback im lặng về `localhost`; logout đọc `response.data` trên 205; thiếu `'use client'` ở vài context/hook (transitive); thiếu `error.tsx`/`global-error.tsx`; `useSearchParams` dựa vào Suspense tổ tiên; dependency chết (`framer-motion`, `qz-tray`); package vẫn tên template `sakai-react`. Đa số là dọn dẹp ROI thấp nhưng nên gom vào một đợt lint/cleanup.

## Tuong thich API voi backend (sau cac commit backend)

**Kết luận: Frontend KHÔNG cần thay đổi code để tiếp tục hoạt động sau các commit backend hardening refresh token.** Hợp đồng API được giữ nguyên và đường dẫn refresh-thất-bại đã xử lý đúng reuse/revocation. Các điểm xác nhận:

- **Hợp đồng refresh khớp hoàn toàn**: `frontend/modules/admin/api/api.ts:78-82` POST `{ refreshToken }` tới `{apiBase}/auth/refresh-token` và destructure `{ accessToken, refreshToken }` từ `response.data` ở top level — đúng như backend `auth.controller.ts` trả về (không bọc trong `data`). Không có code nào giả định shape refresh cũ hay field không tồn tại; việc dùng refresh token chỉ giới hạn ở `api.ts` và route BFF.
- **Reuse/revocation (403 khi refresh) xử lý sạch**: khi `axios.post` refresh throw (401/403), catch tại `api.ts:100-111` xóa accessToken khỏi localStorage, gọi `DELETE /api/auth` xóa cookie httpOnly và redirect `/auth/login` — một forced logout sạch, bao trùm luôn lần buộc đăng nhập lại sau khi migration null toàn bộ refresh token.
- **Login re-issue token**: `app/(full-page)/auth/login/page.tsx:48-61` cấp token mới và lưu cả localStorage lẫn cookie BFF, nên forced re-login hậu deploy hoạt động không cần đổi code.
- **`GET /health/ready` thuần additive**: frontend không (và không cần) gọi — không cần việc làm.

**Hệ quả vận hành cần lưu ý (không phải lỗi code):**
1. **Một lần buộc đăng nhập lại** cho toàn bộ người dùng sau migration null refresh token — được xử lý tự động bởi đường dẫn refresh-fail → redirect ở trên. Nên thông báo cho người dùng/đội vận hành trước khi deploy.
2. **Thông báo lỗi 400/409 mới nên được hiển thị** cho người dùng (các call site này hiện hardcode message generic).

**Các chỉnh sửa nhỏ NÊN làm (cải thiện UX, không phải hard break)** — pattern đã có sẵn trong dự án (`role-permissions/page.tsx:197,218`, `useDeviceManagement.ts:207`): đặt `detail: error?.response?.data?.message || '<fallback>'` trong các catch sau:
- `frontend/app/(main)/users/page.tsx:254-259, 356-361, 393-398` — chặn RBAC "super-admin cuối cùng" (400) khi đổi trạng thái/khóa/mở khóa user. (sev: cao trong nhóm api-alignment)
- `frontend/app/(main)/test_result/page.tsx:381-388` — xung đột thiết bị bận/CHECKING (400/409) khi `PUT /samples/analyze/:sampleId`.
- `frontend/modules/device-management/hooks/useAddDevicePipeline.ts:284-285` — trùng thiết bị (400) khi `POST /devices` (nhánh success đã đọc `res.message`, áp tương tự cho error).
- `frontend/app/(main)/test_service_management/page.tsx:231-234, 287-294` và `frontend/app/(main)/test_list/test-list-table.tsx:236-247` — toggle/delete test-list và update appointment (bounded, endpoint không nằm trong danh sách thay đổi backend).

**Cần xác nhận hợp đồng (không do thay đổi backend lần này nhưng là rủi ro tiềm ẩn):**
- `insurance_info` lệch shape giữa module và API layer (string vs object): `frontend/modules/TestRequest/types/types.ts:39-46` vs `TestRequestApi` — một bên sẽ render sai PHI. Cần một type `PatientInfo`/insurance dùng chung và xác nhận shape backend thực tế.
- `UserService.addRoleToUser/deleteRoleFromUser` đặt tên `roles` (số nhiều) nhưng type `string` (`UserService.tsx:51-59`) — cần chốt `roleId` đơn hay `roleIds` mảng theo route backend.
- 403 trên request nghiệp vụ thường (không phải refresh): interceptor chỉ xử lý 401 (`api.ts:53,116`). Với H2 hiện tại là **đúng** (nhánh refresh-fail bao phủ); **không** thêm 403 vào trigger refresh (gây loop). Tùy chọn: đảm bảo 403 nghiệp vụ hiển thị toast ở call site.

## Quick wins

1. **Xóa `GET /api/auth` handler** rò refresh token (`app/api/auth/route.ts:28-38`) và chuyển refresh sang POST server-side — vá lỗ hổng Nghiêm trọng.
2. **Khôi phục cleanup nhánh thành công của `logout()`** (`app/api/authApi.tsx:35-60`): `clearClientStorage()` + `setUser(null)` + redirect trong `finally`.
3. **Thêm `detail: error?.response?.data?.message || '<fallback>'`** vào 5 call site api-alignment ở trên để hiển thị message 400/409 backend.
4. **Thêm `compiler: { removeConsole: { exclude: ['error'] } }`** trong `next.config.ts` và xóa log PHI/mật khẩu ở `UserService.tsx:35,39,89,94`.
5. **Đổi `next.config.ts` sang `export default nextConfig`** + type `NextConfig` để config không bị bỏ qua âm thầm.
6. **Thay `react-beautiful-dnd` bằng `@hello-pangea/dnd`** (chỉ đổi import specifier) — gỡ blocker StrictMode/React 19.
7. **Gỡ dependency chết** `framer-motion`, `qz-tray`, `lucide-react`, `@types/qz-tray` khỏi `package.json` sau grep xác nhận.
8. **Bỏ import theme PrimeReact per-page/per-component** (`logs/page.tsx:3-4`, `TestIndexDatatable.tsx:10-12`) — giữ một `<link>` theme global.
9. **Sửa `checkBackendHealth` thành `return res.ok`** (`configUtils.ts:12-25`) để health polling không báo "khỏe" sai.
10. **Xóa `app/api/upload.ts`** (Pages-Router chết) và `WorkstationService.create/delete` dùng PUT sai.

## Khuyen nghi chien luoc

Theo thứ tự ROI giảm dần:

1. **Di chuyển lưu trữ token (ROI rất cao)**: refresh token hoàn toàn server-side (xóa GET leak), access token chỉ in-memory hoặc cookie httpOnly do BFF set. Đây là gốc của lỗ hổng Nghiêm trọng + nhiều phát hiện Cao về XSS/token; sửa một lần giải quyết cả chùm.
2. **Áp dụng server-state library — TanStack Query/SWR (ROI cao)**: thay hàng chục hook `useEffect+useState` thủ công, có cache/dedup/revalidate sẵn, loại bỏ double-fetch và race-condition deps, và là bước đệm để dần dùng RSC. Đồng thời chọn **một** cách làm form.
3. **Adoption RSC tăng dần (ROI cao)**: gỡ `'use client'` khỏi root layout (đưa provider vào wrapper client), chuyển shell tĩnh và read-view sang Server Component/route handler để dữ liệu vào HTML ban đầu — cải thiện LCP/TTI rõ rệt cho ứng dụng dữ liệu nội bộ, đồng thời mở đường cho auth server-side.
4. **Giảm bundle: hợp nhất về một thư viện UI (ROI trung bình-cao)**: gỡ MUI/Emotion (chỉ ~3 file), bật `optimizePackageImports`, code-split chart.js/jsbarcode/print bằng `next/dynamic`, dùng `next/image`/`next/font`, bỏ `--webpack` để dùng Turbopack.
5. **Chuẩn hóa kiến trúc module (ROI trung bình, dài hạn)**: một template module chuẩn, xóa module trùng/chết (master-data vs sample-type vs test-catagolue, TestRequest), đưa business form ra khỏi `layout/`, tập trung axios client thành mối quan tâm xuyên suốt, ESLint `no-restricted-imports`/`no-explicit-any`/`no-console` để chống tái phân kỳ.
6. **Phân quyền một nguồn (ROI trung bình về bảo mật)**: một `<RequirePermission>`/hook lấy từ session đã được server xác thực; coi gating client là UX-only; backend authorize mọi request — loại bỏ ba nguồn localStorage/cookie/context giả mạo được.

## Diem manh

- **Auth BFF + cookie httpOnly đúng hướng**: refresh token lưu cookie `httpOnly, SameSite=Strict, Secure-in-prod` qua route handler (`app/api/auth/route.ts`) — lựa chọn lưu trữ chính xác (dù GET hiện rò ra JS cần vá).
- **Single-flight refresh**: interceptor response triển khai refresh đơn-luồng với `failedQueue` + `_retry`, tránh refresh stampede và loop khi nhiều 401 đồng thời (`api.ts:5-16, 56-75`).
- **Env validate bằng zod**, tách client (`NEXT_PUBLIC_*`) vs server với guard `typeof window`, fail-fast server-side (`config/env.config.ts`) — nghiêm ngặt hơn truy cập `process.env` thông thường.
- **TypeScript strict + path alias `@/*`** bật sẵn, tạo baseline tốt; một số module đã model envelope đúng (`Base.ApiResponse<T>`/`PaginatedApiResponse<T>` ở device-management).
- **App Router structure hợp lý**: route group `(full-page)`/`(main)`, layout con là Server Component export `metadata`/`viewport` + Suspense, middleware edge-safe idiomatic với matcher loại trừ static/_next/api.
- **Module `reports` là tham chiếu sạch**: tách constants/hooks/types/utils/components với barrel export và hook tập trung (`useReportData`, `useReportFilters`, `useChartData`) — template tốt để nhân rộng. `device-management` cũng tách hook/service/types/enums tốt.
- **SSR safety**: guard `window`/`localStorage` bằng `typeof window`, `suppressHydrationWarning` dùng đúng chỗ; `Date.now()` chỉ trong effect/handler.
- **An toàn lâm sàng có ý thức** trong `TestResultsTable`: optimistic UI có rollback, khóa input khi đã duyệt, group-approval dedup bằng Map; DataTable lazy/paginated server-driven tránh tải toàn bộ dataset.
- **Không hardcode secret**; `.env` thật được gitignore; `(main)` layout đặt `robots index:false`.

## Pham vi & han che

- **Chỉ review tĩnh**: không chạy app, không build, không kiểm thử runtime hay penetration test. Các kết luận dựa trên đọc mã, đường dẫn file và số liệu grep do các agent chuyên trách cung cấp.
- **Tương thích backend được suy luận từ hợp đồng đã quan sát** (`auth.controller.ts`, các message lỗi backend) chứ không từ test tích hợp end-to-end thực tế. Việc "không cần đổi code để hoạt động" đã được xác nhận trên đường dẫn refresh/login/logout; nhưng cần một lần smoke test sau deploy để chắc chắn về forced re-login.
- **Shape `insurance_info` (string vs object)** và **hợp đồng `roles` (string vs string[])** chưa xác định chắc chắn — cần đối chiếu response backend thực tế; đây là điểm không chắc chắn còn lại.
- **Số liệu định lượng** (363 `: any`, 323 `console.*`, 26 `<img>`, 34 trang `'use client'`) lấy từ báo cáo agent; có thể dao động nhẹ theo thời điểm grep và branch hiện tại (`ducanh/enhancement/v1-overhaul`).
- **Toolchain lint frontend được ghi nhận là yếu/known-broken** (CI dựa vào tsc+jest), nên một số phát hiện chất lượng code chưa được công cụ tự động kiểm chứng chéo.
- Một số phát hiện về module `TestRequest`/`master-data` là **latent** (code chết): chúng chỉ trở thành lỗi thực khi được nối vào route live — đã ghi chú rõ trong từng mục.


---

## Phụ lục A — Danh mục đầy đủ (189 phát hiện)

*Lưu ý: có trùng lặp giữa các agent (vd token-in-localStorage được nhiều agent báo) — mục “Phát hiện ưu tiên” ở trên đã gộp; phụ lục giữ nguyên dạng thô.*

### 🔴 NGHIÊM TRỌNG (2)

**C1. httpOnly refresh-token cookie is re-exposed to JavaScript via the BFF GET /api/auth route** ✅ *Đã kiểm chứng*  
`frontend/app/api/auth/route.ts:28-38` · security · agent:`spec:code-quality`  
Impact: The whole point of storing the refresh token in an httpOnly cookie is to keep it out of reach of XSS/JS. This GET endpoint reads the httpOnly cookie server-side and returns the raw refresh token in a JSON body to any client fetch (used by api.ts line 70-76). A…  
Fix: Never return the refresh token to the client. Perform the token refresh entirely server-side: have the browser POST to a BFF route that reads the httpOnly cookie, calls the backend /auth/refresh-token, sets the new httpOnly cookie, and returns ONLY the new acc…

**C2. BFF GET /api/auth returns the httpOnly refresh token to client JS, defeating httpOnly protection** ✅ *Đã kiểm chứng*  
`frontend/modules/admin/api/api.ts:70-80` · security · agent:`mod:admin`  
Impact: The refresh token is stored in an httpOnly cookie specifically so client-side JS (and any injected XSS payload) cannot read it. But the admin api client calls the GET /api/auth BFF route which reads that cookie server-side and returns the raw refresh token in …  
Fix: Do the refresh entirely server-side: have the BFF route (POST /api/auth/refresh) read the httpOnly cookie, call the backend /auth/refresh-token, set the new cookie, and return only a fresh access token. Never return the refresh token in a response body. Remove…


### 🟠 CAO (40)

**H1. Root layout is a Client Component ('use client'), forcing the entire app tree client-side**  
`frontend/app/layout.tsx:1-32` · architecture · agent:`spec:performance`  
Impact: Marking the root layout as a Client Component opts the whole App Router tree out of React Server Components. No page can be a Server Component below it for its own shell, server data fetching / streaming is forfeited, and all the global CSS + providers ship to…  
Fix: Keep the root layout as a Server Component. Move the providers (PrimeReactProvider/UserProvider/LayoutProvider) into a dedicated 'use client' Providers wrapper component and render it inside the server layout. Then individual leaf pages that truly need interac…

**H2. 34 pages are Client Components; most do client-side axios-in-useEffect fetching with no caching or SSR**  
`frontend/app/(main)/users/page.tsx:3, 73-117` · performance · agent:`spec:performance`  
Impact: Every list/detail/report page renders an empty shell, then fires axios from useEffect after hydration. First Contentful Paint shows skeleton/empty, data arrives one network round-trip after JS executes. No request-time data, no Next data cache, no revalidation…  
Fix: For read views, fetch on the server (Server Component or route handler) so the table arrives in the initial HTML, or at minimum adopt a client cache (TanStack Query / SWR) to dedupe and cache. Even staying client-side, hoist a shared query layer so identical f…

**H3. Two component libraries shipped (PrimeReact + MUI) for trivial MUI usage**  
`frontend/layout/components/TestIndexTransfer.tsx:3` · performance · agent:`spec:performance`  
Impact: @mui/material + @mui/icons-material + @emotion/react + @emotion/styled are pulled into the bundle for only 3 files using Box/Typography/List/Divider — primitives PrimeReact/PrimeFlex already cover. Emotion also adds a runtime style engine on top of PrimeReact'…  
Fix: Replace the handful of MUI primitives (Box→div with PrimeFlex classes, Divider→<hr>/p-divider, List→PrimeReact equivalents) and remove @mui/material, @mui/icons-material, @emotion/react, @emotion/styled from dependencies. Standardize on PrimeReact.

**H4. Multiple full PrimeReact theme stylesheets loaded simultaneously (bootstrap4 + lara-light-blue + lara-light-indigo)**  
`frontend/app/(main)/logs/page.tsx:3-4` · performance · agent:`spec:performance`  
Impact: The root layout already loads a complete bootstrap4-light-blue theme via <link>. Individual pages/components additionally import lara-light-blue and lara-light-indigo full themes through JS. Each PrimeReact theme.css is ~150-250KB of CSS variables/component st…  
Fix: Load exactly one theme globally (the <link> in root layout). Remove all per-page/per-component `primereact/resources/themes/.../theme.css` imports. If runtime theme switching is needed, swap the single <link href> (AppConfig already does changeTheme on theme-c…

**H5. winston (Node logger) is a dependency in a frontend package — risk of bundling Node-only logger into client**  
`frontend/modules/logger/index.ts:1-2` · performance · agent:`spec:performance`  
Impact: winston is a Node.js logging library (relies on Node streams/fs transports) and is heavy. If any client component imports this module the bundler pulls winston + its deps into the browser bundle (large, and may break with Node built-ins). Even unused it signal…  
Fix: Either remove winston if unused, or isolate it to server-only code (route handlers / 'server-only' guarded module) and use a tiny browser logger client-side. Add `import 'server-only'` to the logger module to make accidental client imports a build error.

**H6. app/api/ is misused: 15 client-side axios call modules colocated with Next.js route handlers**  
`frontend/app/api/:SampleApi.tsx, TestRequestApi.tsx, UserApi.tsx, HisApi.tsx, authApi.tsx, RBAC.tsx, ... (15 files) + auth/route.ts` · architecture · agent:`spec:architecture`  
Impact: In the App Router, app/api/ is the conventional namespace for server Route Handlers. Here only app/api/auth/route.ts is a real route handler; the other 15 .tsx/.ts files are CLIENT-side axios wrappers (e.g. app/api/sample/SampleApi.tsx imports '@/modules/admin…  
Fix: Move all client-side API call modules out of app/api into the per-module service layer (e.g. modules/<feature>/services or a shared modules/core/api). Reserve app/api exclusively for Next.js Route Handlers (route.ts). Establish one documented convention: featu…

**H7. Inconsistent module layering: api vs service vs services vs none, across 13 modules**  
`frontend/modules/:admin/{api,service}; device-management/{api,services}; sample-type/services; config/api; users/(components only); TestRequest/(components+types only)` · architecture · agent:`spec:architecture`  
Impact: No two modules agree on layer structure. admin has both api/ and service/ (singular); device-management has both api/ and services/ (plural); sample-type/test-indicators have services/; config has api/; users and TestRequest have neither (just components). mas…  
Fix: Adopt a single canonical module template (e.g. api/ for the axios client wrapper, services/ for domain logic, hooks/ for React state, components/, types/, constants/) and enforce it via a lint rule or a documented scaffold. Reconcile singular 'service' vs plur…

**H8. Overlapping domain modules: master-data, sample-type, test-catagolue, test-indicators all model the same master data**  
`frontend/modules/master-data vs frontend/modules/sample-type vs frontend/modules/test-catagolue vs frontend/modules/test-indicators:master-data/hooks/{useSampleTypes,useSampleTypeForm,useTestCatalogue,useTestIndices}.ts; sample-type/hooks/{useSampleTypes,useSampleTypeForm}.ts; test-catagolue/hooks/useTestCatalogueManager.ts` · architecture · agent:`spec:architecture`  
Impact: master-data/README.MD explicitly claims ownership of Test Indicators, Sample Type, Test Service Management and Test Catalogue, yet there are separate top-level sample-type, test-catagolue and test-indicators modules covering the same domains. The result is for…  
Fix: Pick one home for each master-data domain (consolidate into master-data, or split master-data out entirely) and delete the duplicate modules. Document the canonical module per domain.

**H9. Pages and shared components bypass the service layer and import the axios client directly**  
`frontend/app/(main)/test_result/page.tsx:20` · architecture · agent:`spec:architecture`  
Impact: 18 files import '@/modules/admin/api/api' directly, including page components and layout components (app/(main)/test_result/page.tsx:20, app/(main)/appointment/manual_input/page.tsx, app/(main)/test_service_management/page.tsx, layout/forms/TestService/TestSer…  
Fix: Forbid importing the raw axios instance outside the service/api layer (ESLint no-restricted-imports). Route all data access through typed service functions.

**H10. Access token stored in localStorage and read in 10+ places (XSS-exfiltratable)**  
`frontend/modules/admin/api/api.ts:32` · security · agent:`spec:architecture`  
Impact: The access token lives in localStorage (api.ts:32 localStorage.getItem('accessToken')) and is duplicated by manual Authorization headers in several services (sampleTypeService.ts:18, testIndexService.ts:14, master-data useSampleTypes). Any XSS (and the app loa…  
Fix: Keep tokens out of localStorage; store access token in memory and refresh token in httpOnly cookie only. Do not expose the refresh token via a GET JSON endpoint - have the BFF attach it server-side. Remove all manual localStorage Authorization headers (the int…

**H11. Authorization is read from three different client-controlled sources (cookie, localStorage, context)**  
`frontend/app/api/RBAC.tsx:6-11` · security · agent:`spec:architecture`  
Impact: RBAC.tsx derives permissions from getCookie('grant_all') and getCookie('permissions'); modules/config/utils/configUtils.ts:162 getUserPermissions reads localStorage.getItem('userPermissions'); app/(main)/withPermissions.tsx reads user.permissions / user.grant_…  
Fix: Centralize authorization in one place fed by a server-validated source. Treat client-side permission checks as UX-only and enforce authorization on the backend for every request. Remove the cookie-vs-localStorage divergence.

**H12. Middleware gate only checks presence of a cookie, not validity**  
`frontend/middleware.ts:9-15` · security · agent:`spec:architecture`  
Impact: middleware.ts treats any non-empty refreshToken cookie as authenticated (token = cookies.get('refreshToken')?.value; redirect only if !token). It never verifies the token, so a forged/expired cookie value passes the gate; conversely it cannot detect revoked se…  
Fix: Verify the token (signature/expiry) in middleware or a server layer, or move auth gating to the BFF with server-validated sessions. Do not rely on cookie existence alone.

**H13. logout() success path is fully commented out — client state and tokens are never cleared on normal logout** ✅ *Đã kiểm chứng*  
`frontend/app/api/authApi.tsx:35-60` · code-quality · agent:`spec:architecture`  
Impact: In logout(), after AuthService.logout succeeds the clearClientStorage() call and redirect are commented out (lines 47-51). clearClientStorage only runs in the catch branch. So on a SUCCESSFUL backend logout, localStorage/sessionStorage (including accessToken a…  
Fix: Always clear client storage and redirect after logout (in finally), regardless of backend response. Reset UserContext (setUser(null)) too.

**H14. Authorization decisions made from tamperable localStorage permissions**  
`frontend/modules/config/api/ConfigApi.tsx:35-58` · security · agent:`spec:code-quality`  
Impact: getUserPermissions/getUserData read 'userPermissions'/'user' from localStorage (configUtils.ts:162-189). A user can set localStorage.user = JSON.stringify({grant_all:true}) in devtools and pass any client-side permission gate (also withPermissions.tsx). This i…  
Fix: Treat client-side permission checks as UX hints only and ensure every privileged backend endpoint independently authorizes the request server-side. Do not persist authoritative permission/grant_all flags in localStorage; derive them from a verified token or a …

**H15. next.config.ts uses CommonJS module.exports inside a TypeScript ESM config**  
`frontend/next.config.ts:34` · compatibility · agent:`spec:code-quality`  
Impact: The file mixes ESM `import` (line 1) with CJS `module.exports` (line 34) and never uses `export default`. Next.js 16 loads next.config.ts as an ES module; the expected export is `export default nextConfig`. Depending on the loader, `module.exports` is ignored,…  
Fix: Change line 34 to `export default nextConfig` and type the config as `import type { NextConfig } from 'next'`. Remove the `any`-typed webpack callback signature.

**H16. logout() success path is fully commented out: it never clears storage or redirects on success** ✅ *Đã kiểm chứng*  
`frontend/app/api/authApi.tsx:35-60` · code-quality · agent:`spec:code-quality`  
Impact: On a SUCCESSFUL logout the function does nothing client-side: tokens in localStorage and the user state are not cleared and the user is not redirected. Cleanup only happens in the catch branch (i.e. when logout fails). So normal logout leaves the access token …  
Fix: Restore client cleanup on the success path: after a successful AuthService.logout, call clearClientStorage() and redirect to /auth/login. Remove the dead commented block and the unused `result`.

**H17. TypeScript strict but flooded with `any`: 363 `: any`, 99 generic-any, 34 `as any`**  
`frontend/modules/admin/api/api.ts:5-7` · architecture · agent:`spec:code-quality`  
Impact: tsconfig has strict:true (so noImplicitAny is on), but the codebase opts out of type safety pervasively via explicit `any` on props, API responses, form data, and error objects (e.g. ManuallyTestRequestForm, TestIndexDatatable props `testIndicesData?: any[]`, …  
Fix: Introduce typed API response models (zod is already a dependency — derive types via z.infer). Type component props instead of `any`. Add an ESLint rule (@typescript-eslint/no-explicit-any) once the lint toolchain is fixed, and burn down the count incrementally…

**H18. Access token stored in localStorage (XSS-stealable) and attached to all API requests**  
`frontend/modules/admin/api/api.ts:31-35, 85, 102` · security · agent:`spec:security`  
Impact: In a clinical LIS handling PHI, any XSS (e.g. via a vulnerable dependency, an admin-controlled config string, or a third-party script) can read localStorage and exfiltrate the JWT access token, then impersonate the user against the backend API. localStorage is…  
Fix: Store the access token in memory only (module variable / React state) or move to an httpOnly, Secure, SameSite cookie issued by the BFF, and have the BFF proxy API calls so the token never touches JS. At minimum add a strong CSP (see separate finding) to reduc…

**H19. BFF exposes the httpOnly refresh token back to client JavaScript via GET /api/auth** ✅ *Đã kiểm chứng*  
`frontend/app/api/auth/route.ts:28-38` · security · agent:`spec:security`  
Impact: The refresh token is stored httpOnly (good) but this GET handler reads it server-side and returns it in the JSON response body, where api.ts then consumes it in JS (api.ts:76 `const { refreshToken: oldRefreshToken } = await tokenData.json()`). This nullifies t…  
Fix: Do the refresh entirely server-side: the BFF route should read the httpOnly refresh cookie itself, call the backend /auth/refresh-token, set the new access+refresh cookies, and return only a success status (no token in body). Remove the GET handler that echoes…

**H20. Route protection relies on mere presence of an unverified refreshToken cookie**  
`frontend/middleware.ts:10-16` · security · agent:`spec:security`  
Impact: Middleware only checks that a non-empty `refreshToken` cookie exists; it never verifies its signature, expiry, or validity. Anyone can set `document.cookie='refreshToken=anything'` (or send the cookie header) and bypass the redirect to view all protected page …  
Fix: Either verify the token cryptographically in middleware (validate JWT signature/exp against a secret, or call a backend introspection endpoint) or document explicitly that middleware is UX-only and ensure every backend endpoint enforces authz independently. Do…

**H21. Client-side RBAC/authorization derived entirely from tamperable localStorage**  
`frontend/layout/context/usercontext.tsx:30-44` · security · agent:`spec:security`  
Impact: The user object (including permissions and grant_all) is read from localStorage and trusted by withPermissions (app/(main)/withPermissions.tsx:12 `user.grant_all || requiredPermissions.every(...)`) and by checkSystemConfigPermission (modules/config/api/ConfigA…  
Fix: Treat client RBAC as cosmetic only. Enforce every permission server-side on each API call. Do not persist the authoritative user/permissions in localStorage; derive UI gating from a server-validated session and re-check on the backend for every mutating/sensit…

**H22. Access token leaked to an arbitrary, user-configurable HIS endpoint**  
`frontend/app/api/HisApi.tsx:39-53` · security · agent:`spec:security`  
Impact: fetchExternalTestRequest uses the shared authenticated `api` axios instance, whose request interceptor unconditionally attaches `Authorization: Bearer <accessToken>` to ANY URL (api.ts:33 only excludes /auth/login). hisEndpoint is read from localStorage system…  
Fix: Use a separate axios instance WITHOUT the auth interceptor for external HIS calls, or restrict the interceptor to only attach the token when the request targets env.apiBaseUrl (compare origin). Validate/allowlist hisEndpoint to trusted hosts and encodeURICompo…

**H23. Root layout is a Client Component ('use client'), forcing the entire app tree client-side and blocking root metadata**  
`frontend/app/layout.tsx:1-29` · architecture · agent:`spec:compat-next16`  
Impact: With the root layout marked 'use client', the root cannot export `metadata`/`generateMetadata` (a server-only API), so no app-wide metadata/SEO/icons are emitted from root; every route is opted out of React Server Components and server streaming benefits Next …  
Fix: Remove 'use client' from app/layout.tsx. Keep it a Server Component, move provider composition into a dedicated client wrapper (e.g. app/providers.tsx with 'use client') and render <Providers>{children}</Providers> inside <body>. Export root `metadata` and `vi…

**H24. react-beautiful-dnd is deprecated and incompatible with React 18 StrictMode (which is enabled)**  
`frontend/app/(main)/role-permissions/components/PermissionManager.tsx:2` · compatibility · agent:`spec:compat-next16`  
Impact: react-beautiful-dnd is officially deprecated/unmaintained and its <Droppable> is known to break under React 18 StrictMode (double-invoked effects) — droppables fail to register and drag-and-drop silently stops working. It has no React 19 support path, so this …  
Fix: Migrate to a maintained library (@hello-pangea/dnd is a drop-in fork with the same API and React 18/19 support, or @dnd-kit/core). @hello-pangea/dnd requires only changing the import specifier.

**H25. Entire TestRequest module is orphaned/dead code, duplicated inline in app/ pages**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:1-534 (whole module)` · architecture · agent:`mod:TestRequest`  
Impact: The 'largest clinical module' ships ~820 LOC that no route renders. Bug fixes/security hardening applied here (or in the inline copies) silently diverge; reviewers and the index treat it as live code. Two parallel implementations of result approval increase th…  
Fix: Either wire these components into the test_result/test_list pages (replacing the inline duplicates) or delete the module. If kept, add a barrel export and a consuming route; if deleted, migrate any unique logic (e.g. group-approval batching) into the live page…

**H26. Stateful module components lack 'use client' directive (App Router RSC boundary)**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:1-7` · compatibility · agent:`mod:TestRequest`  
Impact: If any of these are imported directly by a Server Component, the build throws 'You're importing a component that needs useState' and the page fails to compile. Currently latent only because the module is unused; the moment it is wired in from a server boundary…  
Fix: Add `'use client';` to TestResultsTable.tsx, SearchFilters.tsx, PatientInfoCard.tsx (and ExpandTable.tsx). PatientInfoCard has no hooks so it can stay server, but it renders locale-formatted dates (Date#toLocaleString) which differ server vs client and can cau…

**H27. Rows keyed and mutated by non-unique 'name' field while API uses lis_lab_indicator_id**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:97-103, 105-111, 262-279, 352-364` · code-quality · agent:`mod:TestRequest`  
Impact: Two indicators sharing the same display name (common: e.g. duplicated 'Glucose' across groups, or blank names) will be edited/approved together — the wrong clinical value can be saved or approved. FormattedTestResult.name carries no uniqueness guarantee.  
Fix: Key all lookups, state maps, and React row identity off lis_lab_indicator_id (or a composite test_result_id+lis_lab_indicator_id). Pass a stable dataKey to the underlying DataTable.

**H28. isOutsideReferenceRange misclassifies negative numbers and inverts open-bound inclusivity**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:76-95` · code-quality · agent:`mod:TestRequest`  
Impact: Abnormal-value highlighting (red text) — a clinical-safety cue — is wrong for any negative reference value, any range using a leading minus, and boundary values. Misleading flags can cause a reviewer to miss or wrongly trust a result.  
Fix: Parse ranges with a regex anchored on numeric tokens (reuse/standardize the more robust checkOutOfRange in test_result/page.tsx which handles multi-range formats). Decide and document boundary inclusivity; treat '< x' as abnormal only when value >= x intention…

**H29. Promise.resolve() identity filter never removes resolved placeholders (no-op de-dup)**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:193-203` · code-quality · agent:`mod:TestRequest`  
Impact: Dead/misleading code. Harmless at runtime (awaiting an extra resolved promise is fine) but signals a misunderstanding and the guard does nothing it claims to do. Reviewers may rely on it.  
Fix: Build the array conditionally instead: `const apiCalls = Object.entries(resultsByTestId).filter(([id, m]) => id && m.size > 0).map(([id, m]) => api.put(...));` then `await Promise.all(apiCalls)`.

**H30. Module API calls flow through a client that stores the access token in localStorage and exposes the refresh token to JS**  
`frontend/modules/admin/api/api.ts:31-36, 70-93` · security · agent:`mod:TestRequest`  
Impact: Any XSS in this PHI-handling app can read the access token (localStorage) AND trigger /api/auth GET to obtain the refresh token, achieving full, persistent account takeover of clinical accounts. The httpOnly cookie gives little protection because the BFF hands…  
Fix: Do not return the refresh token to the client; perform refresh entirely server-side (BFF reads the httpOnly cookie and calls the backend), and move the access token to an httpOnly cookie or in-memory only. At minimum, stop exposing refreshToken via GET /api/au…

**H31. Access token stored in localStorage and attached by api client (XSS token theft)**  
`frontend/modules/admin/api/api.ts:31-36, 85, 102` · security · agent:`mod:device-management`  
Impact: Every device-management API call (devices, keys, workstations, test-connection) authenticates with a bearer token read from localStorage. Any XSS in this two-UI-framework app yields full token exfiltration; the refresh token is also retrievable client-side via…  
Fix: Move the access token to an httpOnly, Secure, SameSite cookie attached server-side by the BFF, or at minimum keep a short-lived token in memory only. Do not expose the refresh token to JS via GET /api/auth.

**H32. KeyTable status indexing breaks for EXPIRED/unknown statuses**  
`frontend/modules/device-management/components/key/KeyTable.tsx:61-73` · code-quality · agent:`mod:device-management`  
Impact: Indexing the 2-element STATUS_OPTIONS array by enum value works only for 0/1. For an expired key (status 2) or status 3 the status cell renders blank, and the array-index pattern is one refactor from a runtime 'Cannot read properties of undefined' crash of the…  
Fix: Look up via STATUS_OPTIONS.find(o => o.value === status) with a default label and add an explicit EXPIRED branch/badge.

**H33. Access token stored in localStorage (XSS-exfiltratable) and attached by interceptor**  
`frontend/modules/admin/api/api.ts:31-35, 85, 102` · security · agent:`mod:admin`  
Impact: In a PHI/PII-handling LIS, storing the bearer access token in localStorage means any XSS (e.g. via an injected dependency or unsanitized render) can read and exfiltrate it. localStorage tokens are not bound to the origin's cookie protections and persist across…  
Fix: Prefer storing the access token in memory (module-scoped variable) rehydrated via the BFF, or in an httpOnly cookie set by the BFF, rather than localStorage. At minimum, scope/shorten access token lifetime and add strong CSP to reduce XSS exfiltration surface.

**H34. PHI/PII and credential payloads logged to console in UserService (createUser/updateUser)**  
`frontend/modules/admin/service/UserService.tsx:35, 39, 89, 94` · security · agent:`mod:admin`  
Impact: createUser logs the full user payload including the plaintext password and detail_user (name, dob, address, gender = PHI/PII) to the browser console; updateUser logs update payloads (may contain password) and full server responses. These logs are unconditional…  
Fix: Remove all console.log of request/response bodies, or gate behind env.debug AND redact password/PHI fields. Never log plaintext passwords.

**H35. Module-level mutable refresh state (isRefreshing/failedQueue) is shared across every API consumer and not reset on hard navigation**  
`frontend/modules/admin/api/api.ts:4-16, 53-114` · architecture · agent:`mod:admin`  
Impact: The admin api client is the single axios instance imported by ~30 modules (device-management, master-data, config, TestRequest, all app/api/*). The refresh mutex is global module state. If the refresh fetch throws before processQueue runs in an unexpected path…  
Fix: Encapsulate refresh as a single shared in-flight Promise (return the same promise to all callers) with a finally that always clears it, and add a timeout/guard. Consider colocating the api client outside modules/admin since it is a cross-cutting concern, not a…

**H36. Entire master-data domain layer is dead code duplicated by parallel live modules**  
`frontend/modules/master-data/hooks/useTestCatalogue.ts:1-195 (and all of components/test-catalogue, components/sample-types, components/test-indicators, hooks/useSampleTypes.ts, hooks/useTestIndices.ts, hooks/useTestIndexForm.ts, hooks/useTestCatalogueForm.ts, hooks/useSampleTypeForm.ts)` · architecture · agent:`mod:master-data`  
Impact: All catalogue/sample-type/test-index hooks, forms, and the table in this module are unreferenced. Two divergent copies of the same feature exist; bug fixes/security hardening applied to one are silently missing in the other, and reviewers waste effort.  
Fix: Decide a single source of truth. Either delete the orphaned domain code from master-data (keep only shared/TableHeader), or migrate the live pages onto master-data and delete the duplicate modules. Add a follow-up to prevent re-divergence.

**H37. Data fetch effects omit search/filter state from dependencies, causing stale-data and double-fetch hazards**  
`frontend/modules/master-data/hooks/useTestIndices.ts:74-106` · code-quality · agent:`mod:master-data`  
Impact: Race conditions and duplicate requests: the direct loadTestIndices() runs with the pre-update closure while the effect re-runs after lazyParams changes. Two in-flight requests can resolve out of order, showing stale results.  
Fix: Drive all fetches from a single effect with correct deps (lazyParams + searchValue + selectedValueType) and remove the direct loader calls and setTimeout workaround from search/reset handlers.

**H38. Refresh token round-trips through client JS (read back via GET /api/auth) defeating httpOnly cookie protection** ✅ *Đã kiểm chứng*  
`frontend/modules/admin/api/api.ts:70-93` · security · agent:`mod:users`  
Impact: The auth BFF (app/api/auth/route.ts GET) returns the httpOnly refreshToken back to client JavaScript so the users-module API client can resend it. This nullifies the httpOnly cookie defense: any XSS in the user-management UI (e.g. via the rendered avatar/role/…  
Fix: Do not expose the refresh token to JS. Have the backend refresh endpoint be called through a same-origin Next route handler that reads the httpOnly cookie server-side and sets the new cookie; the client should never see the token. Remove the GET handler that e…

**H39. Avatar/PII upload is collected but never sent; create payload also nests avatar as base64 data URL**  
`frontend/app/(main)/users/page.tsx:57, 287-304, 175-187` · api-alignment · agent:`mod:users`  
Impact: selectedFile is set on every file pick but is never referenced in saveUser — no multipart upload occurs. The avatar is instead embedded as a base64 data URL inside the JSON detail_user.avatar. Depending on the backend contract this either bloats the request ma…  
Fix: Decide on one path: either POST multipart FormData with selectedFile (using the existing FormData branch in the interceptor) or drop selectedFile entirely and document that avatar is a base64 string. Remove the dead state.

**H40. UserDetailDialog is permanently invisible — detail view feature is dead**  
`frontend/app/(main)/users/page.tsx:56, 484` · code-quality · agent:`mod:users`  
Impact: setDetailDialog(true) is never called anywhere and selectedUser is never set to a row, so the entire UserDetailDialog component (108 lines) can never render. Users have no way to view user details. This is shipped dead UI with maintenance cost and misleading c…  
Fix: Wire a 'view details' action (e.g. a row/eye button calling setSelectedUser(row); setDetailDialog(true)) or remove the dialog and component if the feature is not wanted.


### 🟡 TRUNG BÌNH (79)

**M1. qz-tray and framer-motion declared as dependencies but unused in source**  
`frontend/package.json:24, 18` · performance · agent:`spec:performance`  
Impact: qz-tray (~hundreds of KB, includes crypto/rsvp deps) and framer-motion (large animation runtime) are installed but never imported in the source tree. They bloat node_modules, install time, and audit surface; if a barrel/dynamic ref ever touches them they would…  
Fix: Remove framer-motion and qz-tray from package.json (and @types/qz-tray) after a final grep confirms no dynamic/string require. Run a depcheck in CI to keep deps honest.

**M2. No code-splitting: heavy report/chart and printing/barcode views are statically imported**  
`frontend/modules/printer/components/HighResBarcodeGenerator.tsx:1-3` · performance · agent:`spec:performance`  
Impact: chart.js (~200KB), jsbarcode, react-to-print, and the 22KB barcode generator are bundled into their route chunks eagerly. With zero dynamic()/lazy() usage anywhere, no heavy view is split off. Users who never open reports or printing still pay for these in the…  
Fix: Wrap chart panels and the barcode/print components in next/dynamic({ ssr:false, loading: spinner }). Lazy-load chart.js-backed components and the printer module so they download only when the report/print UI is opened.

**M3. No next.config bundle optimizations: no optimizePackageImports/modularizeImports, no image config; build forced onto webpack**  
`frontend/next.config.ts:9-30` · performance · agent:`spec:performance`  
Impact: (1) PrimeReact, @mui/material, react-icons, lucide-react are not in optimizePackageImports, so barrel imports are not tree-shaken optimally. (2) No images config means next/image (if adopted) and remote patterns are undefined. (3) `next build --webpack` opts o…  
Fix: Add experimental.optimizePackageImports: ['primereact','@mui/material','@mui/icons-material','react-icons','lucide-react']. Define images{} if using next/image. Move bundle analysis to `@next/bundle-analyzer` wired for Turbopack and drop `--webpack` so product…

**M4. All images use raw <img> instead of next/image (26 occurrences, 0 next/image)**  
`frontend/app/(full-page)/landing/page.tsx:85, 358, 398` · performance · agent:`spec:performance`  
Impact: No automatic resizing, modern formats (AVIF/WebP), lazy-loading, or width/height to prevent CLS. The landing hero PNG and theme preview PNGs (AppConfig) load at full size eagerly. Layout shift and over-large image bytes on first paint, especially landing and t…  
Fix: Use next/image for raster images (screen-1.png, mockup PNGs, theme preview PNGs, avatars) with explicit width/height and priority on the hero. SVG logos can stay as <img> but should get width/height to reserve space. Configure next.config images if any remote …

**M5. No next/font usage; theme CSS loaded via raw render-blocking <link> with no font optimization**  
`frontend/app/layout.tsx:18-20` · performance · agent:`spec:performance`  
Impact: next/font (self-hosting, preload, font-display swap, zero layout shift) is unused, so any web fonts referenced by theme CSS load unmanaged. The single hand-written <link rel=stylesheet> for the full theme is render-blocking and not preloaded/prioritized by Nex…  
Fix: Adopt next/font for the app font (with display:swap) instead of relying on font-face inside theme CSS. Consider letting Next manage the theme stylesheet (import in a server layout) so it can be optimized/preloaded rather than a manual blocking <link>.

**M6. PrimeReact DataTable column body/itemTemplate functions defined inline on every render**  
`frontend/app/(main)/test_result/page.tsx:544-660, 915` · performance · agent:`spec:performance`  
Impact: Each render of this large page creates brand-new body/itemTemplate closures for all 8 columns, defeating DataTable's ability to skip work and re-running cell renderers for every visible row on any state change (and there is heavy state here). On larger result …  
Fix: Extract column body renderers to stable functions (module scope or useCallback) and split the 941-line page into memoized sub-components (React.memo) for the table. Only 6 useMemo across the whole codebase indicates table render paths are largely unmemoized.

**M7. LayoutContext provider passes a new value object every render and bundles functions, re-rendering the whole app**  
`frontend/layout/context/layoutcontext.tsx:147-156` · performance · agent:`spec:performance`  
Impact: `value` and the inline functions (onMenuToggle, showProfileSidebar) are recreated on every provider render. Because this provider wraps the entire authenticated app (and consumers include the layout shell), any layoutState change (menu toggle, profile sidebar)…  
Fix: useMemo the context value and useCallback the handlers, or split into two contexts (stable config/actions vs. volatile state) so menu-toggle churn doesn't re-render unrelated consumers.

**M8. react-beautiful-dnd (deprecated, StrictMode-incompatible) used under reactStrictMode:true**  
`frontend/app/(main)/role-permissions/components/PermissionManager.tsx:2, 167-245` · compatibility · agent:`spec:performance`  
Impact: react-beautiful-dnd is deprecated and does not work correctly with React 18 StrictMode double-invocation (Droppables fail to register in dev), and has no React 19 path. It pulls a sizable DnD runtime for a single permissions page. Future React upgrades will br…  
Fix: Migrate to @dnd-kit/core (maintained, lighter, React 18/19 + StrictMode safe) or @hello-pangea/dnd (drop-in fork). Lazy-load whichever DnD lib since it's used on one route.

**M9. Client-side token refresh causes a request waterfall and bypasses Next data/caching**  
`frontend/modules/admin/api/api.ts:56-110` · architecture · agent:`spec:performance`  
Impact: A 401 triggers a 4-hop sequential chain (BFF GET cookie -> backend refresh -> BFF POST cookie -> retry) before the user sees data, all client-side after hydration. Storing the access token in localStorage also means every page must boot JS before any authentic…  
Fix: Consider moving authenticated reads to server route handlers / middleware that can read the httpOnly cookie and call the backend during SSR, eliminating the client refresh waterfall for initial page data. At minimum, proactively refresh before expiry (decode e…

**M10. Duplicated/forked CRUD hooks copy-pasted across modules (useSampleTypes, useSampleTypeForm)**  
`frontend/modules/master-data/hooks/useSampleTypes.ts:vs frontend/modules/sample-type/hooks/useSampleTypes.ts (and useSampleTypeForm.ts in both)` · code-quality · agent:`spec:architecture`  
Impact: useSampleTypeForm.ts is near-identical in both modules (same Vietnamese validation messages, same resetForm shape) but with subtly different signatures (handleInputChange(e: ChangeEvent) vs handleInputChange(field, value)). useSampleTypes.ts differs in whether…  
Fix: Extract a single generic useCrudList/useEntityForm hook (params: service, initialValues, validators) into a shared module and have both feature modules consume it, or delete the redundant copy.

**M11. Redundant Authorization headers re-added in services despite a request interceptor that already injects them**  
`frontend/modules/sample-type/services/sampleTypeService.ts:16-20, 27-30, 37-40, 47-50` · code-quality · agent:`spec:architecture`  
Impact: The axios interceptor in modules/admin/api/api.ts:31-36 already attaches Bearer accessToken to every request, yet sampleTypeService.ts and testIndexService.ts manually set Authorization: Bearer ${localStorage.getItem('accessToken')} on every call. This is dead…  
Fix: Delete all manual Authorization/Content-Type headers from service methods; rely on the single interceptor.

**M12. Two UI libraries (PrimeReact + MUI) used in parallel, mixed within single components**  
`frontend/layout/forms/TestService/TestServiceForm.tsx:imports both @mui/material and primereact` · architecture · agent:`spec:architecture`  
Impact: 118 files import primereact while a handful (layout/components/TestIndexTransfer.tsx, TestResultSideBar.tsx, layout/forms/TestService/TestServiceForm.tsx) mix MUI 6 + Emotion with PrimeReact in the same component. Two component systems and two styling runtimes…  
Fix: Standardize on PrimeReact (the dominant library). Replace the few MUI usages and drop @mui/material, @mui/icons-material, @emotion/* unless a concrete justification exists.

**M13. State management is ad hoc: Context + localStorage + react-final-form + bespoke per-feature hooks with duplicated patterns**  
`frontend/layout/context/usercontext.tsx:27-44` · architecture · agent:`spec:architecture`  
Impact: There is no coherent data/state strategy. Server state is fetched and cached manually in dozens of useEffect+useState hooks (no react-query/SWR), so caching, dedup, and refetch are reimplemented per feature. UserProvider mirrors user into localStorage on every…  
Fix: Adopt a server-state library (TanStack Query) for all API reads/writes to eliminate the hand-rolled useEffect fetch hooks. Choose one form approach. Remove the global registerLayoutConfigSetter indirection in favor of context.

**M14. Inconsistent service export style: singleton instance vs exported class vs plain-object vs bare functions**  
`frontend/modules/admin/service/UserService.tsx:123` · code-quality · agent:`spec:architecture`  
Impact: AuthService.tsx exports `new AuthService()` (singleton instance), UserService.tsx exports the class itself (`export default UserService`) forcing every caller to `new` it, sampleTypeService.ts exports a plain object literal, and DeviceService.ts exports loose …  
Fix: Standardize on one service export style (recommended: plain object of pure async functions, or a single instance). Update callers accordingly.

**M15. Two parallel module systems: feature 'modules/*' and a large 'layout/' folder holding business forms/components**  
`frontend/layout/forms/TestRequest/ManuallyTestRequestForm.tsx:964 lines; imports @/app/api/TestRequestApi, @/app/api/HisApi, @/app/api/RBAC` · architecture · agent:`spec:architecture`  
Impact: Business-domain code lives under layout/ (layout/forms/TestRequest, layout/forms/TestService, layout/components/TestListComponents/TestIndexDatatable.tsx at 1018 lines) in addition to modules/. A 'layout' folder should hold chrome/shell, not 964-line domain fo…  
Fix: Relocate domain forms/components from layout/ into their feature modules. Restrict layout/ to app shell (topbar, sidebar, menu, footer, providers).

**M16. God components: multiple 700-1000+ line page/component files mixing data fetching, types, and UI**  
`frontend/layout/components/TestListComponents/TestIndexDatatable.tsx:1018` · code-quality · agent:`spec:architecture`  
Impact: TestIndexDatatable.tsx (1018), ManuallyTestRequestForm.tsx (964), test_result/page.tsx (941), TestServiceForm.tsx (928), SystemConfigPage.tsx (717), appointment/manual_input/page.tsx (705) each combine local interface declarations, inline axios calls, state ma…  
Fix: Decompose into presentational components + hooks + service calls; lift shared types into modules/*/types. Target a soft cap (~300 lines) for component files.

**M17. Two competing per-page authorization patterns: withPermissions HOC vs imperative RBAC() call**  
`frontend/app/(main)/withPermissions.tsx:5-27` · architecture · agent:`spec:architecture`  
Impact: withPermissions.tsx is an HOC that gates on user.permissions from context and redirects to /auth/access, while components like ManuallyTestRequestForm.tsx call const permissions = RBAC() (cookie-based) imperatively. Two mechanisms with different data sources g…  
Fix: Standardize on one authorization primitive (a typed <RequirePermission> wrapper or hook) fed by a single permission source. Remove the imperative RBAC() pattern.

**M18. Duplicated and conflicting API_ENDPOINTS constants across modules**  
`frontend/modules/master-data/constants/api_endpoint.ts:5-6` · code-quality · agent:`spec:architecture`  
Impact: SAMPLE_TYPES is defined in modules/master-data/constants/api_endpoint.ts:6 and again in modules/sample-type/constants/index.ts:32. TEST_INDICATORS is defined inconsistently: master-data api_endpoint.ts:5 maps it to `${env.apiBaseUrl}/test-indices` (absolute, '…  
Fix: Centralize endpoint constants in one shared config module; remove per-module copies and reconcile the test-indices vs test-indicators path discrepancy.

**M19. Whole app is client-rendered: 21 of 23 pages are 'use client', RSC benefits unused**  
`frontend/app/(main)/:34 page.tsx files, only app/(main)/dev/page.tsx and pages/notfound/page.tsx lack 'use client'` · performance · agent:`spec:architecture`  
Impact: Despite Next.js 16 App Router (RSC-capable), nearly every page is a client component that fetches data in useEffect with the localStorage bearer token. The two non-client pages are a placeholder ('Trang dang phat trien') and notfound. This forfeits server rend…  
Fix: Move data fetching to Server Components / route handlers where feasible; keep 'use client' only for interactive leaves. This also enables proper server-side auth.

**M20. Two byte-identical copies of the axios client + refresh interceptor logic risk re-emerging; module-global mutable refresh state**  
`frontend/modules/admin/api/api.ts:4-16, 44-118` · code-quality · agent:`spec:architecture`  
Impact: The api client uses module-level mutable globals isRefreshing/failedQueue (api.ts:4-5). Because services and pages import this single module this currently works, but the refresh routine re-fetches /api/auth, posts the new refresh token back, and writes access…  
Fix: Keep exactly one axios instance and forbid `import axios` outside api.ts (use api.isAxiosError via a re-export). Encapsulate refresh state and the token store behind a single auth module.

**M21. 323 console.log/error/warn statements shipped, including token-refresh logging**  
`frontend/modules/admin/api/api.ts:68` · code-quality · agent:`spec:code-quality`  
Impact: 323 console statements remain in production code. Beyond noise, several log auth-flow events and error objects that may contain tokens or PII (winston is a dependency but unused on the client). They also defeat the `NEXT_PUBLIC_DEBUG` gating that the rest of t…  
Fix: Replace ad-hoc console.* with a logger gated by env.debug, strip logs in production via Next compiler `removeConsole`, and never log token-refresh internals.

**M22. Refresh-token cookie SameSite=Strict can block the cross-navigation refresh and lacks consistent Secure flag handling**  
`frontend/app/api/auth/route.ts:23` · security · agent:`spec:code-quality`  
Impact: SameSite=Strict means the cookie is not sent on top-level cross-site navigations (e.g. returning from an external SSO/redirect), which can break the middleware auth check (middleware.ts reads refreshToken). Manual string concatenation of Set-Cookie is also err…  
Fix: Use the typed cookies().set() API with explicit maxAge matching the backend refresh-token TTL, SameSite=Lax (unless Strict is truly required), and always Secure in production. Drop hand-built Set-Cookie strings.

**M23. Per-call hardcoded Authorization headers duplicate and partially bypass the axios interceptor**  
`frontend/modules/test-indicators/services/testIndexService.ts:12-17` · architecture · agent:`spec:code-quality`  
Impact: The shared `api` instance already injects Authorization in a request interceptor (api.ts:31-36). Re-reading localStorage and setting the header on every call (also in sampleTypeService.ts:18-48) is redundant, snapshots a possibly-stale token, and on FormData r…  
Fix: Remove the manual Authorization/Content-Type headers and rely on the interceptor. If a per-call override is ever needed, read the token once centrally.

**M24. Imperative DOM construction inside a React event handler (ChatHeader export menu)**  
`frontend/layout/components/reportComponent/ChatHeader.tsx:22-80` · code-quality · agent:`spec:code-quality`  
Impact: Builds a menu with createElement/innerHTML and manual document body append/remove inside onClick, bypassing React. document.body.removeChild(menu) throws if the node was already removed (e.g. close-on-outside-click fires then the item click fires), and the glo…  
Fix: Replace with PrimeReact `Menu`/`TieredMenu` bound to state; let React manage mount/unmount and outside-click. If manual DOM is unavoidable, use menu.remove() and clean up the listener on unmount.

**M25. checkBackendHealth reports healthy on any HTTP response (no res.ok check)**  
`frontend/modules/config/utils/configUtils.ts:12-25` · code-quality · agent:`spec:code-quality`  
Impact: The fetch result is never inspected; a 500/502/404 from /health still resolves the promise, so the function returns true. The post-restart health polling in SystemConfigPage (line 434-487) and getPublicSystemConfig fallback logic will treat a broken backend as…  
Fix: Check `const res = await fetch(...); return res.ok;` (and optionally assert a 2xx and expected body).

**M26. Outer setTimeout(15s) and health-check loop not tracked for cleanup on unmount**  
`frontend/modules/config/components/SystemConfigPage.tsx:415-488` · performance · agent:`spec:code-quality`  
Impact: The interval id is stored in healthCheckIntervalRef and cleared on unmount (line 572-581), but the wrapping 15s setTimeout id is not captured anywhere. If the component unmounts within the 15s window, the timer still fires after unmount, starts an interval, an…  
Fix: Store the 15s setTimeout id in a ref and clearTimeout it in the unmount cleanup alongside the interval.

**M27. loadDevices has an inconsistent/undocumented return type (boolean | undefined)**  
`frontend/modules/device-management/hooks/useDeviceManagement.ts:61-87` · code-quality · agent:`spec:code-quality`  
Impact: On error the function returns false; on success it returns undefined (no return). Callers (line 156/199/252) `await loadDevices(...)` without using the result, but the implicit boolean|undefined contract is a latent bug if anyone branches on it, and TS infers …  
Fix: Make the return explicit: `Promise<boolean>` returning true on success, or `Promise<void>` and drop the `return false`. Pick one contract.

**M28. useEffect dependency arrays disabled or incomplete in several hooks/HOC**  
`frontend/app/(main)/withPermissions.tsx:10-18` · code-quality · agent:`spec:code-quality`  
Impact: The effect reads `isLoading` but omits it from the deps, so a transition from loading->loaded may not re-run the redirect check; combined with `requiredPermissions` being a fresh array per render (callers pass array literals) the effect re-runs every render an…  
Fix: Add isLoading to deps; memoize requiredPermissions at call sites or accept it as a stable constant. Audit each eslint-disable and either fix deps or document why it is safe.

**M29. Token-refresh queue and config mutation use loosely-typed axios internals with a mutable module-level queue**  
`frontend/modules/admin/api/api.ts:44-118` · api-alignment · agent:`spec:code-quality`  
Impact: Module-level mutable `isRefreshing`/`failedQueue` are shared across all imports; in concurrent tabs/SSR-imported contexts this is fragile. `config._retry` is an untyped ad-hoc property on InternalAxiosRequestConfig. The interceptor also assumes `error.config`/…  
Fix: Type the queue (`{resolve:(t:string)=>void; reject:(e:unknown)=>void}[]`), guard against missing config (`if (!config) return Promise.reject(error)`), and consider an axios interceptor library or a single-flight promise instead of manual flags.

**M30. build script forces legacy webpack on Next 16 (--webpack) — opts out of Turbopack**  
`frontend/package.json:8` · compatibility · agent:`spec:code-quality`  
Impact: Next 16 defaults to Turbopack for builds; `--webpack` forces the legacy bundler (kept only for the webpack-bundle-analyzer hook in next.config.ts). This forgoes Turbopack build performance and will become a maintenance/deprecation liability, and the custom `we…  
Fix: Migrate the bundle-analyzer to a Turbopack-compatible approach (or run analysis as a separate webpack build) and drop --webpack from the default build, or document why webpack is pinned.

**M31. Very large multi-responsibility components (1000+ line .tsx files)**  
`frontend/layout/components/TestListComponents/TestIndexDatatable.tsx:1-1018` · code-quality · agent:`spec:code-quality`  
Impact: These files mix data fetching, API mapping (convertApiDataToTestData), inline editing state, toasts, and rendering in one component with many `useState` and `any` props. They are hard to test, review, and reason about (e.g. TestIndexDatatable holds 8+ useState…  
Fix: Extract data mapping and API access into hooks/services (the device-management module already demonstrates this pattern), split table + form + dialog into subcomponents, and lift shared logic.

**M32. react-beautiful-dnd (deprecated, not React 18 StrictMode compatible) used in PermissionManager**  
`frontend/app/(main)/role-permissions/components/PermissionManager.tsx:1` · compatibility · agent:`spec:code-quality`  
Impact: react-beautiful-dnd is officially deprecated/unmaintained and its Droppable breaks under React 18 StrictMode double-invocation (which is enabled here), causing drag-and-drop to silently fail in development and risking issues with future React. No drop-in fix f…  
Fix: Migrate to @hello-pangea/dnd (maintained fork, StrictMode-safe drop-in) or @dnd-kit/core.

**M33. Sensitive patient and user data logged to the browser console in production**  
`frontend/layout/forms/TestRequest/ManuallyTestRequestForm.tsx:313` · security · agent:`spec:security`  
Impact: PHI (full patient record incl. DOB, insurance, identifiers) is written to console.log. Similar PHI/PII logging exists in modules/admin/service/UserService.tsx:35,39,89,94 (full user payloads), app/api/UserApi.tsx:21,32,43, app/(main)/user-info/page.tsx:212. Th…  
Fix: Remove console logging of patient/user objects. Add `compiler: { removeConsole: { exclude: ['error'] } }` (or true) in next.config.ts for production builds, and gate any remaining diagnostic logging behind a server-only debug flag that is off in prod.

**M34. No Content-Security-Policy or hardening HTTP headers configured**  
`frontend/next.config.ts:9-32` · security · agent:`spec:security`  
Impact: There is no `async headers()` block and no CSP, X-Frame-Options/frame-ancestors, X-Content-Type-Options, Referrer-Policy, or HSTS. Given that the access token lives in localStorage and patient data renders client-side, the absence of CSP removes the main mitig…  
Fix: Add an async headers() function in next.config.ts setting a strict Content-Security-Policy (script-src self + nonce, connect-src limited to the API origin), X-Frame-Options: DENY / frame-ancestors 'none', X-Content-Type-Options: nosniff, Referrer-Policy: no-re…

**M35. Debug mode and bundle-analyzer server enabled via NEXT_PUBLIC_DEBUG, included in client bundle**  
`frontend/.env.example:16` · security · agent:`spec:security`  
Impact: NEXT_PUBLIC_* values are inlined into the client bundle and shipped to every browser. With DEBUG=true the production build starts webpack-bundle-analyzer as a server on 0.0.0.0:8888 (openAnalyzer:true) during build, and verbose logging paths activate. A deploy…  
Fix: Default NEXT_PUBLIC_DEBUG to false; never run BundleAnalyzerPlugin based on a public runtime flag (use a build-only env like ANALYZE that is not NEXT_PUBLIC_, bind analyzer to 127.0.0.1, openAnalyzer:false). Document that production must set NEXT_PUBLIC_DEBUG=…

**M36. BFF auth route handlers have no CSRF protection and trust any same-site request**  
`frontend/app/api/auth/route.ts:4-26, 40-51` · security · agent:`spec:security`  
Impact: The POST/DELETE handlers mutate the refresh-token cookie with no origin/CSRF token check. POST takes the refresh token from the request body and sets it as the httpOnly cookie verbatim, so an attacker who can make the victim's browser POST (or who controls a s…  
Fix: Validate the Origin/Referer header against an allowlist on these handlers (or add a CSRF token), and do not accept the refresh token from the request body — the refresh value should originate only from the backend response inside a fully server-side refresh fl…

**M37. Refresh-token cookie Secure flag conditioned on a fragile NODE_ENV check**  
`frontend/app/api/auth/route.ts:23, 48` · security · agent:`spec:security`  
Impact: The Secure attribute is only emitted when env.nodeEnv === 'production'. env is produced by validateServerEnv which derives nodeEnv from process.env.NODE_ENV; if the app is ever served over HTTPS while NODE_ENV is unset/'development' (common in container/dev-pr…  
Fix: Always set Secure when the connection is HTTPS (detect via X-Forwarded-Proto / request URL) rather than tying it to NODE_ENV, and ensure production deployments set NODE_ENV=production. Consider __Host- cookie prefix for stronger guarantees.

**M38. next.config.ts mixes ESM import with CommonJS module.exports and is untyped**  
`frontend/next.config.ts:1, 8, 34` · compatibility · agent:`spec:compat-next16`  
Impact: Next 16 transpiles .ts config with SWC as an ES module (the top-level `import` forces module mode) then expects a default export; `module.exports = nextConfig` replaces the exports object and discards the `__esModule`/default marker. It currently still resolve…  
Fix: Use `import type { NextConfig } from 'next'`, type the object as `const nextConfig: NextConfig = {...}`, and replace `module.exports = nextConfig` with `export default nextConfig`. Type the webpack callback args instead of `any`.

**M39. Dead Pages-Router API handler left under app/ (app/api/upload.ts uses legacy req/res signature)**  
`frontend/app/api/upload.ts:1-2` · code-quality · agent:`spec:compat-next16`  
Impact: This is the Pages Router (`pages/api`) handler convention which has no meaning in the App Router — App Router only treats `route.ts` as a handler. The file is dead code; the `res.status().json()` Node-response API does not exist in App Router and would throw i…  
Fix: Delete app/api/upload.ts. If an upload endpoint is needed, implement it as app/api/upload/route.ts with `export async function POST(req: Request)` returning a `Response`/`NextResponse`.

**M40. User lock/unlock/status handlers swallow server error message; new RBAC last-admin 400 won't reach the user**  
`frontend/app/(main)/users/page.tsx:254-259, 356-361, 393-398` · api-alignment · agent:`spec:api-alignment`  
Impact: changeUserStatus / handleLockUser / handleUnlockUser call PUT /users/:id/change-status. When the backend returns the new 400 BadRequest for an RBAC last-admin block (e.g. 'Khong the vo hieu hoa super-admin cuoi cung dang hoat dong'), the user sees a generic ha…  
Fix: REQUIRES code change. In each catch, use detail: error?.response?.data?.message || '<fallback>' (the pattern already used in the same project at app/(main)/role-permissions/page.tsx:197,218 and modules/device-management/hooks/useDeviceManagement.ts:207). No co…

**M41. Sample analyze handler hardcodes error; new device status-transition 400/409 conflict message is hidden**  
`frontend/app/(main)/test_result/page.tsx:381-388` · api-alignment · agent:`spec:api-alignment`  
Impact: PUT /samples/analyze/:sampleId can now hit a device that is busy/CHECKING. Backend throws a specific conflict ('Thiết bị đang trong quá trình kiểm tra...' family of messages from device-crud.service.ts ConflictError). The user only sees a generic toast and can…  
Fix: REQUIRES code change. Set detail: error?.response?.data?.message || 'Không thể gửi mẫu đến thiết bị phân tích'. Contract is preserved; only the toast text source needs to change.

**M42. Device create handler discards server message; check-then-create duplicate 400 not surfaced**  
`frontend/modules/device-management/hooks/useAddDevicePipeline.ts:284-285` · api-alignment · agent:`spec:api-alignment`  
Impact: POST /devices on a duplicate now returns 400 ('... đã tồn tại'). CreateDevice() rethrows the axios error, but this catch ignores err.response.data.message and shows a generic toast, so the user does not learn that a device with that identifier already exists.  
Fix: REQUIRES code change. Use detail: err?.response?.data?.message || 'Không thể tạo thiết bị'. The success-branch already reads res.message (line 282); apply the same to the error branch.

**M43. Test-list toggle-status and delete handlers hardcode errors; backend block/conflict messages hidden**  
`frontend/app/(main)/test_service_management/page.tsx:231-234, 287-294` · api-alignment · agent:`spec:api-alignment`  
Impact: DELETE /test-lists/:id and PUT /test-lists/:id rely on generic strings. If the backend rejects with a 400/409 (e.g. a service in use), the operator sees a blanket failure with no actionable detail. Consistent with the project's broader pattern of swallowing se…  
Fix: REQUIRES code change for full alignment with the new additive error responses. Pass error?.response?.data?.message into showToast. Not a hard break (these endpoints were not part of the listed backend changes), so severity is bounded.

**M44. Appointment update handlers (near/far) hardcode error; sample/device conflict messages hidden**  
`frontend/app/(main)/test_list/test-list-table.tsx:236-247 (near), ~355 (far, same pattern)` · api-alignment · agent:`spec:api-alignment`  
Impact: POST /samples/update-appointment failures (including any new 400 validation/conflict on sample state) are shown as a generic message; the real backend reason is dropped.  
Fix: REQUIRES code change for consistency. Use error?.response?.data?.message fallback. Bounded impact because these endpoints were not in the listed backend changes.

**M45. Group approval fans out N unbounded parallel PUTs with no concurrency limit or partial-failure handling**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:164-225` · performance · agent:`mod:TestRequest`  
Impact: Server-side state can become inconsistent with the reverted UI (some indicators approved on backend, shown unapproved in UI). Bursts of parallel writes can also overload the backend under load.  
Fix: Prefer a single batch endpoint, or use Promise.allSettled and reconcile per-result success/failure (only revert the ones that failed). Consider limiting concurrency.

**M46. Group-approval rollback reverts to a stale snapshot via setState(stale closure)**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:214, 245-246` · code-quality · agent:`mod:TestRequest`  
Impact: Error rollback may not faithfully restore the true previous state (e.g. an indicator the user approved individually moments before is lost on group-approval failure), confusing the reviewer about what is actually approved.  
Fix: Capture an explicit snapshot before the optimistic update (const prev = tempTestResults at function entry) and restore that exact value in catch; or refetch authoritative state from the server on failure.

**M47. Several declared props/imports unused — onSave path and fetchTestDetails/refreshOrdersList/selectedSampleId/selectedOrder never used**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:17-21, 252-260` · code-quality · agent:`mod:TestRequest`  
Impact: Dead surface area: callers must supply props that do nothing; signals incomplete wiring (consistent with the module being orphaned). Increases maintenance confusion and obscures the real data dependencies.  
Fix: Remove unused imports and props, or implement the intended behavior (e.g. call refreshOrdersList/fetchTestDetails after save). Enable noUnusedLocals/noUnusedParameters in tsconfig to catch these.

**M48. Approve-all UI optimistically marks all approved but onApproveAll persistence is delegated/undefined here**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:227-250` · code-quality · agent:`mod:TestRequest`  
Impact: Inconsistent persistence model between group-approval (PUTs here) and approve-all (delegated). If a future/parent onApproveAll doesn't actually persist each indicator status, the UI shows everything approved while the backend is not updated.  
Fix: Make persistence responsibility explicit and uniform — either always persist inside the component or always delegate. Document the contract of onApproveAll (must persist all indicator statuses) and reconcile UI from the server response.

**M49. Editable result inputs and approval checkboxes lack labels/ARIA; abnormal state conveyed by color only**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:276-297, 310-322, 352-364` · accessibility · agent:`mod:TestRequest`  
Impact: Clinicians using assistive tech cannot reliably tell which indicator a value/checkbox belongs to, and colorblind users miss the out-of-range cue — a patient-safety relevant signal in an LIS.  
Fix: Add aria-label per input/checkbox referencing rowData.name + group; supplement the red color with an icon or 'Bất thường' text/badge; ensure inputId on PrimeReact Checkbox with an associated <label>.

**M50. PHI rendered with no defensive handling; insurance info parsed by fragile string split**  
`frontend/modules/TestRequest/components/PatientInfoCard.tsx:24-39, 50-67` · security · agent:`mod:TestRequest`  
Impact: Misrender of protected health info: an insurance string not matching the ' - ' format, or a gender code of 2/3, displays wrong PHI to clinicians. Positional parsing is brittle to backend format changes. Insurance shape also disagrees across modules (TestReques…  
Fix: Have the backend return structured insurance fields (number/start/end) rather than parsing a joined string; map gender via an explicit lookup (1=Nam,2=Nữ,else Khác/—) consistent with test_result/page.tsx getGenderDisplay; guard for missing/empty PHI.

**M51. insurance_info type mismatch between module and API layer (string vs object)**  
`frontend/modules/TestRequest/types/types.ts:39-46` · api-alignment · agent:`mod:TestRequest`  
Impact: Whichever shape the backend actually returns, one consumer is wrong: either PatientInfoCard's split('- ') runs on an object (renders [object Object]) or TestRequestApi's typed object is never populated. Silent PHI display bug.  
Fix: Establish a single shared PatientInfo/insurance type, confirm the backend response shape, and align both the module and TestRequestApi to it.

**M52. Deprecated React onKeyPress used in SearchFilters**  
`frontend/modules/TestRequest/components/SearchFilters.tsx:41-45, 55` · compatibility · agent:`mod:TestRequest`  
Impact: Deprecated API; behavior is inconsistent for IME/composition input (relevant for Vietnamese text entry) and may be removed in future React versions.  
Fix: Switch to onKeyDown and check e.key === 'Enter' (guard against IME composition with e.nativeEvent.isComposing).

**M53. Pervasive 'any' typing erodes the value of the TypeScript types module**  
`frontend/modules/TestRequest/types/types.ts:99-105` · code-quality · agent:`mod:TestRequest`  
Impact: Defeats compile-time safety on the exact dropdown/option shapes that drive filtering and on the selected order used in clinical save flows; refactors won't be caught by tsc (the project's CI gate per repo memory).  
Fix: Define concrete option/priority/sample-type types and the selected-order type; remove `any`. Tighten FilterConfig to generics.

**M54. Refresh interceptor reuses the queued request's stale config and can loop; _retry not set for queued requests**  
`frontend/modules/admin/api/api.ts:53-64, 99` · code-quality · agent:`mod:TestRequest`  
Impact: Edge cases (token revoked mid-flight, clock skew) can cause duplicated refresh attempts or a redirect loop to /auth/login for in-flight clinical requests, dropping the user's work in the result-entry flow.  
Fix: Mark _retry on queued configs before retry, refresh the Authorization header from the new token on retry, and add a guard to redirect once. Consider a single source of truth for the in-memory token.

**M55. Connection license keys (key_value) rendered and copy-to-clipboard in client table**  
`frontend/modules/device-management/components/key/KeyTable.tsx:34-41, 137` · security · agent:`mod:device-management`  
Impact: Device activation keys (secrets) are fully rendered in the DOM and pushed to the system clipboard for every row. Anyone with screen/clipboard access can capture all keys; there is no masking or reveal-on-demand. KeyDetailDialog likewise prints created_by/works…  
Fix: Mask key_value by default (show last 4), reveal/copy only on explicit per-row action gated by GET_KEY permission, and avoid eagerly rendering all secrets in the table body.

**M56. Device form data and protocol persisted to localStorage and never cleared**  
`frontend/modules/device-management/components/device/TestDeviceForm.tsx:121-122` · security · agent:`mod:device-management`  
Impact: Device connection configuration (codes, supplier, workstation, protocol) is written to localStorage on every validate and left behind on shared lab terminals. ConfirmDeviceForm also writes localStorage.setItem('DeviceInfo', ...). These keys are never removed, …  
Fix: Remove the localStorage persistence (use React/route state), or clear these keys on submit/unmount.

**M57. Device list double-fetches on every mount**  
`frontend/modules/device-management/hooks/useDeviceManagement.ts:114-134` · performance · agent:`mod:device-management`  
Impact: Both the mount-only effect and the dependency effect call loadDevices on initial render, firing two identical GET /devices requests on every page open. Wasted backend load and a double loading flicker on the PrimeReact table.  
Fix: Remove the loadDevices call from the mount effect (keep only option fetching) and let the [lazyParams, appliedFilters] effect own loading, or guard with an isInitialMount ref.

**M58. Optimistic row updates use stale `devices` closure instead of functional setState**  
`frontend/modules/device-management/hooks/useDeviceManagement.ts:190, 220, 243, 273` · code-quality · agent:`mod:device-management`  
Impact: disconnect/connect/activate/delete handlers read `devices` from the closure. If two actions resolve close together (or after a reload changed `devices`), the second update operates on a stale array and can drop the first. connectDeviceItem and delete rely sole…  
Fix: Use functional updates: setDevices(prev => prev.map(...)) / setDevices(prev => prev.filter(...)).

**M59. Two parallel workstation data layers; service create/delete are broken dead code**  
`frontend/modules/device-management/services/WorkstationService.ts:35-55` · architecture · agent:`mod:device-management`  
Impact: WorkstationService.createWorkstation and deleteWorkstation both issue PUT (update) requests, so create cannot create and delete cannot delete. The correct POST/DELETE versions live in WorkstationApi.ts and are the ones actually used by hooks. The service is un…  
Fix: Delete WorkstationService.ts and standardize on WorkstationApi.ts; pick one pattern (functions vs class singletons) across the module.

**M60. Exposed connectDeviceItem / onConnect handler is dead and connect/activate semantics are conflated**  
`frontend/modules/device-management/components/device/DeviceManagement.tsx:61-68` · code-quality · agent:`mod:device-management`  
Impact: DeviceListTable's action column only wires onDisconnect and onActivate, so onConnect (and connectDeviceItem in the hook) is unreachable, and the lock-open button's permission (CONNECT_DEVICE) does not match the handler it invokes (ActivateDevice). Dead/contrad…  
Fix: Remove onConnect/connectDeviceItem or wire it to a real affordance, and align the button permission with the action actually called.

**M61. Icon-only action buttons have no accessible name (no aria-label/tooltip)**  
`frontend/modules/device-management/components/key/KeyTable.tsx:34-40, 76-82` · accessibility · agent:`mod:device-management`  
Impact: GenericButton (layout/components/GenericButton.tsx) forwards no aria-label, and these buttons pass neither tooltip nor label, so each renders a <button> with only an icon span and no accessible name. Screen-reader users cannot distinguish Copy/Edit/Delete/View…  
Fix: Add aria-label (or tooltip, which PrimeReact maps to aria) to every icon-only GenericButton, and link error <small>/required markers to inputs via aria-describedby/aria-invalid.

**M62. loadDevices leaves stale list on error and has inconsistent return contract**  
`frontend/modules/device-management/hooks/useDeviceManagement.ts:61-87` · code-quality · agent:`mod:device-management`  
Impact: On a fetch error the previous rows remain rendered while totalRecords may be out of sync, and the returned false is never consumed. The mixed return type and stale-list-on-error behavior produce confusing UI states after a failed reload.  
Fix: Standardize the return type and, on error, explicitly setDevices([]) / setTotalRecords(0) to match the success-else branch.

**M63. Cookie set via manual Set-Cookie string with conditional Secure and no max-age (session cookie); fragile and non-Secure in non-prod over shared origins**  
`frontend/app/api/auth/route.ts:21, 47` · security · agent:`mod:admin`  
Impact: Hand-rolled Set-Cookie omits Max-Age/Expires so the refresh token is a session cookie that the interceptor nonetheless treats as long-lived; refreshToken value is interpolated unencoded (a token containing ';' or ',' could break the header / allow attribute in…  
Fix: Use Next's cookies().set() with explicit { httpOnly, secure: true, sameSite: 'strict', path: '/', maxAge }. Always set Secure (rely on HTTPS in all non-local envs). Do not interpolate token into a raw header string.

**M64. 401 refresh interceptor excludes only /auth/login, so a 401 from the refresh endpoint itself can loop / and queued requests aren't re-guarded**  
`frontend/modules/admin/api/api.ts:53-62, 99` · security · agent:`mod:admin`  
Impact: Queued requests resolved via failedQueue call api(config) again but their config._retry was never set, so if the retried request 401s again it re-enters the refresh branch, potentially causing a second refresh storm. The exclusion list also doesn't include /au…  
Fix: Set config._retry = true before re-issuing queued requests, and explicitly exclude refresh/logout endpoints from the refresh branch by design rather than relying on using a separate axios instance.

**M65. Pervasive use of `any` and `Promise<any>` across services and interceptor config typing**  
`frontend/modules/admin/api/api.ts:5, 7, 39, 48-51` · code-quality · agent:`mod:admin`  
Impact: axios error/config are untyped (any), config._retry is an ad-hoc property, and every service method returns Promise<any> (UserService, RoleService, PermissionService, AuthService). This removes all compile-time safety on security-critical token and user/role m…  
Fix: Type the interceptor with AxiosError/InternalAxiosRequestConfig and a typed _retry augmentation; replace Promise<any> with concrete response DTOs; validate auth/user responses with zod schemas.

**M66. UserService.addRoleToUser/deleteRoleFromUser type `roles` as a single string, mismatching plural/array semantics**  
`frontend/modules/admin/service/UserService.tsx:51-59` · api-alignment · agent:`mod:admin`  
Impact: Parameter is named `roles` (plural) but typed string, sending { roles: '<singleId>' }. Callers passing an array would serialize incorrectly, and the contract is ambiguous vs createUser/updateUser which use string[]. This invites silent API mismatches when wiri…  
Fix: Decide the contract (string[] or single roleId), rename accordingly (roleId vs roleIds), and align the type with the backend route expectation.

**M67. updateUser performs a read-modify-write GET before every PUT, doubling round-trips and risking lost updates**  
`frontend/modules/admin/service/UserService.tsx:66-106` · performance · agent:`mod:admin`  
Impact: Each edit issues an extra GET to reconstruct detail_user, adding latency and a read-modify-write race: concurrent edits can clobber fields, and the merge logic (currentUser.roles.map(r => r._id)) assumes a shape that may differ from server. The page (users/pag…  
Fix: Use a PATCH with only changed fields server-side, or pass the already-loaded user from the page instead of refetching; remove the client-side merge.

**M68. Services exported inconsistently: AuthService is a singleton instance, but UserService/RoleService/PermissionService export the class and are re-instantiated per render**  
`frontend/modules/admin/service/UserService.tsx:123` · architecture · agent:`mod:admin`  
Impact: Inconsistent module contract. Consumers like users/page.tsx do `const userService = new UserService()` on every render (line 70-71), creating throwaway instances each render. Harmless for these stateless classes but wasteful and confusing, and the mixed patter…  
Fix: Pick one pattern. Since these classes are stateless, export singleton instances (like AuthService) or convert to plain function modules; avoid `new` in component bodies.

**M69. Loaders exclude search/status from effect deps, so filter changes do not refetch**  
`frontend/modules/master-data/hooks/useTestCatalogue.ts:20-62` · performance · agent:`mod:master-data`  
Impact: Changing searchValue or selectedStatus does not refetch (not in effect deps). The consumer must mutate lazyParams to trigger reload; otherwise filters silently do nothing. The loader is also recreated every render (no useCallback), a stale-closure risk.  
Fix: Wrap loaders in useCallback with explicit deps (lazyParams, searchValue, selectedStatus) and include them in the effect, or fold filter values into lazyParams so the single effect dep is correct.

**M70. Access token read from localStorage and manually attached on every request**  
`frontend/modules/master-data/hooks/useTestCatalogue.ts:38-44, 67-72, 96-104, 129-137` · security · agent:`mod:master-data`  
Impact: The shared axios instance (modules/admin/api/api.ts:31-36) already injects the Bearer token in a request interceptor, so these are redundant. Holding the token in localStorage makes it readable by any XSS-injected script in this PHI-handling app, and re-readin…  
Fix: Delete the manual Authorization headers (rely on the interceptor) and move the access token out of localStorage to in-memory state or httpOnly cookie. Centralize token access so storage strategy can change in one place.

**M71. TestCatalogueTable wires lazy mode but omits onSort/onPage/totalRecords, breaking lazy interaction**  
`frontend/modules/master-data/components/test-catalogue/TestCatalogueTable.tsx:46-62` · code-quality · agent:`mod:master-data`  
Impact: In PrimeReact lazy mode the parent must handle sort/page events; here a sortable header click does nothing (no onSort) and pagination is disabled. The component is internally inconsistent and, per its own comment, unused.  
Fix: Either drop the lazy prop and sort client-side, or wire onSort/onPage/first/rows/totalRecords to the hook (which already exposes them). Remove the component if confirmed dead.

**M72. Unsafe property access on optional normal_values_parsed can throw at runtime**  
`frontend/modules/master-data/components/test-indicators/EditTestIndexForm.tsx:82, 88, 101, 107, 120, 126` · code-quality · agent:`mod:master-data`  
Impact: If normal_values_parsed exists but lacks a man/woman/baby key, reading .lower throws 'Cannot read properties of undefined', crashing the edit form render. The type marks normal_values_parsed optional, so partial objects are plausible.  
Fix: Use full optional chaining with a fallback: normal_values_parsed?.man?.lower ?? ''. Better, normalize parsed values to always contain man/woman/baby before render.

**M73. Hand-rolled validation instead of zod; no max-length/format constraints, fields under-validated**  
`frontend/modules/master-data/hooks/useTestCatalogueForm.ts:31-38` · code-quality · agent:`mod:master-data`  
Impact: zod is a stated dependency but unused here. Validation is inconsistent (some .trim, some not), no length/charset limits, and the FormErrors-as-Partial<FormData> typing puts string errors in slots meant for booleans (status). Whitespace-only test_index_code pas…  
Fix: Define zod schemas per entity, derive FormErrors via z.infer/safeParse, trim consistently, and add max lengths.

**M74. Access token persisted in localStorage and attached by users-module service calls (XSS-exfiltratable)**  
`frontend/modules/admin/api/api.ts:31-35, 85, 102` · security · agent:`mod:users`  
Impact: Every UserService request (getUsers/createUser/updateUser/changeUserStatus) authenticates with a bearer token kept in localStorage. The users module renders server-controlled strings (username, detail_user.name, role.name) into the DOM; any stored-XSS there yi…  
Fix: Prefer an httpOnly cookie + same-origin BFF proxy for access tokens too, or at minimum keep the access token in memory only. Combine with strict output encoding/CSP.

**M75. Sensitive request/response payloads (including plaintext password) logged to console in production**  
`frontend/modules/admin/service/UserService.tsx:35, 39, 89, 94` · code-quality · agent:`mod:users`  
Impact: createUser logs the full request body — which includes the new user's plaintext password — and the server response to the browser console. On a shared/clinic workstation this leaks credentials and user PHI (name, dob, address) into devtools and any console-cap…  
Fix: Remove all console.log of request/response bodies, or gate behind a dev-only flag that strips password and PII. Never log credentials.

**M76. Duplicate UserTable: modules/users/components/UserTable.tsx is dead; page renders the admin one**  
`frontend/modules/users/components/UserTable.tsx:1-173` · code-quality · agent:`mod:users`  
Impact: Two divergent UserTable implementations exist with different columns, status labels ('Active/Deactivate' vs 'Hoạt động/Không hoạt động'), and props. The users-module copy is unused dead code; future edits risk being made to the wrong file. The task brief assum…  
Fix: Delete modules/users/components/UserTable.tsx (and the unused forwardRef pattern) or consolidate the two into one shared, tested component.

**M77. Refetch after save/status-change uses unset globalFilter instead of active searchValue, dropping the search filter**  
`frontend/app/(main)/users/page.tsx:52, 196, 253` · code-quality · agent:`mod:users`  
Impact: saveUser and changeUserStatus refetch with globalFilter, which is always null (setGlobalFilter is never invoked), while the real search term lives in searchValue. After creating/editing a user or changing status, an active search filter is silently cleared, so…  
Fix: Replace globalFilter with searchValue in the saveUser and changeUserStatus refetch calls, and delete the unused globalFilter/setGlobalFilter state.

**M78. Read-then-write update pattern in UserService causes lost updates and extra round-trip**  
`frontend/modules/admin/service/UserService.tsx:66-106` · architecture · agent:`mod:users`  
Impact: updateUser GETs the current user then PUTs a merged object built on the client. This is a classic read-modify-write race: concurrent edits (another admin, or stale client data) silently overwrite each other (last-write-wins on the whole detail_user blob). It a…  
Fix: Send only the changed fields and let the backend do a partial update (PATCH) atomically; drop the client-side GET+merge. If optimistic concurrency matters, use a version/updatedAt check.

**M79. Filter useEffect omits search/role/status from deps, so server query and UI controls desync**  
`frontend/app/(main)/users/page.tsx:86-90` · performance · agent:`mod:users`  
Impact: The effect reads searchValue, selectedRole, selectedStatus but lists only [page, rows, sortField, sortOrder] as deps. Changing role/status filters does not refetch until a manual handleSearch or a page/sort change, and then it suddenly applies stale filter val…  
Fix: Drive all server-side filters through one effect with a complete, debounced dependency list, or make every filter setter trigger an explicit fetch. Reset page to 1 when filters change.


### 🟢 THẤP (59)

**L1. Service classes instantiated with `new` inside component render bodies**  
`frontend/app/(main)/users/page.tsx:70-71` · performance · agent:`spec:performance`  
Impact: A new service instance is constructed on every render. Minor allocation churn, and any per-instance state/memoization inside the service is discarded each render. Also makes the dependency non-referentially-stable for hooks.  
Fix: Instantiate services once at module scope or via useMemo/useRef, or expose them as singletons. They are stateless wrappers around `api`, so a module-level singleton is simplest.

**L2. Heavy data transforms recomputed inside render/handlers without memoization across report pages**  
`frontend/app/(main)/report/testing_service_statistics/page.tsx:249-332` · performance · agent:`spec:performance`  
Impact: getDateSettings runs on every render and chart datasets are rebuilt imperatively into state. Bounded by dataset size, but the pattern (state-mirrored derived data + per-render helpers) adds avoidable work and extra renders when it could be derived via useMemo.  
Fix: Derive chart data/options and date settings with useMemo keyed on inputs instead of mirroring into useState and recomputing in handlers; move the static color palette to module scope.

**L3. date-fns imported by name across many files without confirming ESM tree-shaking; mixed icon sets (react-icons + primeicons)**  
`frontend/modules/users/components/UserTable.tsx:5` · code-quality · agent:`spec:performance`  
Impact: react-icons is pulled in for just two glyphs (FaPencilAlt, FaUserLock, MdQueue) while primeicons (a full icon font) is already global — two icon delivery mechanisms. react-icons subpath imports (react-icons/fa) are reasonably tree-shaken, but maintaining two i…  
Fix: Drop react-icons and lucide-react; replace the 3 icons with primeicons equivalents to keep a single icon system. Remove lucide-react from dependencies (unused).

**L4. Folder/route naming inconsistency: snake_case vs kebab-case vs PascalCase, plus 'test-catagolue' typo**  
`frontend/app/(main)/:test_list, test_result, sample_type, device_managements, test_service_management vs role-permissions, user-info, system-config, test-indicators` · code-quality · agent:`spec:architecture`  
Impact: Route segments mix snake_case (test_list, test_result, sample_type, device_managements, test_service_management) and kebab-case (role-permissions, user-info, system-config). 'device_managements' is also grammatically pluralized oddly. Module folders are kebab-…  
Fix: Standardize on kebab-case for route segments and module folders; rename TestRequest -> test-request and fix the test-catagolue -> test-catalogue typo (with redirects if URLs are public).

**L5. Pervasive 'any' usage (363 occurrences) defeats TypeScript strict mode**  
`frontend/modules/test-indicators/services/testIndexService.ts:31, 53, 74, 96 (testIndexData: any, params: any, Promise<any>)` · code-quality · agent:`spec:architecture`  
Impact: 363 ': any' annotations across modules/app/layout, including entire service signatures (testIndexService methods take/return any), HOC props, and form data. tsconfig has strict:true but any opts out of it, so the service/API contracts are untyped end-to-end - …  
Fix: Type service inputs/outputs with the existing Base.ApiResponse<T> generics (already used in DeviceService). Add a lint rule against explicit any in service/type files.

**L6. Production console.log noise including token-adjacent and request/response dumps**  
`frontend/modules/admin/service/UserService.tsx:35, 39, 89, 94` · code-quality · agent:`spec:architecture`  
Impact: 32 files contain console.log. UserService logs full request/response payloads (JSON.stringify(userData) including roles, JSON.stringify(response.data)), api.ts logs 'Refreshing token...', layoutcontext logs config flow. In production this leaks PII/structure t…  
Fix: Route logging through the existing logger module with level gating (env.debug), and strip payload dumps. Remove stray console.log.

**L7. next.config.ts mixes ESM import with CommonJS module.exports and imports a server-validating .ts at config load**  
`frontend/next.config.ts:1, 9, 34` · compatibility · agent:`spec:architecture`  
Impact: next.config.ts uses `import { env } from './config/env.config'` (ESM) but exports via `module.exports = nextConfig` (CJS), and the const nextConfig is never exported via `export default`. It also imports config/env.config which runs validateServerEnv() and thr…  
Fix: Use a single module system: `export default nextConfig` in the .ts config. Avoid importing env validation that can throw at config-load; read process.env directly here.

**L8. Wildly uneven module maturity: device-management has 11 layers while users/TestRequest have only components**  
`frontend/modules/device-management:interfaces, services, api, constants, hooks, types, validation, enums, utils, components, docs` · architecture · agent:`spec:architecture`  
Impact: device-management contains 11 sub-folders (including both interfaces/ and types/, both api/ and services/, plus enums/, validation/, docs/), whereas users/ has only components/ and TestRequest/ has only components/ + types/. This signals no shared architectura…  
Fix: Define a minimum module contract and a maximum (avoid both interfaces/ and types/). Bring users/TestRequest up to the baseline and trim device-management's redundant folders (merge interfaces into types).

**L9. Inconsistent barrel-export (index.ts) coverage across modules**  
`frontend/modules/:index.ts present in: logger, test-catagolue, test-indicators, printer, sample-type, device-management, reports; absent in: admin, master-data, config, users, TestRequest, base` · architecture · agent:`spec:architecture`  
Impact: Only 7 of 13 modules expose a public surface via index.ts; the rest are imported via deep paths (e.g. '@/modules/admin/api/api', '@/modules/master-data/types/base-types'). Deep imports couple consumers to internal file layout and make refactors brittle. Mixed …  
Fix: Give every module a single index.ts public API and import only through it; enforce with an import-path lint rule.

**L10. LayoutProvider blocks entire app render until hydration flag flips, and fires a public-config API call on every mount**  
`frontend/layout/context/layoutcontext.tsx:78-121` · performance · agent:`spec:architecture`  
Impact: LayoutProvider returns <FullPageLoader/> until isHydrated (line 119), gating the whole tree behind a client effect even though only font-scale depends on it. It also runs loadSystemConfig on every mount (getPublicSystemConfig) in addition to a separate hydrati…  
Fix: Render children immediately with default config and apply font scale progressively; dedupe the two config-loading effects; cache the public config.

**L11. Client-side localStorage persistence of permission edits creates desync risk**  
`frontend/app/(main)/role-permissions/page.tsx:66-95` · code-quality · agent:`spec:code-quality`  
Impact: Role permission edits are mirrored into localStorage('modifiedPermissions') and merged back over server data on load. This makes the UI show stale/locally-edited permissions that diverge from the backend across devices/sessions and can mislead admins about eff…  
Fix: Treat the server as the source of truth; drop localStorage merging for permissions or scope it explicitly to an unsaved-draft indicator that is cleared on save.

**L12. Untyped validate/onSubmit/meta callbacks across forms (`data: any`, `meta: any`, `error: any`)**  
`frontend/app/(full-page)/auth/login/page.tsx:31-66` · code-quality · agent:`spec:code-quality`  
Impact: react-final-form provides generics for form values; using `any` for data/meta/errors loses field-name safety and lets typos through. `error.response?.data.message` will throw at runtime if data is undefined (only `.message` access after optional chain stops at…  
Fix: Type form values (e.g. `Form<LoginValues>`), use FieldMetaState, and narrow errors with axios.isAxiosError before reading response.data.

**L13. Theme CSS imported per-component instead of once globally**  
`frontend/layout/components/TestListComponents/TestIndexDatatable.tsx:10-12` · performance · agent:`spec:code-quality`  
Impact: Importing the full PrimeReact theme + base CSS inside a leaf component (rather than once in the root layout) duplicates style imports across the bundle graph and risks hardcoding a theme that conflicts with the app's runtime theming/AppConfig. It couples a reu…  
Fix: Import theme/base CSS once in the root layout (or via the layout theme switcher) and remove per-component theme imports.

**L14. Inconsistent service instantiation: singleton instance vs `new` per render**  
`frontend/app/(main)/role-permissions/page.tsx:29-30` · architecture · agent:`spec:code-quality`  
Impact: AuthService is a shared singleton instance, while RoleService/PermissionService are re-instantiated on every render of RolePermissionTable. The new instances are cheap but the inconsistency is confusing and the per-render `new` defeats any future per-instance …  
Fix: Pick one convention (module singletons or instances created in useMemo/useRef) and apply it uniformly.

**L15. Dead code: optimizeForPrinter computes unused `settings`; commented-out blocks left in source**  
`frontend/modules/printer/components/HighResBarcodeGenerator.tsx:31-34` · code-quality · agent:`spec:code-quality`  
Impact: `settings` is assigned and never used (the function only sets a status string). Combined with commented-out logout logic (authApi.tsx:41-51), commented console lines (api.ts:83, next.config.ts:5-6), and ~3 TODO/FIXME markers, this is accumulating dead code tha…  
Fix: Remove unused locals and commented-out blocks; enable no-unused-vars in lint to catch these automatically.

**L16. ESLint config is minimal — only Next presets, no project rules; lint toolchain known-broken**  
`frontend/eslint.config.mjs:5-14` · code-quality · agent:`spec:code-quality`  
Impact: Lint is just next/core-web-vitals + next/typescript with no added rules (no no-explicit-any, no-console, no-unused-vars enforcement, no exhaustive-deps as error). Given memory note that the backend lint toolchain is broken and CI relies on tsc+jest, lint provi…  
Fix: Add @typescript-eslint/no-explicit-any (warn->error), no-console (allow warn/error or none), react-hooks/exhaustive-deps:error, and no-unused-vars. Verify the lint command runs in CI.

**L17. Client env fallback silently hardcodes localhost API base URL on validation failure**  
`frontend/config/env.config.ts:39-48` · security · agent:`spec:code-quality`  
Impact: If NEXT_PUBLIC_API_BASE_URL is missing/invalid at runtime, the client silently falls back to http://localhost:8081/api and nodeEnv 'development'. In a deployed app this masks a misconfiguration (requests go nowhere) and forces non-Secure/dev behaviour rather t…  
Fix: Fail loudly on the client too (render a config-error boundary) instead of substituting localhost; at minimum surface a visible error rather than a silent default.

**L18. Logout does not revoke or clear tokens on the success path (effectively a no-op)**  
`frontend/app/api/authApi.tsx:35-60` · security · agent:`spec:security`  
Impact: On a successful backend logout, the client never clears localStorage (accessToken, user, permissions) nor the refresh cookie nor redirects — the session effectively persists in the browser. Tokens (incl. the access token usable until expiry) remain in localSto…  
Fix: Restore the client cleanup on the success path: clear localStorage/sessionStorage, call DELETE /api/auth to clear the refresh cookie, and redirect to /auth/login. Ensure logout always invalidates the refresh token server-side too.

**L19. Winston Http transport host misconfigured with a full URL (and ssl flag misused)**  
`frontend/modules/logger/index.ts:52-59` · code-quality · agent:`spec:security`  
Impact: winston Http transport expects `host` to be a bare hostname, but env.apiBaseUrl is a full URL including scheme and path (e.g. http://192.168.88.13:8080/api). The transport will not connect correctly, so production logs (which may include the metadata passed to…  
Fix: Pass a bare host and numeric port to the Http transport, set path correctly, and use ssl only for https targets. Ensure the logger module is server-only (do not import it into client components), and scrub PHI/PII before remote logging.

**L20. Static innerHTML used to build an export menu (defensible now, fragile pattern)**  
`frontend/layout/components/reportComponent/ChatHeader.tsx:37-59` · security · agent:`spec:security`  
Impact: The injected HTML is fully static (no user/PHI data interpolated), so there is no XSS today. However, building DOM via innerHTML on document.body and manual event wiring is an XSS-prone pattern that will become exploitable the moment any dynamic value (e.g. re…  
Fix: Replace the manual innerHTML menu with the existing PrimeReact Menu/OverlayPanel component (already a dependency). If hand-rolled DOM is kept, never interpolate dynamic data into innerHTML; use textContent / createElement.

**L21. useSearchParams used without a co-located Suspense boundary in a page**  
`frontend/app/(main)/device_managements/index_config_management/page.tsx:21-23` · compatibility · agent:`spec:compat-next16`  
Impact: Next 15/16 requires useSearchParams to be wrapped in a Suspense boundary or the route bails out of static rendering (and `next build` warns/errors when prerendering). Here it is partially mitigated because the parent (main)/layout.tsx wraps children in <Suspen…  
Fix: Wrap the part of the component that reads useSearchParams in its own <Suspense fallback={...}> within the page, or split the search-param logic into a child component rendered under a local Suspense boundary.

**L22. Client hook/styled-jsx component file missing explicit 'use client' directive (relies on transitive boundary)**  
`frontend/layout/components/RowHighlightEffects.tsx:1, 88` · code-quality · agent:`spec:compat-next16`  
Impact: The module only works because every importer is itself a client component and the app root is 'use client'. If any of its importers (e.g. modules/.../*Table.tsx) were ever rendered from a Server Component, Next 16 would error ('useState only works in a Client …  
Fix: Add `'use client';` as the first line of RowHighlightEffects.tsx (and any other hook/styled-jsx modules such as AppMenu.tsx and the contexts), so the client boundary is explicit and the file is safe to import from server components.

**L23. UserProvider context module lacks 'use client' despite using hooks and localStorage**  
`frontend/layout/context/usercontext.tsx:1-2, 30-44` · code-quality · agent:`spec:compat-next16`  
Impact: Same transitive-client reliance as above: it currently works only because the root layout is 'use client'. Inconsistent with the sibling context that does declare the directive, and would break if imported into a Server Component during RSC migration.  
Fix: Add `'use client';` to the top of usercontext.tsx for consistency and forward-compatibility.

**L24. No error boundaries (error.tsx / global-error.tsx) anywhere in the App Router**  
`frontend/app:n/a (absent)` · architecture · agent:`spec:compat-next16`  
Impact: Next 16 App Router uses error.tsx/global-error.tsx for runtime error recovery. Without them, any uncaught render error in a route segment falls through to the default full-page crash with no recovery UI, and with the all-client tree there is no server fallback…  
Fix: Add app/global-error.tsx and per-segment error.tsx (at least under app/(main)) plus optional loading.tsx for the Suspense fallbacks.

**L25. Auth BFF GET endpoint reflects the httpOnly refresh token back to the client in a JSON body** ✅ *Đã kiểm chứng*  
`frontend/app/api/auth/route.ts:28-37` · security · agent:`spec:compat-next16`  
Impact: Storing the refresh token httpOnly is correct, but the GET route hands it straight back to JS, which neutralizes the httpOnly protection — any XSS can read it via fetch('/api/auth'). The async cookies() usage itself is correct for Next 15/16 (properly awaited)…  
Fix: Do the refresh server-side: have the BFF read the cookie and call the backend /auth/refresh-token itself, returning only a new access token; never echo the refresh token to the browser.

**L26. 401 interceptor does not handle a 403 on normal (non-refresh) requests**  
`frontend/modules/admin/api/api.ts:53, 116` · api-alignment · agent:`spec:api-alignment`  
Impact: H2's 403 (reuse/revoked) is correctly handled because the refresh axios.post throws and the catch on lines 100-111 logs out cleanly. However, the interceptor only special-cases status===401. If any business endpoint ever returns 403 (the backend now uses Forbi…  
Fix: No change strictly required for the stated H2 contract (already compatible). Optionally, confirm 403 from business endpoints is surfaced as a toast at call sites; do NOT add 403 to the refresh trigger or you risk refresh loops on legitimate permission denials.

**L27. Refresh interceptor logs token activity to console in all environments**  
`frontend/modules/admin/api/api.ts:68` · code-quality · agent:`spec:api-alignment`  
Impact: Noisy console logging around the auth/refresh path. Not a token leak (the commented-out line 83 that logged the actual token is disabled), but it clutters production logs and signals auth timing. Compatibility with the new flow is unaffected.  
Fix: Gate behind env.debug or remove. No contract impact.

**L28. authApi.logout reads response.data on a 205 No-Content logout response**  
`frontend/app/api/authApi.tsx:38-41` · code-quality · agent:`spec:api-alignment`  
Impact: Backend logout (auth.controller.ts:62) responds 205 with an empty body, so result is undefined. The code that referenced result.message is already commented out, so this is currently harmless, but the dead read is misleading and would NPE if re-enabled. Logout…  
Fix: Drop the response.data read; rely on the 205 status. Optionally redirect on success too. No backend change needed.

**L29. Large result table re-renders fully on every keystroke and per-row inline styles/templates recreated each render**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:97-103, 262-325, 370-475` · performance · agent:`mod:TestRequest`  
Impact: On panels with many indicators, typing a value re-renders all rows, causing input lag. Minor at typical CBC sizes but degrades for large multi-group panels.  
Fix: Debounce/locally control the edited cell, memoize columns with useMemo and templates with useCallback, and give the DataTable a stable dataKey so React reconciles rows efficiently.

**L30. Save and approve-all swallow errors silently (empty catch blocks)**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:252-260, 244-249` · code-quality · agent:`mod:TestRequest`  
Impact: If saving results or approving all fails, the clinician gets no feedback that persistence failed; they may believe data was saved. Patient-safety relevant in a result-entry workflow.  
Fix: Surface errors via the existing Toast ref on both paths (the component already uses toast for per-indicator ops); log to console for diagnostics.

**L31. Hardcoded Vietnamese UI strings and magic status numbers, no i18n**  
`frontend/modules/TestRequest/components/TestResultsTable.tsx:139-141, 206-209, 480-509` · code-quality · agent:`mod:TestRequest`  
Impact: No localization path; status semantics duplicated as magic numbers across files (enums exist in frontend/enums/test-request*.enum.ts but aren't used here), risking drift if backend status codes change.  
Fix: Centralize status meanings in the existing enums and reference them; extract user-facing strings to an i18n catalog.

**L32. console.log of token-refresh lifecycle left in production client**  
`frontend/modules/admin/api/api.ts:68` · code-quality · agent:`mod:TestRequest`  
Impact: Noise in production logs; the nearby commented line shows access tokens were once logged — a pattern that risks leaking secrets to the browser console in a PHI app.  
Fix: Remove lifecycle console.logs; never log tokens. Route diagnostics through a gated logger.

**L33. Leftover debug console.log statements in production paths**  
`frontend/modules/device-management/hooks/useDeviceForm.ts:209` · code-quality · agent:`mod:device-management`  
Impact: Debug logging ships to production. WorkstationApi.ts (lines 16, 31, 53) and api.ts ('Refreshing token...') also console.log request payloads/results, leaking workstation data and auth-flow timing into the browser console.  
Fix: Remove debug console.log calls or gate them behind env.debug.

**L34. Search debounce timeout never cleared on unmount**  
`frontend/modules/device-management/hooks/useDeviceIndexConfig.ts:150-156` · performance · agent:`mod:device-management`  
Impact: Navigating away within the 400ms window fires setLazyParams on an unmounted component (React warning / wasted update); no cleanup effect clears searchDebounceRef on unmount.  
Fix: Add useEffect(() => () => { if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current); }, []).

**L35. Pervasive `any` typing and `any`-typed component props defeat type safety**  
`frontend/modules/device-management/components/key/KeyAddDialog.tsx:6-14` · code-quality · agent:`mod:device-management`  
Impact: Dialog props, row templates, lazyParams events, validation maps and newTestIndex are typed any throughout the module, removing compile-time guarantees (the KeyTable status-indexing bug would not be caught) and making refactors risky in code handling device con…  
Fix: Type the dialog prop interfaces and DataTable row/event handlers using the existing KeyData/DeviceData/LazyParams types.

**L36. Device validation logic duplicated and inconsistent across pipeline/edit/test flows**  
`frontend/modules/device-management/validation/device.validation.ts:34-126` · code-quality · agent:`mod:device-management`  
Impact: Three validation definitions exist for the same device entity and disagree on required fields and technical_link handling, so add-pipeline, edit, and test-device flows can accept/reject different inputs for the same device.  
Fix: Consolidate to a single zod schema (discriminated union on protocol for technical_link) and derive all flows from it; remove the imperative branch validator.

**L37. Dropdown data fetched as up to 1000 rows unconditionally**  
`frontend/modules/device-management/hooks/useDeviceManagement.ts:89-92` · performance · agent:`mod:device-management`  
Impact: Each device-list and index-config mount pulls 1000 records to populate a non-virtualized PrimeReact Dropdown (with a !TODO noting that filtering causes errors). On large labs this is a heavy payload that slows initial render.  
Fix: Use a server-side searchable/lazy dropdown (filter param) instead of fetching 1000 rows; resolve the noted filtering TODO.

**L38. Auto-connect-on-activate check in handleUpdateDevice is effectively never true**  
`frontend/modules/device-management/hooks/useDeviceForm.ts:238-254` · code-quality · agent:`mod:device-management`  
Impact: prevStatus and deviceData.status are read from the same state object; since handleInputChange replaces deviceData on edits, prevStatus === deviceData.status at submit, so shouldConnectDevice (prev!==1 && current===1) never fires and the intended auto-connect a…  
Fix: Track the server's previous status separately (from the last fetched deviceData), or drive connect via an explicit user action.

**L39. Prompt-stated qz-tray printer integration is absent from this module**  
`frontend/modules/device-management/:n/a` · architecture · agent:`mod:device-management`  
Impact: There is no qz-tray, jsbarcode, or local-printer code here, so no printer security surface exists in device-management. Noting to correct scope expectations and avoid assuming a printer trust boundary that isn't present.  
Fix: Update module scope/docs; if printer integration is planned it is not yet implemented here.

**L40. Leftover debug console.log 'Refreshing token...' in production refresh path**  
`frontend/modules/admin/api/api.ts:68` · code-quality · agent:`mod:admin`  
Impact: Noisy unconditional log on every token refresh in production; minor information leak about auth timing and clutters logs. Not gated by env.debug.  
Fix: Remove or gate behind env.debug.

**L41. AuthService.login/logout typed Promise<any>; login returns response.data but logout returns the full response, inconsistent**  
`frontend/modules/admin/service/AuthService.tsx:10-30` · code-quality · agent:`mod:admin`  
Impact: login returns data while logout returns the raw axios response; consumers (authApi.logout does `await response.data`) must know which. Untyped returns hide this asymmetry and the emoji-prefixed console.error logs run in production.  
Fix: Return consistent shapes (both response.data) with concrete types; remove/gate the console.error logging.

**L42. UserTable action buttons (lock/unlock/edit) have no accessible label; icon-only with no aria-label or tooltip**  
`frontend/modules/admin/components/UserTable.tsx:98-123` · accessibility · agent:`mod:admin`  
Impact: Screen-reader users hear unlabeled buttons for edit/lock/unlock account actions. In an admin tool that gates account access, unlabeled destructive controls are an a11y and usability defect.  
Fix: Add aria-label / tooltip (e.g. 'Chỉnh sửa', 'Khóa người dùng', 'Mở khóa người dùng') to each GenericButton.

**L43. UserTable defines unused statusBodyTemplate duplicating the inline status column body**  
`frontend/modules/admin/components/UserTable.tsx:43-49, 88-97` · code-quality · agent:`mod:admin`  
Impact: Dead code: statusBodyTemplate is declared but the status Column uses a separate inline body, so the two can drift (they already differ subtly). Minor maintenance hazard.  
Fix: Delete statusBodyTemplate or use it as the column body to remove duplication.

**L44. UserTable is unmemoized and receives new inline callbacks/objects each parent render**  
`frontend/modules/admin/components/UserTable.tsx:26-42` · performance · agent:`mod:admin`  
Impact: The parent (users/page.tsx) re-renders on many state changes (filters, dialogs, preview, etc.) and passes a freshly-constructed `header` node and inline column body functions, forcing the PrimeReact DataTable to re-render fully each time even when row data is …  
Fix: Wrap UserTable in React.memo and memoize column body templates and the header node in the parent (useMemo/useCallback).

**L45. BlockViewer clipboard copy lacks error handling and is a generic UI block shipped inside the security-focused admin module**  
`frontend/modules/admin/components/BlockViewer.tsx:19-22` · code-quality · agent:`mod:admin`  
Impact: navigator.clipboard can reject (insecure context / permission denied) producing an unhandled promise rejection; also BlockViewer is a demo/code-preview component that doesn't belong in the admin (auth/users/roles) module, blurring the module boundary.  
Fix: Wrap clipboard write in try/catch with user feedback; move BlockViewer to a shared/ui module.

**L46. Login request flagged by URL substring (!url.includes('/auth/login')) — brittle auth-bypass guard**  
`frontend/modules/admin/api/api.ts:33, 53` · security · agent:`mod:admin`  
Impact: Using substring matching on the URL to decide whether to attach Authorization / retry on 401 is fragile: any endpoint whose path happens to contain '/auth/login' would be mishandled, and the refresh-token/logout endpoints are not in the guard list (they only a…  
Fix: Drive this from an explicit allowlist of auth endpoints or a per-request config flag (e.g. { skipAuth: true }) instead of substring checks.

**L47. Duplicated loader/CRUD/toast boilerplate across three nearly identical hooks**  
`frontend/modules/master-data/hooks/useSampleTypes.ts:18-77` · code-quality · agent:`mod:master-data`  
Impact: Fixes must be applied in 3 places; the dead-code split above shows this already drifting. Redundant setLoading(false) calls signal copy-paste churn.  
Fix: Extract a generic useLazyResource<T>(endpoint) hook handling params/fetch/loading/toast/onPage/onSort; remove the duplicate setLoading(false) in the success path.

**L48. Status filter uses string 'true'/'false' instead of booleans, forcing brittle coercion**  
`frontend/modules/master-data/hooks/useTestCatalogue.ts:34-36` · code-quality · agent:`mod:master-data`  
Impact: A boolean domain value is modeled as strings requiring === 'true' coercion; a real boolean or typo silently becomes false. selectedStatus: any removes type safety on the filter.  
Fix: Model STATUS_OPTIONS values as booleans and type selectedStatus as boolean|null; drop the string coercion.

**L49. Column body templates and footers recreated on every render with no memoization**  
`frontend/modules/master-data/components/test-catalogue/TestCatalogueTable.tsx:26-44` · performance · agent:`mod:master-data`  
Impact: README's 'Performance Optimization' section claims useCallback/memo usage; none is actually applied. Minor for small non-paginated tables but contradicts stated principles.  
Fix: Memoize body templates with useCallback and wrap reusable presentational components in React.memo. Low priority pending the dead-code decision.

**L50. Pervasive `any` typing on handlers, params, and filter state defeats TypeScript**  
`frontend/modules/master-data/hooks/useTestIndices.ts:118-124` · code-quality · agent:`mod:master-data`  
Impact: Sort events, request params, and filter values lose type checking, so a wrong field name or param shape compiles and fails only at runtime/API. Contradicts the README 'Type Safety' principle.  
Fix: Type sort events as DataTableSortEvent, params via the existing PaginationParams interface, and selectedStatus as boolean|null.

**L51. Dead/unused props and orphaned external-toast plumbing in useTestIndexForm**  
`frontend/modules/master-data/hooks/useTestIndexForm.ts:10-47` · code-quality · agent:`mod:master-data`  
Impact: Toast messages may never display because no Toast is mounted; the external-toast indirection adds complexity for no live benefit. Unused props mislead about the component contract.  
Fix: If kept, ensure a <Toast ref={toast}/> is rendered and drop the unused resetForm prop; otherwise removing the dead module resolves it.

**L52. Icon-only action buttons lack accessible names**  
`frontend/modules/master-data/components/test-catalogue/TestCatalogueTable.tsx:30-43` · accessibility · agent:`mod:master-data`  
Impact: Screen-reader users hear no label for edit/delete/lock actions; the toggle's lock vs unlock meaning is conveyed only by icon. Hardcoded black ignores theme/contrast.  
Fix: Add aria-label and/or tooltip ('Chỉnh sửa', 'Xóa', 'Khóa/Mở khóa') to each action button; replace inline color with a theme class.

**L53. Deprecated onKeyPress used for search-on-Enter (IME hazard)**  
`frontend/modules/master-data/components/shared/TableHeader.tsx:48-66` · compatibility · agent:`mod:master-data`  
Impact: onKeyPress is deprecated in React/DOM and slated for removal; it does not handle IME composition well. For Vietnamese IME input, Enter during composition can prematurely trigger search.  
Fix: Switch to onKeyDown and guard against composition via e.nativeEvent.isComposing before triggering search.

**L54. console.log/console.error left in production paths (incl. token-refresh log)**  
`frontend/modules/master-data/hooks/useTestCatalogue.ts:48, 81, 114, 147` · security · agent:`mod:master-data`  
Impact: Noisy production console on shared clinical workstations; error/response objects (which may contain server messages or request URLs with identifiers) are dumped to console.  
Fix: Route through an env-gated logger (dev only) and avoid logging full error/response objects in PHI-adjacent contexts.

**L55. Large PrimeReact table body templates and row mapping recreated every render; no memoization**  
`frontend/modules/admin/components/UserTable.tsx:78-123` · performance · agent:`mod:users`  
Impact: Every render of the parent (and there are many state slices in page.tsx) re-creates all inline column body functions; with rows up to 100 and per-row role arrays this re-runs GenericButton's permission check and React reconciliation across the whole grid. User…  
Fix: Memoize the column body callbacks (useCallback) and consider memoizing the row action cell; or split filter state so typing in the search box does not re-render the table.

**L56. Gender rendered as raw numeric enum value in detail view**  
`frontend/modules/users/components/UserDetailDialog.tsx:60` · code-quality · agent:`mod:users`  
Impact: gender is a number (1/2/3); this renders '1'/'2'/'3' (or '3' for OTHER) instead of 'Nam'/'Nữ'/'Khác'. Also `|| Gender.OTHER` treats MALE (1) as truthy but would mis-default a 0/undefined to 3. Confusing for clinical staff reading the profile. (Mitigated only b…  
Fix: Map the numeric gender to a label (reuse the {Nam,Nữ,Khác} options from UserDialog) and avoid `|| Gender.OTHER` defaulting; use a nullish check.

**L57. Dead lock-state and unused imports/state across the users page**  
`frontend/app/(main)/users/page.tsx:61-67, 335-336, 372-373, 21` · code-quality · agent:`mod:users`  
Impact: selectedUserForLock and lockAction are written in handleLockUser/handleUnlockUser/reject but never read; SORT_OPTIONS is imported and never used. selectedStatus/selectedRole are typed `any`. Dead state inflates re-renders and obscures intent; `any` filter stat…  
Fix: Remove unused state and the SORT_OPTIONS import; type selectedRole/selectedStatus precisely to eliminate the dual ?.value?._id || ?._id access pattern.

**L58. Client-only required-field validation; password rule (>=6) not enforced on submit and no zod schema**  
`frontend/modules/users/components/UserDialog.tsx:83-87` · code-quality · agent:`mod:users`  
Impact: The dialog shows a 'password must be >= 6 chars' error visually, but saveUser (page.tsx) never blocks submit on it — only username/user_code/name/roles are checked. A 1-char password (or empty in edit when typed) can be submitted, relying entirely on the backe…  
Fix: Introduce a shared zod schema for the user form and validate in saveUser before calling the API (gender required, password length, role non-empty), so client error UI and submit-blocking agree.

**L59. Status shown by color/text only and avatar preview lacks descriptive alt; icon-only action buttons in admin table**  
`frontend/modules/users/components/UserTable.tsx:54-66, 93-139` · accessibility · agent:`mod:users`  
Impact: In the actually-rendered admin/components/UserTable, edit/lock/unlock are icon-only PrimeReact buttons with no aria-label/tooltip text, so screen-reader users get no accessible name. Status badges convey meaning via color plus a text node (text helps), but the…  
Fix: Add aria-label/tooltip to the admin UserTable action buttons (Edit/Lock/Unlock) as already done in the users-module copy; give the avatar img a meaningful alt.


### ⚪ INFO (9)

**I1. Project still named sakai-react template; package version diverges from app**  
`frontend/package.json:2` · code-quality · agent:`spec:code-quality`  
Impact: The package retains the Sakai PrimeReact template identity. The `format` script globs `{app,demo,layout,types}` but there is no `demo` dir in this tree, and `@types/date-fns`/`@types/winston` are superfluous (date-fns and winston ship their own types). Minor h…  
Fix: Rename the package, fix the format glob, and prune stub @types packages.

**I2. qz-tray dependency declared but not used; no active local-websocket printer trust risk**  
`frontend/package.json:35` · security · agent:`spec:security`  
Impact: The audit focus flagged qz-tray local websocket/printer trust, but qz-tray is not imported or initialized anywhere in the source; barcode/label printing is implemented via jsbarcode + react-to-print (modules/printer/*). So there is currently no qz-tray ws://lo…  
Fix: Remove qz-tray from dependencies if printing is handled via react-to-print. If qz-tray is intended for future use, ensure the QZ websocket uses signed requests (setSignaturePromise) and a pinned certificate, and never auto-trust unsigned connections.

**I3. Two UI libraries (PrimeReact + MUI/Emotion) increase bundle and XSS surface**  
`frontend/package.json:14-34` · architecture · agent:`spec:security`  
Impact: Shipping both MUI (with Emotion runtime CSS-in-JS) and PrimeReact roughly doubles the component/runtime surface delivered to clinical workstations, increasing the amount of third-party code that could harbor a DOM-XSS sink and complicating a strict CSP (Emotio…  
Fix: Consolidate on a single component library to shrink the attack surface and enable a stricter CSP. If both must remain, configure Emotion with a nonce to remain CSP-compatible.

**I4. Unused qz-tray dependency declared but never imported**  
`frontend/package.json:qz-tray entry` · compatibility · agent:`spec:compat-next16`  
Impact: Dead dependency increases install surface and audit noise. qz-tray relies on browser globals/WebSocket and would need client-only dynamic import if used; carrying it unused adds confusion during the Next 16 upgrade.  
Fix: Remove qz-tray from package.json if printing is handled by react-to-print/jsbarcode, or wire it in via a 'use client' module with a guarded dynamic import.

**I5. middleware.ts is correct for Next 16 but should be aware of the upcoming proxy.ts rename**  
`frontend/middleware.ts:7, 28-30` · compatibility · agent:`spec:compat-next16`  
Impact: Functionally correct on Next 16 (middleware still supported; matcher syntax valid). Next is renaming the file convention from middleware.ts to proxy.ts going forward, so this will eventually emit a deprecation notice though it keeps working for now.  
Fix: No action required for Next 16. Track the middleware->proxy rename and plan to rename the file/export when adopting it. Optionally add a matcher comment documenting the excluded route groups.

**I6. Raw <img> tags used instead of next/image across the app**  
`frontend/app/not-found.tsx:8` · code-quality · agent:`spec:compat-next16`  
Impact: Not a Next 16 break (raw <img> still works), but skips automatic image optimization/lazy-loading and trips the @next/next/no-img-element rule (suppressed in AppMenu). Minor performance/quality nit relevant to a Next 16 readiness pass.  
Fix: Where appropriate, migrate to next/image (configure images.remotePatterns in next.config.ts for the one remote og:image). For purely decorative local SVGs, raw <img> is acceptable but keep it intentional.

**I7. Duplicate LazyParams / FormData interfaces redefined per file**  
`frontend/modules/master-data/types/test-catalogue.ts:33-46` · architecture · agent:`mod:master-data`  
Impact: Drifting LazyParams definitions invite sortOrder mismatches. Reusing the DOM-global name `FormData` per entity hurts grep-ability and risks shadowing the built-in FormData used by the api interceptor's instanceof check.  
Fix: Centralize LazyParams in base-types and import everywhere; rename per-entity form types (e.g. TestCatalogueFormData).

**I8. Loose typing: _id typed as string yet .toString() called; pervasive `any` and `as unknown as boolean` casts**  
`frontend/app/(main)/users/page.tsx:163, 243, 89, 196` · code-quality · agent:`mod:users`  
Impact: User._id is typed string (base.d.ts) so .toString() is redundant and signals uncertainty about the real shape. selectedStatus is `any` and force-cast through `as unknown as boolean`, bypassing type safety on a value that drives the server status filter. These …  
Fix: Type filter state properly (boolean | null for status, Role | null for role) and drop the redundant .toString()/double-casts.

**I9. Mixed status label vocab and rowsPerPageOptions including an unusual '2' across the two tables**  
`frontend/app/(main)/users/page.tsx:429` · compatibility · agent:`mod:users`  
Impact: A page size of 2 is almost certainly a leftover test value exposed to end users. Combined with divergent status wording between the dead and live tables, the user-management UI is inconsistent. Minor, but visible to operators.  
Fix: Standardize rowsPerPageOptions (drop the 2) and unify status labels in a single shared table component.

