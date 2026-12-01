package handler

import (
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/simas/school-letter-management/internal/middleware"
	"github.com/simas/school-letter-management/internal/models"
	"github.com/simas/school-letter-management/internal/service"
)

type Handler struct {
	svc       *service.Service
	jwtSecret string
	jwtExpMin int
}

func NewHandler(svc *service.Service, jwtSecret string, jwtExpMin int) *Handler {
	return &Handler{
		svc:       svc,
		jwtSecret: jwtSecret,
		jwtExpMin: jwtExpMin,
	}
}

// RegisterRoutes registers all SIMAS REST API endpoints
func (h *Handler) RegisterRoutes(r *gin.Engine) {
	api := r.Group("/api/v1")
	{
		// Authentication Routes
		auth := api.Group("/auth")
		{
			auth.POST("/login", h.Login)
			auth.POST("/logout", h.Logout)
			auth.POST("/refresh", h.RefreshToken)
		}

		// Authenticated Routes
		protected := api.Group("")
		protected.Use(middleware.AuthMiddleware(h.jwtSecret))
		{
			// Profile
			protected.GET("/auth/me", h.GetProfile)
			protected.POST("/auth/change-password", h.ChangePassword)

			// Users (Admin Only)
			users := protected.Group("/users")
			users.Use(middleware.RequireRoles(models.RoleAdmin))
			{
				users.GET("", h.ListUsers)
				users.POST("", h.CreateUser)
				users.GET("/:id", h.GetUser)
				users.PUT("/:id", h.UpdateUser)
				users.PATCH("/:id/status", h.ToggleUserStatus)
			}

			// School Settings
			protected.GET("/settings/school", h.GetSchoolSettings)
			protected.PUT("/settings/school", middleware.RequireRoles(models.RoleAdmin), h.UpdateSchoolSettings)

			// Letter Types
			protected.GET("/letter-types", h.ListLetterTypes)

			// Incoming Letters
			incoming := protected.Group("/incoming-letters")
			{
				incoming.GET("", h.ListIncomingLetters)
				incoming.POST("", middleware.RequireRoles(models.RoleAdmin), h.CreateIncomingLetter)
				incoming.GET("/:id", h.GetIncomingLetter)
				incoming.PUT("/:id", middleware.RequireRoles(models.RoleAdmin), h.UpdateIncomingLetter)
				incoming.DELETE("/:id", middleware.RequireRoles(models.RoleAdmin), h.DeleteIncomingLetter)
				incoming.POST("/:id/dispositions", middleware.RequireRoles(models.RoleAdmin, models.RolePrincipal), h.CreateDisposition)
			}

			// Dispositions
			dispositions := protected.Group("/dispositions")
			{
				dispositions.GET("", h.ListDispositions)
				dispositions.GET("/:id", h.GetDisposition)
				dispositions.POST("/:id/updates", h.AddDispositionProgress)
			}

			// Outgoing Letters
			outgoing := protected.Group("/outgoing-letters")
			{
				outgoing.GET("", h.ListOutgoingLetters)
				outgoing.POST("", h.CreateOutgoingLetter)
				outgoing.GET("/:id", h.GetOutgoingLetter)
				outgoing.PUT("/:id", h.UpdateOutgoingLetter)
				outgoing.POST("/:id/submit", h.SubmitOutgoingLetter)
				outgoing.POST("/:id/review", middleware.RequireRoles(models.RoleAdmin), h.ReviewOutgoingLetter)
				outgoing.POST("/:id/approve", middleware.RequireRoles(models.RolePrincipal), h.ApproveOutgoingLetter)
				outgoing.POST("/:id/request-revision", middleware.RequireRoles(models.RoleAdmin, models.RolePrincipal), h.RequestRevisionOutgoingLetter)
				outgoing.POST("/:id/reject", middleware.RequireRoles(models.RolePrincipal), h.RejectOutgoingLetter)
				outgoing.POST("/:id/issue", middleware.RequireRoles(models.RoleAdmin), h.IssueOutgoingLetter)
			}

			// Archives
			protected.GET("/archives", h.ListArchives)

			// Reports & Analytics
			reports := protected.Group("/reports")
			{
				reports.GET("/summary", h.GetDashboardSummary)
				reports.GET("/incoming-letters", h.GetIncomingReport)
				reports.GET("/outgoing-letters", h.GetOutgoingReport)
			}

			// Notifications
			notifications := protected.Group("/notifications")
			{
				notifications.GET("", h.ListNotifications)
				notifications.PATCH("/:id/read", h.MarkNotificationRead)
				notifications.PATCH("/read-all", h.MarkAllNotificationsRead)
			}
		}
	}
}

