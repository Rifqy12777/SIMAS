package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type Role string

const (
	RoleAdmin     Role = "admin"
	RolePrincipal Role = "principal"
	RoleStaff     Role = "staff"
)

type User struct {
	ID           uuid.UUID      `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	Username     string         `gorm:"type:varchar(50);uniqueIndex;not null" json:"username"`
	Email        string         `gorm:"type:varchar(100);uniqueIndex;not null" json:"email"`
	PasswordHash string         `gorm:"type:varchar(255);not null" json:"-"`
	FullName     string         `gorm:"type:varchar(150);not null" json:"full_name"`
	NIP          string         `gorm:"type:varchar(30)" json:"nip"`
	Role         Role           `gorm:"type:varchar(30);not null" json:"role"`
	Department   string         `gorm:"type:varchar(100)" json:"department"`
	Phone        string         `gorm:"type:varchar(25)" json:"phone"`
	IsActive     bool           `gorm:"default:true" json:"is_active"`
	CreatedAt    time.Time      `json:"created_at"`
	UpdatedAt    time.Time      `json:"updated_at"`
	DeletedAt    gorm.DeletedAt `gorm:"index" json:"-"`
}

type RefreshToken struct {
	ID        uuid.UUID `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	UserID    uuid.UUID `gorm:"type:uuid;not null;index" json:"user_id"`
	TokenHash string    `gorm:"type:varchar(255);not null;index" json:"-"`
	ExpiresAt time.Time `gorm:"not null" json:"expires_at"`
	Revoked   bool      `gorm:"default:false" json:"revoked"`
	UserAgent string    `gorm:"type:varchar(255)" json:"user_agent"`
	IPAddress string    `gorm:"type:varchar(45)" json:"ip_address"`
	CreatedAt time.Time `json:"created_at"`
}

