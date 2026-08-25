import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Stack } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { countDrafts, listPatients, listRecentNotes, searchNotes } from '@/db';
import type { NoteWithPatient, Patient } from '@/db/types';
import { formatRelative, initialsOf, shiftFor } from '@/lib/format';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { useSettings } from '@/lib/settings';
import { getTemplate } from '@/lib/templates';
import { useSubscription } from '@/subscription';
import { canAddPatient, FREE_PATIENT_LIMIT } from '@/subscription/gates';
import { radius, spacing, TAP, type as typeScale, useColors } from '@/theme';
import { Button } from '@/ui/Button';
import {
  AppText,
  Avatar,
  Badge,
  Card,
  Divider,
  EmptyState,
  Row,
  Screen,
  SectionTitle,
} from '@/ui/primitives';

export default function Home() {
  const c = useColors();
  const router = useRouter();
  const { settings } = useSettings();
  const { isPro, inTrial, trialDaysLeft } = useSubscription();
  const [query, setQuery] = useState('');

  const read = useCallback(
    () => ({
      patients: listPatients(),
      recent: listRecentNotes(6),
      drafts: countDrafts(),
    }),
    []
  );
  const [data] = useRefreshOnFocus(read);
  const results = query.trim().length > 1 ? searchNotes(query) : [];

  const addPatient = () => {
    if (!canAddPatient(data.patients.length, isPro)) {
      router.push({ pathname: '/paywall', params: { gate: 'patients' } });
      return;
    }
    router.push('/patient/edit');
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: `${shiftFor(Date.now())} shift`,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Settings"
              onPress={() => router.push('/settings')}
              hitSlop={12}
            >
              <Ionicons name="settings-outline" size={23} color={c.text} />
            </Pressable>
          ),
        }}
      />
      <Screen>
        {inTrial ? (
          <Pressable onPress={() => router.push('/paywall')} accessibilityRole="button">
            <Card
              style={{
                marginBottom: spacing.lg,
                backgroundColor: c.primarySoft,
                borderColor: 'transparent',
              }}
            >
              <Row>
                <Ionicons name="sparkles" size={20} color={c.primary} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyStrong" tone="primary">
                    {trialDaysLeft === 1 ? 'Last day of your free trial' : `${trialDaysLeft} days left in your free trial`}
                  </AppText>
                  <AppText variant="caption" tone="primary" style={{ marginTop: 2 }}>
                    Everything is unlocked. Tap to see the plans.
                  </AppText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={c.primary} />
              </Row>
            </Card>
          </Pressable>
        ) : null}

        <Button
          label="Write a note"
          icon="mic-outline"
          onPress={() => router.push('/compose')}
          accessibilityHint="Describe what happened and NurseNotes builds the note"
        />
        <AppText variant="caption" tone="muted" style={{ marginTop: spacing.sm, textAlign: 'center' }}>
          Say what happened in your own words. It becomes a proper note.
        </AppText>

        <View style={{ marginTop: spacing.xl, marginBottom: spacing.lg }}>
          <Row
            style={{
              backgroundColor: c.surface,
              borderRadius: radius.md,
              paddingHorizontal: spacing.md,
              height: TAP,
            }}
            gap={spacing.sm}
          >
            <Ionicons name="search" size={19} color={c.textFaint} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search your notes"
              placeholderTextColor={c.textFaint}
              accessibilityLabel="Search your notes"
              style={[typeScale.body, { flex: 1, color: c.text }]}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={19} color={c.textFaint} />
              </Pressable>
            ) : null}
          </Row>
        </View>

        {query.trim().length > 1 ? (
          <>
            <SectionTitle>{results.length} result{results.length === 1 ? '' : 's'}</SectionTitle>
            <Card padded={false}>
              {results.length === 0 ? (
                <View style={{ padding: spacing.lg }}>
                  <AppText tone="muted">Nothing matched "{query.trim()}".</AppText>
                </View>
              ) : (
                results.map((note, i) => (
                  <View key={note.id}>
                    {i > 0 ? <Divider inset={spacing.lg} /> : null}
                    <NoteRow note={note} onPress={() => router.push(`/note/${note.id}`)} />
                  </View>
                ))
              )}
            </Card>
          </>
        ) : (
          <>
            <SectionTitle
              action={
                <Pressable onPress={addPatient} hitSlop={10} accessibilityLabel="Add a patient">
                  <Row gap={4}>
                    <Ionicons name="add" size={17} color={c.primary} />
                    <AppText variant="caption" tone="primary">Add</AppText>
                  </Row>
                </Pressable>
              }
            >
              My patients
            </SectionTitle>

            {data.patients.length === 0 ? (
              <Card>
                <EmptyState
                  icon="people-outline"
                  title="No patients yet"
                  body="Add the people you are carrying this shift. Use initials and a room number — NurseNotes never asks for a full name."
                  action={<Button label="Add a patient" icon="person-add-outline" onPress={addPatient} />}
                />
              </Card>
            ) : (
              <Card padded={false}>
                {data.patients.map((p, i) => (
                  <View key={p.id}>
                    {i > 0 ? <Divider inset={spacing.lg + 44 + spacing.md} /> : null}
                    <PatientRow patient={p} onPress={() => router.push(`/patient/${p.id}`)} />
                  </View>
                ))}
              </Card>
            )}

            {!isPro && data.patients.length >= FREE_PATIENT_LIMIT ? (
              <AppText variant="caption" tone="muted" style={{ marginTop: spacing.sm }}>
                Free keeps {FREE_PATIENT_LIMIT} patients. Pro holds your whole assignment.
              </AppText>
            ) : null}

            {data.patients.length > 0 ? (
              <View style={{ marginTop: spacing.lg }}>
                <Button
                  label="Build handoff report"
                  icon="swap-horizontal-outline"
                  kind="secondary"
                  onPress={() => router.push('/handoff')}
                />
              </View>
            ) : null}

            {data.recent.length > 0 ? (
              <View style={{ marginTop: spacing.xl }}>
                <SectionTitle
                  action={
                    data.drafts > 0 ? <Badge label={`${data.drafts} draft${data.drafts > 1 ? 's' : ''}`} tone="warning" /> : undefined
                  }
                >
                  Recent notes
                </SectionTitle>
                <Card padded={false}>
                  {data.recent.map((note, i) => (
                    <View key={note.id}>
                      {i > 0 ? <Divider inset={spacing.lg} /> : null}
                      <NoteRow note={note} onPress={() => router.push(`/note/${note.id}`)} />
                    </View>
                  ))}
                </Card>
              </View>
            ) : null}
          </>
        )}

        <AppText variant="caption" tone="faint" style={{ marginTop: spacing.xl, textAlign: 'center', lineHeight: 18 }}>
          {settings.author ? `Signing as ${settings.author}. ` : ''}Notes stay on this phone. Paste
          the finished note into your facility's chart — that record is the legal one.
        </AppText>
      </Screen>
    </>
  );
}