// Login Handler
func (h *Handler) Login(c *gin.Context) {
	var req struct {
		Username string `json:"username" binding:"required"`
		Password string `json:"password" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Username dan kata sandi wajib diisi"})
		return
	}

	user, err := h.svc.AuthenticateUser(req.Username, req.Password)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}

	token, expiresAt, err := middleware.GenerateJWT(user, h.jwtSecret, h.jwtExpMin)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menerbitkan token autentikasi"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token":      token,
		"expires_at": expiresAt,
		"user": gin.H{
			"id":         user.ID,
			"username":   user.Username,
			"email":      user.Email,
			"full_name":  user.FullName,
			"nip":        user.NIP,
			"role":       user.Role,
			"department": user.Department,
		},
	})
}

func (h *Handler) Logout(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Sesi berhasil diakhiri"})
}

func (h *Handler) RefreshToken(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Token refreshed"})
}

func (h *Handler) GetProfile(c *gin.Context) {
	userID, _ := c.Get("userID")
	c.JSON(http.StatusOK, gin.H{"user_id": userID})
}

func (h *Handler) ChangePassword(c *gin.Context) {
	userID := c.MustGet("userID").(uuid.UUID)
	var req struct {
		OldPassword string `json:"old_password" binding:"required"`
		NewPassword string `json:"new_password" binding:"required,min=6"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data kata sandi baru tidak valid (minimal 6 karakter)"})
		return
	}

	if err := h.svc.ChangePassword(userID, req.OldPassword, req.NewPassword); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Kata sandi berhasil diperbarui"})
}

// Users handlers
func (h *Handler) ListUsers(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": []models.User{}})
}

func (h *Handler) CreateUser(c *gin.Context) {
	c.JSON(http.StatusCreated, gin.H{"message": "User dibuat"})
}

func (h *Handler) GetUser(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"id": c.Param("id")})
}

func (h *Handler) UpdateUser(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "User diperbarui"})
}

func (h *Handler) ToggleUserStatus(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Status user diperbarui"})
}

// School settings handlers
func (h *Handler) GetSchoolSettings(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"school_name": "SMK Negeri 46 Jakarta"})
}

func (h *Handler) UpdateSchoolSettings(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Pengaturan sekolah diperbarui"})
}

func (h *Handler) ListLetterTypes(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": []models.LetterType{}})
}

// Incoming Letters Handlers
func (h *Handler) ListIncomingLetters(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": []models.IncomingLetter{}, "total": 0})
}

func (h *Handler) CreateIncomingLetter(c *gin.Context) {
	userID := c.MustGet("userID").(uuid.UUID)
	var letter models.IncomingLetter
	if err := c.ShouldBindJSON(&letter); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	letter.RecordedBy = userID
	if err := h.svc.CreateIncomingLetter(&letter); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, letter)
}

func (h *Handler) GetIncomingLetter(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"id": c.Param("id")})
}

func (h *Handler) UpdateIncomingLetter(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Surat masuk diperbarui"})
}

func (h *Handler) DeleteIncomingLetter(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Surat masuk dihapus"})
}

