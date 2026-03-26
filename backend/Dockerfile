FROM eclipse-temurin:17-jdk AS build
WORKDIR /app

COPY backend/gradle ./gradle
COPY backend/gradlew backend/build.gradle backend/settings.gradle ./
COPY backend/src ./src
COPY backend/src/main/.env ./src/main/.env

RUN chmod +x gradlew

RUN ./gradlew bootJar -x test --no-daemon

FROM eclipse-temurin:17-jre-jammy
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends gosu \
    && rm -rf /var/lib/apt/lists/* \
    && useradd -m -u 1000 appuser \
    && mkdir -p /var/log/backend

COPY --from=build /app/build/libs/*.jar app.jar
COPY --from=build /app/src/main/.env ./src/main/.env

EXPOSE 8080

ENTRYPOINT ["/bin/sh", "-c", "chown -R appuser:appuser /var/log/backend 2>/dev/null || true; exec gosu appuser java -jar app.jar"]