import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { audit, latestVitals, listNotesForPatient, listPatients } from '@/db';
import type { Note, Patient, Vitals } from '@/db/types';
import { formatDate, formatTime, shiftFor } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { abnormalCount, vitalsLine } from '@/lib/vitals';
import { useSubscription } from '@/subscription';
import { spacing, useColors } from '@/theme';
import { Button } from '@/ui/Button';
import { useHaptics } from '@/ui/haptics';
import { AppText, Badge, Callout, Card, EmptyState, Row, Screen, SectionTitle } from '@/ui/primitives';

export default function Handoff() {
  const c = useColors();
  const router = useRouter();
  const h = useHaptics();
  const { settings } = useSettings();
  const { isPro } = useSubscription();
  const [copied, setCopied] = useState(false);

  const read = useCallback((): HandoffRow[] => {
    const patients = listPatients();
    return patients.map((p) => {
      const notes = listNotesForPatient(p.id);
      return {
        patient: p,
        vitals: latestVitals(p.id),
        lastNote: notes[0] ?? null,
        drafts: notes.filter((n) => n.status === 'draft').length,
        noteCount: notes.length,
      };
    });
  }, []);

  const [rows] = useRefreshOnFocus(read);

  const report = buildReport(rows, settings.use24h);

  const copy = async () => {
    if (!isPro) {
      router.push({ pathname: '/paywall', params: { gate: 'handoff' } });
      return;
    }
    await Clipboard.setStringAsync(report);
    audit('export', 'handoff', undefined, `${rows.length} patients`);
    h.success();
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const share = async () => {
    if (!isPro) {
      router.push({ pathname: '/paywall', params: { gate: 'handoff' } });
      return;
    }
    audit('export', 'handoff', undefined, 'share sheet');
    await Share.share({ message: report });
  };

  if (!rows.length) {
    return (
      <Screen>
        <EmptyState
          icon="swap-horizontal-outline"
          title="Nobody on your assignment yet"
          body="Add your patients and this becomes the sheet you read off at shift change."
          action={<Button label="Add a patient" icon="person-add-outline" onPress={() => router.push('/patient/edit')} />}
        />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <Row gap={spacing.md}>
          <Button label="Share" kind="secondary" icon="share-outline" onPress={share} style={{ flex: 1 }} />
          <Button
            label={copied ? 'Copied' : isPro ? 'Copy report' : 'Copy report'}
            icon={copied ? 'checkmark' : isPro ? 'copy-outline' : 'lock-closed'}
            onPress={copy}
            style={{ flex: 1.4 }}
          />
        </Row>
      }
    >
      <AppText tone="muted" style={{ lineHeight: 24, marginBottom: spacing.lg }}>
        Everyone you are carrying, in the order you would give report. Read it off, or copy it into
        your handoff tool.
      </AppText>

      <Callout icon="shield-outline">
        This sheet holds patient information. Copy it into your facility's system, then get it off
        the clipboard — do not send it over personal messaging.
      </Callout>

      <View style={{ height: spacing.lg }} />

      {rows.map(({ patient, vitals, lastNote, drafts, noteCount }) => (
        <Card key={patient.id} style={{ marginBottom: spacing.md }}>
          <Row style={{ marginBottom: spacing.sm, flexWrap: 'wrap' }} gap={spacing.sm}>
            <AppText variant="heading">{patient.label}</AppText>
            {patient.room ? <Badge label={`Rm ${patient.room}`} /> : null}
            {patient.code_status ? <Badge label={patient.code_status} tone="primary" /> : null}
            {drafts > 0 ? <Badge label={`${drafts} draft`} tone="warning" /> : null}
          </Row>

          {patient.summary ? (
            <AppText style={{ lineHeight: 23, marginBottom: spacing.sm }}>{patient.summary}</AppText>
          ) : null}

          {patient.allergies ? (
            <Row gap={6} style={{ marginBottom: 4 }}>
              <Ionicons name="alert-circle-outline" size={15} color={c.danger} />
              <AppText variant="caption" style={{ color: c.danger }}>Allergies: {patient.allergies}</AppText>
            </Row>
          ) : null}

          {patient.precautions ? (
            <Row gap={6} style={{ marginBottom: 4 }}>
              <Ionicons name="warning-outline" size={15} color={c.warning} />
              <AppText variant="caption" style={{ color: c.warning }}>{patient.precautions}</AppText>
            </Row>
          ) : null}

          {vitals ? (
            <View style={{ marginTop: spacing.sm }}>
              <AppText variant="caption" tone="muted" style={{ lineHeight: 19 }}>
                {vitalsLine(vitals, settings.use24h)}
              </AppText>
              {abnormalCount(vitals) > 0 ? (
                <View style={{ marginTop: 6 }}>
                  <Badge label={`${abnormalCount(vitals)} outside typical range`} tone="warning" />
                </View>
              ) : null}
            </View>
          ) : null}

          {lastNote ? (
            <View style={{ marginTop: spacing.md }}>
              <AppText variant="caption" tone="faint" style={{ marginBottom: 2 }}>
                Last note · {formatTime(lastNote.event_at, settings.use24h)}
              </AppText>
              <AppText variant="caption" tone="muted" numberOfLines={3} style={{ lineHeight: 19 }}>
                {lastNote.rendered.split('\n').slice(1).join(' ').trim()}
              </AppText>
            </View>
          ) : (
            <AppText variant="caption" tone="faint" style={{ marginTop: spacing.sm }}>
              No notes yet this shift.
            </AppText>
          )}

          <AppText variant="caption" tone="faint" style={{ marginTop: spacing.sm }}>
            {noteCount} note{noteCount === 1 ? '' : 's'} on file
          </AppText>
        </Card>
      ))}

      <SectionTitle>What gets copied</SectionTitle>
      <Card style={{ backgroundColor: c.surfaceAlt }}>
        <AppText
          variant="caption"
          style={{ fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', lineHeight: 19 }}
        >
          {report}
        </AppText>
      </Card>
    </Screen>
  );
}

interface HandoffRow {
  patient: Patient;
  vitals: Vitals | null;
  lastNote: Note | null;
  drafts: number;
  noteCount: number;
}

function buildReport(rows: HandoffRow[], use24h: boolean): string {
  const lines: string[] = [
    `HANDOFF — ${formatDate(Date.now())} ${formatTime(Date.now(), use24h)} (${shiftFor(Date.now())} shift)`,
    '',
  ];

  for (const { patient, vitals, lastNote, drafts } of rows) {
    lines.push(`${patient.label}${patient.room ? ` — Room ${patient.room}` : ''}`);
    if (patient.age) lines.push(`  Age ${patient.age}${patient.code_status ? ` · ${patient.code_status}` : ''}`);
    else if (patient.code_status) lines.push(`  ${patient.code_status}`);
    if (patient.summary) lines.push(`  ${patient.summary}`);
    if (patient.allergies) lines.push(`  Allergies: ${patient.allergies}`);
    if (patient.precautions) lines.push(`  Precautions: ${patient.precautions}`);
    if (vitals) lines.push(`  ${vitalsLine(vitals, use24h)}`);
    if (lastNote) {
      const body = lastNote.rendered.split('\n').slice(1).join(' ').trim();
      lines.push(`  Last note (${formatTime(lastNote.event_at, use24h)}): ${body.slice(0, 220)}${body.length > 220 ? '…' : ''}`);
    }
    if (drafts > 0) lines.push(`  ** ${drafts} unsigned draft${drafts > 1 ? 's' : ''} **`);
    lines.push('');
  }

  return lines.join('\n').trim();
}