type SchoolSettings struct {
	ID                    uuid.UUID `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	SchoolName            string    `gorm:"type:varchar(200);not null" json:"school_name"`
	NPSN                  string    `gorm:"type:varchar(20);not null" json:"npsn"`
	Address               string    `gorm:"type:text;not null" json:"address"`
	Village               string    `gorm:"type:varchar(100)" json:"village"`
	District              string    `gorm:"type:varchar(100)" json:"district"`
	City                  string    `gorm:"type:varchar(100);not null" json:"city"`
	Province              string    `gorm:"type:varchar(100);not null" json:"province"`
	PostalCode            string    `gorm:"type:varchar(10)" json:"postal_code"`
	Phone                 string    `gorm:"type:varchar(30)" json:"phone"`
	Email                 string    `gorm:"type:varchar(100)" json:"email"`
	Website               string    `gorm:"type:varchar(150)" json:"website"`
	PrincipalName         string    `gorm:"type:varchar(150);not null" json:"principal_name"`
	PrincipalNIP          string    `gorm:"type:varchar(30)" json:"principal_nip"`
	LogoURL               string    `gorm:"type:text" json:"logo_url"`
	LetterheadHeader      string    `gorm:"type:text" json:"letterhead_header"`
	LetterheadFooter      string    `gorm:"type:text" json:"letterhead_footer"`
	NumberFormatIncoming  string    `gorm:"type:varchar(100);default:'{seq}/AGD/{month_rom}/{year}'" json:"number_format_incoming"`
	NumberFormatOutgoing  string    `gorm:"type:varchar(100);default:'{seq}/SMKN46/{dept}/{month_rom}/{year}'" json:"number_format_outgoing"`
	Timezone              string    `gorm:"type:varchar(50);default:'Asia/Jakarta'" json:"timezone"`
	RetentionPeriodYears  int       `gorm:"default:5" json:"retention_period_years"`
	CreatedAt             time.Time `json:"created_at"`
	UpdatedAt             time.Time `json:"updated_at"`
}

type LetterType struct {
	ID          uuid.UUID `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	Code        string    `gorm:"type:varchar(20);uniqueIndex;not null" json:"code"`
	Name        string    `gorm:"type:varchar(100);not null" json:"name"`
	Description string    `gorm:"type:text" json:"description"`
	IsActive    bool      `gorm:"default:true" json:"is_active"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type IncomingLetter struct {
	ID                 uuid.UUID      `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	AgendaNumber       string         `gorm:"type:varchar(100);uniqueIndex;not null" json:"agenda_number"`
	LetterNumber       string         `gorm:"type:varchar(150);not null" json:"letter_number"`
	LetterDate         time.Time      `gorm:"type:date;not null" json:"letter_date"`
	ReceivedDate       time.Time      `gorm:"type:date;not null" json:"received_date"`
	SenderName         string         `gorm:"type:varchar(150);not null" json:"sender_name"`
	SenderOrganization string         `gorm:"type:varchar(150)" json:"sender_organization"`
	SenderAddress      string         `gorm:"type:text" json:"sender_address"`
	Subject            string         `gorm:"type:varchar(255);not null" json:"subject"`
	LetterTypeID       *uuid.UUID     `gorm:"type:uuid" json:"letter_type_id"`
	LetterType         *LetterType    `gorm:"foreignKey:LetterTypeID" json:"letter_type,omitempty"`
	Urgency            string         `gorm:"type:varchar(20);not null" json:"urgency"` // biasa, penting, segera
	Summary            string         `gorm:"type:text" json:"summary"`
	FilePath           string         `gorm:"type:text" json:"file_path"`
	FileName           string         `gorm:"type:varchar(255)" json:"file_name"`
	FileSize           int64          `json:"file_size"`
	MimeType           string         `gorm:"type:varchar(100)" json:"mime_type"`
	RecordedBy         uuid.UUID      `gorm:"type:uuid;not null" json:"recorded_by"`
	Recorder           *User          `gorm:"foreignKey:RecordedBy" json:"recorder,omitempty"`
	Status             string         `gorm:"type:varchar(50);not null;default:'baru_diterima'" json:"status"`
	InternalNotes      string         `gorm:"type:text" json:"internal_notes"`
	Dispositions       []Disposition  `gorm:"foreignKey:IncomingLetterID" json:"dispositions,omitempty"`
	CreatedAt          time.Time      `json:"created_at"`
	UpdatedAt          time.Time      `json:"updated_at"`
	DeletedAt          gorm.DeletedAt `gorm:"index" json:"-"`
}

