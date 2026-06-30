# HƯỚNG DẪN XỬ LÝ LỖI CORS VÀ PORT BỊ CHIẾM DỤNG

## 1. Nhận diện lỗi

**Biểu hiện trên trình duyệt:**

```
Access to XMLHttpRequest at 'http://<backend>:8080/api/auth/login' from origin 'http://<frontend>:3000' has been blocked by CORS policy: Response to preflight request doesn't pass access control check: No 'Access-Control-Allow-Origin' header is present on the requested resource.
```

**Hoặc:**

```
POST http://<backend>:8080/api/auth/login net::ERR_FAILED
```

**Và không thấy log nhận request ở backend.**

---

## 2. Nguyên nhân phổ biến

- Backend không trả về header CORS do cấu hình sai hoặc request không tới được backend thực sự.
- Port backend (8080) bị chiếm bởi process khác (không phải Node.js/Express).
- Có nhiều process cùng lắng nghe trên một port, gây xung đột.

---

## 3. Các bước kiểm tra và xử lý

### Bước 1: Kiểm tra process chiếm port 8080

**Chạy lệnh sau trên Windows CMD/PowerShell:**

```sh
netstat -ano | findstr :8080
```

**Kết quả ví dụ:**

```
TCP    0.0.0.0:8080           0.0.0.0:0              LISTENING       11848
TCP    0.0.0.0:8080           0.0.0.0:0              LISTENING       24976
```

Nếu có nhiều PID cùng LISTENING, cần xác định process nào là Node.js.

**Xác định tên process:**

```sh
tasklist /FI "PID eq 11848"
tasklist /FI "PID eq 24976"
```

**Dừng process không phải Node.js:**

```sh
taskkill /PID <PID> /F
```

**Chỉ để lại process Node.js lắng nghe port 8080.**

---

### Bước 2: Khởi động lại backend Node.js

- Đảm bảo chỉ còn 1 process lắng nghe port 8080.
- Kiểm tra lại bằng:

  ```sh
  netstat -ano | findstr :8080
  ```

- Khi backend Node.js khởi động, log phải có dòng như:

  ```
  Server listening on port 8080
  ```

---

### Bước 3: Kiểm tra phản hồi CORS

**Dùng curl hoặc Postman để kiểm tra:**

```sh
curl -i -X OPTIONS http://<backend>:8080/api/auth/login \
  -H "Origin: http://<frontend>:3000" \
  -H "Access-Control-Request-Method: POST"
```

**Kết quả mong đợi:**

```
HTTP/1.1 200 OK
Access-Control-Allow-Origin: http://<frontend>:3000
Access-Control-Allow-Credentials: true
...
```

Nếu không có các header này, kiểm tra lại cấu hình CORS ở backend.

---

### Bước 4: Kiểm tra cấu hình CORS ở backend

**Ví dụ cấu hình đúng với Express:**

```js
// backend/src/config/cors-options.ts
const allowedOrigins = ["http://localhost:3000", "http://192.168.88.125:3000"];
export const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
};
```

**Và trong app:**

```js
import cors from "cors";
import { corsOptions } from "./config/cors-options";
app.use(cors(corsOptions));
```

---

### Bước 5: Kiểm tra biến môi trường

- Đảm bảo biến môi trường `ALLOWED_ORIGINS` hoặc cấu hình trong code chứa đúng origin của frontend.

---

## 4. Lưu ý

- Nếu dùng Docker, kiểm tra port mapping.
- Nếu dùng reverse proxy (nginx, apache), cần cấu hình proxy pass và header CORS đúng.
- Nếu vẫn lỗi, kiểm tra lại log backend và gửi thông tin process, log, cấu hình để được hỗ trợ thêm.

---

## 5. Tóm tắt quy trình xử lý nhanh

1. **Kiểm tra port 8080 có bị chiếm bởi process lạ không.**
2. **Dừng toàn bộ process lạ, chỉ để Node.js backend chạy.**
3. **Khởi động lại backend, kiểm tra log.**
4. **Kiểm tra lại phản hồi CORS bằng curl/Postman.**
5. **Kiểm tra cấu hình CORS và biến môi trường.**