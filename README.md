# GoRide

Nền tảng thuê xe tự lái với Next.js, Spring Boot và PostgreSQL. GoRide hỗ trợ đăng và duyệt xe, đặt cọc, xác nhận hợp đồng, giao nhận xe và quyết toán cho chủ xe. Dịch vụ thông báo dùng RabbitMQ và MySQL để lưu thông báo trong ứng dụng và gửi email tùy cấu hình.

## Chạy nhanh bằng Docker

Cài **Docker Desktop** và **Node.js 22**. Mở Docker Desktop rồi mở PowerShell tại thư mục chứa `docker-compose.yml`. Chạy lệnh setup lần đầu để tạo cấu hình, sau đó chạy Docker để khởi động GoRide.

```powershell
node scripts/setup-env.mjs
docker compose up -d --build
```

Script tạo `backend/.env`, `.env` và `frontend/.env.local` nếu thiếu. Mật khẩu và khóa đã đặt được giữ lại. Docker Compose tự đọc cấu hình và khởi động cả sáu dịch vụ. Trên PostgreSQL mới, Flyway chạy `V1__init_schema.sql` để tạo bảng và `V2__seed_demo_data.sql` để nạp dữ liệu mẫu. Notification Service tự khởi tạo schema MySQL riêng.

| Mở sau khi khởi động | Địa chỉ |
| --- | --- |
| GoRide | [localhost:3000](http://localhost:3000) |
| Trang quản trị | [localhost:3000/admin/login](http://localhost:3000/admin/login) |
| Swagger của Core | [localhost:8080/swagger-ui/index.html](http://localhost:8080/swagger-ui/index.html) |
| Thông báo | [localhost:3000/notifications](http://localhost:3000/notifications) |
| RabbitMQ Management | [localhost:15672](http://localhost:15672) |

link demo vnpay 
https://sandbox.vnpayment.vn/apis/vnpay-demo/

| Việc cần làm | Lệnh |
| --- | --- |
| Kiểm tra dịch vụ đã chạy | `docker compose ps` |
| Xem lỗi khởi động | `docker compose logs --tail 80 backend notification-service frontend` |
| Dừng và giữ dữ liệu | `docker compose stop` |
| Chạy lại sau khi dừng | `docker compose up -d` |

Nếu Docker báo không nhận cấu hình `include`, cập nhật Docker Desktop. [Tài liệu Docker Compose](https://docs.docker.com/reference/compose-file/include/)

### Thử một chuyến thuê

| Tài khoản mẫu | Số điện thoại |
| --- | --- |
| Khách thuê có lịch sử chuyến đi | `0900000004` |
| Khách thuê mới để thử đăng ký làm chủ xe | `0900000007` |
| Chủ xe TP. Hồ Chí Minh, quản lý 4 xe mẫu | `0900000003` |
| Chủ xe Hà Nội, quản lý 6 xe mẫu | `0900000005` |
| Chủ xe Đà Nẵng, quản lý 4 xe mẫu | `0900000006` |
| Admin | `0900000001` |
| Nhân viên | `0900000002` |

Dùng `DEMO_SEED_PASSWORD` trong `backend/.env` nếu database được tạo mới bằng script. Nếu đang dùng volume cũ, mật khẩu vẫn là giá trị lúc Flyway V2 nạp dữ liệu. Khách thuê và chủ xe đăng nhập ở trang GoRide, admin và nhân viên dùng trang quản trị.

Tài khoản mới mặc định là khách thuê, kể cả khi tạo qua Google. Để thử đăng ký làm chủ xe, dùng `0900000007`, mở **Xe của tôi → Đăng ký làm chủ xe**, rồi xác nhận họ tên, số điện thoại và địa chỉ liên hệ. Chủ xe vẫn có thể thuê xe của người khác. Trong **Chuyến đi của tôi**, chủ xe xem các chuyến mình đặt và có thể chuyển sang **Đơn khách thuê** để xem đơn khách đặt xe mình đăng.

Cấu trúc một vai trò được nạp từ V1 và V2 hiện tại trên cơ sở dữ liệu mới. Cơ sở dữ liệu đã chạy các bản Flyway cũ có checksum khác. Dùng cơ sở dữ liệu demo mới để nạp cấu trúc và bộ seed hiện tại, đồng thời giữ lại dữ liệu cũ.

Tài khoản mẫu đã có số điện thoại. Dữ liệu seed có sẵn địa chỉ giao xe cho khách thuê và chủ xe mẫu. Tài khoản Google mới cần bổ sung số điện thoại trong **Hồ sơ** trước khi đặt xe. Khi chọn giao tận nơi, checkout điền sẵn địa chỉ đã lưu để bạn tìm gợi ý hoặc ghim vị trí trên bản đồ.

**Xem demo:** Bốn đơn `GORIDE-DEMO-001` đến `GORIDE-DEMO-004` đã hoàn tất. Mở **Chuyến đi của tôi** để xem hợp đồng, giao nhận và đánh giá. Trên trang **Thanh toán** của admin, các khoản cọc và quyết toán mẫu được ghi nhận bằng giao dịch mô phỏng.

**Thử luồng từ đầu.** Cấu hình VNPay Sandbox theo bảng bên dưới. Nếu giấy tờ cá nhân chưa được duyệt, nộp CCCD và bằng lái xe tại **Hồ sơ**, rồi duyệt bằng tài khoản admin. Tạo đơn mới với lịch trống, chọn **Tự nhận xe** rồi bấm **Thanh toán cọc qua VNPay** trong chi tiết đơn. Sau khi cọc được xác nhận, chuyển giữa khách thuê và chủ xe để đồng ý hợp đồng rồi xác nhận giao, trả xe.

**Demo quyết toán:** Sau khi chủ xe yêu cầu rút tiền, admin chọn **Mô phỏng qua VNPay Sandbox** và dùng thẻ test như khi đặt cọc. Khi GoRide xác thực kết quả Sandbox thành công, lệnh quyết toán mô phỏng được ghi nhận hoàn tất.

## Cấu hình tính năng tùy chọn

Chỉ điền các biến của tính năng cần sử dụng. Cấu hình mẫu có ở [thư mục gốc](.env.example), [Core Backend](backend/.env.example) và [frontend](frontend/.env.example). Giữ các file env thật và khóa bí mật ngoài Git.

| Tính năng | File và biến cấu hình |
| --- | --- |
| **Geoapify và giao xe tận nơi** | Với Docker, điền `GEOAPIFY_API_KEY` và `NEXT_PUBLIC_GEOAPIFY_MAP_KEY` trong `.env` gốc. Khi chạy trực tiếp, đặt key server trong `backend/.env` và key bản đồ trong `frontend/.env.local`. Giới hạn key bản đồ theo origin `http://localhost:3000`. Chủ xe cần bật giao tận nơi và đặt mức phí cùng khoảng cách giao tối đa. [Tạo API key Geoapify](https://myprojects.geoapify.com/help/api-keys/) |
| **VNPay Sandbox** | Điền `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET` và `VNPAY_URL` trong `backend/.env` theo thông tin merchant. Đặt `VNPAY_RETURN_URL=http://localhost:3000/payments/vnpay-return`. Nếu thử IPN, cấu hình URL HTTPS công khai trỏ tới `/api/v1/payments/vnpay/ipn` của backend. [Đăng ký Sandbox](https://sandbox.vnpayment.vn/devreg/) · [Tài liệu VNPay](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html) |
| **Đăng nhập Google** | Tạo OAuth Client ID loại Web application và thêm `http://localhost:3000` vào Authorized JavaScript origins. Dùng cùng Client ID cho `GOOGLE_CLIENT_ID` trong `backend/.env` và `NEXT_PUBLIC_GOOGLE_CLIENT_ID` trong `.env` gốc khi chạy Docker hoặc `frontend/.env.local` khi chạy trực tiếp. [Hướng dẫn Google](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) |
| **Trợ lý Gemini** | Tạo API key trong Google AI Studio. Đặt `GOOGLE_API_KEY` trong `backend/.env` và giữ tên `GEMINI_MODEL` theo mẫu backend. [Google AI Studio](https://aistudio.google.com/) |
| **Email thông báo** | Trong `.env` gốc, đặt `NOTIFICATION_MAIL_ENABLED=true`, `NOTIFICATION_SMTP_USER` và `NOTIFICATION_SMTP_PASSWORD`. Với Gmail, dùng App Password. Xem cách kiểm tra người nhận, RabbitMQ và MySQL trong [hướng dẫn thông báo](huongdannoti.md). |

Sau khi sửa cấu hình Docker, chạy lại lệnh `up` ở trên. Khi chạy trực tiếp, khởi động lại ứng dụng đã đổi cấu hình. `NEXT_PUBLIC_DEMO_MODE=true` chạy dữ liệu mô phỏng trong trình duyệt. Giữ `false` để kiểm tra API và thông báo thật.

## Chạy Core và frontend trực tiếp

Cài **Java 21**. Sau khi chạy `node scripts/setup-env.mjs`, dừng Core và frontend trên Docker nếu chúng đang chạy, rồi giữ cơ sở dữ liệu, broker và Notification Service trong Docker.

```powershell
docker compose stop frontend backend
docker compose up -d --build postgres rabbitmq notification-mysql notification-service
```

Trong `backend/.env`, dùng `DB_HOST=localhost`, `POSTGRES_PORT=5432`, `RABBITMQ_HOST=localhost` và `RABBITMQ_PORT=5672`. Chép `RABBITMQ_USER` và `RABBITMQ_PASSWORD` từ `.env` gốc. Nếu dùng PostgreSQL có sẵn trên máy, thay thông tin kết nối và tạo database trước.

Mở hai cửa sổ PowerShell tại thư mục gốc. Chạy Core ở cửa sổ thứ nhất.

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Chạy frontend ở cửa sổ thứ hai. Với `frontend/.env.local` đã có từ trước, kiểm tra `NEXT_PUBLIC_API_URL=http://localhost:8080/api/v1` và `NOTIFICATION_API_URL=http://localhost:8081`. Đây là các giá trị mặc định trong file script tạo.

```powershell
cd frontend
npm ci
npm run dev
```

Để chạy cả Notification Service trong IntelliJ hoặc lần theo thông báo qua Outbox, Inbox và DLQ, xem [hướng dẫn thông báo](huongdannoti.md).

## Tiến độ

- **Đã có** tài khoản và phân quyền, xác minh giấy tờ cá nhân, đăng và duyệt xe, báo giá và giao tận nơi, đặt cọc, khuyến mãi, hợp đồng, bàn giao, đánh giá và quyết toán.
- **Thông báo** chạy qua PostgreSQL Outbox, RabbitMQ và MySQL Inbox. Đã kiểm tra broker dừng rồi chạy lại, bản tin trùng, DLQ và lỗi gửi email qua SMTP cục bộ.
- **Thanh toán** dùng VNPay cho đặt cọc, có xử lý Return/IPN, ghi nhận hoàn cọc theo quy tắc và yêu cầu rút tiền. Cọc mặc định là 30% theo cấu hình xe, hoa hồng 15% được trừ khi quyết toán. Luồng Sandbox toàn trình vẫn cần xác minh.
- **Google Login** đã tích hợp Google Identity Services. Bộ kiểm thử trước đó còn ghi nhận một lỗi ở luồng này.