type OutgoingLetter struct {
	ID                  uuid.UUID        `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	ReferenceNumber     *string          `gorm:"type:varchar(150);uniqueIndex" json:"reference_number"`
	DraftNumber         string           `gorm:"type:varchar(100);uniqueIndex;not null" json:"draft_number"`
	CreationDate        time.Time        `gorm:"type:date;not null" json:"creation_date"`
	IssuedDate          *time.Time       `gorm:"type:date" json:"issued_date"`
	LetterTypeID        *uuid.UUID       `gorm:"type:uuid" json:"letter_type_id"`
	LetterType          *LetterType      `gorm:"foreignKey:LetterTypeID" json:"letter_type,omitempty"`
	Subject             string           `gorm:"type:varchar(255);not null" json:"subject"`
	RecipientName       string           `gorm:"type:varchar(150);not null" json:"recipient_name"`
	RecipientOrganization string         `gorm:"type:varchar(150)" json:"recipient_organization"`
	RecipientAddress    string           `gorm:"type:text" json:"recipient_address"`
	Content             string           `gorm:"type:text;not null" json:"content"`
	CreatorID           uuid.UUID        `gorm:"type:uuid;not null" json:"creator_id"`
	Creator             *User            `gorm:"foreignKey:CreatorID" json:"creator,omitempty"`
	ReviewerID          *uuid.UUID       `gorm:"type:uuid" json:"reviewer_id"`
	Reviewer            *User            `gorm:"foreignKey:ReviewerID" json:"reviewer,omitempty"`
	ApproverID          *uuid.UUID       `gorm:"type:uuid" json:"approver_id"`
	Approver            *User            `gorm:"foreignKey:ApproverID" json:"approver,omitempty"`
	Status              string           `gorm:"type:varchar(50);not null;default:'draft'" json:"status"`
	RevisionNotes       string           `gorm:"type:text" json:"revision_notes"`
	RejectionNotes      string           `gorm:"type:text" json:"rejection_notes"`
	FilePath            string           `gorm:"type:text" json:"file_path"`
	FileName            string           `gorm:"type:varchar(255)" json:"file_name"`
	IsTemplateGenerated bool             `gorm:"default:false" json:"is_template_generated"`
	TemplateID          *uuid.UUID       `gorm:"type:uuid" json:"template_id"`
	Approvals           []LetterApproval `gorm:"foreignKey:OutgoingLetterID" json:"approvals,omitempty"`
	CreatedAt           time.Time        `json:"created_at"`
	UpdatedAt           time.Time        `json:"updated_at"`
	DeletedAt           gorm.DeletedAt   `gorm:"index" json:"-"`
}

type Disposition struct {
	ID                 uuid.UUID              `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	IncomingLetterID   uuid.UUID              `gorm:"type:uuid;not null;index" json:"incoming_letter_id"`
	IncomingLetter     *IncomingLetter        `gorm:"foreignKey:IncomingLetterID" json:"incoming_letter,omitempty"`
	SenderID           uuid.UUID              `gorm:"type:uuid;not null" json:"sender_id"`
	Sender             *User                  `gorm:"foreignKey:SenderID" json:"sender,omitempty"`
	Instruction        string                 `gorm:"type:text;not null" json:"instruction"`
	Priority           string                 `gorm:"type:varchar(20);not null" json:"priority"` // biasa, penting, segera
	Deadline           *time.Time             `gorm:"type:date" json:"deadline"`
	Status             string                 `gorm:"type:varchar(50);not null;default:'menunggu_tindak_lanjut'" json:"status"`
	CompletionNotes    string                 `gorm:"type:text" json:"completion_notes"`
	CompletedAt        *time.Time             `json:"completed_at"`
	Recipients         []DispositionRecipient `gorm:"foreignKey:DispositionID" json:"recipients,omitempty"`
	Updates            []DispositionUpdate    `gorm:"foreignKey:DispositionID" json:"updates,omitempty"`
	CreatedAt          time.Time              `json:"created_at"`
	UpdatedAt          time.Time              `json:"updated_at"`
}

type DispositionRecipient struct {
	ID            uuid.UUID  `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	DispositionID uuid.UUID  `gorm:"type:uuid;not null;index" json:"disposition_id"`
	RecipientID   uuid.UUID  `gorm:"type:uuid;not null;index" json:"recipient_id"`
	Recipient     *User      `gorm:"foreignKey:RecipientID" json:"recipient,omitempty"`
	RecipientRole string     `gorm:"type:varchar(50)" json:"recipient_role"`
	Status        string     `gorm:"type:varchar(30);default:'belum_dibaca'" json:"status"` // belum_dibaca, sedang_dikerjakan, selesai
	ReadAt        *time.Time `json:"read_at"`
	CompletedAt   *time.Time `json:"completed_at"`
	CreatedAt     time.Time  `json:"created_at"`
}

type DispositionUpdate struct {
	ID             uuid.UUID `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	DispositionID  uuid.UUID `gorm:"type:uuid;not null;index" json:"disposition_id"`
	UserID         uuid.UUID `gorm:"type:uuid;not null" json:"user_id"`
	User           *User     `gorm:"foreignKey:UserID" json:"user,omitempty"`
	Note           string    `gorm:"type:text;not null" json:"note"`
	AttachmentPath string    `gorm:"type:text" json:"attachment_path"`
	CreatedAt      time.Time `json:"created_at"`
}

