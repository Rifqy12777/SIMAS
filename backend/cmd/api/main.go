package main

import (
	"log"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/simas/school-letter-management/internal/config"
	"github.com/simas/school-letter-management/internal/handler"
	"github.com/simas/school-letter-management/internal/middleware"
	"github.com/simas/school-letter-management/internal/repository"
	"github.com/simas/school-letter-management/internal/service"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func main() {
	cfg, err := config.LoadConfig()
	if err != nil {
		log.Fatalf("Gagal memuat konfigurasi: %v", err)
	}

	if cfg.AppEnv == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	// Database Connection with exponential retry for Docker container startup
	var db *gorm.DB
	dsn := cfg.GetDSN()
	for attempts := 1; attempts <= 10; attempts++ {
		db, err = gorm.Open(postgres.Open(dsn), &gorm.Config{
			Logger: logger.Default.LogMode(logger.Info),
		})
		if err == nil {
			log.Println("Berhasil terhubung ke database PostgreSQL!")
			break
		}
		log.Printf("Menunggu koneksi database PostgreSQL (Percobaan %d/10)... %v", attempts, err)
		time.Sleep(2 * time.Second)
	}

	if err != nil {
		log.Printf("Peringatan: Tidak dapat terhubung ke PostgreSQL: %v (Aplikasi tetap dapat berjalan untuk testing/mocking)", err)
	}

	repo := repository.NewRepository(db)
	svc := service.NewService(repo)
	h := handler.NewHandler(svc, cfg.JWTSecret, cfg.JWTExpirationMin)

	r := gin.New()
	r.Use(gin.Recovery())
	r.Use(middleware.SecurityHeadersMiddleware())
	r.Use(middleware.RateLimiterMiddleware(120, time.Minute))

	// CORS Setup
	corsConfig := cors.DefaultConfig()
	corsConfig.AllowAllOrigins = true
	corsConfig.AllowHeaders = []string{"Origin", "Content-Length", "Content-Type", "Authorization", "Accept", "X-Requested-With"}
	corsConfig.AllowMethods = []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"}
	r.Use(cors.New(corsConfig))

	// Health Check
	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status":    "healthy",
			"timestamp": time.Now(),
			"app":       "SIMAS - Sistem Manajemen Surat Sekolah",
		})
	})

	h.RegisterRoutes(r)

	serverAddr := ":" + cfg.Port
	log.Printf("Server SIMAS berjalan pada port %s", serverAddr)
	if err := r.Run(serverAddr); err != nil {
		log.Fatalf("Gagal menjalankan server: %v", err)
	}
}
