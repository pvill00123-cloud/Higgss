import type { TemplateId } from '@/db/types';
import { ABBREVIATIONS, RISKY_PHRASES, VERB_MAP } from './abbrev';

/**
 * The heart of the app: a nurse types or dictates what happened in whatever
 * words come out, and this turns it into a properly structured nursing note.
 *
 * It runs entirely on the device — no request, no API key, no third party
 * seeing patient information. That constraint is the reason this is a rule
 * engine rather than a language model call, and it is deliberate.
 */

export type Category =
  | 'subjective'
  | 'objective'
  | 'action'
  | 'response'
  | 'notification'
  | 'event'
  | 'safety'
  | 'plan';

export interface DetectedVitals {
  temp: number | null;
  tempUnit: 'C' | 'F';
  hr: number | null;
  rr: number | null;
  sbp: number | null;
  dbp: number | null;
  spo2: number | null;
  o2: string | null;
}

export interface Detected {
  times: number[];
  painInitial: number | null;
  painReassessed: number | null;
  vitals: DetectedVitals;
  meds: string[];
}

export interface Suggestion {
  id: string;
  severity: 'must' | 'should' | 'tip';
  title: string;
  body: string;
}

export interface CurateResult {
  templateId: TemplateId;
  templateReason: string;
  fields: Record<string, string>;
  suggestions: Suggestion[];
  cleanups: string[];
  detected: Detected;
  /** The polished sentences, in order, grouped by what they are. */
  grouped: Record<Category, string[]>;
}

const EMPTY_VITALS: DetectedVitals = {
  temp: null,
  tempUnit: 'F',
  hr: null,
  rr: null,
  sbp: null,
  dbp: null,
  spo2: null,
  o2: null,
};

/* ------------------------------ extraction ------------------------------ */

function parseTimes(text: string): number[] {
  const out: number[] = [];
  const base = new Date();
  const push = (h: number, m: number) => {
    if (h > 23 || m > 59) return;
    const d = new Date(base);
    d.setHours(h, m, 0, 0);
    out.push(d.getTime());
  };

  const twelve = /\b(\d{1,2}):([0-5]\d)\s*([ap])\.?m\.?/gi;
  let m: RegExpExecArray | null;
  while ((m = twelve.exec(text))) {
    let h = Number(m[1]) % 12;
    if (m[3].toLowerCase() === 'p') h += 12;
    push(h, Number(m[2]));
  }

  const colon = /\b([01]?\d|2[0-3]):([0-5]\d)\b(?!\s*[ap]\.?m)/gi;
  while ((m = colon.exec(text))) push(Number(m[1]), Number(m[2]));

  // Military time: "at 1430", "@ 0210". Requires a leading at/@ or the word
  // time so "gave 1000 mL" is not read as a clock.
  const military = /(?:\bat\b|@|\bby\b|\baround\b)\s*([01]\d|2[0-3])([0-5]\d)\b/gi;
  while ((m = military.exec(text))) push(Number(m[1]), Number(m[2]));

  // A clause that simply opens with "0700 ..." is a time stamp too.
  const leading = /(?:^|[\n,;.]\s*)([01]\d|2[0-3])([0-5]\d)\b(?!\s*(?:mg|mcg|ml|units?|cc|g)\b)/gm;
  while ((m = leading.exec(text))) push(Number(m[1]), Number(m[2]));

  return [...new Set(out)].sort((a, b) => a - b);
}

