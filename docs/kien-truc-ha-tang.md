# GoRide — Sơ đồ kiến trúc và hạ tầng

Container Diagram theo kiểu C4. Ranh giới **Docker Compose** bao gồm sáu dịch vụ. Kho tệp và các volume thuộc hạ tầng lưu trữ. Các hệ thống tích hợp nằm ngoài ranh giới GoRide.

```mermaid
%%{init: {"theme":"base","flowchart":{"htmlLabels":true,"curve":"linear","nodeSpacing":26,"rankSpacing":52,"useMaxWidth":false,"wrappingWidth":260},"themeVariables":{"fontFamily":"Segoe UI, Arial, sans-serif","fontSize":"15px","lineColor":"#485D73","textColor":"#13273A","edgeLabelBackground":"#ffffff","clusterBkg":"#F2F7FA","clusterBorder":"#B7C9D9"}}}%%
flowchart TB
    PEOPLE(["<b>Người dùng GoRide</b><br/>Khách thuê · Chủ xe · Nhân viên · Admin"])

    subgraph GORIDE["GoRide · Docker Compose"]
        FE["<b>Frontend</b> · Next.js · :3000<br/>Giao diện web và API proxy"]
        CORE["<b>Core Backend</b> · :8080<br/>Spring Boot · Nghiệp vụ thuê xe<br/>JasperReports · Hợp đồng PDF"]
        PG[("<b>PostgreSQL 16</b> · :5432<br/>Nghiệp vụ + Outbox<br/>postgres_data")]
        RMQ["<b>RabbitMQ</b> · :5672<br/>goride.events · Queue và DLQ<br/>rabbitmq_data"]
        NS["<b>Notification Service</b> · :8081<br/>Spring Boot · Consumer và API"]
        MY[("<b>MySQL 8.4</b> · :3306<br/>Inbox + thông báo<br/>notification_mysql_data")]
        FILES[("<b>Kho tệp của Core</b><br/>Ảnh xe · giấy tờ cá nhân<br/>vehicle_image_data · kyc_data")]

        FE -->|"REST nghiệp vụ · JWT"| CORE
        FE -->|"REST thông báo · JWT"| NS
        CORE -->|"Nghiệp vụ + Outbox"| PG
        CORE -->|"Relay · AMQP"| RMQ
        RMQ -->|"Bản tin · AMQP"| NS
        NS -->|"Inbox + thông báo"| MY
        CORE --- FILES
    end

    INTEGRATIONS["<b>API bên ngoài</b><br/>Google Identity · Đăng nhập<br/>Geoapify · Địa chỉ và định tuyến<br/>VNPay Sandbox · Thanh toán thử<br/>Gemini · Trợ lý AI"]
    MAIL["<b>Gmail SMTP</b><br/>Email tùy cấu hình"]

    PEOPLE -->|"HTTP"| FE
    CORE -.->|"HTTPS"| INTEGRATIONS
    NS -.->|"Email HTML"| MAIL

    classDef person fill:#12304A,color:#fff,stroke:#12304A,stroke-width:2px;
    classDef app fill:#DDF4ED,stroke:#20806A,color:#12362F,stroke-width:1.5px;
    classDef data fill:#E6F0FA,stroke:#4C77A2,color:#183653,stroke-width:1.5px;
    classDef queue fill:#FFF0D8,stroke:#A16A24,color:#624013,stroke-width:1.5px;
    classDef ext fill:#F8F7FC,stroke:#88799B,color:#382D4A,stroke-width:1.25px;
    class PEOPLE person;
    class FE,CORE,NS app;
    class PG,MY,FILES data;
    class RMQ queue;
    class INTEGRATIONS,MAIL ext;
    style GORIDE fill:#F5FAFC,stroke:#91ACC2,stroke-width:1.5px
```

## Cổng và lưu trữ

| Container | Cổng trong Docker | Cổng truy cập từ máy | Volume |
| --- | --- | --- | --- |
| Frontend | 3000 | 3000 |  |
| Core Backend | 8080 | 8080 | `vehicle_image_data`, `kyc_data` |
| PostgreSQL | 5432 | 5432 | `postgres_data` |
| RabbitMQ | 5672, 15672 quản trị | 5672, 15672 qua loopback | `rabbitmq_data` |
| Notification Service | 8081 | 8081 qua loopback |  |
| MySQL thông báo | 3306 | 3307 qua loopback | `notification_mysql_data` |

## Cách đọc sơ đồ

- **Đường liền** biểu diễn giao tiếp hoặc gắn kết lưu trữ trong ứng dụng. **Đường đứt** biểu diễn tích hợp bên ngoài. Cổng trên sơ đồ là cổng trong Docker.
- **Luồng HTTP:** Trình duyệt gọi API proxy của Next.js. Proxy chuyển yêu cầu nghiệp vụ đến Core và yêu cầu thông báo đến Notification Service. Core cấp JWT. Notification Service kiểm tra JWT bằng khóa dùng chung. Trình duyệt tải Google Identity và tile bản đồ Geoapify khi cần.
- **Luồng sự kiện:** Core ghi dữ liệu nghiệp vụ và Outbox trong cùng transaction. Relay phát bản tin qua RabbitMQ. Notification Service ghi MySQL Inbox và thông báo trong cùng transaction, nhận diện bản tin lặp theo `event_id`. Bản tin xử lý lỗi sau các lượt thử lại được chuyển vào DLQ.
- **Khởi tạo:** Flyway của Core chạy V1 để tạo PostgreSQL schema và V2 để nạp seed. Flyway của Notification Service chạy V1 để tạo Inbox và bảng thông báo trong MySQL.

Đối chiếu với [Docker Compose](../compose.services.yml), [API proxy Next.js](../frontend/src/app/api/backend/%5B...path%5D/route.ts) và [luồng thông báo](../huongdannoti.md).
