export type TemplateId =
  | 'narrative'
  | 'soap'
  | 'dar'
  | 'sbar'
  | 'assessment'
  | 'admission'
  | 'pain'
  | 'prn'
  | 'event'
  | 'handoff';

export type NoteStatus = 'draft' | 'signed';

export interface Patient {
  id: string;
  /** Initials or a nickname. The app never asks for a full legal name. */
  label: string;
  room: string | null;
  age: string | null;
  code_status: string | null;
  allergies: string | null;
  precautions: string | null;
  summary: string | null;
  color: string | null;
  archived: number;
  created_at: number;
  updated_at: number;
}

export interface Note {
  id: string;
  patient_id: string;
  template: TemplateId;
  /** JSON object: { [fieldId]: string } */
  fields: string;
  rendered: string;
  status: NoteStatus;
  author: string | null;
  /** When the care actually happened (may precede created_at). */
  event_at: number;
  created_at: number;
  updated_at: number;
  signed_at: number | null;
  late_entry: number;
}

export interface Addendum {
  id: string;
  note_id: string;
  text: string;
  author: string | null;
  created_at: number;
}

export interface Vitals {
  id: string;
  patient_id: string;
  taken_at: number;
  temp: number | null;
  temp_unit: 'C' | 'F';
  hr: number | null;
  rr: number | null;
  sbp: number | null;
  dbp: number | null;
  spo2: number | null;
  o2: string | null;
  pain: number | null;
  note: string | null;
  created_at: number;
}

export interface CustomPhrase {
  id: string;
  category: string;
  text: string;
  created_at: number;
}

export interface NoteWithPatient extends Note {
  patient_label: string;
  patient_room: string | null;
}

export interface AuditEntry {
  id: string;
  at: number;
  action: string;
  entity: string;
  entity_id: string | null;
  detail: string | null;
}