function PatientRow({ patient, onPress }: { patient: Patient; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${patient.label}${patient.room ? `, room ${patient.room}` : ''}`}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Row style={{ padding: spacing.lg, minHeight: TAP + 16 }}>
        <Avatar initials={initialsOf(patient.label)} color={patient.color} />
        <View style={{ flex: 1 }}>
          <Row gap={spacing.sm}>
            <AppText variant="bodyStrong">{patient.label}</AppText>
            {patient.room ? <Badge label={`Rm ${patient.room}`} /> : null}
          </Row>
          <AppText variant="caption" tone="muted" style={{ marginTop: 3 }} numberOfLines={1}>
            {patient.summary?.trim() || 'Tap to open the chart'}
          </AppText>
        </View>
        {patient.precautions ? <Ionicons name="warning-outline" size={18} color={c.warning} /> : null}
        <Ionicons name="chevron-forward" size={19} color={c.textFaint} />
      </Row>
    </Pressable>
  );
}

function NoteRow({ note, onPress }: { note: NoteWithPatient; onPress: () => void }) {
  const c = useColors();
  const template = getTemplate(note.template);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${template.name} note for ${note.patient_label}`}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ padding: spacing.lg }}>
        <Row style={{ marginBottom: 4 }} gap={spacing.sm}>
          <AppText variant="label">{note.patient_label}</AppText>
          <Badge label={template.name} tone="primary" />
          {note.status === 'draft' ? <Badge label="Draft" tone="warning" /> : null}
          <View style={{ flex: 1 }} />
          <AppText variant="caption" tone="faint">
            {formatRelative(note.event_at)}
          </AppText>
        </Row>
        <AppText variant="caption" tone="muted" numberOfLines={2} style={{ lineHeight: 19 }}>
          {note.rendered.replace(/\n+/g, ' ').replace(/^[\d-]+\s[\d:]+\s·\s?/, '')}
        </AppText>
      </View>
    </Pressable>
  );
}
