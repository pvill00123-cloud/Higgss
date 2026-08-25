import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';
import { createVitals, getPatient, listVitals } from '@/db';
import { formatDateTime, formatRelative } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { abnormalCount, cToF, flagFor, fToC, painDescriptor, tempBounds, VITAL_SPECS, vitalsLine } from '@/lib/vitals';
import { useSubscription } from '@/subscription';
import { FREE_VITALS_HISTORY } from '@/subscription/gates';
import { spacing, useColors } from '@/theme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { useHaptics } from '@/ui/haptics';
import { PainScale, Segmented, Stepper } from '@/ui/inputs';
import { AppText, Badge, Callout, Card, Row, Screen, SectionTitle } from '@/ui/primitives';

export default function Vitals() {
  const c = useColors();
  const router = useRouter();
  const h = useHaptics();
  const { settings, update } = useSettings();
  const { isPro } = useSubscription();
  const { patientId } = useLocalSearchParams<{ patientId: string }>();
  const patient = getPatient(patientId);

  const [tempUnit, setTempUnit] = useState<'C' | 'F'>(settings.tempUnit);
  const [temp, setTemp] = useState<number | null>(null);
  const [hr, setHr] = useState<number | null>(null);
  const [rr, setRr] = useState<number | null>(null);
  const [sbp, setSbp] = useState<number | null>(null);
  const [dbp, setDbp] = useState<number | null>(null);
  const [spo2, setSpo2] = useState<number | null>(null);
  const [o2, setO2] = useState('');
  const [pain, setPain] = useState<number | null>(null);
  const [note, setNote] = useState('');

  const history = listVitals(patientId, isPro ? 30 : FREE_VITALS_HISTORY);

  const values: Record<string, number | null> = { temp, hr, rr, sbp, dbp, spo2 };
  const setters: Record<string, (v: number | null) => void> = {
    temp: setTemp,
    hr: setHr,
    rr: setRr,
    sbp: setSbp,
    dbp: setDbp,
    spo2: setSpo2,
  };

  const switchUnit = (unit: 'C' | 'F') => {
    if (unit === tempUnit) return;
    if (temp != null) setTemp(unit === 'C' ? fToC(temp) : cToF(temp));
    setTempUnit(unit);
    update({ tempUnit: unit });
  };

  const anythingEntered =
    [temp, hr, rr, sbp, dbp, spo2, pain].some((v) => v != null) || o2.trim() !== '';

  const save = (thenChart: boolean) => {
    if (!anythingEntered) {
      Alert.alert('Nothing to save', 'Enter at least one measurement first.');
      return;
    }
    const takenAt = Date.now();
    createVitals({
      patient_id: patientId,
      taken_at: takenAt,
      temp,
      temp_unit: tempUnit,
      hr,
      rr,
      sbp,
      dbp,
      spo2,
      o2: o2.trim() || null,
      pain,
      note: note.trim() || null,
    });
    h.success();

    if (thenChart) {
      const line = vitalsLine(
        {
          id: '',
          patient_id: patientId,
          taken_at: takenAt,
          temp,
          temp_unit: tempUnit,
          hr,
          rr,
          sbp,
          dbp,
          spo2,
          o2: o2.trim() || null,
          pain,
          note: null,
          created_at: takenAt,
        },
        settings.use24h
      );
      Clipboard.setStringAsync(line).catch(() => {});
      router.replace({
        pathname: '/compose',
        params: { patientId },
      });
      return;
    }
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: patient ? `Vitals · ${patient.label}` : 'Vitals' }} />
      <Screen
        footer={
          <Row gap={spacing.md}>
            <Button label="Save" kind="secondary" onPress={() => save(false)} style={{ flex: 1 }} />
            <Button label="Save & write note" icon="arrow-forward" onPress={() => save(true)} style={{ flex: 1.5 }} />
          </Row>
        }
      >
        <Callout icon="hand-left-outline">
          Use the big buttons or type straight into the box. Anything outside the usual adult range
          gets flagged — that is a prompt to look again, not a clinical judgement.
        </Callout>

        <View style={{ height: spacing.lg }} />

        <Segmented
          label="Temperature scale"
          value={tempUnit}
          onChange={switchUnit}
          options={[
            { value: 'F', label: 'Fahrenheit' },
            { value: 'C', label: 'Celsius' },
          ]}
        />

        {VITAL_SPECS.map((spec) => {
          const key = String(spec.key);
          const bounds = key === 'temp' ? tempBounds(tempUnit) : { min: spec.min, max: spec.max, step: spec.step };
          return (
            <Stepper
              key={key}
              label={spec.label}
              unit={key === 'temp' ? `°${tempUnit}` : spec.unit}
              value={values[key]}
              onChange={setters[key]}
              min={bounds.min}
              max={bounds.max}
              step={bounds.step}
              decimals={spec.decimals ?? 0}
              flag={flagFor(spec, values[key], tempUnit)}
            />
          );
        })}

        <Field
          label="Oxygen"
          hint="Leave blank for room air."
          placeholder="2 L nasal cannula"
          value={o2}
          onChangeText={setO2}
        />

        <PainScale value={pain} onChange={setPain} />
        {pain != null ? (
          <View style={{ marginTop: -spacing.sm, marginBottom: spacing.lg }}>
            <Badge label={painDescriptor(pain)} tone={pain >= 7 ? 'danger' : pain >= 4 ? 'warning' : 'success'} />
          </View>
        ) : null}

        <Field
          label="Anything else"
          placeholder="Taken sitting, left arm"
          value={note}
          onChangeText={setNote}
          multiline
          lines={2}
        />

        {history.length ? (
          <View style={{ marginTop: spacing.lg }}>
            <SectionTitle>Earlier today</SectionTitle>
            {history.map((v) => (
              <Card key={v.id} style={{ marginBottom: spacing.sm }}>
                <Row style={{ marginBottom: 4 }}>
                  <AppText variant="label" style={{ flex: 1 }}>
                    {formatDateTime(v.taken_at, settings.use24h)}
                  </AppText>
                  {abnormalCount(v) > 0 ? (
                    <Badge label={`${abnormalCount(v)} flagged`} tone="warning" />
                  ) : (
                    <AppText variant="caption" tone="faint">{formatRelative(v.taken_at)}</AppText>
                  )}
                </Row>
                <AppText variant="caption" tone="muted" style={{ lineHeight: 19 }}>
                  {vitalsLine(v, settings.use24h) || 'No measurements recorded.'}
                </AppText>
              </Card>
            ))}
            {!isPro ? (
              <AppText variant="caption" tone="faint" style={{ textAlign: 'center', marginTop: spacing.sm }}>
                Free keeps the last {FREE_VITALS_HISTORY}. Pro keeps the whole log.
              </AppText>
            ) : null}
          </View>
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}