function parseVitals(text: string): { vitals: DetectedVitals; spans: [number, number][] } {
  const v: DetectedVitals = { ...EMPTY_VITALS };
  const spans: [number, number][] = [];
  const mark = (m: RegExpExecArray | null) => {
    if (m) spans.push([m.index, m.index + m[0].length]);
  };

  const temp = /\b(?:t|temp(?:erature)?)\s*(?:of|is|was|:|=)?\s*(\d{2,3}(?:\.\d)?)\s*°?\s*([cf])?\b/i.exec(text);
  if (temp) {
    mark(temp);
    v.temp = Number(temp[1]);
    if (temp[2]) v.tempUnit = temp[2].toUpperCase() as 'C' | 'F';
    else v.tempUnit = v.temp < 45 ? 'C' : 'F';
  }

  const hr = /\b(?:hr|heart rate|pulse)\s*(?:of|is|was|:|=)?\s*(\d{2,3})\b/i.exec(text);
  if (hr) {
    mark(hr);
    v.hr = Number(hr[1]);
  }

  const rr = /\b(?:rr|resp(?:iratory)? rate|resps?|respirations?)\s*(?:of|is|was|:|=)?\s*(\d{1,2})\b/i.exec(text);
  if (rr) {
    mark(rr);
    v.rr = Number(rr[1]);
  }

  // Blood pressure, but not a pain score — "8/10" is handled separately.
  const bp = /\b(?:bp|blood pressure)?\s*(\d{2,3})\s*\/\s*(\d{2,3})\b/i.exec(text);
  if (bp && Number(bp[2]) > 20 && !/\/\s*10\b/.test(bp[0])) {
    mark(bp);
    v.sbp = Number(bp[1]);
    v.dbp = Number(bp[2]);
  }

  const spo2 = /\b(?:spo2|sp02|o2 sat\w*|sat\w*|pulse ox)\s*(?:of|is|was|:|=)?\s*(\d{2,3})\s*%?/i.exec(text);
  if (spo2) {
    mark(spo2);
    v.spo2 = Number(spo2[1]);
  }

  const o2 = /\b(\d{1,2})\s*(?:l|liters?|lpm)\b\s*(?:via\s*)?(nc|nasal cannula|face ?mask|non-?rebreather|nrb|venturi)?/i.exec(text);
  if (o2) {
    mark(o2);
    const device = o2[2] ? normaliseDevice(o2[2]) : 'nasal cannula';
    v.o2 = `${o2[1]} L ${device}`;
  } else if (/\broom air\b|\bra\b(?!\w)/i.test(text)) {
    v.o2 = 'room air';
  }

  return { vitals: v, spans };
}

function normaliseDevice(raw: string): string {
  const s = raw.toLowerCase();
  if (s === 'nc' || s.startsWith('nasal')) return 'nasal cannula';
  if (s.startsWith('non') || s === 'nrb') return 'non-rebreather mask';
  if (s.includes('mask')) return 'face mask';
  if (s.includes('venturi')) return 'Venturi mask';
  return raw;
}

function parsePain(text: string): { initial: number | null; reassessed: number | null } {
  const scores: number[] = [];
  const re = /\b(\d{1,2})\s*(?:\/|out of)\s*10\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const n = Number(m[1]);
    if (n >= 0 && n <= 10) scores.push(n);
  }
  if (!scores.length) return { initial: null, reassessed: null };
  return {
    initial: scores[0],
    reassessed: scores.length > 1 ? scores[scores.length - 1] : null,
  };
}

const MED_RE =
  /\b([a-z][a-z-]{3,})\s*(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|units?|iu|tabs?|mEq)\b/gi;

function parseMeds(text: string): string[] {
  const out: string[] = [];
  let m: RegExpExecArray | null;
  const re = new RegExp(MED_RE.source, 'gi');
  while ((m = re.exec(text))) {
    const name = m[1];
    if (/^(gave|the|and|with|for|his|her|their|about|another)$/i.test(name)) {
      out.push(`${m[2]} ${m[3]}`);
    } else {
      out.push(`${capitalise(name)} ${m[2]} ${m[3]}`);
    }
  }
  return [...new Set(out)];
}

/* ------------------------------- polishing ------------------------------ */

/**
 * A nurse types one long comma-spliced run-on, not tidy sentences, so commas
 * are treated as clause breaks. Fragments that are only a stray word are folded
 * back into the clause before them rather than becoming their own sentence.
 */
const HONORIFIC = /\b(Dr|Mr|Mrs|Ms|Sr|Jr|St|Prof)\.(?=\s)/gi;
const HONORIFIC_MARK = '\u0001';

