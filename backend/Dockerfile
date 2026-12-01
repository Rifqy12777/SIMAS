# Multi-stage Dockerfile for Go Gin Backend
FROM golang:1.22-alpine AS builder

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache git ca-certificates

# Cache dependencies
COPY go.mod go.sum ./
RUN go mod download

# Copy source code
COPY . .

# Build statically linked binary
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o simas-api ./cmd/api

# Final minimal production image
FROM alpine:3.19

WORKDIR /app

RUN apk --no-cache add ca-certificates tzdata curl && \
    addgroup -S appgroup && adduser -S appuser -G appgroup

# Set timezone
ENV TZ=Asia/Jakarta

COPY --from=builder /app/simas-api .
COPY --from=builder /app/migrations ./migrations

# Create storage directory for letter documents
RUN mkdir -p /app/storage/documents && \
    chown -R appuser:appgroup /app

USER appuser

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:8080/health || exit 1

CMD ["./simas-api"]
