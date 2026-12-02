# GoRide

Nền tảng thuê xe tự lái dùng Spring Boot và PostgreSQL trong `backend/`, Next.js trong `frontend/`.

## Chạy backend

Cài Node.js 20.9 trở lên và chạy lệnh sau từ thư mục gốc. Script tạo `backend/.env` và sinh mật khẩu mẫu cho file mới.

```bash
node scripts/setup-env.mjs
```

### Thêm cấu hình API GOOGLE

Khi chạy node scripts/setup-env.mjs hãy kiểm tra các thông tin về: GOOGLE_CLIENT_ID trong backend/.env (mẫu ở backend/.env.example) và NEXT_PUBLIC_GOOGLE_CLIENT_ID trong frontend/.env.local (mẫu ở frontend/.env.example), nếu không nó đã có sẳn thì chạy chương trình nếu nó không có cần đăng kí Google OAuth và điền Client ID vào

### Cách 1. Dùng Docker

Khởi động Docker Desktop hoặc Docker Engine có Compose, rồi chạy từ thư mục gốc.

```bash
docker compose up -d --build
```

### Cách 2. Dùng PostgreSQL và Java trên máy

Cài Java 21 và PostgreSQL 16. Tạo database `vehicle_rental_db` trong PostgreSQL, rồi sửa `POSTGRES_USER` và `POSTGRES_PASSWORD` trong `backend/.env` cho khớp tài khoản PostgreSQL của bạn. Mặc định backend kết nối tới `localhost:5432`.

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Trên Linux hoặc macOS, dùng `sh ./mvnw spring-boot:run` trong thư mục `backend`.

## Chạy frontend

Mở terminal khác ở thư mục gốc.

```bash
cd frontend
npm ci
npm run dev
```

Mở [giao diện GoRide](http://localhost:3000) hoặc [khu quản trị](http://localhost:3000/admin). Nếu backend dùng địa chỉ khác, sao chép `frontend/.env.example` thành `frontend/.env.local` và sửa `NEXT_PUBLIC_API_URL`.

## Thử API và tài khoản mẫu

Mở [Swagger](http://localhost:8080/swagger-ui/index.html) hoặc kiểm tra [trạng thái backend](http://localhost:8080/api/v1/health).

Trong Swagger, gọi `POST /api/v1/auth/login` với `admin@goride.test` và mật khẩu `DEMO_SEED_PASSWORD` trong `backend/.env`. Các tài khoản mẫu khác là `staff@goride.test`, `host@goride.test` và `renter@goride.test`. Màn hình đăng nhập Next.js hiện dùng dữ liệu demo của trình duyệt.

## Flyway

- Khởi động backend để Flyway chạy `V1` tạo bảng và `V2` nạp dữ liệu mẫu. Nếu tự đặt `DEMO_SEED_PASSWORD`, hãy điền trước lần chạy đầu tiên.
- Khi cần đổi cấu trúc hoặc dữ liệu mẫu, thêm file như `V3__mo_ta_thay_doi.sql` trong [thư mục migration](backend/src/main/resources/db/migration) rồi khởi động lại backend.