type LetterApproval struct {
	ID               uuid.UUID `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	OutgoingLetterID uuid.UUID `gorm:"type:uuid;not null;index" json:"outgoing_letter_id"`
	ApproverID       uuid.UUID `gorm:"type:uuid;not null" json:"approver_id"`
	Approver         *User     `gorm:"foreignKey:ApproverID" json:"approver,omitempty"`
	Action           string    `gorm:"type:varchar(50);not null" json:"action"` // submit, review, approve, request_revision, reject, issue
	Notes            string    `gorm:"type:text" json:"notes"`
	CreatedAt        time.Time `json:"created_at"`
}

type LetterTemplate struct {
	ID               uuid.UUID `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	Code             string    `gorm:"type:varchar(50);uniqueIndex;not null" json:"code"`
	Name             string    `gorm:"type:varchar(150);not null" json:"name"`
	Category         string    `gorm:"type:varchar(50);not null" json:"category"`
	BodyTemplate     string    `gorm:"type:text;not null" json:"body_template"`
	DefaultVariables string    `gorm:"type:jsonb" json:"default_variables"`
	IsActive         bool      `gorm:"default:true" json:"is_active"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

type LetterNumberSequence struct {
	ID             uuid.UUID `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	SequenceYear   int       `gorm:"not null" json:"sequence_year"`
	SequenceType   string    `gorm:"type:varchar(50);not null" json:"sequence_type"`
	CurrentNumber  int       `gorm:"not null;default:0" json:"current_number"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type Notification struct {
	ID            uuid.UUID  `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	UserID        uuid.UUID  `gorm:"type:uuid;not null;index" json:"user_id"`
	Title         string     `gorm:"type:varchar(150);not null" json:"title"`
	Message       string     `gorm:"type:text;not null" json:"message"`
	Type          string     `gorm:"type:varchar(50);not null" json:"type"`
	ReferenceID   *uuid.UUID `gorm:"type:uuid" json:"reference_id"`
	ReferenceType string     `gorm:"type:varchar(50)" json:"reference_type"`
	IsRead        bool       `gorm:"default:false" json:"is_read"`
	CreatedAt     time.Time  `json:"created_at"`
}

type ActivityLog struct {
	ID          uuid.UUID  `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	UserID      *uuid.UUID `gorm:"type:uuid;index" json:"user_id"`
	User        *User      `gorm:"foreignKey:UserID" json:"user,omitempty"`
	Action      string     `gorm:"type:varchar(100);not null" json:"action"`
	EntityType  string     `gorm:"type:varchar(50);not null" json:"entity_type"`
	EntityID    *uuid.UUID `gorm:"type:uuid" json:"entity_id"`
	Description string     `gorm:"type:text;not null" json:"description"`
	IPAddress   string     `gorm:"type:varchar(45)" json:"ip_address"`
	UserAgent   string     `gorm:"type:varchar(255)" json:"user_agent"`
	CreatedAt   time.Time  `json:"created_at"`
}

type ArchiveRecord struct {
	ID                   uuid.UUID      `gorm:"type:uuid;primaryKey;default:uuid_generate_v4()" json:"id"`
	LetterType           string         `gorm:"type:varchar(20);not null" json:"letter_type"` // incoming, outgoing
	LetterID             uuid.UUID      `gorm:"type:uuid;not null;index" json:"letter_id"`
	ArchiveCode          string         `gorm:"type:varchar(100);uniqueIndex;not null" json:"archive_code"`
	BoxNumber            string         `gorm:"type:varchar(50)" json:"box_number"`
	ShelfNumber          string         `gorm:"type:varchar(50)" json:"shelf_number"`
	Year                 int            `gorm:"not null;index" json:"year"`
	RetentionPeriodYears int            `gorm:"default:5" json:"retention_period_years"`
	ExpiryDate           *time.Time     `gorm:"type:date" json:"expiry_date"`
	Status               string         `gorm:"type:varchar(30);default:'active'" json:"status"`
	ArchivedBy           uuid.UUID      `gorm:"type:uuid;not null" json:"archived_by"`
	ArchivedByUser       *User          `gorm:"foreignKey:ArchivedBy" json:"archived_by_user,omitempty"`
	CreatedAt            time.Time      `json:"created_at"`
	UpdatedAt            time.Time      `json:"updated_at"`
	DeletedAt            gorm.DeletedAt `gorm:"index" json:"-"`
}
