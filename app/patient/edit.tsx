import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { createPatient, deletePatient, getPatient, setPatientArchived, updatePatient } from '@/db';
import { spacing, useColors } from '@/theme';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Field } from '@/ui/Field';
import { AppText, Callout, Row, Screen, SectionTitle } from '@/ui/primitives';

const SWATCHES = ['#D7EFEB', '#DBE7FF', '#FDE7D7', '#E9DDF7', '#DCFCE7', '#FEE8EF'];
const CODE_STATUSES = ['Full code', 'DNR', 'DNR/DNI', 'Comfort care'];

export default function EditPatient() {
  const c = useColors();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = id ? getPatient(id) : null;

  const [label, setLabel] = useState(existing?.label ?? '');
  const [room, setRoom] = useState(existing?.room ?? '');
  const [age, setAge] = useState(existing?.age ?? '');
  const [codeStatus, setCodeStatus] = useState(existing?.code_status ?? '');
  const [allergies, setAllergies] = useState(existing?.allergies ?? '');
  const [precautions, setPrecautions] = useState(existing?.precautions ?? '');
  const [summary, setSummary] = useState(existing?.summary ?? '');
  const [color, setColor] = useState(existing?.color ?? SWATCHES[0]);

  const looksLikeFullName = /^[A-Za-z]{3,}\s+[A-Za-z]{3,}/.test(label.trim());

  const save = () => {
    if (!label.trim()) {
      Alert.alert('Needs a label', 'Initials or a nickname is enough — that is all this needs.');
      return;
    }
    const draft = {
      label: label.trim(),
      room: room.trim() || null,
      age: age.trim() || null,
      code_status: codeStatus.trim() || null,
      allergies: allergies.trim() || null,
      precautions: precautions.trim() || null,
      summary: summary.trim() || null,
      color,
    };
    if (existing) {
      updatePatient(existing.id, draft);
      router.back();
    } else {
      const newId = createPatient(draft);
      router.replace(`/patient/${newId}`);
    }
  };

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert(
      'Delete this patient?',
      'Their notes and vitals go too, and nothing here can be recovered afterwards.',
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deletePatient(existing.id);
            router.replace('/');
          },
        },
      ]
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: existing ? 'Edit patient' : 'Add patient' }} />
      <Screen footer={<Button label={existing ? 'Save changes' : 'Add patient'} icon="checkmark" onPress={save} />}>
        <Callout icon="shield-checkmark-outline">
          Use initials, a room number, or a nickname — not a full legal name. Less identifying
          information on a phone is always the safer chart.
        </Callout>

        <View style={{ height: spacing.lg }} />

        <Field
          label="Initials or nickname"
          hint="How you will recognise them at a glance."
          placeholder="J.R."
          value={label}
          onChangeText={setLabel}
          required
          autoCapitalize="characters"
          maxLength={24}
        />
        {looksLikeFullName ? (
          <View style={{ marginTop: -spacing.md, marginBottom: spacing.lg }}>
            <Callout tone="warning" icon="alert-circle-outline">
              That looks like a full name. Initials keep this phone from holding a direct identifier.
            </Callout>
          </View>
        ) : null}

        <Field
          label="Room"
          placeholder="412"
          value={room}
          onChangeText={setRoom}
          maxLength={12}
        />

        <Field
          label="Age"
          hint="Age alone, never a date of birth."
          placeholder="74"
          value={age}
          onChangeText={setAge}
          keyboardType="number-pad"
          maxLength={3}
        />

        <SectionTitle>Code status</SectionTitle>
        <Row style={{ flexWrap: 'wrap', marginBottom: spacing.xl }} gap={spacing.sm}>
          {CODE_STATUSES.map((s) => (
            <Chip
              key={s}
              label={s}
              compact
              selected={codeStatus === s}
              onPress={() => setCodeStatus(codeStatus === s ? '' : s)}
            />
          ))}
        </Row>

        <Field
          label="Allergies"
          placeholder="Penicillin, latex"
          value={allergies}
          onChangeText={setAllergies}
        />

        <Field
          label="Precautions"
          hint="Isolation, fall risk, anything the next person must know."
          placeholder="Contact precautions, high fall risk"
          value={precautions}
          onChangeText={setPrecautions}
          multiline
          lines={2}
        />

        <Field
          label="The short version"
          hint="One line you would say in report."
          placeholder="POD 2 hip replacement, ambulating with walker"
          value={summary}
          onChangeText={setSummary}
          multiline
          lines={3}
        />

        <SectionTitle>Colour</SectionTitle>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
          {SWATCHES.map((s) => (
            <View
              key={s}
              style={{
                width: 46,
                height: 46,
                borderRadius: 23,
                backgroundColor: s,
                borderWidth: color === s ? 3 : 0,
                borderColor: c.primary,
              }}
              onTouchEnd={() => setColor(s)}
              accessibilityRole="button"
              accessibilityLabel="Colour swatch"
              accessibilityState={{ selected: color === s }}
            />
          ))}
        </ScrollView>

        {existing ? (
          <View style={{ marginTop: spacing.xxl, gap: spacing.md }}>
            <Button
              label={existing.archived ? 'Move back to my shift' : 'Archive (keeps the notes)'}
              kind="secondary"
              icon="archive-outline"
              onPress={() => {
                setPatientArchived(existing.id, !existing.archived);
                router.back();
              }}
            />
            <Button label="Delete patient and notes" kind="danger" icon="trash-outline" onPress={confirmDelete} />
            <AppText variant="caption" tone="faint" style={{ textAlign: 'center', lineHeight: 18 }}>
              Discharged? Archive keeps the record until your retention window clears it.
            </AppText>
          </View>
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}
