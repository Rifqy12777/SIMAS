export type Role = 'admin' | 'principal' | 'staff';

export interface User {
  id: string;
  username: string;
  email: string;
  full_name: string;
  nip?: string;
  role: Role;
  department: string;
  phone?: string;
  is_active: boolean;
  created_at?: string;
}

export interface SchoolSettings {
  id: string;
  school_name: string;
  governing_body?: string;
  department?: string;
  npsn: string;
  address: string;
  village: string;
  district: string;
  city: string;
  province: string;
  postal_code: string;
  phone: string;
  email: string;
  website: string;
  principal_name: string;
  principal_nip: string;
  logo_url: string;
  letterhead_header: string;
  letterhead_footer: string;
  number_format_incoming: string;
  number_format_outgoing: string;
  timezone: string;
  retention_period_years: number;
}

export interface LetterType {
  id: string;
  code: string;
  name: string;
  description: string;
}

export type Urgency = 'biasa' | 'penting' | 'segera';

export type IncomingStatus =
  | 'baru_diterima'
  | 'menunggu_disposisi'
  | 'didisposisikan'
  | 'sedang_ditindaklanjuti'
  | 'selesai'
  | 'diarsipkan';

export interface IncomingLetter {
  id: string;
  agenda_number: string;
  letter_number: string;
  letter_date: string;
  received_date: string;
  sender_name: string;
  sender_organization?: string;
  sender_address?: string;
  subject: string;
  letter_type_id: string;
  letter_type?: LetterType;
  urgency: Urgency;
  summary: string;
  file_path?: string;
  file_name?: string;
  file_size?: number;
  mime_type?: string;
  recorded_by: string;
  status: IncomingStatus;
  internal_notes?: string;
  dispositions?: Disposition[];
  created_at: string;
}

export type OutgoingStatus =
  | 'draft'
  | 'diajukan'
  | 'diperiksa_tu'
  | 'menunggu_persetujuan'
  | 'disetujui'
  | 'perlu_revisi'
  | 'ditolak'
  | 'diterbitkan'
  | 'diarsipkan';

export interface OutgoingScheduleItem {
  no: number;
  kegiatan: string;
  kelas: string;
  waktu: string;
}

export interface OutgoingLetter {
  id: string;
  reference_number: string | null;
  draft_number: string;
  creation_date: string;
  issued_date: string | null;
  letter_type_id: string;
  letter_type?: LetterType;
  subject: string;
  urgency?: string;
  enclosure?: string;
  signatory_title?: string;
  recipient_name: string;
  recipient_organization?: string;
  recipient_address?: string;
  content: string;
  creator_id: string;
  creator?: User;
  reviewer_id?: string;
  approver_id?: string;
  approver?: User;
  status: OutgoingStatus;
  revision_notes?: string;
  rejection_notes?: string;
  file_path?: string;
  file_name?: string;
  tembusan?: string[];
  has_attachment_page?: boolean;
  attachment_title?: string;
  attachment_content?: string;
  attachment_schedule?: OutgoingScheduleItem[];
  is_template_generated?: boolean;
  template_id?: string;
  created_at: string;
}

export interface DispositionRecipient {
  id: string;
  disposition_id: string;
  recipient_id: string;
  recipient_role: string;
  user?: User;
  status: 'belum_dibaca' | 'sedang_dikerjakan' | 'selesai';
  read_at?: string | null;
  completed_at?: string | null;
}

export interface DispositionUpdate {
  id: string;
  user_id: string;
  user?: User;
  note: string;
  attachment_path?: string;
  created_at: string;
}

export interface Disposition {
  id: string;
  incoming_letter_id: string;
  incoming_letter?: IncomingLetter;
  sender_id: string;
  sender?: User;
  instruction: string;
  priority: Urgency;
  deadline: string | null;
  status: 'menunggu_tindak_lanjut' | 'dalam_proses' | 'selesai';
  completion_notes?: string;
  completed_at?: string | null;
  created_at: string;
  recipients: DispositionRecipient[];
  updates: DispositionUpdate[];
}

export interface LetterTemplate {
  id: string;
  code: string;
  name: string;
  category: string;
  body_template: string;
  default_variables: Record<string, string>;
  is_active: boolean;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  reference_id?: string;
  reference_type?: string;
  is_read: boolean;
  created_at: string;
}

export interface ActivityLogItem {
  id: string;
  user_name: string;
  action: string;
  description: string;
  timestamp: string;
}

export interface ArchiveRecord {
  id: string;
  source_type: 'masuk' | 'keluar';
  agenda_number: string;
  letter_number: string;
  type_name: string;
  subject: string;
  sender_or_recipient: string;
  date: string;
  year: string;
  status: string;
  file_name?: string;
}