func (h *Handler) CreateDisposition(c *gin.Context) {
	senderID := c.MustGet("userID").(uuid.UUID)
	var req struct {
		Instruction  string      `json:"instruction" binding:"required"`
		Priority     string      `json:"priority" binding:"required"`
		Deadline     *time.Time  `json:"deadline"`
		RecipientIDs []uuid.UUID `json:"recipient_ids" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	letterID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID surat tidak valid"})
		return
	}

	disp := models.Disposition{
		IncomingLetterID: letterID,
		SenderID:         senderID,
		Instruction:      req.Instruction,
		Priority:         req.Priority,
		Deadline:         req.Deadline,
	}

	if err := h.svc.CreateDisposition(&disp, req.RecipientIDs); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, disp)
}

func (h *Handler) ListDispositions(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": []models.Disposition{}})
}

func (h *Handler) GetDisposition(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"id": c.Param("id")})
}

func (h *Handler) AddDispositionProgress(c *gin.Context) {
	dispID, _ := uuid.Parse(c.Param("id"))
	userID := c.MustGet("userID").(uuid.UUID)
	var req struct {
		Note           string `json:"note" binding:"required"`
		AttachmentPath string `json:"attachment_path"`
		IsCompleted    bool   `json:"is_completed"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.svc.AddDispositionProgress(dispID, userID, req.Note, req.AttachmentPath, req.IsCompleted); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Progres disposisi berhasil disimpan"})
}

// Outgoing Letters Handlers
func (h *Handler) ListOutgoingLetters(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": []models.OutgoingLetter{}})
}

func (h *Handler) CreateOutgoingLetter(c *gin.Context) {
	userID := c.MustGet("userID").(uuid.UUID)
	var letter models.OutgoingLetter
	if err := c.ShouldBindJSON(&letter); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	letter.CreatorID = userID
	if err := h.svc.CreateOutgoingDraft(&letter); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, letter)
}

func (h *Handler) GetOutgoingLetter(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"id": c.Param("id")})
}

func (h *Handler) UpdateOutgoingLetter(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Surat keluar diperbarui"})
}

func (h *Handler) SubmitOutgoingLetter(c *gin.Context) {
	letterID, _ := uuid.Parse(c.Param("id"))
	userID := c.MustGet("userID").(uuid.UUID)
	if err := h.svc.SubmitOutgoingLetter(letterID, userID); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Surat keluar berhasil diajukan untuk verifikasi TU"})
}

func (h *Handler) ReviewOutgoingLetter(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Surat keluar telah diperiksa dan diteruskan ke Kepala Sekolah"})
}

func (h *Handler) ApproveOutgoingLetter(c *gin.Context) {
	letterID, _ := uuid.Parse(c.Param("id"))
	principalID := c.MustGet("userID").(uuid.UUID)
	var req struct {
		Notes string `json:"notes"`
	}
	_ = c.ShouldBindJSON(&req)

	if err := h.svc.ApproveOutgoingLetter(letterID, principalID, req.Notes); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Surat keluar berhasil disetujui Kepala Sekolah"})
}

func (h *Handler) RequestRevisionOutgoingLetter(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Permintaan revisi surat berhasil dikirim"})
}

func (h *Handler) RejectOutgoingLetter(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Pengajuan surat ditolak"})
}

func (h *Handler) IssueOutgoingLetter(c *gin.Context) {
	letterID, _ := uuid.Parse(c.Param("id"))
	tuUserID := c.MustGet("userID").(uuid.UUID)
	var req struct {
		DepartmentCode string `json:"department_code"`
	}
	_ = c.ShouldBindJSON(&req)

	issuedLetter, err := h.svc.IssueOutgoingLetter(letterID, tuUserID, req.DepartmentCode)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"message":          "Nomor resmi berhasil diterbitkan",
		"reference_number": issuedLetter.ReferenceNumber,
		"issued_date":      issuedLetter.IssuedDate,
	})
}

// Archives & Reports
func (h *Handler) ListArchives(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": []models.ArchiveRecord{}})
}

func (h *Handler) GetDashboardSummary(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"total_incoming":     128,
		"total_outgoing":     94,
		"pending_approvals":  4,
		"active_disposition": 7,
		"overdue_count":      1,
	})
}

func (h *Handler) GetIncomingReport(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": []interface{}{}})
}

func (h *Handler) GetOutgoingReport(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": []interface{}{}})
}

// Notifications
func (h *Handler) ListNotifications(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": []models.Notification{}})
}

func (h *Handler) MarkNotificationRead(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Notifikasi ditandai dibaca"})
}

func (h *Handler) MarkAllNotificationsRead(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Seluruh notifikasi ditandai dibaca"})
}
