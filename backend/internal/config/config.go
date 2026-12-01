package config

import (
	"fmt"
	"os"
	"strconv"

	"github.com/joho/godotenv"
)

type Config struct {
	Port                string
	AppEnv              string
	AppURL              string
	DBHost              string
	DBPort              string
	DBUser              string
	DBPassword          string
	DBName              string
	DBSSLMode           string
	DatabaseURL         string
	JWTSecret           string
	JWTRefreshSecret    string
	JWTExpirationMin    int
	JWTRefreshExpireDays int
	StoragePath         string
	MaxUploadSizeMB     int64
	AllowedOrigins      string
}

func LoadConfig() (*Config, error) {
	// Attempt to load .env file if available, ignore error if missing (e.g. in container env)
	_ = godotenv.Load()

	jwtExp, _ := strconv.Atoi(getEnv("JWT_EXPIRATION_MINUTES", "60"))
	jwtRefExp, _ := strconv.Atoi(getEnv("JWT_REFRESH_EXPIRATION_DAYS", "7"))
	maxUpload, _ := strconv.ParseInt(getEnv("MAX_UPLOAD_SIZE_MB", "10"), 10, 64)

	cfg := &Config{
		Port:                 getEnv("PORT", "8080"),
		AppEnv:               getEnv("NODE_ENV", "development"),
		AppURL:               getEnv("APP_URL", "http://localhost:3000"),
		DBHost:               getEnv("DB_HOST", "db"),
		DBPort:               getEnv("DB_PORT", "5432"),
		DBUser:               getEnv("DB_USER", "simas_user"),
		DBPassword:           getEnv("DB_PASSWORD", "simas_secure_password_replace_in_prod"),
		DBName:               getEnv("DB_NAME", "simas_db"),
		DBSSLMode:            getEnv("DB_SSLMODE", "disable"),
		DatabaseURL:          getEnv("DATABASE_URL", ""),
		JWTSecret:            getEnv("JWT_SECRET", "simas_secure_access_token_secret_min_32_bytes_xyz"),
		JWTRefreshSecret:     getEnv("JWT_REFRESH_SECRET", "simas_secure_refresh_token_secret_min_32_bytes_xyz"),
		JWTExpirationMin:     jwtExp,
		JWTRefreshExpireDays: jwtRefExp,
		StoragePath:          getEnv("STORAGE_PATH", "./storage/documents"),
		MaxUploadSizeMB:      maxUpload,
		AllowedOrigins:       getEnv("CORS_ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:5173"),
	}

	return cfg, nil
}

func (c *Config) GetDSN() string {
	if c.DatabaseURL != "" {
		return c.DatabaseURL
	}
	return fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=Asia/Jakarta",
		c.DBHost, c.DBUser, c.DBPassword, c.DBName, c.DBPort, c.DBSSLMode)
}

func getEnv(key, defaultVal string) string {
	if val, exists := os.LookupEnv(key); exists && val != "" {
		return val
	}
	return defaultVal
}
