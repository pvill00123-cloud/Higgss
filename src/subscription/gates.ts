import type { TemplateId } from '@/db/types';
import { FREE_TEMPLATES } from '@/lib/templates';

/** What the app does for free, forever, with no account and no trial. */
export const FREE_PATIENT_LIMIT = 2;
export const FREE_VITALS_HISTORY = 3;

export type Gate =
  | 'patients'
  | 'templates'
  | 'vitals'
  | 'phrases'
  | 'handoff'
  | 'export';

export const GATE_COPY: Record<Gate, { title: string; body: string }> = {
  patients: {
    title: 'Room for your whole assignment',
    body: `The free version holds ${FREE_PATIENT_LIMIT} patients. Pro holds as many as you are carrying.`,
  },
  templates: {
    title: 'All ten note formats',
    body: 'SOAP, SBAR, head-to-toe, admission, pain reassessment, PRN, event and handoff notes.',
  },
  vitals: {
    title: 'Vitals that stick around',
    body: 'Keep a running record per patient and drop the numbers into a note with one tap.',
  },
  phrases: {
    title: 'Your own phrases',
    body: 'Save the lines you type every shift and reuse them with a tap.',
  },
  handoff: {
    title: 'Handoff & report sheets',
    body: 'Build the whole assignment into one report you can read off at shift change.',
  },
  export: {
    title: 'Copy and share',
    body: 'Send a finished note to the clipboard or the share sheet to paste into your EMR.',
  },
};

export const PRO_FEATURES: string[] = [
  'Unlimited patients on your assignment',
  'All ten note formats, including SBAR and head-to-toe',
  'Vitals log with out-of-range flags',
  'Your own saved phrases',
  'Shift handoff and report sheets',
  'One-tap copy into your EMR',
  'Everything stays on your phone — still no account, still no cloud',
];

export function canUseTemplate(id: TemplateId, isPro: boolean): boolean {
  return isPro || FREE_TEMPLATES.includes(id);
}

export function canAddPatient(currentCount: number, isPro: boolean): boolean {
  return isPro || currentCount < FREE_PATIENT_LIMIT;
}
