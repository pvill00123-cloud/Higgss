import type { Note, Addendum } from '@/db/types';
import { getTemplate } from './templates';

const MIN = 60_000;
const DAY = 86_400_000;

export function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Nurses chart in 24-hour time; the 12-hour form is opt-in in Settings. */
export function formatTime(ts: number, use24h = true): string {
  const d = new Date(ts);
  if (use24h) return `${pad(d.getHours())}${pad(d.getMinutes())}`;
  const h = d.getHours() % 12 || 12;
  const suffix = d.getHours() < 12 ? 'AM' : 'PM';
  return `${h}:${pad(d.getMinutes())} ${suffix}`;
}

export function formatDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatDateTime(ts: number, use24h = true): string {
  return `${formatDate(ts)} ${formatTime(ts, use24h)}`;
}

export function formatFriendlyDate(ts: number): string {
  const today = startOfDay(Date.now());
  const day = startOfDay(ts);
  if (day === today) return 'Today';
  if (day === today - DAY) return 'Yesterday';
  const d = new Date(ts);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}`;
}

export function formatRelative(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < MIN) return 'just now';
  if (diff < 60 * MIN) return `${Math.floor(diff / MIN)} min ago`;
  if (diff < 24 * 60 * MIN) return `${Math.floor(diff / (60 * MIN))} hr ago`;
  const days = Math.floor(diff / DAY);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return formatFriendlyDate(ts);
}

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export type Shift = 'Day' | 'Evening' | 'Night';

export function shiftFor(ts: number): Shift {
  const h = new Date(ts).getHours();
  if (h >= 7 && h < 15) return 'Day';
  if (h >= 15 && h < 23) return 'Evening';
  return 'Night';
}

/** A note timed more than 30 minutes before it was written is a late entry. */
export const LATE_ENTRY_THRESHOLD = 30 * MIN;

export function isLateEntry(eventAt: number, writtenAt = Date.now()): boolean {
  return writtenAt - eventAt > LATE_ENTRY_THRESHOLD;
}

export interface RenderOptions {
  patientLabel?: string;
  room?: string | null;
  author?: string | null;
  eventAt: number;
  lateEntry?: boolean;
  use24h?: boolean;
  includeHeader?: boolean;
}

/**
 * Turn a filled template into the plain-text block a nurse pastes into the EMR.
 * Empty fields are dropped rather than left as blank headings.
 */
export function renderNote(
  templateId: Note['template'],
  fields: Record<string, string>,
  opts: RenderOptions
): string {
  const template = getTemplate(templateId);
  const use24h = opts.use24h ?? true;
  const lines: string[] = [];

  if (opts.includeHeader !== false) {
    const header: string[] = [];
    header.push(`${formatDate(opts.eventAt)} ${formatTime(opts.eventAt, use24h)}`);
    if (opts.patientLabel) header.push(opts.patientLabel);
    if (opts.room) header.push(`Room ${opts.room}`);
    lines.push(header.join(' · '));
    if (opts.lateEntry) {
      lines.push(
        `LATE ENTRY — documented ${formatDate(Date.now())} ${formatTime(Date.now(), use24h)} for care given ${formatTime(opts.eventAt, use24h)}.`
      );
    }
    lines.push('');
  }

  const single = template.fields.length === 1;
  for (const field of template.fields) {
    const value = (fields[field.id] ?? '').trim();
    if (!value) continue;
    if (single) {
      lines.push(value);
    } else {
      lines.push(`${field.label.toUpperCase()}: ${value}`);
    }
  }

  if (opts.author) {
    lines.push('');
    lines.push(`— ${opts.author}`);
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function renderWithAddenda(note: Note, addenda: Addendum[], use24h = true): string {
  if (!addenda.length) return note.rendered;
  const parts = [note.rendered];
  for (const a of addenda) {
    parts.push(
      `\nADDENDUM ${formatDate(a.created_at)} ${formatTime(a.created_at, use24h)}${a.author ? ` — ${a.author}` : ''}\n${a.text}`
    );
  }
  return parts.join('\n');
}

export function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function initialsOf(label: string): string {
  const cleaned = label.replace(/[^A-Za-z0-9\s]/g, ' ').trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
