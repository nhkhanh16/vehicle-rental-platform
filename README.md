# Vehicle Rental Platform

Hệ thống backend cho nền tảng thuê xe, viết bằng Spring Boot và PostgreSQL.

## Yêu cầu

- Java 21
- Docker & Docker Compose

## Cài đặt và chạy dự án

1. Tạo file biến môi trường từ file mẫu (nếu chưa có):

```bash
cp backend/.env.example backend/.env
```

2. Khởi động PostgreSQL bằng Docker tại thư mục gốc:

```bash
docker compose up -d postgres
```

3. Chạy ứng dụng Backend:

Mở thư mục backend bằng IntelliJ IDEA, tìm file BackendApplication.java và bấm Run.

Hoặc chạy trực tiếp bằng terminal:

```bash
cd backend
./mvnw spring-boot:run
```

Nếu dùng Windows PowerShell hoặc CMD thì chạy lệnh .\mvnw.cmd spring-boot:run.

## Chạy toàn bộ bằng Docker

Trường hợp muốn build và chạy cả database lẫn backend trong container:

```bash
docker compose up -d --build
```

## Kiểm tra sau khi chạy

- Health check: http://localhost:8080/api/v1/health
- Swagger UI: http://localhost:8080/swagger-ui/index.html

## Ghi chú

- Bảng trong database sẽ tự động được tạo thông qua Hibernate (ddl-auto: update).
- Nếu muốn xóa toàn bộ dữ liệu cũ để làm lại từ đầu:

```bash
docker compose down -v
docker compose up -d postgres
```