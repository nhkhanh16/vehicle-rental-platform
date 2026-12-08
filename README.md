# GoRide

Nền tảng thuê xe tự lái dùng Next.js, Spring Boot và PostgreSQL. Luồng chính gồm đăng và duyệt xe, đặt cọc, ký hợp đồng, giao nhận xe và quyết toán.

## Chạy trên máy

Cần Docker Compose và Node.js 20.9 trở lên. Chạy các lệnh dưới đây từ thư mục gốc.

```powershell
node scripts/setup-env.mjs
docker compose up -d --build
docker compose ps
```

Script chuẩn bị `backend/.env`. Flyway dùng `V1` để tạo schema và `V2` để nạp dữ liệu mẫu. Bản schema gộp dành cho cơ sở dữ liệu mới. Mở [GoRide](http://localhost:3000), [trang quản trị](http://localhost:3000/admin/login) hoặc [Swagger API](http://localhost:8080/swagger-ui/index.html). Dùng `docker compose logs -f backend frontend` để xem log và `docker compose stop` để dừng.

### Tài khoản mẫu

| Vai trò | Số điện thoại |
| --- | --- |
| Khách thuê | `0900000004` |
| Chủ xe | `0900000003` |
| Admin | `0900000001` |
| Nhân viên | `0900000002` |

Dùng mật khẩu `DEMO_SEED_PASSWORD` trong `backend/.env` lúc Flyway nạp dữ liệu lần đầu. Đăng nhập khách thuê và chủ xe tại [trang đăng nhập](http://localhost:3000/login). Admin và nhân viên dùng [trang quản trị](http://localhost:3000/admin/login).

Bộ mẫu có 14 xe kèm ảnh minh họa ở TP. Hồ Chí Minh, Hà Nội và Đà Nẵng. Trang tìm xe có 12 xe công khai, chia thành hai trang. Bốn đơn mẫu thể hiện các trạng thái chờ cọc, đã xác nhận, đã hoàn tất và đã hủy. Đơn hoàn tất có hợp đồng, biên bản bàn giao và đánh giá.

Flyway `V2` lưu đường dẫn ảnh. Khi khởi động, backend chép ảnh mẫu còn thiếu vào volume `vehicle_image_data` khi dùng Docker hoặc vào `backend/data/vehicles` khi chạy backend trực tiếp theo cấu hình mặc định.

Để thử một chuyến, nộp CCCD và bằng lái của khách tại trang Hồ sơ rồi dùng admin duyệt. Chọn xe đang hoạt động, đặt giờ nhận và trả, bấm **Thanh toán nhanh (Test)**, ký hợp đồng bằng cả hai tài khoản rồi xác nhận nhận và trả xe.

### Chạy backend và frontend trực tiếp

Cần Java 21, Node.js và PostgreSQL 16. Có thể dùng Docker để chạy riêng PostgreSQL. Nếu đang chạy toàn bộ ứng dụng bằng Compose, dừng frontend và backend trước để giải phóng cổng 3000 và 8080.

```powershell
node scripts/setup-env.mjs
docker compose stop frontend backend
docker compose up -d postgres
```

Mở hai cửa sổ PowerShell tại thư mục gốc và chạy mỗi khối lệnh trong một cửa sổ.
Nếu là chạy trực tiếp bằng postgres trên máy thì tạo trước database "vehicle_rental_db"
nếu chạy bằng docker thì không cần tạo trước

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

```powershell
cd frontend
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm ci
npm run dev
```

Khi dùng PostgreSQL riêng, đặt thông tin kết nối trong `backend/.env`. Frontend đọc `NEXT_PUBLIC_API_URL=http://localhost:8080/api/v1` và `NEXT_PUBLIC_DEMO_MODE=false` từ `frontend/.env.local`.

## Cấu hình dịch vụ ngoài

GoRide dùng chế độ API mặc định. Đặt `NEXT_PUBLIC_DEMO_MODE=true` nếu muốn thử dữ liệu mẫu lưu trong trình duyệt. Khi chạy Compose, biến này nằm trong `.env` ở thư mục gốc. Tạo file gốc từ mẫu nếu chưa có.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Tham khảo các file mẫu ở [thư mục gốc](.env.example), [backend](backend/.env.example) và [frontend](frontend/.env.example). Giữ khóa bí mật và các file cấu hình thật ngoài Git. Sau khi sửa biến cho Compose, chạy `docker compose up -d backend frontend` để nạp cấu hình mới. Khi chạy trực tiếp, khởi động lại các tiến trình liên quan.

### Geoapify và giao xe tận nơi

1. Tạo project trong Geoapify MyProjects và dùng hai API key. Key trình duyệt dùng để tải bản đồ. Giới hạn key này theo origin `http://localhost:3000` hoặc referrer `http://localhost:3000/*`. Key backend dùng cho gợi ý địa chỉ, tra địa chỉ từ tọa độ và tính tuyến đường. [Hướng dẫn API key của Geoapify](https://myprojects.geoapify.com/help/api-keys/)
2. Khi chạy Compose, đặt cả hai biến dưới đây trong `.env` ở thư mục gốc. Khi chạy trực tiếp, đặt `GEOAPIFY_API_KEY` trong `backend/.env` và `NEXT_PUBLIC_GEOAPIFY_MAP_KEY` trong `frontend/.env.local`.

   ```dotenv
   GEOAPIFY_API_KEY=<server-key>
   NEXT_PUBLIC_GEOAPIFY_MAP_KEY=<browser-key>
   ```

3. Trên trang quản lý xe, chủ xe bật **Giao xe tận nơi** và đặt quãng đường tối đa cùng đơn giá mỗi km. Khi đặt xe, chọn **Giao xe tận nơi** rồi chọn địa chỉ trên bản đồ. Backend tính phí theo quãng đường lái xe một chiều và từ chối điểm giao vượt giới hạn.

Nếu bản đồ không tải, kiểm tra key trình duyệt và origin. Nếu tìm địa chỉ hoặc báo giá giao xe lỗi, kiểm tra key backend và log dịch vụ `backend`.

### VNPay Sandbox

1. Đăng ký merchant môi trường test và lấy `TmnCode` cùng `HashSecret` từ thông tin VNPay cấp. [Đăng ký VNPay Sandbox](https://sandbox.vnpayment.vn/devreg/)
2. Điền các biến sau vào `backend/.env` cho cả hai cách chạy. Dùng URL Sandbox do VNPay cấp cho tài khoản của bạn.

   ```dotenv
   VNPAY_TMN_CODE=<sandbox-terminal-code>
   VNPAY_HASH_SECRET=<sandbox-hash-secret>
   VNPAY_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
   VNPAY_RETURN_URL=http://localhost:3000/payments/vnpay-return
   ```

3. **Return URL** đưa trình duyệt khách về GoRide. Để thử **IPN**, cấu hình địa chỉ HTTPS công khai của backend trong terminal Sandbox, ví dụ `https://<backend-host>/api/v1/payments/vnpay/ipn`. VNPay cần gọi được địa chỉ này từ máy chủ của họ. [Tài liệu kết nối VNPay](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html)
4. Khởi động lại backend, tạo đơn có cọc rồi chọn **Thanh toán cọc qua VNPay**. Dùng thẻ test do VNPay cung cấp. Sau khi quay về, kiểm tra đơn chuyển sang `CONFIRMED` và giao dịch xuất hiện trong trang thanh toán của admin. [Danh sách thẻ test](https://sandbox.vnpayment.vn/apis/vnpay-demo/)

Nếu nút VNPay chưa xuất hiện, dùng token đăng nhập để gọi `GET /api/v1/payments/config` và kiểm tra `vnpayEnabled: true`. Khi thử nút chi cho chủ xe, `VNPAY_ADMIN_PAYOUT_RETURN_URL` mặc định trỏ về `http://localhost:3000/admin/payments`.

Nút **Thanh toán nhanh (Test)** dùng để thử các bước của chuyến thuê bằng giao dịch mô phỏng. `PAYMENT_SIMULATION_ENABLED` hiện chỉ kiểm soát các endpoint mock cũ và chưa tắt được nút thanh toán nhanh.

### Google Login

1. Trong Google Cloud, cấu hình thông tin ứng dụng trong Google Auth Platform. Tạo OAuth Client ID loại **Web application** và thêm `http://localhost` cùng `http://localhost:3000` vào **Authorized JavaScript origins**. Nếu ứng dụng đang ở chế độ Testing và Google yêu cầu, thêm tài khoản thử nghiệm trong **Audience**. [Hướng dẫn Google Identity Services](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
2. Điền cùng một Web Client ID vào hai biến. GoRide nhận ID token từ nút đăng nhập Google và xác thực ở backend.

   | Biến | Docker Compose | Chạy trực tiếp |
   | --- | --- | --- |
   | `GOOGLE_CLIENT_ID` | `backend/.env` | `backend/.env` |
   | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | `.env` ở thư mục gốc | `frontend/.env.local` |

3. Khởi động lại backend và frontend, rồi thử nút Google tại [trang đăng nhập](http://localhost:3000/login). Nếu gặp lỗi origin, đối chiếu giao thức, tên máy và cổng trên trình duyệt với cấu hình trong Google Cloud. Đăng nhập bằng số điện thoại vẫn dùng được khi chưa cấu hình Google.

### Cấu hình Gemini key cho SpringAI ChatBot

1.Truy cập Google AI Studio tại https://aistudio.google.com/ và đăng nhập bằng tài khoản Google.
Chọn Get API key → Create API key.
2.Tạo API key trong dự án miễn phí (không bật Cloud Billing để đảm bảo không phát sinh chi phí ngoài Free Tier).
3.Sao chép key (dạng AIza...) và chỉ lưu tại biến môi trường Backend, tuyệt đối không commit lên Git hay đưa vào Frontend.

Tại file backend/.env : 
GOOGLE_API_KEY=                                    <= Viết api key vào đây
GEMINI_MODEL=gemini-3.1-flash-lite

## Tiến độ hoàn thành

### Hạ tầng & Kiểm thử

Chạy đồng bộ Frontend, Backend, PostgreSQL qua Docker Compose. Flyway quản lý schema và dữ liệu mẫu.

Đạt **32/33 test backend** (**12/12 test đặt xe**), đã kiểm tra build frontend và đăng nhập 3 vai trò mẫu.

### Nghiệp vụ cốt lõi (đã hoàn thiện API)

- **Tài khoản & phân quyền** (đăng nhập số điện thoại, quản lý vai trò).
- **KYC** (nộp giấy tờ, duyệt hồ sơ, kiểm tra điều kiện đặt xe).
- **Quản lý xe** (đăng/duyệt xe, tải ảnh, tìm kiếm, quản lý lịch).
- **Đặt xe** (báo giá, giao xe tận nơi qua Geoapify, giữ lịch, hủy đơn).
- **Hợp đồng & bàn giao** (hai bên ký hợp đồng, xác nhận nhận/trả xe).
- **Đánh giá chuyến hoàn tất và thông báo trong ứng dụng.**

### Đăng nhập Google & Thanh toán (mức nền tảng)

- Tích hợp Google Identity Services.
- Có thanh toán nhanh, VNPay Sandbox (Return/IPN), sổ giao dịch, quy tắc hoàn cọc và yêu cầu rút tiền.
- Cọc mặc định **30%** cấu hình theo xe, hoa hồng **15%** tổng đơn khấu trừ từ tiền cọc khi quyết toán.

### Thiếu

- **Khuyến mãi.** Mới chỉ có giao diện demo trên trình duyệt, chưa triển khai Backend/API.
- **Đăng nhập Google.** Còn 1 lỗi trong bộ test cần khắc phục.
- **Thu cọc VNPay.** Chưa xác nhận luồng VNPay Sandbox qua trình duyệt từ đầu đến cuối. Cần khóa endpoint thanh toán nhanh khi tắt chế độ mô phỏng.

