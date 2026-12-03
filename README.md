# GoRide

Nền tảng thuê xe tự lái dùng Spring Boot và PostgreSQL trong `backend/`, Next.js trong `frontend/`.

## Chạy backend

Cài Node.js 20.9 trở lên và chạy lệnh sau từ thư mục gốc. Script tạo `backend/.env` và sinh mật khẩu mẫu cho file mới.

```bash
node scripts/setup-env.mjs
```

### Thêm cấu hình API GOOGLE

Khi chạy node scripts/setup-env.mjs hãy kiểm tra các thông tin về: GOOGLE_CLIENT_ID trong backend/.env (mẫu ở backend/.env.example) và NEXT_PUBLIC_GOOGLE_CLIENT_ID trong frontend/.env.local (mẫu ở frontend/.env.example), nếu không nó đã có sẳn thì chạy chương trình nếu nó không có cần đăng kí Google OAuth và điền Client ID vào

### Cách 1. Dùng Docker (cả database, backend và frontend)

Khởi động Docker Desktop hoặc Docker Engine có Compose, rồi chạy từ thư mục gốc.

```bash
node scripts/setup-env.mjs
docker compose up -d --build
docker compose ps
```

Frontend chạy tại `http://localhost:3000`; backend tại `http://localhost:8080`.

### Cách 2. Chạy database bằng Docker, backend bằng Java trên máy

Cài Java 21 và PostgreSQL 16. Tạo database `vehicle_rental_db` trong PostgreSQL, rồi sửa `POSTGRES_USER` và `POSTGRES_PASSWORD` trong `backend/.env` cho khớp tài khoản PostgreSQL của bạn. Mặc định backend kết nối tới `localhost:5432`.

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Trên Linux hoặc macOS, dùng `sh ./mvnw spring-boot:run` trong thư mục `backend`.

## Chạy frontend

Khi dùng Docker Compose ở trên, frontend đã được khởi động cùng các service khác. Nếu muốn chạy frontend trực tiếp trên máy để phát triển, mở terminal khác ở thư mục gốc:

```bash
cd frontend
npm ci
npm run dev
```

