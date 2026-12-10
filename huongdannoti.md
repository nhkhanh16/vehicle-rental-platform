# Hướng dẫn thông báo GoRide từ đầu

Tài liệu này dành cho người mới dùng Spring Boot, Docker hoặc RabbitMQ. Bạn sẽ chạy dự án, tạo một thông báo thử, tìm đúng sự kiện trong PostgreSQL và MySQL, rồi thử xem hệ thống phục hồi ra sao khi RabbitMQ dừng.

- Muốn dùng ngay, xem mục 2 và 3.
- Muốn hiểu vì sao hệ thống có hai cơ sở dữ liệu và một hàng đợi, xem mục 1 và 4.
- Muốn đọc mã nguồn, chạy bằng IntelliJ hoặc thêm loại thông báo, xem mục 5 đến 7.
- Muốn thử các tình huống lỗi, xem mục 8.

## 1. Hệ thống giải quyết việc gì?

Khi khách trả cọc thành công, GoRide phải xác nhận đơn thuê và báo cho khách thuê cùng chủ xe. Xác nhận đơn là nghiệp vụ của **Core Backend**. Lưu nội dung để người dùng xem trên web và gửi email là việc của **Notification Service**. Mỗi ứng dụng Spring Boot có cơ sở dữ liệu riêng.

Ví dụ, RabbitMQ tạm dừng ngay lúc khách thanh toán. Core vẫn có thể lưu đơn đã xác nhận vào PostgreSQL. Cùng lúc đó, Core lưu một bản ghi nhắc hệ thống gửi thông báo sau. Khi RabbitMQ hoạt động lại, tiến trình nền chuyển bản ghi đó đi. Người dùng có thể thấy đơn đã xác nhận trước khi thấy thông báo. Hai kết quả cập nhật vào những thời điểm khác nhau, thường cách nhau vài giây khi hệ thống khỏe.

```mermaid
flowchart LR
    Web["Trình duyệt và Next.js · 3000"]
    Core["Core Backend · 8080"]
    PG[("PostgreSQL · bookings và outbox_events")]
    MQ["RabbitMQ · goride.events"]
    Queue["notification.events.queue"]
    DLQ["notification.events.dlq"]
    Noti["Notification Service · 8081"]
    MySQL[("MySQL · inbox_messages và notifications")]
    SMTP["Máy chủ SMTP"]

    Web -->|"Xác nhận cọc"| Core
    Core -->|"Lưu đơn và sự kiện cùng giao dịch"| PG
    PG -->|"Relay gửi bản tin"| MQ
    MQ --> Queue
    Queue -->|"Consumer nhận bản tin"| Noti
    Queue -->|"Lỗi lặp lại"| DLQ
    Noti -->|"Lưu Inbox và thông báo"| MySQL
    MySQL -->|"Worker lấy email chờ gửi"| SMTP
    Web -->|"Next.js chuyển JWT cho API thông báo"| Noti
```

| Từ khóa | Hiểu đơn giản trong GoRide |
| --- | --- |
| Sự kiện | Một bản tin JSON mô tả việc đã xảy ra và người nhận. Ví dụ `BOOKING_CONFIRMED` cho khách thuê của một đơn. |
| Transaction | Nhóm thao tác cơ sở dữ liệu cùng được lưu khi `COMMIT` hoặc cùng bị hủy khi `ROLLBACK`. |
| Outbox | Bảng trong PostgreSQL giữ những sự kiện Core cần gửi. Ghi cùng transaction với nghiệp vụ để khi lưu đơn thành công cũng lưu được việc cần thông báo. |
| Relay và broker | Relay đọc Outbox rồi gửi bản tin. RabbitMQ là broker, giữ bản tin trong hàng đợi cho tới lúc Notification Service xử lý. |
| Exchange, routing key, queue | Exchange nhận bản tin, đọc routing key và chuyển vào queue phù hợp. Ví dụ `goride.notification.booking_confirmed` vào `notification.events.queue`. |
| Inbox và idempotency | Inbox là sổ nhận bản tin trong MySQL. Khóa duy nhất `event_id` giúp việc nhận lại cùng bản tin vẫn chỉ tạo một thông báo. |
| ACK và DLQ | ACK là xác nhận đã nhận hoặc đã xử lý, tùy chặng. DLQ là hàng đợi giữ bản tin xử lý lỗi sau các lượt thử lại. |
| In-app và SMTP | In-app là thông báo trên trang web. SMTP là giao thức worker sử dụng để gửi email qua máy chủ thư. |

## 2. Chạy lần đầu bằng Docker Desktop

### 2.1. Chuẩn bị và sinh cấu hình

1. Mở Docker Desktop và chờ Docker chạy.
2. Mở PowerShell trong thư mục gốc chứa `docker-compose.yml`, `README.md`, `backend/` và `frontend/`.
3. Kiểm tra các công cụ rồi chạy script tạo cấu hình. Toàn bộ ứng dụng chạy trong Docker ở cách này, nên bạn chỉ cần Node.js trên máy để chạy script.

```powershell
docker compose version
node --version
node scripts/setup-env.mjs
```

