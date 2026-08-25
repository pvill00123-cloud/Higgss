import type { TemplateId } from '@/db/types';

export interface TemplateField {
  id: string;
  label: string;
  /** Plain-language help. Shown under the label, never jargon-only. */
  hint?: string;
  placeholder?: string;
  multiline?: boolean;
  /** Rough height in lines for the input box. */
  lines?: number;
  /** Which quick-phrase deck to offer under this field. */
  phrases?: string[];
  /** A field the note is basically meaningless without. */
  required?: boolean;
}

export interface Template {
  id: TemplateId;
  name: string;
  /** One line a nurse can scan in a picker at 3am. */
  tagline: string;
  icon: string;
  /** Shown on the picker card to explain when to reach for it. */
  useWhen: string;
  fields: TemplateField[];
  /** Free tier gets these; the rest sit behind Pro. */
  free?: boolean;
}

export const TEMPLATES: Template[] = [
  {
    id: 'narrative',
    name: 'Narrative',
    tagline: 'Just write it out',
    icon: 'create-outline',
    useWhen: 'A plain chronological note when nothing more structured fits.',
    free: true,
    fields: [
      {
        id: 'body',
        label: 'What happened',
        hint: 'Write in order, stick to what you saw, did, and how the patient responded.',
        placeholder: 'At 1430 patient reported…',
        multiline: true,
        lines: 10,
        required: true,
        phrases: ['general', 'action', 'response', 'notification'],
      },
    ],
  },
  {
    id: 'dar',
    name: 'Focus / DAR',
    tagline: 'Data · Action · Response',
    icon: 'locate-outline',
    useWhen: 'One focused problem — pain, a fall, shortness of breath, a wound.',
    free: true,
    fields: [
      {
        id: 'focus',
        label: 'Focus',
        hint: 'The one problem this note is about.',
        placeholder: 'Acute pain, right hip',
        required: true,
        phrases: ['focus'],
      },
      {
        id: 'data',
        label: 'Data',
        hint: 'What you observed and what the patient told you.',
        placeholder: 'Patient rates pain 8/10, guarding right hip, grimacing…',
        multiline: true,
        lines: 5,
        required: true,
        phrases: ['general', 'pain', 'resp', 'cardiac', 'neuro'],
      },
      {
        id: 'action',
        label: 'Action',
        hint: 'What you did about it.',
        placeholder: 'Repositioned, administered ordered analgesic…',
        multiline: true,
        lines: 4,
        required: true,
        phrases: ['action', 'notification'],
      },
      {
        id: 'response',
        label: 'Response',
        hint: 'How the patient was afterwards, with a time.',
        placeholder: 'At 1530 pain 3/10, resting comfortably…',
        multiline: true,
        lines: 4,
        phrases: ['response'],
      },
    ],
  },
  {
    id: 'soap',
    name: 'SOAP',
    tagline: 'Subjective · Objective · Assessment · Plan',
    icon: 'layers-outline',
    useWhen: 'A full problem write-up, common in clinics and long-term care.',
    fields: [
      {
        id: 'subjective',
        label: 'Subjective',
        hint: 'What the patient or family says — quote them where it matters.',
        placeholder: '"It hurts when I take a deep breath."',
        multiline: true,
        lines: 4,
        phrases: ['subjective', 'pain'],
      },
      {
        id: 'objective',
        label: 'Objective',
        hint: 'Measurable findings: vitals, exam, labs.',
        placeholder: 'T 38.4 F, HR 104, RR 22, SpO2 93% on room air…',
        multiline: true,
        lines: 5,
        phrases: ['general', 'resp', 'cardiac', 'skin'],
      },
      {
        id: 'assessment',
        label: 'Assessment',
        hint: 'Your nursing judgement — describe the problem, stay in scope.',
        placeholder: 'Impaired gas exchange related to…',
        multiline: true,
        lines: 4,
        phrases: ['assessment'],
      },
      {
        id: 'plan',
        label: 'Plan',
        hint: 'What happens next and who is doing it.',
        placeholder: 'Continue O2 at 2L, reassess in 1 hour…',
        multiline: true,
        lines: 4,
        phrases: ['plan', 'notification'],
      },
    ],
  },
  {
    id: 'sbar',
    name: 'SBAR',
    tagline: 'For calling the provider',
    icon: 'call-outline',
    useWhen: 'Before you pick up the phone. Fill it in, read it off, save it.',
    fields: [
      {
        id: 'situation',
        label: 'Situation',
        hint: 'Who you are, who the patient is, why you are calling.',
        placeholder: 'Calling about room 412, acute change in…',
        multiline: true,
        lines: 3,
        required: true,
        phrases: ['situation'],
      },
      {
        id: 'background',
        label: 'Background',
        hint: 'The short version of how they got here.',
        placeholder: 'POD 2 hip replacement, history of COPD…',
        multiline: true,
        lines: 4,
        phrases: ['background'],
      },
      {
        id: 'assessment',
        label: 'Assessment',
        hint: 'Current vitals and what you think is going on.',
        placeholder: 'BP 88/52, HR 118, SpO2 90% on 2L…',
        multiline: true,
        lines: 4,
        phrases: ['assessment', 'cardiac', 'resp'],
      },
      {
        id: 'recommendation',
        label: 'Recommendation',
        hint: 'Say what you want. Ask directly.',
        placeholder: 'Requesting you assess at the bedside / new orders for…',
        multiline: true,
        lines: 3,
        phrases: ['recommendation'],
      },
      {
        id: 'outcome',
        label: 'Outcome of the call',
        hint: 'Who you reached, when, and what they ordered.',
        placeholder: 'Dr. ___ notified at 0210, new orders received for…',
        multiline: true,
        lines: 3,
        phrases: ['notification'],
      },
    ],
  },
  {
    id: 'assessment',
    name: 'Head-to-toe',
    tagline: 'Full shift assessment',
    icon: 'body-outline',
    useWhen: 'Start of shift. Tap through the systems, only type what is abnormal.',
    fields: [
      { id: 'neuro', label: 'Neuro', placeholder: 'Alert and oriented x4…', multiline: true, lines: 3, phrases: ['neuro'] },
      { id: 'cardiac', label: 'Cardiovascular', placeholder: 'Regular rate and rhythm…', multiline: true, lines: 3, phrases: ['cardiac'] },
      { id: 'resp', label: 'Respiratory', placeholder: 'Lungs clear to auscultation…', multiline: true, lines: 3, phrases: ['resp'] },
      { id: 'gi', label: 'GI', placeholder: 'Abdomen soft, bowel sounds x4…', multiline: true, lines: 3, phrases: ['gi'] },
      { id: 'gu', label: 'GU', placeholder: 'Voiding without difficulty…', multiline: true, lines: 3, phrases: ['gu'] },
      { id: 'skin', label: 'Skin', placeholder: 'Warm, dry, intact…', multiline: true, lines: 3, phrases: ['skin'] },
      { id: 'msk', label: 'Mobility', placeholder: 'Ambulates with walker, steady…', multiline: true, lines: 3, phrases: ['mobility'] },
      { id: 'pain', label: 'Pain', placeholder: 'Denies pain at rest…', multiline: true, lines: 2, phrases: ['pain'] },
      { id: 'lines', label: 'Lines & drains', placeholder: 'PIV right forearm, patent, no redness…', multiline: true, lines: 3, phrases: ['lines'] },
      { id: 'safety', label: 'Safety', placeholder: 'Bed low, call light in reach…', multiline: true, lines: 3, phrases: ['safety'] },
    ],
  },
  {
    id: 'admission',
    name: 'Admission',
    tagline: 'New patient arrival',
    icon: 'log-in-outline',
    useWhen: 'When a patient first arrives on your unit.',
    fields: [
      { id: 'arrival', label: 'Arrival', hint: 'Time, how they came in, who was with them.', placeholder: 'Arrived to unit at 1915 via stretcher from ED…', multiline: true, lines: 3, required: true, phrases: ['general'] },
      { id: 'reason', label: 'Reason for admission', placeholder: 'Admitted for…', multiline: true, lines: 3, phrases: ['background'] },
      { id: 'baseline', label: 'Baseline on arrival', hint: 'Vitals and first impression.', placeholder: 'VS on arrival: …', multiline: true, lines: 4, phrases: ['general', 'cardiac', 'resp'] },
      { id: 'history', label: 'History & allergies', placeholder: 'History of…  Allergies: …', multiline: true, lines: 3, phrases: ['background'] },
      { id: 'orientation', label: 'Orientation to unit', hint: 'Safety items you covered with them.', placeholder: 'Oriented to room, call light, bed controls…', multiline: true, lines: 3, phrases: ['safety', 'education'] },
      { id: 'plan', label: 'Plan', placeholder: 'Q4 vitals, telemetry, NPO after midnight…', multiline: true, lines: 3, phrases: ['plan'] },
    ],
  },
  {
    id: 'pain',
    name: 'Pain & reassessment',
    tagline: 'Intervention plus the follow-up',
    icon: 'pulse-outline',
    useWhen: 'Any pain intervention. The reassessment is the part audits look for.',
    fields: [
      { id: 'report', label: 'Pain reported', hint: 'Score, where, what kind.', placeholder: '7/10, right lower quadrant, sharp…', multiline: true, lines: 3, required: true, phrases: ['pain'] },
      { id: 'intervention', label: 'What you did', placeholder: 'Administered ordered analgesic, repositioned, ice applied…', multiline: true, lines: 3, required: true, phrases: ['action'] },
      { id: 'reassess', label: 'Reassessment', hint: 'Time and new score. Do not leave this blank.', placeholder: 'Reassessed at 1545: pain 2/10…', multiline: true, lines: 3, required: true, phrases: ['response'] },
      { id: 'notes', label: 'Anything else', placeholder: 'Tolerated well, no adverse effects…', multiline: true, lines: 2, phrases: ['response'] },
    ],
  },
  {
    id: 'prn',
    name: 'PRN medication',
    tagline: 'Given, and did it work',
    icon: 'medkit-outline',
    useWhen: 'A PRN dose — records the indication and the effect.',
    fields: [
      { id: 'indication', label: 'Why it was given', placeholder: 'Patient reported nausea…', multiline: true, lines: 2, required: true, phrases: ['pain', 'gi', 'general'] },
      { id: 'given', label: 'What was given', hint: 'Drug, dose, route, time — as charted in the MAR.', placeholder: 'Ondansetron 4 mg IV at 2140', multiline: true, lines: 2, required: true },
      { id: 'effect', label: 'Effect', hint: 'Reassess and record the time.', placeholder: 'At 2215 nausea resolved, tolerated sips…', multiline: true, lines: 3, required: true, phrases: ['response'] },
    ],
  },
  {
    id: 'event',
    name: 'Event note',
    tagline: 'Fall, refusal, unexpected change',
    icon: 'alert-circle-outline',
    useWhen: 'Something happened. Facts only — no blame, no speculation.',
    fields: [
      { id: 'what', label: 'What happened', hint: 'Objective facts. What you saw, or exactly what you were told.', placeholder: 'Found patient sitting on the floor beside the bed at 0320…', multiline: true, lines: 5, required: true, phrases: ['event'] },
      { id: 'assessment', label: 'Assessment after', hint: 'Head-to-toe, vitals, injuries or their absence.', placeholder: 'No apparent injury, denies pain, VS: …', multiline: true, lines: 4, required: true, phrases: ['neuro', 'general', 'skin'] },
      { id: 'action', label: 'Actions taken', placeholder: 'Assisted back to bed, provider notified, neuro checks initiated…', multiline: true, lines: 4, required: true, phrases: ['action', 'notification'] },
      { id: 'notified', label: 'Who was notified', placeholder: 'Provider notified at 0330, family notified at 0345…', multiline: true, lines: 2, phrases: ['notification'] },
      { id: 'followup', label: 'Follow-up', placeholder: 'Q15 min checks x 1 hour, then Q1 hour…', multiline: true, lines: 3, phrases: ['plan', 'safety'] },
    ],
  },
  {
    id: 'handoff',
    name: 'Shift handoff',
    tagline: 'What the next nurse needs',
    icon: 'swap-horizontal-outline',
    useWhen: 'End of shift. Also the fastest way to build your report sheet.',
    fields: [
      { id: 'summary', label: 'The short version', placeholder: 'Day 3 post-op, stable, ambulating…', multiline: true, lines: 3, required: true, phrases: ['background'] },
      { id: 'events', label: 'What happened this shift', placeholder: 'Febrile at 1400, cultures drawn…', multiline: true, lines: 5, phrases: ['general', 'action'] },
      { id: 'watch', label: 'Watch for', hint: 'The thing you would want told to you.', placeholder: 'Trending tachycardic, recheck BP at 2000…', multiline: true, lines: 4, phrases: ['plan'] },
      { id: 'pending', label: 'Pending / to do', placeholder: 'Awaiting CBC, PT eval in the morning…', multiline: true, lines: 3, phrases: ['plan'] },
    ],
  },
];

export function getTemplate(id: TemplateId): Template {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}

export const FREE_TEMPLATES = TEMPLATES.filter((t) => t.free).map((t) => t.id);
