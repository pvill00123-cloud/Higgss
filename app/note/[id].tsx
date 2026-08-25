import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, Share, View } from 'react-native';
import { addAddendum, audit, deleteNote, getNote, getPatient, listAddenda } from '@/db';
import { formatDateTime, formatRelative, renderWithAddenda } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { getTemplate } from '@/lib/templates';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { radius, spacing, useColors } from '@/theme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { useHaptics } from '@/ui/haptics';
import { AppText, Badge, Callout, Card, EmptyState, Row, Screen, SectionTitle } from '@/ui/primitives';

export default function NoteDetail() {
  const c = useColors();
  const router = useRouter();
  const h = useHaptics();
  const { settings } = useSettings();
  const { id } = useLocalSearchParams<{ id: string }>();

  const read = useCallback(() => {
    const note = getNote(id);
    if (note) audit('view', 'note', id);
    return {
      note,
      addenda: note ? listAddenda(id) : [],
      patient: note ? getPatient(note.patient_id) : null,
    };
  }, [id]);

  const [data, refresh] = useRefreshOnFocus(read);
  const [addendumOpen, setAddendumOpen] = useState(false);
  const [addendumText, setAddendumText] = useState('');
  const [copied, setCopied] = useState(false);

  if (!data.note) {
    return (
      <Screen>
        <EmptyState icon="document-outline" title="Note not found" body="It may have been deleted or aged out of your retention window." />
      </Screen>
    );
  }

  const note = data.note;
  const template = getTemplate(note.template);
  const fullText = renderWithAddenda(note, data.addenda, settings.use24h);
  const signed = note.status === 'signed';

  const copy = async () => {
    await Clipboard.setStringAsync(fullText);
    audit('export', 'note', note.id, 'copied to clipboard');
    h.success();
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const share = async () => {
    audit('export', 'note', note.id, 'share sheet');
    await Share.share({ message: fullText });
  };

  const saveAddendum = () => {
    if (!addendumText.trim()) return;
    addAddendum(note.id, addendumText.trim(), settings.author || null);
    setAddendumText('');
    setAddendumOpen(false);
    h.success();
    refresh();
  };

  const confirmDelete = () => {
    Alert.alert('Delete this note?', 'This cannot be undone.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteNote(note.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: template.name,
          headerRight: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="Share note" onPress={share} hitSlop={12}>
              <Ionicons name="share-outline" size={22} color={c.primary} />
            </Pressable>
          ),
        }}
      />
      <Screen
        footer={
          <Row gap={spacing.md}>
            {!signed ? (
              <Button
                label="Keep editing"
                kind="secondary"
                icon="create-outline"
                onPress={() => router.push({ pathname: '/compose', params: { noteId: note.id } })}
                style={{ flex: 1 }}
              />
            ) : null}
            <Button
              label={copied ? 'Copied' : 'Copy for the chart'}
              icon={copied ? 'checkmark' : 'copy-outline'}
              onPress={copy}
              style={{ flex: 1.4 }}
            />
          </Row>
        }
      >
        <Row style={{ marginBottom: spacing.md, flexWrap: 'wrap' }} gap={spacing.sm}>
          {data.patient ? <Badge label={data.patient.label} tone="primary" /> : null}
          {data.patient?.room ? <Badge label={`Rm ${data.patient.room}`} /> : null}
          <Badge
            label={signed ? 'Signed' : 'Draft'}
            tone={signed ? 'success' : 'warning'}
            icon={signed ? 'lock-closed' : 'create-outline'}
          />
          {note.late_entry ? <Badge label="Late entry" icon="time-outline" /> : null}
        </Row>

        <AppText variant="caption" tone="muted" style={{ marginBottom: spacing.lg }}>
          Care at {formatDateTime(note.event_at, settings.use24h)}
          {signed && note.signed_at ? ` · signed ${formatRelative(note.signed_at)}` : ''}
        </AppText>

        <Card style={{ backgroundColor: c.surface }}>
          <AppText
            style={{
              fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
              fontSize: 14,
              lineHeight: 22,
            }}
            selectable
          >
            {fullText}
          </AppText>
        </Card>

        {signed ? (
          <View style={{ marginTop: spacing.lg }}>
            <Callout icon="lock-closed-outline">
              Signed notes are not edited — that is what keeps them defensible. Anything new goes on
              as an addendum, with its own time stamp.
            </Callout>
          </View>
        ) : null}

        {data.addenda.length ? (
          <View style={{ marginTop: spacing.xl }}>
            <SectionTitle>{data.addenda.length} addendum{data.addenda.length > 1 ? 's' : ''}</SectionTitle>
            {data.addenda.map((a) => (
              <Card key={a.id} style={{ marginBottom: spacing.sm, borderRadius: radius.md }}>
                <AppText variant="caption" tone="faint" style={{ marginBottom: 4 }}>
                  {formatDateTime(a.created_at, settings.use24h)}
                  {a.author ? ` · ${a.author}` : ''}
                </AppText>
                <AppText style={{ lineHeight: 22 }}>{a.text}</AppText>
              </Card>
            ))}
          </View>
        ) : null}

        <View style={{ marginTop: spacing.xl }}>
          {addendumOpen ? (
            <Card>
              <Field
                label="Addendum"
                hint="What you are adding, and why you are adding it now."
                placeholder="Late entry addendum: at 1610 the patient also reported…"
                value={addendumText}
                onChangeText={setAddendumText}
                multiline
                lines={4}
                phrases={['response', 'notification', 'action']}
              />
              <Row gap={spacing.md}>
                <Button
                  label="Cancel"
                  kind="secondary"
                  size="md"
                  onPress={() => {
                    setAddendumOpen(false);
                    setAddendumText('');
                  }}
                  style={{ flex: 1 }}
                />
                <Button label="Add" size="md" onPress={saveAddendum} style={{ flex: 1 }} />
              </Row>
            </Card>
          ) : (
            <Button
              label="Add an addendum"
              kind="secondary"
              icon="add-circle-outline"
              onPress={() => setAddendumOpen(true)}
            />
          )}
        </View>

        <View style={{ marginTop: spacing.xl }}>
          <Button label="Delete note" kind="danger" icon="trash-outline" onPress={confirmDelete} />
        </View>

        <AppText variant="caption" tone="faint" style={{ marginTop: spacing.lg, textAlign: 'center', lineHeight: 18 }}>
          NurseNotes is your drafting space. The entry in your facility's chart is the legal record.
        </AppText>
      </Screen>
    </>
  );
}
