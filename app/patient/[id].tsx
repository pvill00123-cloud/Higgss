import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback } from 'react';
import { Pressable, View } from 'react-native';
import { audit, getPatient, latestVitals, listNotesForPatient, listVitals } from '@/db';
import type { Note } from '@/db/types';
import { formatFriendlyDate, formatRelative, formatTime, initialsOf } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { getTemplate } from '@/lib/templates';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { abnormalCount, flagFor, VITAL_SPECS, vitalsLine } from '@/lib/vitals';
import { useSubscription } from '@/subscription';
import { FREE_VITALS_HISTORY } from '@/subscription/gates';
import { radius, spacing, useColors } from '@/theme';
import { ActionTile } from '@/ui/Button';
import { AppText, Avatar, Badge, Card, Divider, EmptyState, Row, Screen, SectionTitle } from '@/ui/primitives';

export default function PatientChart() {
  const c = useColors();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { settings } = useSettings();
  const { isPro } = useSubscription();

  const read = useCallback(() => {
    const patient = getPatient(id);
    if (patient) audit('view', 'patient', id);
    return {
      patient,
      notes: listNotesForPatient(id),
      vitals: listVitals(id, isPro ? 30 : FREE_VITALS_HISTORY),
      latest: latestVitals(id),
    };
  }, [id, isPro]);

  const [data] = useRefreshOnFocus(read);

  if (!data.patient) {
    return (
      <Screen>
        <EmptyState icon="alert-circle-outline" title="Patient not found" body="This patient may have been deleted." />
      </Screen>
    );
  }

  const p = data.patient;

  return (
    <>
      <Stack.Screen
        options={{
          title: p.label,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit patient"
              onPress={() => router.push({ pathname: '/patient/edit', params: { id: p.id } })}
              hitSlop={12}
            >
              <AppText tone="primary">Edit</AppText>
            </Pressable>
          ),
        }}
      />
      <Screen>
        <Card style={{ marginBottom: spacing.lg }}>
          <Row align="flex-start">
            <Avatar initials={initialsOf(p.label)} color={p.color} size={52} />
            <View style={{ flex: 1 }}>
              <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
                <AppText variant="heading">{p.label}</AppText>
                {p.room ? <Badge label={`Rm ${p.room}`} /> : null}
                {p.age ? <Badge label={`${p.age} yrs`} /> : null}
              </Row>
              {p.summary ? (
                <AppText tone="muted" style={{ marginTop: 6, lineHeight: 22 }}>
                  {p.summary}
                </AppText>
              ) : null}
            </View>
          </Row>

          {p.code_status || p.allergies || p.precautions ? (
            <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
              {p.code_status ? <InfoLine icon="heart-outline" label="Code status" value={p.code_status} /> : null}
              {p.allergies ? <InfoLine icon="alert-circle-outline" label="Allergies" value={p.allergies} tone="danger" /> : null}
              {p.precautions ? <InfoLine icon="warning-outline" label="Precautions" value={p.precautions} tone="warning" /> : null}
            </View>
          ) : null}
        </Card>

        <Row gap={spacing.md} style={{ marginBottom: spacing.xl }} align="stretch">
          <ActionTile
            label="New note"
            icon="create-outline"
            tone="primary"
            onPress={() => router.push({ pathname: '/compose', params: { patientId: p.id } })}
          />
          <ActionTile
            label="Vitals"
            icon="pulse-outline"
            onPress={() => router.push({ pathname: '/vitals', params: { patientId: p.id } })}
          />
          <ActionTile
            label="Handoff"
            icon="swap-horizontal-outline"
            onPress={() => router.push('/handoff')}
          />
        </Row>

        {data.latest ? (
          <View style={{ marginBottom: spacing.xl }}>
            <SectionTitle
              action={
                <Pressable
                  onPress={() => router.push({ pathname: '/vitals', params: { patientId: p.id } })}
                  hitSlop={10}
                  accessibilityLabel="Record vitals"
                >
                  <AppText variant="caption" tone="primary">Record</AppText>
                </Pressable>
              }
            >
              Latest vitals · {formatRelative(data.latest.taken_at)}
            </SectionTitle>
            <Card>
              <Row style={{ flexWrap: 'wrap' }} gap={spacing.lg}>
                {VITAL_SPECS.map((spec) => {
                  const value = data.latest![spec.key] as number | null;
                  if (value == null) return null;
                  const flag = flagFor(spec, value, data.latest!.temp_unit);
                  const color = flag === 'high' ? c.danger : flag === 'low' ? c.accent : c.text;
                  return (
                    <View key={String(spec.key)}>
                      <AppText variant="caption" tone="muted">{spec.label}</AppText>
                      <AppText variant="heading" style={{ color }}>
                        {value}
                        <AppText variant="caption" tone="muted">{` ${spec.key === 'temp' ? `°${data.latest!.temp_unit}` : spec.unit}`}</AppText>
                      </AppText>
                    </View>
                  );
                })}
                {data.latest.pain != null ? (
                  <View>
                    <AppText variant="caption" tone="muted">Pain</AppText>
                    <AppText variant="heading" style={{ color: data.latest.pain >= 4 ? c.warning : c.text }}>
                      {data.latest.pain}
                      <AppText variant="caption" tone="muted"> /10</AppText>
                    </AppText>
                  </View>
                ) : null}
              </Row>
              {abnormalCount(data.latest) > 0 ? (
                <View style={{ marginTop: spacing.md }}>
                  <Badge
                    label={`${abnormalCount(data.latest)} outside the typical range`}
                    tone="warning"
                    icon="alert-circle-outline"
                  />
                </View>
              ) : null}
              <AppText variant="caption" tone="faint" style={{ marginTop: spacing.md, lineHeight: 18 }}>
                {vitalsLine(data.latest, settings.use24h)}
              </AppText>
            </Card>
          </View>
        ) : null}

        <SectionTitle>
          {data.notes.length} note{data.notes.length === 1 ? '' : 's'}
        </SectionTitle>

        {data.notes.length === 0 ? (
          <Card>
            <EmptyState
              icon="document-text-outline"
              title="No notes yet"
              body="Tap New note, say what happened in your own words, and NurseNotes will shape it into a proper entry."
            />
          </Card>
        ) : (
          <Card padded={false}>
            {data.notes.map((note, i) => (
              <View key={note.id}>
                {i > 0 ? <Divider inset={spacing.lg} /> : null}
                <NoteRow note={note} use24h={settings.use24h} onPress={() => router.push(`/note/${note.id}`)} />
              </View>
            ))}
          </Card>
        )}

        {!isPro && data.vitals.length >= FREE_VITALS_HISTORY ? (
          <Pressable onPress={() => router.push({ pathname: '/paywall', params: { gate: 'vitals' } })}>
            <AppText variant="caption" tone="primary" style={{ marginTop: spacing.md, textAlign: 'center' }}>
              Free keeps the last {FREE_VITALS_HISTORY} sets of vitals. Pro keeps the full log.
            </AppText>
          </Pressable>
        ) : null}
      </Screen>
    </>
  );
}

