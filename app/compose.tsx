import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { audit, createNote, getNote, getPatient, listPatients, updateNote } from '@/db';
import type { TemplateId } from '@/db/types';
import { curate, EXAMPLE_INPUTS, type CurateResult, type Suggestion } from '@/lib/curate';
import { formatTime, initialsOf, isLateEntry, renderNote } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { getTemplate, TEMPLATES } from '@/lib/templates';
import { useSubscription } from '@/subscription';
import { canUseTemplate } from '@/subscription/gates';
import { radius, spacing, TAP, type as typeScale, useColors } from '@/theme';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Field } from '@/ui/Field';
import { useHaptics } from '@/ui/haptics';
import { AppText, Avatar, Badge, Callout, Card, Row, Screen, SectionTitle } from '@/ui/primitives';

type Phase = 'describe' | 'review';

const TIME_OFFSETS = [
  { label: 'Now', minutes: 0 },
  { label: '15 min ago', minutes: 15 },
  { label: '30 min ago', minutes: 30 },
  { label: '1 hr ago', minutes: 60 },
  { label: '2 hr ago', minutes: 120 },
];

export default function Compose() {
  const c = useColors();
  const router = useRouter();
  const h = useHaptics();
  const { settings } = useSettings();
  const { isPro } = useSubscription();
  const params = useLocalSearchParams<{ patientId?: string; noteId?: string; template?: string }>();

  const patients = useMemo(() => listPatients(), []);
  const existing = params.noteId ? getNote(params.noteId) : null;

  const [patientId, setPatientId] = useState<string | null>(
    existing?.patient_id ?? params.patientId ?? (patients.length === 1 ? patients[0].id : null)
  );
  const [phase, setPhase] = useState<Phase>(existing || params.template ? 'review' : 'describe');
  const [dictation, setDictation] = useState('');
  const [result, setResult] = useState<CurateResult | null>(null);
  const [templateId, setTemplateId] = useState<TemplateId>(
    existing?.template ?? ((params.template as TemplateId) || 'narrative')
  );
  const [fields, setFields] = useState<Record<string, string>>(
    existing ? JSON.parse(existing.fields) : {}
  );
  const [eventAt, setEventAt] = useState<number>(existing?.event_at ?? Date.now());
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [pickingTemplate, setPickingTemplate] = useState(false);

  const template = getTemplate(templateId);
  const patient = patientId ? getPatient(patientId) : null;

  const rendered = useMemo(
    () =>
      renderNote(templateId, fields, {
        patientLabel: patient?.label,
        room: patient?.room,
        author: settings.author || null,
        eventAt,
        lateEntry: isLateEntry(eventAt),
        use24h: settings.use24h,
      }),
    [templateId, fields, patient, settings.author, settings.use24h, eventAt]
  );

  const build = () => {
    if (!dictation.trim()) return;
    const curated = curate(dictation);
    setResult(curated);
    setDismissed([]);

    const allowed = canUseTemplate(curated.templateId, isPro);
    setTemplateId(allowed ? curated.templateId : 'dar');
    setFields(curated.fields);
    if (curated.detected.times.length) setEventAt(curated.detected.times[0]);
    setPhase('review');
    h.success();
    if (!allowed) {
      setTimeout(
        () => router.push({ pathname: '/paywall', params: { gate: 'templates' } }),
        400
      );
    }
  };

  const switchTemplate = (id: TemplateId) => {
    if (!canUseTemplate(id, isPro)) {
      router.push({ pathname: '/paywall', params: { gate: 'templates' } });
      return;
    }
    // Rebuild from the original words so nothing the nurse said is lost.
    if (result && dictation.trim()) {
      const rebuilt = curate(dictation);
      setFields(rebuiltFieldsFor(id, rebuilt, fields));
    }
    setTemplateId(id);
    setPickingTemplate(false);
  };

  const requirePatient = (): string | null => {
    if (patientId) return patientId;
    Alert.alert('Which patient?', 'Pick the patient this note belongs to first.');
    return null;
  };

  const save = (status: 'draft' | 'signed') => {
    const pid = requirePatient();
    if (!pid) return;

    const missing = template.fields.filter((f) => f.required && !(fields[f.id] ?? '').trim());
    if (status === 'signed' && missing.length) {
      Alert.alert(
        'Something is still empty',
        `${missing.map((f) => f.label).join(', ')} ${missing.length > 1 ? 'are' : 'is'} needed before you sign this note.`
      );
      return;
    }

    const draft = {
      patient_id: pid,
      template: templateId,
      fields,
      rendered,
      author: settings.author || null,
      event_at: eventAt,
      late_entry: isLateEntry(eventAt),
    };

    const id = existing ? (updateNote(existing.id, draft, status), existing.id) : createNote(draft, status);

    if (status === 'signed') {
      Clipboard.setStringAsync(rendered).catch(() => {});
      audit('export', 'note', id, 'copied to clipboard');
      h.success();
      Alert.alert(
        'Signed and copied',
        'The note is on your clipboard. Paste it into your chart — that is the record that counts.'
      );
    } else {
      h.tap();
    }
    router.replace(`/note/${id}`);
  };

  const visibleSuggestions = (result?.suggestions ?? []).filter((s) => !dismissed.includes(s.id));

  /* ------------------------------- describe ------------------------------ */

  if (phase === 'describe') {
    return (
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Stack.Screen options={{ title: 'What happened?' }} />
        <Screen
          footer={
            <Button
              label="Build my note"
              icon="sparkles"
              onPress={build}
              disabled={!dictation.trim()}
              accessibilityHint="Turns what you wrote into a structured nursing note"
            />
          }
        >
          <PatientPicker
            patients={patients}
            value={patientId}
            onChange={setPatientId}
            onAdd={() => router.push('/patient/edit')}
          />

          <AppText variant="heading" style={{ marginTop: spacing.xl }}>
            Tell it what happened
          </AppText>
          <AppText tone="muted" style={{ marginTop: 6, marginBottom: spacing.md, lineHeight: 23 }}>
            Your words, your shorthand. Say what you saw, what you did, and how they were after.
            NurseNotes picks the right format and writes it properly.
          </AppText>

          <TextInput
            value={dictation}
            onChangeText={setDictation}
            multiline
            autoFocus
            placeholder="pt c/o 8/10 pain right hip at 1430, gave ordered oxy 5mg po, repositioned, rechecked 1530 pain 3/10 resting comfortably"
            placeholderTextColor={c.textFaint}
            accessibilityLabel="Describe what happened"
            style={[
              typeScale.body,
              {
                color: c.text,
                backgroundColor: c.surface,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: c.border,
                padding: spacing.lg,
                minHeight: 200,
                lineHeight: 25,
              },
            ]}
            textAlignVertical="top"
          />

          <Callout icon="mic-outline" tone="neutral">
            Tap the microphone on your keyboard and just talk. Dictation happens on your phone.
          </Callout>

          <View style={{ marginTop: spacing.lg }}>
            <SectionTitle>Not sure what to write?</SectionTitle>
            {EXAMPLE_INPUTS.map((example, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`Use example ${i + 1}`}
                onPress={() => {
                  h.tap();
                  setDictation(example);
                }}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, marginBottom: spacing.sm })}
              >
                <Card style={{ padding: spacing.md }}>
                  <Row gap={spacing.sm} align="flex-start">
                    <Ionicons name="return-down-forward" size={17} color={c.primary} />
                    <AppText variant="caption" tone="muted" style={{ flex: 1, lineHeight: 19 }}>
                      {example}
                    </AppText>
                  </Row>
                </Card>
              </Pressable>
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setResult(null);
              setPhase('review');
            }}
            style={{ paddingVertical: spacing.md, alignItems: 'center' }}
          >
            <AppText variant="caption" tone="primary">
              Or fill in a format myself
            </AppText>
          </Pressable>
        </Screen>
      </KeyboardAvoidingView>
    );
  }

  /* -------------------------------- review ------------------------------- */

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          title: existing ? 'Edit note' : 'Your note',
          headerLeft: dictation
            ? () => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Back to what you wrote"
                  onPress={() => setPhase('describe')}
                  hitSlop={10}
                >
                  <Row gap={2}>
                    <Ionicons name="chevron-back" size={22} color={c.primary} />
                    <AppText tone="primary">Words</AppText>
                  </Row>
                </Pressable>
              )
            : undefined,
        }}
      />
      <Screen
        footer={
          <Row gap={spacing.md}>
            <Button label="Save draft" kind="secondary" onPress={() => save('draft')} style={{ flex: 1 }} />
            <Button label="Sign & copy" icon="checkmark-done" onPress={() => save('signed')} style={{ flex: 1.4 }} />
          </Row>
        }
      >
        {!patientId ? (
          <View style={{ marginBottom: spacing.lg }}>
            <PatientPicker
              patients={patients}
              value={patientId}
              onChange={setPatientId}
              onAdd={() => router.push('/patient/edit')}
            />
          </View>
        ) : null}

        <Card style={{ marginBottom: spacing.lg }}>
          <Row align="flex-start">
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: radius.md,
                backgroundColor: c.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={template.icon as any} size={21} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">{template.name}</AppText>
              <AppText variant="caption" tone="muted" style={{ marginTop: 2, lineHeight: 18 }}>
                {result?.templateReason ?? template.useWhen}
              </AppText>
            </View>
          </Row>
          <Pressable
            accessibilityRole="button"
            onPress={() => setPickingTemplate((v) => !v)}
            style={{ paddingTop: spacing.md }}
          >
            <AppText variant="caption" tone="primary">
              {pickingTemplate ? 'Keep this one' : 'Use a different format'}
            </AppText>
          </Pressable>
          {pickingTemplate ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md }}>
              {TEMPLATES.map((t) => (
                <Chip
                  key={t.id}
                  compact
                  label={canUseTemplate(t.id, isPro) ? t.name : `${t.name} ·`}
                  icon={canUseTemplate(t.id, isPro) ? undefined : 'lock-closed'}
                  selected={t.id === templateId}
                  onPress={() => switchTemplate(t.id)}
                />
              ))}
            </View>
          ) : null}
        </Card>

        {result?.cleanups.length ? (
          <Card style={{ marginBottom: spacing.lg, backgroundColor: c.surfaceAlt, borderColor: 'transparent' }}>
            <Row style={{ marginBottom: spacing.sm }} gap={spacing.sm}>
              <Ionicons name="checkmark-circle" size={18} color={c.success} />
              <AppText variant="label">What was cleaned up</AppText>
            </Row>
            {result.cleanups.map((line) => (
              <AppText key={line} variant="caption" tone="muted" style={{ lineHeight: 20 }}>
                · {line}
              </AppText>
            ))}
          </Card>
        ) : null}

        {visibleSuggestions.length ? (
          <View style={{ marginBottom: spacing.lg }}>
            <SectionTitle>Before you sign</SectionTitle>
            {visibleSuggestions.map((s) => (
              <SuggestionCard key={s.id} suggestion={s} onDismiss={() => setDismissed((d) => [...d, s.id])} />
            ))}
          </View>
        ) : null}

        <SectionTitle>Time of care</SectionTitle>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.md }}
        >
          {TIME_OFFSETS.map((o) => {
            const ts = Date.now() - o.minutes * 60_000;
            const selected = Math.abs(ts - eventAt) < 90_000;
            return (
              <Chip
                key={o.label}
                compact
                label={o.minutes === 0 ? `Now · ${formatTime(ts, settings.use24h)}` : `${o.label} · ${formatTime(ts, settings.use24h)}`}
                selected={selected}
                onPress={() => setEventAt(ts)}
              />
            );
          })}
          {result?.detected.times.map((ts) => (
            <Chip
              key={ts}
              compact
              label={`You said ${formatTime(ts, settings.use24h)}`}
              selected={ts === eventAt}
              onPress={() => setEventAt(ts)}
            />
          ))}
        </ScrollView>

        {isLateEntry(eventAt) ? (
          <View style={{ marginBottom: spacing.lg }}>
            <Callout tone="warning" icon="time-outline">
              This will be marked a late entry, which is exactly right when you are charting after
              the fact. The note will say when it was written and when the care happened.
            </Callout>
          </View>
        ) : null}

        <SectionTitle>The note</SectionTitle>
        {template.fields.map((f) => (
          <Field
            key={f.id}
            label={f.label}
            hint={f.hint}
            placeholder={f.placeholder}
            multiline={f.multiline}
            lines={f.lines}
            phrases={f.phrases}
            required={f.required}
            value={fields[f.id] ?? ''}
            onChangeText={(v) => setFields((prev) => ({ ...prev, [f.id]: v }))}
            onInsertTime={() => formatTime(Date.now(), settings.use24h)}
          />
        ))}

        <Pressable
          accessibilityRole="button"
          onPress={() => setShowPreview((v) => !v)}
          style={{ paddingVertical: spacing.sm }}
        >
          <Row gap={6}>
            <Ionicons name={showPreview ? 'eye-off-outline' : 'eye-outline'} size={18} color={c.primary} />
            <AppText variant="caption" tone="primary">
              {showPreview ? 'Hide' : 'Show'} exactly what gets copied
            </AppText>
          </Row>
        </Pressable>

        {showPreview ? (
          <Card style={{ marginTop: spacing.sm, backgroundColor: c.surfaceAlt }}>
            <AppText variant="caption" style={{ fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', lineHeight: 20 }}>
              {rendered || 'Nothing to copy yet — fill something in above.'}
            </AppText>
          </Card>
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

/* ------------------------------- helpers -------------------------------- */

function rebuiltFieldsFor(
  id: TemplateId,
  rebuilt: CurateResult,
  current: Record<string, string>
): Record<string, string> {
  // curate() always returns fields for the format it chose, so when the nurse
  // picks a different one we fall back to carrying the text across by position.
  if (rebuilt.templateId === id) return rebuilt.fields;
  const target = getTemplate(id).fields;
  const carried = Object.values(current).filter(Boolean);
  const out: Record<string, string> = {};
  if (target.length === 1) {
    out[target[0].id] = carried.join(' ');
    return out;
  }
  target.forEach((f, i) => {
    if (carried[i]) out[f.id] = carried[i];
  });
  return out;
}

function SuggestionCard({ suggestion, onDismiss }: { suggestion: Suggestion; onDismiss: () => void }) {
  const c = useColors();
  const tone =
    suggestion.severity === 'must'
      ? { bg: c.dangerSoft, fg: c.danger, icon: 'alert-circle' as const, label: 'Add this' }
      : suggestion.severity === 'should'
        ? { bg: c.warningSoft, fg: c.warning, icon: 'warning' as const, label: 'Worth fixing' }
        : { bg: c.surfaceAlt, fg: c.textMuted, icon: 'bulb-outline' as const, label: 'Tip' };

  return (
    <View
      style={{
        backgroundColor: tone.bg,
        borderRadius: radius.md,
        padding: spacing.md,
        marginBottom: spacing.sm,
      }}
    >
      <Row align="flex-start" gap={spacing.sm}>
        <Ionicons name={tone.icon} size={19} color={tone.fg} style={{ marginTop: 1 }} />
        <View style={{ flex: 1 }}>
          <Row style={{ marginBottom: 2 }} gap={spacing.sm}>
            <AppText variant="label" style={{ color: tone.fg, flex: 1 }}>
              {suggestion.title}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Dismiss: ${suggestion.title}`}
              onPress={onDismiss}
              hitSlop={10}
            >
              <Ionicons name="close" size={16} color={tone.fg} />
            </Pressable>
          </Row>
          <AppText variant="caption" style={{ color: tone.fg, lineHeight: 19, opacity: 0.9 }}>
            {suggestion.body}
          </AppText>
        </View>
      </Row>
    </View>
  );
}

function PatientPicker({
  patients,
  value,
  onChange,
  onAdd,
}: {
  patients: { id: string; label: string; room: string | null; color: string | null }[];
  value: string | null;
  onChange: (id: string) => void;
  onAdd: () => void;
}) {
  const c = useColors();
  if (!patients.length) {
    return (
      <Card>
        <Row align="flex-start">
          <Ionicons name="person-add-outline" size={22} color={c.primary} />
          <View style={{ flex: 1 }}>
            <AppText variant="bodyStrong">Add a patient first</AppText>
            <AppText variant="caption" tone="muted" style={{ marginTop: 2, lineHeight: 18 }}>
              Initials and a room number are all it needs.
            </AppText>
          </View>
        </Row>
        <View style={{ marginTop: spacing.md }}>
          <Button label="Add a patient" icon="add" size="md" onPress={onAdd} />
        </View>
      </Card>
    );
  }

  return (
    <View>
      <SectionTitle>Which patient</SectionTitle>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2 }}
      >
        {patients.map((p) => {
          const selected = p.id === value;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={p.label}
              onPress={() => onChange(p.id)}
              style={{
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.sm,
                borderRadius: radius.md,
                backgroundColor: selected ? c.primarySoft : 'transparent',
                minWidth: 76,
              }}
            >
              <Avatar initials={initialsOf(p.label)} color={p.color} size={48} />
              <AppText variant="caption" tone={selected ? 'primary' : 'muted'} numberOfLines={1}>
                {p.label}
              </AppText>
              {p.room ? (
                <AppText variant="caption" tone="faint" style={{ fontSize: 11 }}>
                  Rm {p.room}
                </AppText>
              ) : null}
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add a patient"
          onPress={onAdd}
          style={{ alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, minWidth: 76 }}
        >
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: c.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="add" size={24} color={c.primary} />
          </View>
          <AppText variant="caption" tone="primary">
            Add
          </AppText>
        </Pressable>
      </ScrollView>
      {value ? null : (
        <AppText variant="caption" tone="muted" style={{ marginTop: spacing.sm }}>
          Tap the patient this note belongs to.
        </AppText>
      )}
    </View>
  );
}
