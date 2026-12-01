package repository

import (
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/simas/school-letter-management/internal/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type Repository struct {
	db *gorm.DB
}

func NewRepository(db *gorm.DB) *Repository {
	return &Repository{db: db}
}

func (r *Repository) DB() *gorm.DB {
	return r.db
}

// GetNextSequence generates an atomic, race-condition free sequential number
func (r *Repository) GetNextSequence(tx *gorm.DB, year int, seqType string) (int, error) {
	db := r.db
	if tx != nil {
		db = tx
	}

	var seq models.LetterNumberSequence
	// Use row-level lock FOR UPDATE
	err := db.Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("sequence_year = ? AND sequence_type = ?", year, seqType).
		First(&seq).Error

	if err != nil {
		if err == gorm.ErrRecordNotFound {
			seq = models.LetterNumberSequence{
				ID:            uuid.New(),
				SequenceYear:  year,
				SequenceType:  seqType,
				CurrentNumber: 1,
				UpdatedAt:     time.Now(),
			}
			if createErr := db.Create(&seq).Error; createErr != nil {
				return 0, createErr
			}
			return 1, nil
		}
		return 0, err
	}

	seq.CurrentNumber++
	seq.UpdatedAt = time.Now()
	if saveErr := db.Save(&seq).Error; saveErr != nil {
		return 0, saveErr
	}

	return seq.CurrentNumber, nil
}

// GenerateAgendaNumber formats atomic incoming letter agenda number
func (r *Repository) GenerateAgendaNumber(tx *gorm.DB) (string, error) {
	year := time.Now().Year()
	num, err := r.GetNextSequence(tx, year, "INCOMING_AGENDA")
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("AGD/%d/%04d", year, num), nil
}

// GenerateOfficialOutgoingNumber formats atomic outgoing letter reference number
func (r *Repository) GenerateOfficialOutgoingNumber(tx *gorm.DB, deptCode string, monthRoman string) (string, error) {
	year := time.Now().Year()
	num, err := r.GetNextSequence(tx, year, "OUTGOING_OFFICIAL")
	if err != nil {
		return "", err
	}
	if deptCode == "" {
		deptCode = "TU"
	}
	return fmt.Sprintf("%03d/SMKN46/%s/%s/%d", num, deptCode, monthRoman, year), nil
}

// Helper to convert month integer to Roman numerals
func MonthToRoman(m int) string {
	romans := []string{"", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"}
	if m >= 1 && m <= 12 {
		return romans[m]
	}
	return "I"
}
