import * as SQLite from 'expo-sqlite';
import { decryptField, encryptField, isCryptoReady } from '@/lib/crypto';
import type {
  Addendum,
  AuditEntry,
  CustomPhrase,
  Note,
  NoteWithPatient,
  Patient,
  TemplateId,
  Vitals,
} from './types';

let db: SQLite.SQLiteDatabase | null = null;

/**
 * One on-device SQLite file. Nothing in here is ever transmitted anywhere.
 * Every column that can hold protected health information is encrypted before
 * it is written (see lib/crypto) — the database file on disk holds ciphertext.
 */
export function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    if (!isCryptoReady()) {
      throw new Error('Refusing to open the database before encryption is ready.');
    }
    db = SQLite.openDatabaseSync('nursenotes.db');
    migrate(db);
  }
  return db;
}

function migrate(d: SQLite.SQLiteDatabase) {
  d.execSync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY NOT NULL,
      label TEXT NOT NULL,
      room TEXT,
      age TEXT,
      code_status TEXT,
      allergies TEXT,
      precautions TEXT,
      summary TEXT,
      color TEXT,
      archived INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY NOT NULL,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      template TEXT NOT NULL,
      fields TEXT NOT NULL,
      rendered TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      author TEXT,
      event_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      signed_at INTEGER,
      late_entry INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_notes_patient ON notes(patient_id, event_at DESC);

    CREATE TABLE IF NOT EXISTS addenda (
      id TEXT PRIMARY KEY NOT NULL,
      note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      author TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_addenda_note ON addenda(note_id, created_at);

    CREATE TABLE IF NOT EXISTS vitals (
      id TEXT PRIMARY KEY NOT NULL,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      taken_at INTEGER NOT NULL,
      temp TEXT,
      temp_unit TEXT NOT NULL DEFAULT 'F',
      hr TEXT,
      rr TEXT,
      sbp TEXT,
      dbp TEXT,
      spo2 TEXT,
      o2 TEXT,
      pain TEXT,
      note TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_vitals_patient ON vitals(patient_id, taken_at DESC);

    CREATE TABLE IF NOT EXISTS custom_phrases (
      id TEXT PRIMARY KEY NOT NULL,
      category TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    -- HIPAA 164.312(b): a record of who touched what, holding no PHI itself.
    CREATE TABLE IF NOT EXISTS audit_log (
      id TEXT PRIMARY KEY NOT NULL,
      at INTEGER NOT NULL,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT,
      detail TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_audit_at ON audit_log(at DESC);
  `);
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const now = () => Date.now();

/* ------------------------- encryption at the edge ------------------------ */

const enc = encryptField;
const dec = decryptField;

function encNum(v: number | null): string | null {
  return v == null ? null : encryptField(String(v));
}

function decNum(v: string | null): number | null {
  const plain = decryptField(v);
  if (plain == null || plain === '') return null;
  const n = Number(plain);
  return Number.isFinite(n) ? n : null;
}

function decPatient(row: any): Patient {
  return {
    ...row,
    label: dec(row.label) ?? '',
    room: dec(row.room),
    age: dec(row.age),
    code_status: dec(row.code_status),
    allergies: dec(row.allergies),
    precautions: dec(row.precautions),
    summary: dec(row.summary),
  };
}

function decNote<T extends Note>(row: any): T {
  return {
    ...row,
    fields: dec(row.fields) ?? '{}',
    rendered: dec(row.rendered) ?? '',
    author: dec(row.author),
  };
}

function decNoteWithPatient(row: any): NoteWithPatient {
  return {
    ...decNote<Note>(row),
    patient_label: dec(row.patient_label) ?? '',
    patient_room: dec(row.patient_room),
  };
}

function decVitals(row: any): Vitals {
  return {
    id: row.id,
    patient_id: row.patient_id,
    taken_at: row.taken_at,
    temp_unit: row.temp_unit,
    created_at: row.created_at,
    temp: decNum(row.temp),
    hr: decNum(row.hr),
    rr: decNum(row.rr),
    sbp: decNum(row.sbp),
    dbp: decNum(row.dbp),
    spo2: decNum(row.spo2),
    pain: decNum(row.pain),
    o2: dec(row.o2),
    note: dec(row.note),
  };
}

/* ------------------------------- audit log ------------------------------ */

export type AuditAction =
  | 'view'
  | 'create'
  | 'update'
  | 'sign'
  | 'addendum'
  | 'delete'
  | 'export'
  | 'purge'
  | 'wipe'
  | 'unlock';

/** Never pass anything patient-identifying as `detail`. Ids only. */
export function audit(action: AuditAction, entity: string, entityId?: string, detail?: string) {
  try {
    getDb().runSync(
      'INSERT INTO audit_log (id, at, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?, ?)',
      [newId(), now(), action, entity, entityId ?? null, detail ?? null]
    );
  } catch {
    /* auditing must never break the workflow it is recording */
  }
}

export function listAudit(limit = 300): AuditEntry[] {
  return getDb().getAllSync<AuditEntry>('SELECT * FROM audit_log ORDER BY at DESC LIMIT ?', [limit]);
}

export function countAudit(): number {
  return getDb().getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM audit_log')?.n ?? 0;
}

/** Audit entries age out on their own schedule so the log cannot grow forever. */
export function purgeAuditOlderThan(days: number) {
  if (days <= 0) return;
  getDb().runSync('DELETE FROM audit_log WHERE at < ?', [now() - days * 86_400_000]);
}

/* ------------------------------- patients ------------------------------- */

export function listPatients(includeArchived = false): Patient[] {
  const where = includeArchived ? '' : 'WHERE archived = 0';
  return getDb()
    .getAllSync<any>(`SELECT * FROM patients ${where} ORDER BY archived ASC, updated_at DESC`)
    .map(decPatient);
}

export function getPatient(id: string): Patient | null {
  const row = getDb().getFirstSync<any>('SELECT * FROM patients WHERE id = ?', [id]);
  return row ? decPatient(row) : null;
}

export type PatientDraft = Pick<
  Patient,
  'label' | 'room' | 'age' | 'code_status' | 'allergies' | 'precautions' | 'summary' | 'color'
>;

export function createPatient(draft: PatientDraft): string {
  const id = newId();
  const t = now();
  getDb().runSync(
    `INSERT INTO patients (id, label, room, age, code_status, allergies, precautions, summary, color, archived, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      enc(draft.label),
      enc(draft.room),
      enc(draft.age),
      enc(draft.code_status),
      enc(draft.allergies),
      enc(draft.precautions),
      enc(draft.summary),
      draft.color,
      t,
      t,
    ]
  );
  audit('create', 'patient', id);
  return id;
}

export function updatePatient(id: string, draft: PatientDraft) {
  getDb().runSync(
    `UPDATE patients SET label = ?, room = ?, age = ?, code_status = ?, allergies = ?,
       precautions = ?, summary = ?, color = ?, updated_at = ? WHERE id = ?`,
    [
      enc(draft.label),
      enc(draft.room),
      enc(draft.age),
      enc(draft.code_status),
      enc(draft.allergies),
      enc(draft.precautions),
      enc(draft.summary),
      draft.color,
      now(),
      id,
    ]
  );
  audit('update', 'patient', id);
}

export function setPatientArchived(id: string, archived: boolean) {
  getDb().runSync('UPDATE patients SET archived = ?, updated_at = ? WHERE id = ?', [
    archived ? 1 : 0,
    now(),
    id,
  ]);
  audit('update', 'patient', id, archived ? 'archived' : 'unarchived');
}

export function deletePatient(id: string) {
  getDb().runSync('DELETE FROM patients WHERE id = ?', [id]);
  audit('delete', 'patient', id, 'patient and all linked records');
}

export function countPatients(includeArchived = false): number {
  const where = includeArchived ? '' : 'WHERE archived = 0';
  const row = getDb().getFirstSync<{ n: number }>(`SELECT COUNT(*) AS n FROM patients ${where}`);
  return row?.n ?? 0;
}

/* --------------------------------- notes -------------------------------- */

export interface NoteDraft {
  patient_id: string;
  template: TemplateId;
  fields: Record<string, string>;
  rendered: string;
  author: string | null;
  event_at: number;
  late_entry: boolean;
}

export function createNote(draft: NoteDraft, status: 'draft' | 'signed'): string {
  const id = newId();
  const t = now();
  getDb().runSync(
    `INSERT INTO notes (id, patient_id, template, fields, rendered, status, author, event_at, created_at, updated_at, signed_at, late_entry)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      draft.patient_id,
      draft.template,
      enc(JSON.stringify(draft.fields)),
      enc(draft.rendered),
      status,
      enc(draft.author),
      draft.event_at,
      t,
      t,
      status === 'signed' ? t : null,
      draft.late_entry ? 1 : 0,
    ]
  );
  touchPatient(draft.patient_id);
  audit(status === 'signed' ? 'sign' : 'create', 'note', id, draft.template);
  return id;
}

export function updateNote(id: string, draft: NoteDraft, status: 'draft' | 'signed') {
  const existing = getNote(id);
  const t = now();
  getDb().runSync(
    `UPDATE notes SET template = ?, fields = ?, rendered = ?, status = ?, author = ?,
       event_at = ?, updated_at = ?, signed_at = ?, late_entry = ? WHERE id = ?`,
    [
      draft.template,
      enc(JSON.stringify(draft.fields)),
      enc(draft.rendered),
      status,
      enc(draft.author),
      draft.event_at,
      t,
      status === 'signed' ? (existing?.signed_at ?? t) : null,
      draft.late_entry ? 1 : 0,
      id,
    ]
  );
  touchPatient(draft.patient_id);
  audit(status === 'signed' ? 'sign' : 'update', 'note', id, draft.template);
}

export function getNote(id: string): Note | null {
  const row = getDb().getFirstSync<any>('SELECT * FROM notes WHERE id = ?', [id]);
  return row ? decNote<Note>(row) : null;
}

export function listNotesForPatient(patientId: string): Note[] {
  return getDb()
    .getAllSync<any>(
      'SELECT * FROM notes WHERE patient_id = ? ORDER BY event_at DESC, created_at DESC',
      [patientId]
    )
    .map(decNote<Note>);
}

export function listRecentNotes(limit = 40): NoteWithPatient[] {
  return getDb()
    .getAllSync<any>(
      `SELECT n.*, p.label AS patient_label, p.room AS patient_room
       FROM notes n JOIN patients p ON p.id = n.patient_id
       ORDER BY n.updated_at DESC LIMIT ?`,
      [limit]
    )
    .map(decNoteWithPatient);
}

/**
 * Search runs in memory after decryption — the stored text is ciphertext, so
 * SQL LIKE cannot see it. A single nurse's assignment is small enough that this
 * is imperceptible, and it means the disk never holds a searchable plaintext.
 */
export function searchNotes(term: string, limit = 50): NoteWithPatient[] {
  const needle = term.trim().toLowerCase();
  if (!needle) return [];
  const rows = getDb().getAllSync<any>(
    `SELECT n.*, p.label AS patient_label, p.room AS patient_room
     FROM notes n JOIN patients p ON p.id = n.patient_id
     ORDER BY n.updated_at DESC LIMIT 400`
  );
  const out: NoteWithPatient[] = [];
  for (const row of rows) {
    const note = decNoteWithPatient(row);
    const haystack = `${note.rendered} ${note.patient_label} ${note.patient_room ?? ''}`.toLowerCase();
    if (haystack.includes(needle)) out.push(note);
    if (out.length >= limit) break;
  }
  return out;
}

export function deleteNote(id: string) {
  getDb().runSync('DELETE FROM notes WHERE id = ?', [id]);
  audit('delete', 'note', id);
}

export function countNotes(): number {
  return getDb().getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM notes')?.n ?? 0;
}

export function countDrafts(): number {
  return (
    getDb().getFirstSync<{ n: number }>("SELECT COUNT(*) AS n FROM notes WHERE status = 'draft'")
      ?.n ?? 0
  );
}

function touchPatient(patientId: string) {
  getDb().runSync('UPDATE patients SET updated_at = ? WHERE id = ?', [now(), patientId]);
}

/* -------------------------------- addenda ------------------------------- */

export function addAddendum(noteId: string, text: string, author: string | null): string {
  const id = newId();
  getDb().runSync(
    'INSERT INTO addenda (id, note_id, text, author, created_at) VALUES (?, ?, ?, ?, ?)',
    [id, noteId, enc(text), enc(author), now()]
  );
  audit('addendum', 'note', noteId, id);
  return id;
}

export function listAddenda(noteId: string): Addendum[] {
  return getDb()
    .getAllSync<any>('SELECT * FROM addenda WHERE note_id = ? ORDER BY created_at ASC', [noteId])
    .map((row) => ({ ...row, text: dec(row.text) ?? '', author: dec(row.author) }));
}

/* -------------------------------- vitals -------------------------------- */

export type VitalsDraft = Omit<Vitals, 'id' | 'created_at'>;

export function createVitals(draft: VitalsDraft): string {
  const id = newId();
  getDb().runSync(
    `INSERT INTO vitals (id, patient_id, taken_at, temp, temp_unit, hr, rr, sbp, dbp, spo2, o2, pain, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      draft.patient_id,
      draft.taken_at,
      encNum(draft.temp),
      draft.temp_unit,
      encNum(draft.hr),
      encNum(draft.rr),
      encNum(draft.sbp),
      encNum(draft.dbp),
      encNum(draft.spo2),
      enc(draft.o2),
      encNum(draft.pain),
      enc(draft.note),
      now(),
    ]
  );
  touchPatient(draft.patient_id);
  audit('create', 'vitals', id);
  return id;
}

export function listVitals(patientId: string, limit = 30): Vitals[] {
  return getDb()
    .getAllSync<any>('SELECT * FROM vitals WHERE patient_id = ? ORDER BY taken_at DESC LIMIT ?', [
      patientId,
      limit,
    ])
    .map(decVitals);
}

export function latestVitals(patientId: string): Vitals | null {
  const row = getDb().getFirstSync<any>(
    'SELECT * FROM vitals WHERE patient_id = ? ORDER BY taken_at DESC LIMIT 1',
    [patientId]
  );
  return row ? decVitals(row) : null;
}

export function deleteVitals(id: string) {
  getDb().runSync('DELETE FROM vitals WHERE id = ?', [id]);
  audit('delete', 'vitals', id);
}

/* ---------------------------- custom phrases ---------------------------- */

export function listCustomPhrases(category?: string): CustomPhrase[] {
  const rows = category
    ? getDb().getAllSync<any>(
        'SELECT * FROM custom_phrases WHERE category = ? ORDER BY created_at DESC',
        [category]
      )
    : getDb().getAllSync<any>('SELECT * FROM custom_phrases ORDER BY created_at DESC');
  return rows.map((row) => ({ ...row, text: dec(row.text) ?? '' }));
}

export function addCustomPhrase(category: string, text: string): string {
  const id = newId();
  getDb().runSync(
    'INSERT INTO custom_phrases (id, category, text, created_at) VALUES (?, ?, ?, ?)',
    [id, category, enc(text), now()]
  );
  return id;
}

export function deleteCustomPhrase(id: string) {
  getDb().runSync('DELETE FROM custom_phrases WHERE id = ?', [id]);
}

/* ------------------------------ maintenance ----------------------------- */

/** Minimum necessary: drop anything past the retention window. */
export function purgeOlderThan(days: number): number {
  if (days <= 0) return 0;
  const cutoff = now() - days * 86_400_000;
  const res = getDb().runSync('DELETE FROM notes WHERE created_at < ?', [cutoff]);
  getDb().runSync('DELETE FROM vitals WHERE created_at < ?', [cutoff]);
  const removed = res.changes ?? 0;
  if (removed > 0) audit('purge', 'note', undefined, `${removed} past retention (${days}d)`);
  return removed;
}

export function wipeEverything() {
  getDb().execSync(`
    DELETE FROM addenda;
    DELETE FROM notes;
    DELETE FROM vitals;
    DELETE FROM patients;
  `);
  audit('wipe', 'all');
}