Mở [giao diện GoRide](http://localhost:3000) hoặc [khu quản trị](http://localhost:3000/admin). Khi chạy frontend ngoài Docker và backend ở địa chỉ khác, sao chép `frontend/.env.example` thành `frontend/.env.local` và sửa `NEXT_PUBLIC_API_URL`.

## Thử API và tài khoản mẫu

Mở [Swagger](http://localhost:8080/swagger-ui/index.html) hoặc kiểm tra [trạng thái backend](http://localhost:8080/api/v1/health).

Tài khoản mẫu đăng nhập bằng số điện thoại và mật khẩu `DEMO_SEED_PASSWORD` đã dùng khi chạy Flyway lần đầu. Khách thuê `0900000004` và chủ xe `0900000003` dùng `POST /api/v1/auth/login`. Admin `0900000001` và nhân viên `0900000002` dùng `POST /api/v1/auth/admin/login`.

## KYC, tài khoản, đánh giá và thông báo

- Người thuê/chủ xe có thể gửi và xem giấy tờ tại `GET/POST /api/v1/users/me/kyc-documents`. Ảnh hai mặt được chuyển thành PNG, giới hạn 8 MB mỗi ảnh, và lưu trong volume riêng `kyc_data` (Docker) hoặc `backend/data/kyc` (chạy trực tiếp); ảnh không được phục vụ công khai. Chủ hồ sơ và admin/nhân viên mới đọc được ảnh qua URL trong phản hồi.
- Admin và nhân viên duyệt hồ sơ bằng `GET /api/v1/admin/kyc-documents` và `PATCH /api/v1/admin/kyc-documents/{id}/review`; từ chối cần có lý do.
- Admin tìm/lọc tài khoản bằng `GET /api/v1/admin/users` và tạm khóa/mở khóa bằng `PATCH /api/v1/admin/users/{id}/status`. Không thể tự khóa hoặc khóa admin đang hoạt động cuối cùng.
- Khách thuê chỉ đánh giá được chuyến `COMPLETED`, mỗi chuyến một lần, qua `POST /api/v1/bookings/{id}/reviews`. Đánh giá công khai theo xe tại `GET /api/v1/vehicles/{id}/reviews`.
- Thông báo theo tài khoản: `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{id}/read`, và `PATCH /api/v1/notifications/read-all`.

## Tiến độ tổng quan

Cập nhật ngày 03/12/2026.

### Đã hoàn thành

- Frontend đã nối API cho KYC, quản lý tài khoản, đánh giá và thông báo.
- Các luồng tìm kiếm/chi tiết xe, đăng và quản lý xe chủ nhà, kiểm duyệt xe, báo giá/đặt thuê và quản lý chuyến đi hiện gọi API backend khi tắt chế độ demo.
- Proxy Next.js đã cho phép các route xe, booking, hợp đồng, bàn giao và lịch khóa xe cần thiết.
- Chế độ demo vẫn giữ dữ liệu localStorage. Trong chế độ API, trang tìm xe kiểm tra lịch qua backend và checkout dùng báo giá do backend trả về.
- Kiểm tra tĩnh frontend gần nhất: `npm run lint` không có lỗi (còn 6 cảnh báo ảnh `<img>`); `npm run build` thành công. Chưa chạy E2E.

### Còn lại / giới hạn hiện tại

- **Thanh toán:** chưa nối payment sandbox vào frontend. Đơn tạo qua API ở trạng thái `PENDING_PAYMENT`; hợp đồng và bàn giao chỉ khả dụng sau khi đơn được xác nhận. Phần thanh toán để triển khai sau.
- **Giao xe và khuyến mãi:** API booking hiện chỉ hỗ trợ `SELF_PICKUP`, chưa có API áp mã khuyến mãi. Hai chức năng này chỉ hoạt động trong demo và không được hiển thị như tính năng production.
- **Ảnh xe:** backend chưa có API upload ảnh. Khi đăng xe ở chế độ API, cần cung cấp URL HTTP(S) ảnh không quá 500 ký tự.
- **Tọa độ:** form đăng xe yêu cầu nhập vĩ độ/kinh độ thủ công; chưa có bản đồ chọn vị trí.
- **Thống kê xe:** API xe công khai chưa trả số chuyến và điểm đánh giá tổng hợp, nên frontend hiển thị `—` cho các chỉ số này.
- **Kiểm tra vận hành:** cần tự chạy backend/frontend và thử các luồng đăng xe, duyệt xe, báo giá, đặt/hủy đơn. Chưa thực hiện kiểm thử thủ công hoặc E2E trong phiên này.

## Thanh toán cọc mô phỏng

Chế độ `MOCK` tắt mặc định. Đặt `PAYMENT_SIMULATION_ENABLED=true` trong `backend/.env` rồi khởi động lại backend. Dùng [Swagger](http://localhost:8080/swagger-ui/index.html) để thử với dữ liệu lưu trong PostgreSQL.

1. Dùng token **khách thuê** để gọi `POST /api/v1/bookings`, chọn xe có tiền cọc và giờ nhận, trả trong tương lai. Đơn ở trạng thái `PENDING_PAYMENT` và giữ lịch tối đa 15 phút.
2. Gọi `POST /api/v1/payments` với `bookingId` vừa nhận và `"gateway": "MOCK"`. Lưu `id` của giao dịch trả về.
3. Đổi sang token **admin**, gọi `POST /api/v1/payments/{id}/mock-confirm` bằng **ID giao dịch** trước khi hết hạn giữ chỗ. Backend ghi nhận giao dịch `COMPLETED`, chuyển đơn sang `CONFIRMED` và chốt lịch xe.
4. Đổi lại token khách thuê và gọi `GET /api/v1/bookings/{id}` bằng **ID đơn** để kiểm tra kết quả.

VNPay và MoMo sandbox sẽ được tích hợp sau. [Ví dụ dữ liệu gửi lên và cách xử lý lỗi](backend/PAYMENTS.md)

## Flyway

- Khởi động backend để Flyway chạy `V1` tạo schema và `V2` nạp dữ liệu mẫu. Nếu tự đặt `DEMO_SEED_PASSWORD`, hãy điền trước lần chạy đầu tiên.
- Các migration hiện tại là baseline cho database local/dev mới. Chúng không tương thích checksum với database đã chạy các migration cũ; không dùng để nâng cấp database đang có dữ liệu hoặc Flyway history.
- Khi cần đổi cấu trúc hoặc dữ liệu mẫu cho database mới, cập nhật baseline trong [thư mục migration](backend/src/main/resources/db/migration).
