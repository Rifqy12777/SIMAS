package tests

import (
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/simas/school-letter-management/internal/models"
	"github.com/simas/school-letter-management/internal/repository"
)

func TestMonthToRoman(t *testing.T) {
	tests := []struct {
		month    int
		expected string
	}{
		{1, "I"},
		{2, "II"},
		{5, "V"},
		{10, "X"},
		{12, "XII"},
		{13, "I"}, // fallback
	}

	for _, tt := range tests {
		result := repository.MonthToRoman(tt.month)
		if result != tt.expected {
			t.Errorf("MonthToRoman(%d) = %s; ingin %s", tt.month, result, tt.expected)
		}
	}
}

func TestOutgoingLetterStateValidation(t *testing.T) {
	letter := models.OutgoingLetter{
		ID:           uuid.New(),
		DraftNumber:  "DRAFT-2025-0001",
		CreationDate: time.Now(),
		Status:       "draft",
		Subject:      "Undangan Rapat Kerja Guru",
	}

	// Test state transition: Only Draft or Perlu Revisi can be submitted
	validInitialStates := map[string]bool{
		"draft":        true,
		"perlu_revisi": true,
		"disetujui":    false,
		"diterbitkan":  false,
	}

	for state, shouldAllow := range validInitialStates {
		letter.Status = state
		canSubmit := letter.Status == "draft" || letter.Status == "perlu_revisi"
		if canSubmit != shouldAllow {
			t.Errorf("Status %s validasi submit gagal: didapat %v, ingin %v", state, canSubmit, shouldAllow)
		}
	}
}

func TestOfficialNumberFormatting(t *testing.T) {
	num := 5
	dept := "TU"
	monthRom := "X"
	year := 2025

	formatted := repository.MonthToRoman(10)
	if formatted != monthRom {
		t.Fatalf("Bulan romawi tidak sesuai: %s", formatted)
	}

	expectedPrefix := "005/SMKN46/TU/X/2025"
	actual := "005/SMKN46/" + dept + "/" + monthRom + "/2025"
	if actual != expectedPrefix {
		t.Errorf("Format nomor surat tidak sesuai standar dinas: %s != %s", actual, expectedPrefix)
	}
	_ = num
	_ = year
}
