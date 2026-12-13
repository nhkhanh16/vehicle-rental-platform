# GoRide - Nền tảng thuê xe tự lái

GoRide là ứng dụng thuê xe tự lái gồm giao diện Next.js, Core API Spring Boot và dịch vụ thông báo. Dự án chạy các thành phần ứng dụng và cơ sở dữ liệu bằng Docker Compose; không cần cài Java, Maven, Node.js hay MySQL/PostgreSQL trên máy để chạy ứng dụng.

## Yêu cầu

- Docker Desktop đang chạy, có Docker Compose hỗ trợ khóa `include` trong Compose file.

## Khởi chạy toàn bộ dự án

Mở PowerShell tại thư mục gốc dự án và chạy:

```powershell
docker run --rm -v "${PWD}:/workspace" -w /workspace node:22-alpine node scripts/setup-env.mjs
docker compose up -d --build
```

Lệnh đầu chạy script setup trong container Node tạm thời, tạo các file cấu hình còn thiếu: `.env`, `backend/.env` và `frontend/.env.local`; đồng thời sinh các secret local bắt buộc. Không cần cài Node.js trên máy. Các giá trị đã có được giữ nguyên. Không commit hoặc chia sẻ các file `.env`.

Docker Compose sẽ build và khởi động toàn bộ sáu dịch vụ, bao gồm cả hai cơ sở dữ liệu:

| Dịch vụ | Vai trò | Truy cập từ máy host |
| --- | --- | --- |
| `frontend` | Giao diện GoRide (Next.js) | [http://localhost:3000](http://localhost:3000) |
| `backend` | Core API (Spring Boot) | [http://localhost:8080](http://localhost:8080) |
| `notification-service` | API và xử lý thông báo | [http://localhost:8081](http://localhost:8081) |
| `postgres` | **PostgreSQL 16 - database chính của GoRide** | `localhost:5432` |
| `notification-mysql` | **MySQL 8.4 - database riêng của dịch vụ thông báo** | `localhost:3307` |
| `rabbitmq` | Message broker cho thông báo | AMQP `localhost:5672`; trang quản lý [http://localhost:15672](http://localhost:15672) |

Database không cần cài hoặc tạo thủ công. Khi khởi động lần đầu, Core API tự chạy Flyway để tạo schema PostgreSQL và nạp dữ liệu mẫu; dịch vụ thông báo tự khởi tạo schema trên MySQL. PostgreSQL, MySQL, RabbitMQ, ảnh xe và hồ sơ được lưu trong Docker volumes để dữ liệu còn nguyên sau khi dừng hoặc tạo lại container.

Sau khi các container khởi động, kiểm tra trạng thái:

```powershell
docker compose ps
docker compose logs -f backend notification-service frontend
```

Mở các trang:

- GoRide: [http://localhost:3000](http://localhost:3000)
- Trang quản trị: [http://localhost:3000/admin/login](http://localhost:3000/admin/login)
- Swagger Core API: [http://localhost:8080/swagger-ui/index.html](http://localhost:8080/swagger-ui/index.html)
- Thông báo: [http://localhost:3000/notifications](http://localhost:3000/notifications)
- RabbitMQ Management: [http://localhost:15672](http://localhost:15672)

## Tài khoản dữ liệu mẫu

Các tài khoản sau được tạo khi PostgreSQL được khởi tạo mới:

| Vai trò | Số điện thoại |
| --- | --- |
| Admin | `0900000001` |
| Nhân viên | `0900000002` |
| Chủ xe TP. Hồ Chí Minh | `0900000003` |
| Khách thuê có lịch sử chuyến đi | `0900000004` |
| Chủ xe Hà Nội | `0900000005` |
| Chủ xe Đà Nẵng | `0900000006` |
| Khách thuê mới, dùng thử đăng ký làm chủ xe | `0900000007` |

Mật khẩu demo được lưu trong `DEMO_SEED_PASSWORD` của `backend/.env`. Script setup sinh giá trị này khi tạo file cấu hình mới; kiểm tra file đó để đăng nhập. Tài khoản admin và nhân viên dùng trang quản trị, các tài khoản còn lại dùng ứng dụng GoRide. Nếu volume PostgreSQL đã được khởi tạo trước đó, việc chạy lại không thay đổi mật khẩu hoặc nạp lại dữ liệu seed.

## Cấu hình tích hợp tùy chọn

Các tính năng bên dưới không bắt buộc để khởi chạy ứng dụng. Sửa biến tương ứng trong file `.env` được nêu rồi tạo lại container liên quan bằng `docker compose up -d --build`.

| Tích hợp | File cấu hình | Biến chính |
| --- | --- | --- |
| Bản đồ và tính quãng đường Geoapify | `.env` | `GEOAPIFY_API_KEY`, `NEXT_PUBLIC_GEOAPIFY_MAP_KEY` |
| Thanh toán VNPay Sandbox | `backend/.env` | `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_URL`, `VNPAY_RETURN_URL` |
| Đăng nhập Google | `.env`, `backend/.env` | `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_ID` |
| Trợ lý Gemini | `backend/.env` | `GOOGLE_API_KEY`, `GEMINI_MODEL` |
| Gửi email thông báo | `.env` | `NOTIFICATION_MAIL_ENABLED=true`, `NOTIFICATION_SMTP_USER`, `NOTIFICATION_SMTP_PASSWORD` |

Không đưa API key, mật khẩu hoặc secret thật vào Git. Giới hạn Geoapify map key theo origin `http://localhost:3000`; với Gmail, dùng App Password. Xem thêm hướng dẫn luồng thông báo tại [huongdannoti.md](huongdannoti.md).

## Dừng, chạy lại và xóa dữ liệu

```powershell
# Dừng container, giữ lại database và dữ liệu trong volumes
docker compose stop

# Chạy lại
docker compose up -d

# Xóa container/network nhưng giữ lại dữ liệu trong volumes
docker compose down
```

**Xóa toàn bộ dữ liệu local**, gồm cả hai database, RabbitMQ, ảnh xe và hồ sơ KYC:

```powershell
docker compose down -v
```

Lần chạy sau sẽ tạo database mới và nạp lại dữ liệu mẫu. Không dùng lệnh này nếu cần giữ dữ liệu hiện tại.

## Khắc phục sự cố

- Nếu báo thiếu biến môi trường hoặc secret, chạy lại lệnh `docker run` setup ở trên, sau đó `docker compose up -d --build`.
- Nếu Docker Compose không nhận khóa `include`, cập nhật Docker Desktop để dùng phiên bản Compose hỗ trợ `include`.
- Xem log các dịch vụ: `docker compose logs --tail 100 backend notification-service postgres notification-mysql`.
- Nếu cổng `3000`, `8080`, `8081`, `5432`, `3307` hoặc `15672` đang được ứng dụng khác sử dụng, giải phóng cổng đó trước khi khởi chạy.
