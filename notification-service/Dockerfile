FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /app
COPY backend/.mvn/ .mvn
COPY backend/mvnw ./
COPY notification-service/pom.xml ./
RUN sh ./mvnw dependency:go-offline
COPY notification-service/src ./src
RUN sh ./mvnw package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "app.jar"]
