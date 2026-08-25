import type { Vitals } from '@/db/types';
import { formatTime } from './format';

export type Flag = 'low' | 'normal' | 'high';

export interface VitalSpec {
  key: keyof Vitals;
  label: string;
  unit: string;
  /** Typical adult range. Always a prompt, never a clinical decision. */
  low: number;
  high: number;
  min: number;
  max: number;
  step: number;
  decimals?: number;
}

export const VITAL_SPECS: VitalSpec[] = [
  { key: 'temp', label: 'Temp', unit: '°F', low: 97, high: 99.5, min: 90, max: 110, step: 0.1, decimals: 1 },
  { key: 'hr', label: 'Heart rate', unit: 'bpm', low: 60, high: 100, min: 20, max: 250, step: 1 },
  { key: 'rr', label: 'Resp rate', unit: '/min', low: 12, high: 20, min: 4, max: 60, step: 1 },
  { key: 'sbp', label: 'Systolic', unit: 'mmHg', low: 90, high: 140, min: 40, max: 260, step: 1 },
  { key: 'dbp', label: 'Diastolic', unit: 'mmHg', low: 60, high: 90, min: 20, max: 160, step: 1 },
  { key: 'spo2', label: 'SpO2', unit: '%', low: 92, high: 100, min: 50, max: 100, step: 1 },
];

const TEMP_C = { low: 36.1, high: 37.5, min: 32, max: 43 };

export function flagFor(spec: VitalSpec, value: number | null, tempUnit: 'C' | 'F' = 'F'): Flag {
  if (value == null) return 'normal';
  if (spec.key === 'temp' && tempUnit === 'C') {
    if (value < TEMP_C.low) return 'low';
    if (value > TEMP_C.high) return 'high';
    return 'normal';
  }
  if (value < spec.low) return 'low';
  if (value > spec.high) return 'high';
  return 'normal';
}

export function tempBounds(unit: 'C' | 'F') {
  const spec = VITAL_SPECS[0];
  return unit === 'C'
    ? { min: TEMP_C.min, max: TEMP_C.max, step: 0.1 }
    : { min: spec.min, max: spec.max, step: 0.1 };
}

export function cToF(c: number): number {
  return Math.round((c * 9) / 5 + 32 * 10) / 10;
}

export function fToC(f: number): number {
  return Math.round((((f - 32) * 5) / 9) * 10) / 10;
}

/** Count of values outside the typical range — drives the "check this" banner. */
export function abnormalCount(v: Vitals): number {
  let n = 0;
  for (const spec of VITAL_SPECS) {
    const value = v[spec.key] as number | null;
    if (flagFor(spec, value, v.temp_unit) !== 'normal') n += 1;
  }
  if (v.pain != null && v.pain >= 4) n += 1;
  return n;
}

/** One-line vitals string suitable for dropping straight into a note. */
export function vitalsLine(v: Vitals, use24h = true): string {
  const bits: string[] = [];
  if (v.temp != null) bits.push(`T ${v.temp}°${v.temp_unit}`);
  if (v.hr != null) bits.push(`HR ${v.hr}`);
  if (v.rr != null) bits.push(`RR ${v.rr}`);
  if (v.sbp != null && v.dbp != null) bits.push(`BP ${v.sbp}/${v.dbp}`);
  else if (v.sbp != null) bits.push(`SBP ${v.sbp}`);
  if (v.spo2 != null) bits.push(`SpO2 ${v.spo2}%${v.o2 ? ` on ${v.o2}` : ' on room air'}`);
  if (v.pain != null) bits.push(`Pain ${v.pain}/10`);
  if (!bits.length) return '';
  return `VS at ${formatTime(v.taken_at, use24h)}: ${bits.join(', ')}.`;
}

export function painDescriptor(score: number): string {
  if (score === 0) return 'No pain';
  if (score <= 3) return 'Mild';
  if (score <= 6) return 'Moderate';
  if (score <= 9) return 'Severe';
  return 'Worst possible';
}
