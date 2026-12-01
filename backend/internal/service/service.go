package service

import (
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/simas/school-letter-management/internal/models"
	"github.com/simas/school-letter-management/internal/repository"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type Service struct {
	repo *repository.Repository
}

func NewService(repo *repository.Repository) *Service {
	return &Service{repo: repo}
}

// ----------------------------------------------------
// AUTHENTICATION & USERS
// ----------------------------------------------------

func (s *Service) AuthenticateUser(loginID, password string) (*models.User, error) {
	var user models.User
	err := s.repo.DB().Where("(username = ? OR email = ?) AND is_active = true", loginID, loginID).First(&user).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("kredensial login tidak valid")
		}
		return nil, err
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)); err != nil {
		return nil, errors.New("kredensial login tidak valid")
	}

	return &user, nil
}

func (s *Service) ChangePassword(userID uuid.UUID, oldPassword, newPassword string) error {
	var user models.User
	if err := s.repo.DB().First(&user, "id = ?", userID).Error; err != nil {
		return err
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(oldPassword)); err != nil {
		return errors.New("kata sandi lama tidak cocok")
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	return s.repo.DB().Model(&user).Update("password_hash", string(hash)).Error
}

func (s *Service) CreateUser(u *models.User, rawPassword string) error {
	hash, err := bcrypt.GenerateFromPassword([]byte(rawPassword), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	u.PasswordHash = string(hash)
	return s.repo.DB().Create(u).Error
}

// ----------------------------------------------------
// INCOMING LETTERS
// ----------------------------------------------------

func (s *Service) CreateIncomingLetter(letter *models.IncomingLetter) error {
	return s.repo.DB().Transaction(func(tx *gorm.DB) error {
		agendaNum, err := s.repo.GenerateAgendaNumber(tx)
		if err != nil {
			return err
		}
		letter.AgendaNumber = agendaNum
		if letter.Status == "" {
			letter.Status = "baru_diterima"
		}
		if err := tx.Create(letter).Error; err != nil {
			return err
		}

		// Log activity
		log := models.ActivityLog{
			ID:          uuid.New(),
			UserID:      &letter.RecordedBy,
			Action:      "CREATE",
			EntityType:  "INCOMING_LETTER",
			EntityID:    &letter.ID,
			Description: fmt.Sprintf("Mencatat surat masuk baru No Agenda %s dari %s", letter.AgendaNumber, letter.SenderName),
			CreatedAt:   time.Now(),
		}
		return tx.Create(&log).Error
	})
}

// ----------------------------------------------------
// DISPOSITIONS
// ----------------------------------------------------

func (s *Service) CreateDisposition(disp *models.Disposition, recipientIDs []uuid.UUID) error {
	return s.repo.DB().Transaction(func(tx *gorm.DB) error {
		disp.ID = uuid.New()
		disp.Status = "menunggu_tindak_lanjut"
		if err := tx.Create(disp).Error; err != nil {
			return err
		}

		// Update incoming letter status to 'didisposisikan'
		if err := tx.Model(&models.IncomingLetter{}).Where("id = ?", disp.IncomingLetterID).
			Update("status", "didisposisikan").Error; err != nil {
			return err
		}

		for _, recID := range recipientIDs {
			rec := models.DispositionRecipient{
				ID:            uuid.New(),
				DispositionID: disp.ID,
				RecipientID:   recID,
				Status:        "belum_dibaca",
				CreatedAt:     time.Now(),
			}
			if err := tx.Create(&rec).Error; err != nil {
				return err
			}

			// Create notification for recipient
			notif := models.Notification{
				ID:            uuid.New(),
				UserID:        recID,
				Title:         "Disposisi Surat Baru",
				Message:       fmt.Sprintf("Kepala Sekolah memberikan instruksi disposisi: %s", disp.Instruction),
				Type:          "disposition",
				ReferenceID:   &disp.ID,
				ReferenceType: "disposition",
				CreatedAt:     time.Now(),
			}
			_ = tx.Create(&notif)
		}

		return nil
	})
}

func (s *Service) AddDispositionProgress(dispID, userID uuid.UUID, note, attachmentPath string, isCompleted bool) error {
	return s.repo.DB().Transaction(func(tx *gorm.DB) error {
		update := models.DispositionUpdate{
			ID:             uuid.New(),
			DispositionID:  dispID,
			UserID:         userID,
			Note:           note,
			AttachmentPath: attachmentPath,
			CreatedAt:      time.Now(),
		}
		if err := tx.Create(&update).Error; err != nil {
			return err
		}

		// Update recipient status
		now := time.Now()
		recStatus := "sedang_dikerjakan"
		if isCompleted {
			recStatus = "selesai"
		}
		tx.Model(&models.DispositionRecipient{}).
			Where("disposition_id = ? AND recipient_id = ?", dispID, userID).
			Updates(map[string]interface{}{
				"status":       recStatus,
				"completed_at": &now,
			})

		if isCompleted {
			tx.Model(&models.Disposition{}).Where("id = ?", dispID).
				Updates(map[string]interface{}{
					"status":          "selesai",
					"completed_at":    &now,
					"completion_notes": note,
				})
		}

		return nil
	})
}

// ----------------------------------------------------
// OUTGOING LETTERS (State Machine & Atomic Numbering)
// ----------------------------------------------------

func (s *Service) CreateOutgoingDraft(letter *models.OutgoingLetter) error {
	return s.repo.DB().Transaction(func(tx *gorm.DB) error {
		letter.ID = uuid.New()
		letter.Status = "draft"
		year := time.Now().Year()
		draftSeq, err := s.repo.GetNextSequence(tx, year, "OUTGOING_DRAFT")
		if err != nil {
			return err
		}
		letter.DraftNumber = fmt.Sprintf("DRAFT-%d-%04d", year, draftSeq)
		letter.CreationDate = time.Now()
		return tx.Create(letter).Error
	})
}

func (s *Service) SubmitOutgoingLetter(letterID, userID uuid.UUID) error {
	return s.repo.DB().Transaction(func(tx *gorm.DB) error {
		var letter models.OutgoingLetter
		if err := tx.First(&letter, "id = ?", letterID).Error; err != nil {
			return err
		}
		if letter.Status != "draft" && letter.Status != "perlu_revisi" {
			return errors.New("hanya draft atau surat berstatus perlu revisi yang dapat diajukan")
		}

		letter.Status = "diajukan"
		if err := tx.Save(&letter).Error; err != nil {
			return err
		}

		approval := models.LetterApproval{
			ID:               uuid.New(),
			OutgoingLetterID: letterID,
			ApproverID:       userID,
			Action:           "submit",
			Notes:            "Surat diajukan untuk pemeriksaan verifikasi tata usaha",
			CreatedAt:        time.Now(),
		}
		return tx.Create(&approval).Error
	})
}

func (s *Service) ApproveOutgoingLetter(letterID, principalID uuid.UUID, notes string) error {
	return s.repo.DB().Transaction(func(tx *gorm.DB) error {
		var letter models.OutgoingLetter
		if err := tx.First(&letter, "id = ?", letterID).Error; err != nil {
			return err
		}

		letter.Status = "disputui"
		letter.Status = "disetujui"
		letter.ApproverID = &principalID
		letter.RevisionNotes = ""
		if err := tx.Save(&letter).Error; err != nil {
			return err
		}

		approval := models.LetterApproval{
			ID:               uuid.New(),
			OutgoingLetterID: letterID,
			ApproverID:       principalID,
			Action:           "approve",
			Notes:            notes,
			CreatedAt:        time.Now(),
		}
		if err := tx.Create(&approval).Error; err != nil {
			return err
		}

		// Notify Creator
		notif := models.Notification{
			ID:            uuid.New(),
			UserID:        letter.CreatorID,
			Title:         "Surat Keluar Disetujui",
			Message:       fmt.Sprintf("Surat '%s' telah disetujui Kepala Sekolah dan siap diterbitkan nomor resmi", letter.Subject),
			Type:          "approved",
			ReferenceID:   &letterID,
			ReferenceType: "outgoing_letter",
			CreatedAt:     time.Now(),
		}
		return tx.Create(&notif).Error
	})
}

func (s *Service) IssueOutgoingLetter(letterID, tuUserID uuid.UUID, deptCode string) (*models.OutgoingLetter, error) {
	var letter models.OutgoingLetter
	err := s.repo.DB().Transaction(func(tx *gorm.DB) error {
		if err := tx.First(&letter, "id = ?", letterID).Error; err != nil {
			return err
		}
		if letter.Status != "disetujui" {
			return errors.New("surat hanya dapat diterbitkan setelah disetujui oleh Kepala Sekolah")
		}

		now := time.Now()
		monthRom := repository.MonthToRoman(int(now.Month()))
		refNumber, err := s.repo.GenerateOfficialOutgoingNumber(tx, deptCode, monthRom)
		if err != nil {
			return err
		}

		letter.ReferenceNumber = &refNumber
		letter.IssuedDate = &now
		letter.Status = "diterbitkan"
		if err := tx.Save(&letter).Error; err != nil {
			return err
		}

		approval := models.LetterApproval{
			ID:               uuid.New(),
			OutgoingLetterID: letterID,
			ApproverID:       tuUserID,
			Action:           "issue",
			Notes:            fmt.Sprintf("Nomor surat resmi %s berhasil diterbitkan", refNumber),
			CreatedAt:        now,
		}
		return tx.Create(&approval).Error
	})

	return &letter, err
}
