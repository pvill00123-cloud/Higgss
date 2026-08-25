/**
 * Tap-to-insert documentation phrases, grouped by the deck a field asks for.
 * Deliberately neutral, observation-based wording — nothing here diagnoses,
 * assigns blame, or speculates, because charting that does gets nurses hurt.
 */
export const PHRASE_DECKS: Record<string, { label: string; items: string[] }> = {
  general: {
    label: 'General',
    items: [
      'Patient resting comfortably.',
      'No acute distress noted.',
      'Vital signs stable and within patient baseline.',
      'Patient tolerating current plan of care.',
      'No changes from previous assessment.',
      'Patient cooperative with care.',
      'Remains on continuous monitoring.',
    ],
  },
  subjective: {
    label: 'Patient states',
    items: [
      'Patient states, "',
      'Patient reports feeling',
      'Patient denies pain, nausea, or shortness of breath.',
      'Family at bedside reports',
      'Patient unable to verbalize needs.',
      'Patient declined to answer.',
    ],
  },
  neuro: {
    label: 'Neuro',
    items: [
      'Alert and oriented x4.',
      'Alert and oriented to person and place.',
      'Follows simple commands.',
      'Pupils equal, round, reactive to light.',
      'Speech clear and appropriate.',
      'Moves all four extremities equally.',
      'Grips equal and strong bilaterally.',
      'Drowsy but easily aroused.',
      'Confused, redirectable.',
    ],
  },
  cardiac: {
    label: 'Cardiac',
    items: [
      'Heart rate regular, rhythm normal sinus.',
      'Radial pulses +2 bilaterally.',
      'No edema noted.',
      'Trace pedal edema bilaterally.',
      'Capillary refill less than 3 seconds.',
      'Telemetry shows',
      'Extremities warm and well perfused.',
    ],
  },
  resp: {
    label: 'Respiratory',
    items: [
      'Lungs clear to auscultation bilaterally.',
      'Respirations even and unlabored.',
      'Diminished breath sounds in bilateral bases.',
      'Crackles noted in bilateral lower lobes.',
      'Productive cough noted.',
      'On room air, SpO2',
      'On supplemental O2 via nasal cannula at',
      'Uses incentive spirometer with encouragement.',
    ],
  },
  gi: {
    label: 'GI',
    items: [
      'Abdomen soft, non-tender, non-distended.',
      'Bowel sounds active in all four quadrants.',
      'Tolerating diet without nausea or vomiting.',
      'Last bowel movement',
      'Reports nausea, denies vomiting.',
      'NPO status maintained.',
    ],
  },
  gu: {
    label: 'GU',
    items: [
      'Voiding without difficulty.',
      'Urine clear yellow, adequate output.',
      'Foley catheter patent, draining clear yellow urine.',
      'Incontinent of urine, peri-care provided.',
      'Denies dysuria or urgency.',
    ],
  },
  skin: {
    label: 'Skin',
    items: [
      'Skin warm, dry, and intact.',
      'No redness or breakdown noted over bony prominences.',
      'Dressing clean, dry, and intact.',
      'Incision approximated, no drainage or erythema.',
      'Turned and repositioned.',
      'Barrier cream applied.',
      'Braden score',
    ],
  },
  mobility: {
    label: 'Mobility',
    items: [
      'Ambulates independently with steady gait.',
      'Ambulates with walker and standby assist.',
      'Requires assist of one for transfers.',
      'Up in chair for meals.',
      'Bed rest maintained per order.',
      'Range of motion exercises completed.',
    ],
  },
  pain: {
    label: 'Pain',
    items: [
      'Patient rates pain at',
      'Denies pain at rest.',
      'Pain described as sharp / dull / aching / burning.',
      'Pain worsens with movement.',
      'Non-pharmacological measures offered.',
      'Grimacing and guarding noted.',
      'Pain goal is',
    ],
  },
  lines: {
    label: 'Lines & drains',
    items: [
      'PIV patent, site without redness, swelling, or tenderness.',
      'IV site assessed and dressing intact.',
      'Central line dressing clean, dry, intact.',
      'IV fluids infusing at ordered rate.',
      'Drain output measured and recorded.',
      'Site care performed per protocol.',
    ],
  },
  safety: {
    label: 'Safety',
    items: [
      'Bed in low position, brakes locked.',
      'Call light within reach and patient able to demonstrate use.',
      'Side rails x2 up.',
      'Fall risk precautions maintained.',
      'Non-slip footwear in place.',
      'Bed alarm on and functioning.',
      'Room free of clutter and pathway clear.',
    ],
  },
  action: {
    label: 'Action taken',
    items: [
      'Administered ordered medication.',
      'Repositioned for comfort.',
      'Assisted to the bathroom.',
      'Applied ice / warm compress.',
      'Elevated head of bed.',
      'Provided emotional support and remained at bedside.',
      'Encouraged fluids.',
      'Rechecked vital signs.',
      'Held medication per parameters and notified provider.',
    ],
  },
  response: {
    label: 'Response',
    items: [
      'Reassessed at',
      'Patient reports relief.',
      'No adverse effects noted.',
      'Tolerated intervention well.',
      'Resting quietly with eyes closed, respirations even.',
      'No improvement noted; provider notified.',
      'Will continue to monitor.',
    ],
  },
  notification: {
    label: 'Notified',
    items: [
      'Provider notified at',
      'Charge nurse made aware.',
      'Rapid response called at',
      'New orders received and carried out.',
      'No new orders received at this time.',
      'Family updated at bedside.',
      'Report given to',
    ],
  },
  assessment: {
    label: 'Assessment',
    items: [
      'Findings consistent with patient baseline.',
      'Change from previous assessment noted.',
      'At risk for falls related to',
      'Acute pain related to',
      'Impaired skin integrity related to',
      'Patient responding appropriately to treatment.',
    ],
  },
  plan: {
    label: 'Plan',
    items: [
      'Continue to monitor.',
      'Reassess in 1 hour.',
      'Vital signs every 4 hours.',
      'Strict intake and output.',
      'Encourage incentive spirometer every hour while awake.',
      'Anticipate discharge planning.',
      'Follow up on pending results.',
    ],
  },
  education: {
    label: 'Education',
    items: [
      'Education provided regarding',
      'Patient verbalized understanding.',
      'Teach-back completed successfully.',
      'Written materials provided.',
      'Interpreter services used.',
      'Reinforced instructions with family present.',
    ],
  },
  focus: {
    label: 'Focus',
    items: ['Acute pain', 'Fall', 'Shortness of breath', 'Nausea and vomiting', 'Wound care', 'Fever', 'Anxiety', 'Refusal of care', 'Confusion'],
  },
  situation: {
    label: 'Situation',
    items: [
      'This is ___, RN on ___ unit, calling about',
      'Calling regarding an acute change in',
      'Patient is currently',
      'The problem I am calling about is',
    ],
  },
  background: {
    label: 'Background',
    items: [
      'Admitted on ___ for',
      'Post-operative day',
      'Pertinent history includes',
      'Current medications include',
      'Allergies:',
      'Code status:',
    ],
  },
  recommendation: {
    label: 'Recommendation',
    items: [
      'Requesting you evaluate the patient at the bedside.',
      'Requesting new orders for',
      'Recommending transfer to a higher level of care.',
      'Would you like me to',
      'Please advise on',
    ],
  },
  event: {
    label: 'Event',
    items: [
      'Found patient',
      'Patient was observed',
      'Unwitnessed event; patient states',
      'Called to room by',
      'Patient declined',
      'Immediately assessed patient.',
    ],
  },
};

export function deckFor(keys: string[] | undefined) {
  if (!keys) return [];
  return keys.map((k) => ({ key: k, ...PHRASE_DECKS[k] })).filter((d) => !!d.items);
}