function InfoLine({
  icon,
  label,
  value,
  tone = 'muted',
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  tone?: 'muted' | 'danger' | 'warning';
}) {
  const c = useColors();
  const color = tone === 'danger' ? c.danger : tone === 'warning' ? c.warning : c.textMuted;
  return (
    <Row gap={spacing.sm} align="flex-start">
      <Ionicons name={icon} size={17} color={color} style={{ marginTop: 2 }} />
      <AppText variant="caption" style={{ color, flex: 1, lineHeight: 19 }}>
        <AppText variant="caption" style={{ color, fontWeight: '700' }}>{label}: </AppText>
        {value}
      </AppText>
    </Row>
  );
}

function NoteRow({ note, onPress, use24h }: { note: Note; onPress: () => void; use24h: boolean }) {
  const template = getTemplate(note.template);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${template.name} note from ${formatFriendlyDate(note.event_at)}`}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ padding: spacing.lg }}>
        <Row style={{ marginBottom: 4 }} gap={spacing.sm}>
          <Badge label={template.name} tone="primary" />
          {note.status === 'draft' ? <Badge label="Draft" tone="warning" /> : null}
          {note.late_entry ? <Badge label="Late entry" /> : null}
          <View style={{ flex: 1 }} />
          <AppText variant="caption" tone="faint">
            {formatFriendlyDate(note.event_at)} · {formatTime(note.event_at, use24h)}
          </AppText>
        </Row>
        <AppText variant="caption" tone="muted" numberOfLines={3} style={{ lineHeight: 19 }}>
          {note.rendered.split('\n').slice(1).join(' ').trim() || note.rendered}
        </AppText>
      </View>
    </Pressable>
  );
}