Script tạo `backend/.env`, `.env` và `frontend/.env.local` nếu thiếu, rồi điền các khóa và mật khẩu còn trống. Nó giữ giá trị đang dùng. Các file cấu hình thật được Git bỏ qua. Các file `.env.example` là mẫu để đối chiếu tên biến.

| File | Bạn cần biết gì? |
| --- | --- |
| `backend/.env` | `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` cho Core. `JWT_SECRET` ký token và được Compose truyền cùng giá trị cho Notification Service. `DEMO_SEED_PASSWORD` được Flyway V2 dùng khi nạp tài khoản mẫu lần đầu. |
| `.env` ở thư mục gốc | `RABBITMQ_USER` và `RABBITMQ_PASSWORD` cho broker. Các biến `NOTIFICATION_DB_*` cấu hình MySQL. `NOTIFICATION_MAIL_ENABLED=false` đủ để học luồng thông báo trên web. |
| `frontend/.env.local` | Dùng khi chạy Next.js trực tiếp. Compose cấp sẵn URL cho container frontend. |

Nếu `backend/.env` đã có từ trước và thiếu `DEMO_SEED_PASSWORD`, script giữ nguyên cách đăng nhập hiện tại. Đổi mật khẩu ở file sau khi V2 đã chạy sẽ không đổi mật khẩu tài khoản trong cơ sở dữ liệu. Hãy dùng tài khoản đang đăng nhập được hoặc đăng ký tài khoản mới.

### 2.2. Khởi động và kiểm tra dịch vụ

```powershell
docker compose up -d --build
docker compose ps
```

Tệp `docker-compose.yml` tự nạp `backend/.env` và `.env` cho các dịch vụ. Lần đầu cần thời gian tải image, tải phụ thuộc Java và tạo bảng. Trong `docker compose ps`, kiểm tra các dịch vụ đang chạy và tìm lỗi ở cột trạng thái. PostgreSQL, RabbitMQ và MySQL có healthcheck.

| Dịch vụ | Truy cập từ máy | Tên hoặc cổng trong Docker |
| --- | --- | --- |
| Frontend | `http://localhost:3000` | `frontend:3000` |
| Core Backend | `http://localhost:8080` | `backend:8080` |
| Notification Service | `http://localhost:8081` | `notification-service:8081` |
| PostgreSQL | `localhost:5432` | `postgres:5432` |
| MySQL thông báo | `localhost:3307` | `notification-mysql:3306` |
| RabbitMQ | `localhost:5672`, quản trị tại `http://localhost:15672` | `rabbitmq:5672` |

Chạy các lệnh Docker bên dưới tại thư mục gốc.

```powershell
docker compose logs --tail 80 backend notification-service
curl.exe -i http://localhost:8081/api/v1/notifications
```

Với lệnh `curl.exe` chưa gắn phiên đăng nhập, `HTTP 401` là kết quả mong đợi. Điều đó cho biết cổng `8081` đã trả lời và API yêu cầu xác thực. Nếu lệnh báo không kết nối được, xem `docker compose ps` và log của service trước khi mở web.

## 3. Thực hành lần đầu qua trang web