function splitSentences(text: string): string[] {
  const parts = text
    .replace(/\r/g, '')
    .replace(HONORIFIC, (m) => m.replace('.', HONORIFIC_MARK))
    .split(/\n+|(?<=[.!?])\s+|\s+then\s+|\s+and then\s+|[,;]+\s*/i)
    .map((s) => s.trim().replace(/^[-•*]\s*/, '').split(HONORIFIC_MARK).join('.'))
    .filter((s) => s.length > 1);

  const out: string[] = [];
  for (const part of parts) {
    const words = part.split(/\s+/);
    const isFragment = words.length < 2 && !/^\w{3,}$/.test(part);
    if (isFragment && out.length) out[out.length - 1] = `${out[out.length - 1]} ${part}`;
    else out.push(part);
  }
  return out;
}

/** Remove the ranges the vitals parser already claimed, so numbers are not charted twice. */
function stripSpans(text: string, spans: [number, number][]): string {
  if (!spans.length) return text;
  const sorted = [...spans].sort((a, b) => a[0] - b[0]);
  let out = '';
  let cursor = 0;
  for (const [start, end] of sorted) {
    if (start < cursor) continue;
    out += text.slice(cursor, start);
    cursor = end;
  }
  out += text.slice(cursor);
  return out.replace(/\b(vital signs|vs)\s*[:,]?\s*(?=[,.]|$)/gi, '').replace(/\s{2,}/g, ' ');
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

interface PolishOutcome {
  text: string;
  expandedAbbreviations: number;
  rewrittenVerbs: number;
}

function polish(sentence: string): PolishOutcome {
  let s = sentence.trim();
  let expanded = 0;
  let verbs = 0;

  s = s.replace(/^(and|so|then|also|um+|uh+|ok(?:ay)?)[\s,]+/i, '');

  // First person has no place in a chart: the signature says who acted.
  s = s.replace(/\bi\s+(?=[a-z])/gi, '');
  s = s.replace(/\bmy\b/gi, 'the');
  s = s.replace(/\bwe\s+(?=[a-z])/gi, '');

  for (const [pattern, replacement] of ABBREVIATIONS) {
    const before = s;
    s = s.replace(pattern, replacement);
    if (s !== before) expanded += 1;
  }

  for (const [pattern, replacement] of VERB_MAP) {
    const before = s;
    s = s.replace(pattern, replacement);
    if (s !== before) verbs += 1;
  }

  // Pronouns standing in for the patient read badly in a chart.
  s = s.replace(/^(he|she|they)\s+/i, 'Patient ');
  s = s.replace(/\b(him|her|them)\b/gi, 'the patient');
  s = s.replace(/\b(his|hers|their)\b/gi, "the patient's");

  s = s.replace(/\bthe patient the patient\b/gi, 'the patient');
  s = s.replace(/\bthe the\b/gi, 'the');

  // Units: "5mg" reads as a typo, "5 mg" reads as a chart.
  s = s.replace(/(\d)(mg|mcg|ml|kg|g|l|lpm|units?)\b/gi, '$1 $2');
  s = s.replace(/(\d)\s*%/g, '$1%');

  s = s.replace(/\s{2,}/g, ' ').trim();
  if (!/[a-z0-9]/i.test(s)) return { text: '', expandedAbbreviations: expanded, rewrittenVerbs: verbs };
  s = capitalise(s);
  if (!/[.!?]$/.test(s)) s += '.';

  return { text: s, expandedAbbreviations: expanded, rewrittenVerbs: verbs };
}

/* ----------------------------- classification --------------------------- */

const PATTERNS: { category: Category; re: RegExp }[] = [
  {
    category: 'notification',
    re: /\b(notified|paged|called (?:the )?(?:provider|doctor|dr|md|np|pa|charge|rapid)|informed|made aware|new orders|rapid response|charge nurse|updated (?:the )?family|report(?:ed)? to)\b/i,
  },
  {
    category: 'event',
    re: /\b(fell|fall(?:en)?|slipped|tripped|refused|refusal|declined|pulled out|dislodged|self-?extubat\w*|elopement|wandered|unresponsive|code blue|choking|seiz\w*)\b|\bfound\b[^.]{0,40}\bfloor\b|\bon the floor\b/i,
  },
  {
    category: 'response',
    re: /\b(reassess|recheck|rechecked|after (?:the|that|which)|tolerated|relief|relieved|resolved|improved|no (?:change|relief|improvement)|responded|settled|now (?:rates|reports)|remains comfortable)\b/i,
  },
  {
    category: 'subjective',
    re: /("|\bstates\b|\breports\b|\bsaid\b|\btold\b|\bdenies\b|\bverbalized\b|\bexpressed\b|\basked for\b)/i,
  },
  {
    category: 'action',
    re: /\b(administered|repositioned|assisted|applied|elevated|encouraged|provided|obtained|ambulated|initiated|started|began|resumed|discontinued|placed|secured|drew|educated|monitored|auscultated|palpated|held|changed|cleaned|flushed|irrigated|dressed|toileted|fed|suctioned|offered)\b/i,
  },
  {
    category: 'safety',
    re: /\b(call light|bed alarm|side rails?|low position|non-?slip|fall precautions|restraints?|sitter|brakes locked|pathway clear)\b/i,
  },
  {
    category: 'plan',
    re: /\b(will continue|continue to|plan(?:ning)? to|follow up|awaiting|pending|next shift|every \d+ (?:hours?|minutes?)|monitor for|watch for|anticipate)\b/i,
  },
];

function classify(original: string): Category {
  for (const { category, re } of PATTERNS) {
    if (re.test(original)) return category;
  }
  return 'objective';
}

const SYSTEM_WORDS =
  /\b(neuro|oriented|pupils|lungs|breath sounds|heart|rhythm|abdomen|bowel|voiding|urine|skin|incision|dressing|edema|gait|ambulat|extremities|pain)\b/gi;

/* ---------------------------- template choice --------------------------- */

function chooseTemplate(
  text: string,
  grouped: Record<Category, string[]>,
  detected: Detected
): { id: TemplateId; reason: string } {
  const lower = text.toLowerCase();

  if (grouped.event.length) {
    return {
      id: 'event',
      reason: 'You described an unexpected event, so this uses the event format — facts, assessment, actions, who was told.',
    };
  }
  if (/\b(arrived to (?:the )?unit|admitted to|new admission|admission)\b/.test(lower)) {
    return { id: 'admission', reason: 'This reads like an arrival, so it uses the admission format.' };
  }
  if (
    grouped.notification.length &&
    /\b(requesting|asked for|would like|recommend|orders for|needs? to be seen)\b/.test(lower)
  ) {
    return {
      id: 'sbar',
      reason: 'You are escalating to a provider, so this uses SBAR — the format they expect on the phone.',
    };
  }
  if (detected.painInitial != null && grouped.action.length) {
    return {
      id: 'pain',
      reason: 'A pain score plus an intervention, so this uses the pain format — the reassessment is the part audits look for.',
    };
  }
  if (detected.meds.length && (grouped.response.length || grouped.action.length)) {
    return {
      id: 'prn',
      reason: 'A medication with an effect, so this uses the PRN format.',
    };
  }
  if (/\b(end of shift|handoff|hand off|report to|giving report)\b/.test(lower)) {
    return { id: 'handoff', reason: 'This reads like shift report, so it uses the handoff format.' };
  }
  if ((text.match(SYSTEM_WORDS) ?? []).length >= 4) {
    return {
      id: 'assessment',
      reason: 'You covered several body systems, so this uses the head-to-toe format.',
    };
  }
  if (grouped.action.length && (grouped.objective.length || grouped.subjective.length)) {
    return {
      id: 'dar',
      reason: 'One focused problem with an action, so this uses Focus / DAR.',
    };
  }
  return { id: 'narrative', reason: 'Nothing more structured fit, so this is a clean narrative note.' };
}

/* ------------------------------ field filling --------------------------- */

const join = (lines: string[]) => lines.join(' ').trim();

function focusFrom(text: string, detected: Detected, grouped: Record<Category, string[]>): string {
  const lower = text.toLowerCase();
  if (detected.painInitial != null) return 'Acute pain';
  if (/\bfell|fall\b/.test(lower)) return 'Fall';
  if (/\bshortness of breath|sob|dyspnea|desat/.test(lower)) return 'Respiratory status';
  if (/\bnausea|vomit/.test(lower)) return 'Nausea and vomiting';
  if (/\bfever|febrile|temp/.test(lower)) return 'Fever';
  if (/\bwound|incision|dressing/.test(lower)) return 'Wound care';
  if (/\banxi|agitat|restless/.test(lower)) return 'Anxiety';
  if (/\brefus|declin/.test(lower)) return 'Refusal of care';
  if (grouped.event.length) return 'Change in condition';
  return 'Nursing assessment';
}

function vitalsSentence(v: DetectedVitals): string {
  const bits: string[] = [];
  if (v.temp != null) bits.push(`T ${v.temp}°${v.tempUnit}`);
  if (v.hr != null) bits.push(`HR ${v.hr}`);
  if (v.rr != null) bits.push(`RR ${v.rr}`);
  if (v.sbp != null && v.dbp != null) bits.push(`BP ${v.sbp}/${v.dbp}`);
  if (v.spo2 != null) bits.push(`SpO2 ${v.spo2}%${v.o2 ? ` on ${v.o2}` : ''}`);
  else if (v.o2) bits.push(`On ${v.o2}`);
  return bits.length ? `Vital signs: ${bits.join(', ')}.` : '';
}

function buildFields(
  templateId: TemplateId,
  grouped: Record<Category, string[]>,
  detected: Detected,
  everything: string[]
): Record<string, string> {
  const vs = vitalsSentence(detected.vitals);
  const objective = join([...grouped.objective, vs].filter(Boolean));
  const data = join([...grouped.subjective, ...grouped.objective, vs].filter(Boolean));
  const action = join(grouped.action);
  const response = join(grouped.response);
  const notified = join(grouped.notification);
  const plan = join([...grouped.plan, ...grouped.safety]);

  switch (templateId) {
    case 'dar':
      return {
        focus: focusFrom(everything.join(' '), detected, grouped),
        data,
        action,
        response,
      };
    case 'pain':
      return {
        report: join([
          ...grouped.subjective,
          ...grouped.objective,
          detected.painInitial != null &&
          ![...grouped.subjective, ...grouped.objective].some((l) => l.includes('/10'))
            ? `Patient rates pain at ${detected.painInitial}/10.`
            : '',
        ].filter(Boolean)),
        intervention: join(
          [
            action,
            detected.meds.length &&
            !detected.meds.some((m) => action.toLowerCase().includes(m.split(' ')[0].toLowerCase()))
              ? `Administered ${detected.meds.join(', ')}.`
              : '',
          ].filter(Boolean)
        ),
        reassess: response,
        notes: join([notified, plan].filter(Boolean)),
      };
    case 'prn':
      return {
        indication: join([...grouped.subjective, ...grouped.objective].filter(Boolean)),
        given: detected.meds.length ? detected.meds.join(', ') : action,
        effect: response,
      };
    case 'event':
      return {
        what: join([...grouped.event, ...grouped.subjective].filter(Boolean)),
        assessment: join([objective].filter(Boolean)),
        action: join([action, ...grouped.safety].filter(Boolean)),
        notified,
        followup: join(grouped.plan),
      };
    case 'sbar':
      return {
        situation: join([...grouped.subjective, ...grouped.event].filter(Boolean)),
        background: '',
        assessment: objective,
        recommendation: join(grouped.plan),
        outcome: notified,
      };
    case 'admission':
      return {
        arrival: join(grouped.event.length ? grouped.event : grouped.objective.slice(0, 1)),
        reason: join(grouped.subjective),
        baseline: objective,
        history: '',
        orientation: join(grouped.safety),
        plan,
      };
    case 'handoff':
      return {
        summary: join(grouped.objective.slice(0, 2)),
        events: join([...grouped.action, ...grouped.event, ...grouped.response].filter(Boolean)),
        watch: plan,
        pending: notified,
      };
    case 'assessment':
      return distributeBySystem(grouped, vs);
    case 'soap':
      return {
        subjective: join(grouped.subjective),
        objective,
        assessment: '',
        plan,
      };
    default:
      return { body: join([...everything, vs].filter(Boolean)) };
  }
}

const SYSTEM_FIELDS: { id: string; re: RegExp }[] = [
  { id: 'pain', re: /\b(pain|ache|sore|discomfort|\d\/10)/i },
  { id: 'resp', re: /\b(lung|breath sound|respirat|auscultation bilaterally|oxygen|cough|crackle|wheez|spo2|saturation|dyspnea)/i },
  { id: 'gu', re: /\b(void|urin|foley|catheter|incontinen|dysuria|output)/i },
  { id: 'gi', re: /\b(abdomen|abdominal|bowel|nausea|vomit|diet|appetite|stool|NPO)/i },
  { id: 'msk', re: /\b(ambulat|gait|walker|transfer|range of motion|bed rest|up in chair)/i },
  { id: 'lines', re: /\b(peripheral IV|central line|drain|port|tubing|infus|IV )/i },
  { id: 'skin', re: /\b(skin|incision|dressing|wound|redness|breakdown|braden|turned|reposition)/i },
  { id: 'safety', re: /\b(call light|bed alarm|side rail|low position|non-?slip|precaution)/i },
  { id: 'cardiac', re: /\b(heart|rate and rhythm|pulse|telemetry|edema|capillary refill|perfus|blood pressure)/i },
  { id: 'neuro', re: /\b(neuro|oriented|alert|pupil|confus|speech|grip|command|lethargic|drowsy)/i },
];

function distributeBySystem(
  grouped: Record<Category, string[]>,
  vitalsLine: string
): Record<string, string> {
  const all = ([] as string[]).concat(
    grouped.subjective,
    grouped.objective,
    grouped.action,
    grouped.response,
    grouped.safety
  );
  const out: Record<string, string> = {};
  const unplaced: string[] = [];

  for (const sentence of all) {
    const match = SYSTEM_FIELDS.find((f) => f.re.test(sentence));
    if (match) out[match.id] = join([out[match.id] ?? '', sentence]);
    else unplaced.push(sentence);
  }
  if (vitalsLine) out.cardiac = join([out.cardiac ?? '', vitalsLine]);
  if (unplaced.length) out.neuro = join([out.neuro ?? '', ...unplaced]);
  return out;
}

/* ------------------------------- checking ------------------------------- */

function buildSuggestions(
  raw: string,
  grouped: Record<Category, string[]>,
  detected: Detected,
  templateId: TemplateId
): Suggestion[] {
  const out: Suggestion[] = [];

  const needsResponse = ['dar', 'pain', 'prn', 'event', 'narrative', 'soap'].includes(templateId);
  if (needsResponse && grouped.action.length && !grouped.response.length) {
    out.push({
      id: 'no-response',
      severity: 'must',
      title: 'Add what happened afterwards',
      body: 'You documented an intervention with no reassessment. This is the single most common thing cited in a chart audit — add the time you rechecked and what you found.',
    });
  }

  if (detected.painInitial != null && detected.painReassessed == null) {
    out.push({
      id: 'no-pain-reassess',
      severity: 'must',
      title: 'Add the pain reassessment score',
      body: `You charted ${detected.painInitial}/10 but no follow-up score. Most facilities require a reassessment within 30–60 minutes of an intervention.`,
    });
  }

  if (grouped.notification.length && !detected.times.length) {
    out.push({
      id: 'no-notify-time',
      severity: 'must',
      title: 'Add the time you notified them',
      body: 'A notification without a time is hard to defend later. Add when you called and when they answered.',
    });
  }

  if (templateId === 'event' && !grouped.notification.length) {
    out.push({
      id: 'event-no-notify',
      severity: 'must',
      title: 'Say who you told',
      body: 'An event note needs the provider, charge nurse, and family notifications with times.',
    });
  }

  if (templateId === 'event' && !/\b(no (?:apparent |obvious |visible |signs of )?injur|denies pain|assessed|head to toe|head-to-toe|vital signs|skin intact)\b/i.test(raw)) {
    out.push({
      id: 'event-no-assessment',
      severity: 'must',
      title: 'Document the assessment you did after',
      body: 'After an event, chart the head-to-toe and vitals you performed — including the injuries you ruled out.',
    });
  }

  if (/\bfound\b[^.]{0,40}\bfloor\b/i.test(raw) && !/unwitnessed/i.test(raw)) {
    out.push({
      id: 'unwitnessed',
      severity: 'should',
      title: 'Call it an unwitnessed fall',
      body: 'If nobody saw it, say so and quote what the patient told you instead of describing a fall you did not see.',
    });
  }

  for (const risky of RISKY_PHRASES) {
    const match = risky.pattern.exec(raw);
    if (match) {
      out.push({
        id: `risk-${match[0].toLowerCase().replace(/\W+/g, '-')}`,
        severity: 'should',
        title: `Reword "${match[0]}"`,
        body: `${risky.why} ${risky.instead}`,
      });
    }
  }

  if (!detected.times.length) {
    out.push({
      id: 'no-time',
      severity: 'tip',
      title: 'Add a time',
      body: 'Times turn a note into a timeline. Even one anchor time makes it far more useful later.',
    });
  }

  const isVitalsEmpty = Object.values(detected.vitals).every((v) => v == null || v === 'F');
  if (isVitalsEmpty && (templateId === 'event' || templateId === 'sbar')) {
    out.push({
      id: 'no-vitals',
      severity: 'should',
      title: 'Add vital signs',
      body: 'For this kind of note, a set of vitals is what turns your judgement into evidence.',
    });
  }

  if (raw.trim().split(/\s+/).length < 10) {
    out.push({
      id: 'thin',
      severity: 'tip',
      title: 'A little more detail would help',
      body: 'Try saying what you saw, what you did, and how the patient was afterwards — the note builds itself from there.',
    });
  }

  return out;
}

/* --------------------------------- main --------------------------------- */

export function curate(input: string): CurateResult {
  const raw = input.trim();
  const grouped: Record<Category, string[]> = {
    subjective: [],
    objective: [],
    action: [],
    response: [],
    notification: [],
    event: [],
    safety: [],
    plan: [],
  };

  const { vitals, spans } = parseVitals(raw);
  const pain = parsePain(raw);
  const detected: Detected = {
    times: parseTimes(raw),
    vitals,
    meds: parseMeds(raw),
    painInitial: pain.initial,
    painReassessed: pain.reassessed,
  };

  let expanded = 0;
  let verbs = 0;
  const polished: string[] = [];

  // Vitals are re-emitted as their own clean line, so they come out of the prose.
  for (const sentence of splitSentences(stripSpans(raw, spans))) {
    const outcome = polish(sentence);
    // Classify after polishing so "gave" has already become "administered".
    const category = classify(`${outcome.text} ${sentence}`);
    expanded += outcome.expandedAbbreviations;
    verbs += outcome.rewrittenVerbs;
    if (!outcome.text) continue;
    grouped[category].push(outcome.text);
    polished.push(outcome.text);
  }

  const { id: templateId, reason } = chooseTemplate(`${polished.join(' ')} ${raw}`, grouped, detected);
  const fields = buildFields(templateId, grouped, detected, polished);
  const suggestions = buildSuggestions(raw, grouped, detected, templateId);

  const cleanups: string[] = [];
  if (expanded) cleanups.push(`Expanded ${expanded} abbreviation${expanded > 1 ? 's' : ''}`);
  if (verbs) cleanups.push(`Rewrote ${verbs} phrase${verbs > 1 ? 's' : ''} into charting voice`);
  if (/\bi\s/i.test(raw)) cleanups.push('Removed first person — your signature says who acted');
  if (vitalsSentence(detected.vitals)) cleanups.push('Pulled your vitals into their own line');
  if (detected.meds.length) cleanups.push(`Formatted ${detected.meds.length} medication entr${detected.meds.length > 1 ? 'ies' : 'y'}`);
  if (detected.times.length) cleanups.push(`Kept ${detected.times.length} time stamp${detected.times.length > 1 ? 's' : ''}`);
  cleanups.push(`Sorted your words into the ${templateId === 'dar' ? 'Focus / DAR' : templateId} format`);

  return { templateId, templateReason: reason, fields, suggestions, cleanups, detected, grouped };
}

export const EXAMPLE_INPUTS: string[] = [
  "pt c/o 8/10 pain right hip at 1430, gave ordered oxycodone 5mg po, repositioned w/ pillows, rechecked at 1530 pain 3/10 resting comfortably",
  "found pt sitting on floor next to bed at 0320, says she slipped getting to the bathroom, no obvious injury, denies pain, VS BP 138/82 HR 88 RR 18, assisted back to bed, called Dr. Patel at 0330, neuro checks started",
  "0700 assessment: a&ox4, ctab, rrr, abd soft bs x4, voiding fine, skin intact, amb w/ walker, denies pain, IV right forearm patent no redness, call light in reach bed low",
];