1. Mở [trang đăng nhập](http://localhost:3000/login). Với bộ dữ liệu demo vừa nạp, dùng `0900000004` cho khách thuê, `0900000003` cho chủ xe và mật khẩu `DEMO_SEED_PASSWORD` trong `backend/.env`.
2. Cấu hình VNPay Sandbox theo [README](README.md). Đăng nhập với khách thuê. Nếu giấy tờ cá nhân chưa được duyệt, nộp tại **Hồ sơ** và duyệt ở trang quản trị. Sau đó tạo đơn mới cho khung giờ trống. Các đơn `GORIDE-DEMO-001` đến `GORIDE-DEMO-004` dùng để xem lịch sử.
3. Ghi lại **mã đơn**, bấm **Thanh toán cọc qua VNPay** trong chi tiết đơn và hoàn tất giao dịch trên Sandbox. Khi GoRide xác nhận cọc, đơn chuyển thành **Đã xác nhận**.
4. Chờ vài giây rồi mở [trang thông báo](http://localhost:3000/notifications). Kiểm tra thông báo xác nhận cọc và bấm **Đánh dấu đã đọc**. Trang lấy dữ liệu khi mở hoặc tải lại. Nếu đang đứng sẵn ở trang thông báo, hãy tải lại sau khi tạo sự kiện.
5. Mở cửa sổ ẩn danh và đăng nhập với chủ xe. Truy cập trang thông báo để thấy thông báo dành cho chủ xe của cùng chuyến. Tiêu đề, người nhận và `eventId` của hai thông báo có thể khác nhau. Nếu bạn tạo đơn mới, chủ xe có thể thấy thêm thông báo **Yêu cầu thuê xe mới**.
6. Muốn kiểm tra request của giao diện, mở DevTools → **Network** → **Fetch/XHR**, tải lại trang rồi chọn request `/api/backend/notifications`. Tab **Response** hiển thị danh sách JSON. Sau khi đánh dấu đã đọc, tìm request `PATCH` có đường dẫn kết thúc bằng `/read` hoặc `/read-all`.

### Theo dõi cùng một sự kiện bằng SQL

Dùng hai cửa sổ PowerShell ở thư mục gốc. Các lệnh dùng tên database và người dùng mặc định. Nếu đã cấu hình khác, dùng giá trị tương ứng trong `backend/.env` hoặc `.env`.

**Cửa sổ PostgreSQL.** Mở chương trình `psql` trong container.

```powershell
docker compose exec postgres psql -U postgres -d vehicle_rental_db
```

Tại dấu nhắc `psql`, dán câu SQL dưới đây và thay `MA_DON_VUA_TAO` bằng mã đơn vừa ghi lại. Các giao dịch được nạp sẵn bằng Flyway không phát thông báo đặt cọc mới.

```sql
SELECT b.booking_code, b.status AS booking_status,
       o.event_id, o.event_type, o.status AS outbox_status,
       o.payload::jsonb ->> 'userId' AS recipient_id, o.retry_count
FROM bookings b
JOIN outbox_events o ON o.aggregate_type = 'BOOKING' AND o.aggregate_id = b.id
WHERE b.booking_code = 'MA_DON_VUA_TAO'
ORDER BY o.id DESC;
```

Sau khi xác nhận cọc thành công, sẽ có hai dòng `BOOKING_CONFIRMED`, tương ứng hai người nhận. Khi broker đã nhận và định tuyến được, `outbox_status` là `PUBLISHED`. Chép `event_id` của một dòng để kiểm tra MySQL. Gõ `\q` để thoát `psql`.

**Cửa sổ MySQL.** Mở chương trình `mysql` trong container. Khi được hỏi mật khẩu, dùng `NOTIFICATION_DB_PASSWORD` trong `.env` ở thư mục gốc.

```powershell
docker compose exec notification-mysql mysql -u goride_notifications -p goride_notifications
```

Thay `EVENT_ID_CUA_BAN` trong câu SQL bằng mã đã chép. Bạn sẽ thấy một dòng cho cùng mã nếu Notification Service đã nhận và lưu xong. `is_read` là `0` trước khi đánh dấu và `1` sau khi bấm trên web.

```sql
SELECT i.event_id, i.status AS inbox_status, i.email_status,
       n.id AS notification_id, n.user_id, n.title, n.is_read
FROM inbox_messages i
JOIN notifications n ON n.event_id = i.event_id
WHERE i.event_id = 'EVENT_ID_CUA_BAN';
```

Khi SMTP chưa bật, kết quả bình thường là `inbox_status=PROCESSED` và `email_status=SKIPPED`. Gõ `exit` để thoát MySQL.

## 4. Điều gì xảy ra từ lúc bấm thanh toán đến lúc thấy thông báo?

1. **Core xác nhận nghiệp vụ.** `PaymentService.completeDeposit()` cập nhật thanh toán và đơn. Hàm gọi `NotificationService.create()` một lần cho từng người nhận. `Propagation.MANDATORY` buộc lệnh ghi Outbox tham gia transaction đang có. Nếu một thao tác làm transaction rollback, thay đổi đơn và các bản ghi Outbox cùng bị hủy.
2. **Relay nhận việc từ Outbox.** Sau khi transaction commit, `OutboxRelay.relay()` có thể nhìn thấy sự kiện `PENDING`. Mặc định relay nghỉ 3 giây giữa các lượt, xử lý tối đa 50 bản ghi trong một lượt và khóa từng dòng bằng `FOR UPDATE SKIP LOCKED`. Nếu nhiều instance Core chạy cùng lúc, instance khác bỏ qua dòng đang được khóa.
3. **RabbitMQ nhận và định tuyến.** Relay gửi JSON bền vững vào topic exchange `goride.events`. Binding `goride.notification.#` đưa bản tin tới `notification.events.queue`. Relay chỉ ghi `PUBLISHED` sau khi broker xác nhận và không trả lại bản tin do không tìm được queue. `PUBLISHED` vì vậy cho biết bản tin đã qua chặng gửi, còn trạng thái phía MySQL cho biết kết quả xử lý. [Spring AMQP Publisher Confirms](https://docs.spring.io/spring-amqp/reference/amqp/template.html)
4. **Consumer lưu Inbox và thông báo.** `NotificationInbox.receive()` đọc JSON, kiểm tra các trường, chèn Inbox và ghi một dòng `notifications` cùng transaction MySQL. Nếu lỗi lúc ghi thông báo, dòng Inbox vừa chèn cùng rollback. Khi commit xong, listener có thể ACK bản tin. Nếu nhận lại mã `eventId` đã xử lý, khóa duy nhất `event_id` nhận ra bản tin lặp. Consumer kết thúc thành công và không ghi thêm thông báo.
5. **Worker lo việc gửi thư.** Nếu bật email, loại sự kiện được hỗ trợ và hồ sơ có email liên hệ, Inbox ghi `email_status=PENDING`. Worker lấy việc sau khi nó đã được commit, giành quyền gửi bằng cách đổi `PENDING` sang `SENDING`, rồi gửi HTML qua SMTP. Kết quả gửi thư cập nhật riêng. Người dùng vẫn xem được thông báo nếu SMTP lỗi.
6. **Frontend đọc dữ liệu.** Trang thông báo gọi proxy của Next.js. Proxy đọc cookie `goride_session`, chuyển token thành Bearer JWT và gửi request đến Notification Service. Service dùng `sub` trong token để xác định `userId` rồi truy vấn MySQL theo ID đó. Việc mở trang không cần đợi email được gửi.

Điều gì xảy ra nếu relay gửi thành công nhưng Core dừng trước lúc ghi `PUBLISHED`? Sau khi khởi động lại, relay có thể gửi lại cùng `eventId`. Đây là lý do luồng dùng **at-least-once** và cần Inbox chống trùng. Nếu consumer nhận bản tin nhưng xử lý lỗi, Spring AMQP thử lại tối đa ba lần ngoài lần xử lý đầu. Khi vẫn lỗi, consumer từ chối bản tin và RabbitMQ chuyển nó qua `goride.events.dlx` vào `notification.events.dlq`. Trường hợp relay gửi lỗi được xử lý riêng trong PostgreSQL và giữ bản ghi ở `FAILED` sau lần thứ 10.

| Nơi xem | Trạng thái cần nhận biết |
| --- | --- |
| PostgreSQL Outbox | `PENDING` đang chờ gửi hoặc chờ đến `next_attempt_at`. `PUBLISHED` nghĩa là RabbitMQ đã nhận và định tuyến. `FAILED` cần người vận hành kiểm tra trước khi thử lại. |
| RabbitMQ | `Ready` đếm bản tin còn chờ. `Unacked` đếm bản tin đã giao cho consumer và đang chờ xác nhận. DLQ giữ các bản tin đã bị từ chối sau khi xử lý lỗi. |
| MySQL Inbox | `RECEIVED` được ghi và đổi thành `PROCESSED` trong cùng transaction. Truy vấn từ một cửa sổ khác thường chỉ thấy `PROCESSED` sau commit. |

### Ba mã nhận diện dễ nhầm

| Mã | Ví dụ | Dùng để làm gì? |
| --- | --- | --- |
| `booking_code` | `GORIDE-DEMO-001` | Mã đơn hiển thị trên web. Dùng để tìm một chuyến cụ thể. |
| `eventId` trong JSON và `event_id` trong SQL | `45871cfb-a843-4b85-8fc0-b0c095395987` | Tìm cùng một sự kiện trong Outbox, payload RabbitMQ, Inbox và thông báo. Một đơn có thể có nhiều sự kiện. |
| `notifications.id` | `17` | ID của dòng thông báo trong MySQL. Proxy dùng mã này trong đường dẫn đánh dấu đã đọc. |

Dưới đây là hình dạng của bản tin sau khi xác nhận cọc cho **một** người nhận. Giá trị minh họa giúp đọc payload. Khi thử gửi lặp, lấy JSON thật từ Outbox để giữ đúng `eventId`.

```json
{
  "eventId": "45871cfb-a843-4b85-8fc0-b0c095395987",
  "eventType": "BOOKING_CONFIRMED",
  "userId": 4,
  "title": "Đơn thuê đã được xác nhận",
  "content": "Bạn có thể xem chuyến đi trong GoRide.",
  "referenceType": "BOOKING",
  "referenceId": 12,
  "isRead": false,
  "createdAt": "2026-12-09T17:00:00",
  "recipientEmail": "renter@goride.test"
}
```

## 5. Đọc mã nguồn và thêm loại thông báo

### 5.1. Mở các file theo thứ tự xây dựng

| Bước | File | Đọc phần nào trước? |
| --- | --- | --- |
| 1. Tạo bảng Outbox | [V1__init_schema.sql](backend/src/main/resources/db/migration/V1__init_schema.sql) | Tìm bảng `outbox_events` với `event_id` duy nhất, `status` và `next_attempt_at`. PostgreSQL lưu các cột này để relay biết việc nào còn chờ. |
| 2. Phát sự kiện nghiệp vụ | [PaymentService.java](backend/src/main/java/com/nhkhanh/backend/service/PaymentService.java) và [NotificationService.java](backend/src/main/java/com/nhkhanh/backend/service/NotificationService.java) | Tìm `completeDeposit` và `create`. Xem cách chọn người nhận, tiêu đề, nội dung, tham chiếu tới đơn và tạo JSON. |
| 3. Gửi lên RabbitMQ | [OutboxRelay.java](backend/src/main/java/com/nhkhanh/backend/service/OutboxRelay.java) và [NotificationQueues.java](notification-service/src/main/java/com/nhkhanh/notification/NotificationQueues.java) | Tìm `publishNext`, `publish` và `notificationTopology`. Xem cách chọn việc, đợi xác nhận và gắn queue với routing key. |
| 4. Nhận và lưu | [V1 MySQL](notification-service/src/main/resources/db/migration/V1__init_inbox_and_notifications.sql), [NotificationEvent.java](notification-service/src/main/java/com/nhkhanh/notification/NotificationEvent.java), [NotificationInbox.java](notification-service/src/main/java/com/nhkhanh/notification/NotificationInbox.java) | Tìm unique key `event_id`, `validate` và `receive`. Quan sát thứ tự ghi Inbox, ghi thông báo và cập nhật `PROCESSED`. |
| 5. Gửi thư | [NotificationEmailWorker.java](notification-service/src/main/java/com/nhkhanh/notification/NotificationEmailWorker.java) và [application.yaml](notification-service/src/main/resources/application.yaml) | Tìm `sendPending`, `send` và cấu hình SMTP. So sánh `SENDING` với `SENT` và `FAILED`. |
| 6. Trả lên web | [NotificationSecurity.java](notification-service/src/main/java/com/nhkhanh/notification/NotificationSecurity.java), [NotificationController.java](notification-service/src/main/java/com/nhkhanh/notification/NotificationController.java), [API proxy Next.js](frontend/src/app/api/backend/%5B...path%5D/route.ts) | Tìm `JwtFilter`, các phương thức `list`, `read` và biến `NOTIFICATION_API_URL`. |

| Sự kiện hiện có | Người nhận | Kênh |
| --- | --- | --- |
| `BOOKING_CREATED` | Chủ xe | Web |
| `BOOKING_CONFIRMED` | Khách thuê và chủ xe, mỗi người một sự kiện | Web và email nếu bật |
| `BOOKING_CANCELLED` | Chủ xe khi khách hủy, khách thuê khi chủ xe hủy | Web và email nếu bật |
| `CONTRACT_CREATED` / `CONTRACT_AGREED` | Khách thuê khi tạo hợp đồng, bên còn lại khi một bên đồng ý | Web. `CONTRACT_AGREED` có email nếu bật |
| `HANDOVER_READY` / `HANDOVER_CONFIRMED` | Khách thuê khi cần xác nhận, chủ xe khi khách xác nhận | Web |
| `PAYOUT_COMPLETED` | Chủ xe | Web và email nếu bật |
| `REVIEW` / `KYC_REVIEWED` / `ACCOUNT_STATUS` | Chủ xe nhận đánh giá, người nhận kết quả xác minh giấy tờ cá nhân hoặc người có thay đổi trạng thái tài khoản | Web |

### 5.2. Khi cần thêm một sự kiện

1. Chọn thao tác nghiệp vụ đã có transaction. Đặt sự kiện sau bước xác nhận thay đổi trạng thái. Nếu thao tác có thể gọi lại, kiểm tra chỗ nào đảm bảo trạng thái chỉ thực sự chuyển một lần. Inbox chỉ chống lặp cùng `eventId`. Hai lời gọi `create()` sinh hai ID và được coi là hai sự kiện.
2. Gọi `notifications.create(recipient, type, title, content, referenceType, referenceId)`. Dùng mã loại chữ hoa có dấu gạch dưới như `BOOKING_CONFIRMED`. `referenceType=BOOKING` với `referenceId` là ID đơn giúp API trả `bookingId` để frontend mở chi tiết chuyến.
3. Nếu cần email, thêm loại mới vào danh sách email ở cả `NotificationService.java` của Core và `NotificationEvent.java` của Notification Service. Core chỉ đưa email người nhận vào payload cho loại được hỗ trợ. Khởi động lại cả hai ứng dụng sau khi sửa.
4. Tạo sự kiện trên web và lần theo một `eventId` từ PostgreSQL tới MySQL. Thử gửi lại đúng payload theo mục 8 để kiểm tra deduplication.

### 5.3. API đang phục vụ trang thông báo

| Method | Qua proxy Next.js tại cổng `3000` | Gọi trực tiếp Notification Service tại cổng `8081` | Kết quả |
| --- | --- | --- | --- |
| GET | `/api/backend/notifications` | `/api/v1/notifications` | `200` và mảng thông báo của mình, mới nhất trước |
| GET | `/api/backend/notifications/unread-count` | `/api/v1/notifications/unread-count` | `200` và JSON dạng `{"unreadCount": 2}` |
| PATCH | `/api/backend/notifications/{id}/read` | `/api/v1/notifications/{id}/read` | `200` và thông báo đã đọc. ID không thuộc tài khoản trả `404` |
| PATCH | `/api/backend/notifications/read-all` | `/api/v1/notifications/read-all` | `204` và không có nội dung phản hồi |

Khi gọi qua proxy, dùng phiên đăng nhập của trình duyệt. Khi gọi thẳng cổng `8081` từ Postman, truyền `Authorization: Bearer <access-token>` lấy từ phản hồi đăng nhập trực tiếp của Core. Cả hai dịch vụ sử dụng cùng `JWT_SECRET`. Vì Notification Service xác thực JWT độc lập, việc khóa tài khoản ở Core không thu hồi ngay token đã cấp. Token cũ vẫn có thể dùng tại service này cho đến khi hết hạn.

Để quan sát hai chặng trong Postman, gửi `POST http://localhost:8080/api/v1/auth/login`, chọn **Body → raw → JSON** và điền `{"phone":"0900000004","password":"MAT_KHAU_TAI_KHOAN_THU"}`. Chép giá trị `accessToken` trả về. Tạo request `GET http://localhost:8081/api/v1/notifications/unread-count`, chọn **Authorization → Bearer Token** và dán token. Nếu thử cùng request mà bỏ token, kết quả mong đợi là `401`.

## 6. Chạy ứng dụng trực tiếp để học và đặt breakpoint

Cách này chạy PostgreSQL, RabbitMQ và MySQL trong Docker. Java 21 và Node.js chạy trên máy. Kiểm tra `java -version` và chọn JDK 21 trong IntelliJ. Dùng cửa sổ PowerShell riêng cho từng ứng dụng vì mỗi lệnh chạy server sẽ giữ cửa sổ của nó.

1. Từ thư mục gốc, chạy `node scripts/setup-env.mjs`. Nếu đang chạy toàn bộ stack, dừng ba ứng dụng trước rồi giữ các dịch vụ dữ liệu.

   ```powershell
   docker compose stop frontend backend notification-service
   docker compose up -d postgres rabbitmq notification-mysql
   ```

2. Mở `backend/.env`. Đặt `DB_HOST=localhost`, `POSTGRES_PORT=5432`, `RABBITMQ_HOST=localhost` và `RABBITMQ_PORT=5672`. Sao chép `RABBITMQ_USER` và `RABBITMQ_PASSWORD` từ `.env` gốc. Trong cửa sổ Core, chạy:

   ```powershell
   cd backend
   .\mvnw.cmd spring-boot:run
   ```

3. Mở cửa sổ mới ở thư mục gốc. Đặt các biến dưới đây bằng giá trị trong file thật. Nếu bạn đổi tên database hoặc người dùng MySQL, đặt thêm `NOTIFICATION_DB_NAME` và `NOTIFICATION_DB_USER` theo `.env` gốc.

   ```powershell
   $env:JWT_SECRET = '<JWT_SECRET trong backend/.env>'
   $env:RABBITMQ_USER = 'goride'
   $env:RABBITMQ_PASSWORD = '<RABBITMQ_PASSWORD trong .env gốc>'
   $env:NOTIFICATION_DB_PASSWORD = '<NOTIFICATION_DB_PASSWORD trong .env gốc>'
   .\backend\mvnw.cmd -f notification-service/pom.xml spring-boot:run
   ```

   Trong IntelliJ, mở `notification-service/pom.xml` như module Maven và tạo cấu hình chạy cho `com.nhkhanh.notification.NotificationApplication`. Nhập các biến ở trên vào **Environment variables**. Nếu chạy Core qua IntelliJ, đặt **Working directory** là `backend` để đọc đúng `backend/.env`. Có thể đặt breakpoint ở `NotificationService.create()` rồi ở `NotificationInbox.receive()` để quan sát hai chặng.

4. Mở cửa sổ frontend từ thư mục gốc. Kiểm tra file `frontend/.env.local` được chuẩn bị ở bước 1. Các giá trị mặc định là `NEXT_PUBLIC_API_URL=http://localhost:8080/api/v1`, `NOTIFICATION_API_URL=http://localhost:8081` và `NEXT_PUBLIC_DEMO_MODE=false`. Chế độ demo frontend dùng dữ liệu trong trình duyệt.

   ```powershell
   cd frontend
   npm ci
   npm run dev
   ```

## 7. Bật email Gmail SMTP

1. Chạy thành công một thông báo chỉ trên web theo mục 3 để xác nhận Core, RabbitMQ và MySQL đã nối được.
2. Với tài khoản Google dành cho thử nghiệm, bật xác minh hai bước rồi tạo **App Password** nếu tài khoản hỗ trợ. Một số tài khoản tổ chức hoặc chế độ bảo mật sẽ ẩn mục này. Dùng App Password thay cho mật khẩu đăng nhập Gmail. [Google Account Help](https://support.google.com/accounts/answer/185833)
3. Sửa `.env` ở thư mục gốc nếu chạy Docker. Nếu chạy Notification Service trực tiếp, nhập cùng biến vào cửa sổ PowerShell của service hoặc Run Configuration của IntelliJ.

   ```dotenv
   NOTIFICATION_MAIL_ENABLED=true
   NOTIFICATION_SMTP_HOST=smtp.gmail.com
   NOTIFICATION_SMTP_PORT=587
   NOTIFICATION_SMTP_USER=your-address@gmail.com
   NOTIFICATION_SMTP_PASSWORD=your_app_password
   NOTIFICATION_SMTP_AUTH=true
   NOTIFICATION_SMTP_STARTTLS=true
   ```

4. Với Docker, chạy `docker compose up -d notification-service` để nạp cấu hình mới. Với IntelliJ hoặc PowerShell, khởi động lại Notification Service. Core đưa email liên hệ ở thời điểm phát sự kiện vào payload. Địa chỉ mẫu `@goride.test` dùng để minh họa. Hãy thử với tài khoản GoRide có email liên hệ mà bạn kiểm soát và tạo **sự kiện mới** thuộc nhóm hỗ trợ email.
5. Dùng truy vấn MySQL ở mục 3 để xem `email_status`. Nếu là `SENT`, worker đã nhận phản hồi gửi thành công từ SMTP. Kiểm tra thêm thư đến và thư rác ở hộp thư nhận.

**Nếu dùng tài khoản khách thuê mẫu để thử email.** Form đăng ký bằng số điện thoại hiện không nhập email liên hệ. Trong cơ sở dữ liệu demo trên máy, mở `psql` theo mục 3 và cập nhật email của đúng tài khoản thử. Thay `your-recipient@example.com` bằng hộp thư bạn kiểm soát. Lệnh `RETURNING` cho biết dòng đã thay đổi. Thực hiện bước này trước khi tạo sự kiện.

```sql
UPDATE users u
SET contact_email = 'your-recipient@example.com'
FROM accounts a
WHERE u.account_id = a.id AND a.phone = '0900000004'
RETURNING u.id, u.contact_email;
```

| Trạng thái email | Ý nghĩa |
| --- | --- |
| `SKIPPED` | Kênh email đang tắt, thiếu địa chỉ hoặc loại sự kiện chỉ hiển thị trên web. Bật email sau đó chỉ áp dụng cho sự kiện mới. |
| `PENDING` | Inbox đã ghi yêu cầu gửi. Worker chưa nhận việc. |
| `SENDING` | Một worker đã giành quyền gửi. Nếu service dừng ở đây, kiểm tra phía máy chủ thư trước khi thử gửi lại vì SMTP có thể đã nhận thư. |
| `SENT` | Worker gửi thành công và ghi `email_sent=1`. |
| `FAILED` | Worker ghi nhận lần gửi thất bại. Thông báo trên web vẫn tồn tại. Worker không tự gửi lại từ `SENDING` hoặc `FAILED`. |

SMTP không cung cấp việc gửi đúng một lần xuyên qua sự cố mạng. Chống trùng ở đây bảo đảm việc giao lại cùng bản tin RabbitMQ không tạo thêm yêu cầu gửi email trong hệ thống.

## 8. Các bài thực hành kiểm tra hệ thống

### Bài 1. Dừng RabbitMQ rồi xác nhận cọc

1. Cấu hình VNPay Sandbox và mở một đơn mới còn thời gian giữ chỗ.
2. Chạy `docker compose stop rabbitmq`. Trên web bấm **Thanh toán cọc qua VNPay** và hoàn tất giao dịch trên Sandbox.
3. Đơn chuyển thành **Đã xác nhận**. Dùng PostgreSQL ở mục 3 để thấy Outbox `PENDING`. Nếu đợi một lượt relay, `retry_count` sẽ tăng.
4. Chạy `docker compose start rabbitmq` rồi chờ broker sẵn sàng và đến thời điểm `next_attempt_at`. Chạy lại truy vấn để thấy `PUBLISHED`. Tải lại trang thông báo và kiểm tra MySQL có `PROCESSED`.

### Bài 2. Publish lại đúng một bản tin ba lần

1. Trong PostgreSQL, tìm một sự kiện đã `PUBLISHED` và đã có một dòng MySQL. Lấy cả `routing_key` lẫn `payload` bằng lệnh sau.

   ```sql
   SELECT routing_key, payload
   FROM outbox_events
   WHERE event_id = 'EVENT_ID_CUA_BAN';
   ```

2. Mở [RabbitMQ Management](http://localhost:15672). Đăng nhập bằng `RABBITMQ_USER` và `RABBITMQ_PASSWORD` trong `.env` gốc.
3. Vào **Exchanges** → **goride.events** → **Publish message**. Điền **Routing key** bằng giá trị vừa lấy. Dán toàn bộ JSON vào **Payload**, giữ nguyên `eventId` và để kiểu mã hóa `string`. Bấm **Publish message** ba lần.
4. Chạy lại truy vấn MySQL ở mục 3. Cùng `eventId` vẫn chỉ trả một dòng, `notification_id` và kết quả email giữ nguyên.

### Bài 3. Gửi JSON hỏng và xem DLQ

1. Trong cùng màn hình **Publish message**, điền routing key `goride.notification.invalid` và payload `{bad-json`.
2. Sau lần xử lý đầu và tối đa ba lượt retry, mở **Queues and Streams** → **notification.events.dlq**. Quan sát bộ đếm **Ready** tăng. Để kiểm tra nội dung mà vẫn giữ bản tin, chọn **Get messages** với chế độ **Requeue**.
3. Xem nguyên nhân trong `docker compose logs --tail 100 notification-service`. Khi gặp dữ liệu thật, sửa nguyên nhân trước khi phát lại. Nếu sự kiện hợp lệ vẫn chưa được xử lý, giữ `eventId` cũ khi publish lại để Inbox tiếp tục chống trùng.

### Bài 4. Thử SMTP lỗi trong môi trường phát triển

1. Bật email rồi tạm trỏ `NOTIFICATION_SMTP_HOST` đến máy chủ thử không nhận kết nối. Giữ địa chỉ người gửi và người nhận hợp lệ, sau đó nạp lại cấu hình service.
2. Tạo mới thông báo thuộc loại hỗ trợ email. Kiểm tra Inbox đã `PROCESSED`, email chuyển `FAILED` và thông báo vẫn hiện trên web.
3. Khôi phục cấu hình SMTP. Tạo một sự kiện mới để thử lại luồng gửi.

## 9. Tìm lỗi theo chặng

| Dấu hiệu | Kiểm tra trước |
| --- | --- |
| Compose báo thiếu biến hoặc đăng nhập MySQL/RabbitMQ thất bại | Chạy lại `node scripts/setup-env.mjs` tại thư mục gốc. Tài khoản của MySQL/RabbitMQ đã khởi tạo trên volume cũ giữ mật khẩu cũ khi bạn chỉ sửa file env. |
| Port `3307`, `5672`, `8081` hoặc `3000` đang được dùng | Dừng bản chạy trực tiếp hoặc container thử đang giữ cổng. Dùng `docker ps` để tìm container đã publish cổng. |
| Core không khởi động vì lỗi `Only Google Gemini Free Tier model` | Đối chiếu `GEMINI_MODEL` trong `backend/.env` với `backend/.env.example`. |
| Đơn đã xác nhận, PostgreSQL không có dòng `BOOKING_CONFIRMED` cho đơn | Kiểm tra mã đơn, nhánh nghiệp vụ vừa chạy và log Core. Một đơn đã xác nhận từ trước sẽ không tạo thêm sự kiện xác nhận cọc khi tải lại trang. |
| Outbox còn `PENDING` hoặc `FAILED` | Xem `retry_count`, `next_attempt_at` và `last_error`. Kiểm tra broker đang chạy, service đã khai báo queue và binding, Core dùng đúng thông tin RabbitMQ. |
| Outbox `PUBLISHED`, MySQL chưa có Inbox | Xem các bộ đếm `Ready`, `Unacked` và số consumer ở queue chính, xem DLQ và log Notification Service. |
| MySQL có thông báo, web trống hoặc lỗi `401`/`502` | Tải lại trang, xác nhận đúng tài khoản, kiểm tra `NOTIFICATION_API_URL`, `NEXT_PUBLIC_DEMO_MODE`, log frontend và JWT chung. `401` thường liên quan phiên đăng nhập, `502` thường liên quan kết nối tới service. |
| Thông báo có trên web, không có email | Kiểm tra `email_status`, loại sự kiện, email liên hệ tại lúc phát, cấu hình SMTP và thư rác. |

Khi `email_status` là `FAILED`, chạy `docker compose logs --since 15m notification-service` và tìm theo `event_id`. Dòng `SMTP attempt failed` ghi loại lỗi bên trong và mã `smtpCode`, `enhancedStatus` nếu máy chủ SMTP trả về. Log giữ địa chỉ nhận và nội dung phản hồi gốc ngoài phần chẩn đoán.

Tra cứu chi tiết một sự kiện trong PostgreSQL:

```sql
SELECT event_id, status, retry_count, next_attempt_at, last_error, published_at
FROM outbox_events
WHERE event_id = 'EVENT_ID_CUA_BAN';
```

Nếu đã sửa lỗi broker, người vận hành có thể đưa **một sự kiện cụ thể** từ `FAILED` về `PENDING`. Giữ nguyên mã để consumer vẫn nhận ra bản tin đã từng xử lý.

```sql
UPDATE outbox_events
SET status = 'PENDING', retry_count = 0, next_attempt_at = NOW(), last_error = NULL
WHERE status = 'FAILED' AND event_id = 'EVENT_ID_CUA_BAN';
```

### Khởi động lại, cập nhật schema và giữ dữ liệu

- Dùng `docker compose stop` để dừng và `docker compose up -d` để chạy lại. Có thể xem log liên tục với `docker compose logs -f backend notification-service rabbitmq`. Nhấn `Ctrl+C` để thoát chế độ xem log.
- Core dùng Flyway V1 để tạo schema PostgreSQL gồm cả `outbox_events` và V2 để nạp dữ liệu mẫu. Notification Service dùng migration riêng để tạo Inbox và bảng thông báo trên MySQL. Bộ migration gộp của Core dùng cho database mới.
- PostgreSQL, MySQL và RabbitMQ dùng volume riêng. `down -v` xóa dữ liệu lưu trong các volume của stack, gồm cả ảnh xe và ảnh giấy tờ cá nhân. Nếu thực sự cần dựng lại bộ demo, hãy sao lưu và xử lý PostgreSQL, MySQL và RabbitMQ cùng nhau. Dữ liệu thông báo cũ có thể gắn nhầm người nếu giữ MySQL cũ rồi để PostgreSQL mới dùng lại cùng ID.
- Payload của sự kiện quan trọng có thể chứa email liên hệ. Giữ mật khẩu, JWT và payload thật ngoài Git. Dùng tài khoản thử khi thực hành trong RabbitMQ Management.
