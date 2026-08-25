import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { countNotes, countPatients, purgeOlderThan, wipeEverything } from '@/db';
import { checkDeviceSecurity } from '@/lib/security';
import { useSettings } from '@/lib/settings';
import { TRIAL_DAYS, useSubscription } from '@/subscription';
import { spacing, useColors } from '@/theme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Segmented, SettingRow, NavRow } from '@/ui/inputs';
import { AppText, Badge, Callout, Card, Divider, Row, Screen, SectionTitle } from '@/ui/primitives';

const LOCK_OPTIONS = [
  { value: '1', label: '1 min' },
  { value: '2', label: '2 min' },
  { value: '5', label: '5 min' },
  { value: '15', label: '15 min' },
];

const RETENTION_OPTIONS = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '0', label: 'Keep' },
];

export default function SettingsScreen() {
  const c = useColors();
  const router = useRouter();
  const { settings, update } = useSettings();
  const { isSubscriber, inTrial, trialDaysLeft } = useSubscription();
  const [author, setAuthor] = useState(settings.author);
  const [deviceProtected, setDeviceProtected] = useState<boolean | null>(null);

  useEffect(() => {
    checkDeviceSecurity().then((s) => setDeviceProtected(s.protected));
  }, []);

  const confirmWipe = () => {
    Alert.alert(
      'Erase everything?',
      `This deletes ${countPatients(true)} patient${countPatients(true) === 1 ? '' : 's'} and ${countNotes()} note${countNotes() === 1 ? '' : 's'} from this phone. It cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Erase everything',
          style: 'destructive',
          onPress: () => {
            wipeEverything();
            Alert.alert('Erased', 'Nothing patient-related is left on this device.');
            router.replace('/');
          },
        },
      ]
    );
  };

  return (
    <Screen>
      <SectionTitle>Your signature</SectionTitle>
      <Field
        label="Signed as"
        hint="Added to the bottom of every note."
        placeholder="J. Rivera, RN"
        value={author}
        onChangeText={(v) => {
          setAuthor(v);
          update({ author: v });
        }}
        autoCapitalize="words"
        maxLength={40}
      />

      <SectionTitle>Subscription</SectionTitle>
      <Card padded={false} style={{ marginBottom: spacing.xl, paddingHorizontal: spacing.lg }}>
        <NavRow
          title={isSubscriber ? 'NurseNotes Pro' : inTrial ? 'Free trial' : 'Free version'}
          subtitle={
            isSubscriber
              ? 'Active. Manage or cancel in your Apple ID settings.'
              : inTrial
                ? `${trialDaysLeft} of ${TRIAL_DAYS} days left, everything unlocked.`
                : 'Two patients and two note formats. Pro lifts the limits.'
          }
          icon={isSubscriber ? 'sparkles' : 'sparkles-outline'}
          onPress={() => router.push('/paywall')}
          trailing={isSubscriber ? <Badge label="Pro" tone="success" /> : undefined}
        />
        {isSubscriber ? (
          <>
            <Divider />
            <NavRow
              title="Manage subscription"
              subtitle="Opens your Apple ID subscription settings."
              icon="open-outline"
              onPress={() => Linking.openURL('https://apps.apple.com/account/subscriptions')}
            />
          </>
        ) : null}
      </Card>

      <SectionTitle>Security</SectionTitle>
      {deviceProtected === false ? (
        <View style={{ marginBottom: spacing.md }}>
          <Callout tone="danger" icon="alert-circle-outline">
            This device has no passcode or Face ID. Your encryption key is only as strong as the
            lock on the phone — set one in iOS Settings.
          </Callout>
        </View>
      ) : null}
      <Card style={{ marginBottom: spacing.xl }}>
        <AppText variant="label" style={{ marginBottom: spacing.sm }}>
          Lock after
        </AppText>
        <AppText variant="caption" tone="muted" style={{ marginBottom: spacing.md, lineHeight: 19 }}>
          NurseNotes always locks itself — you choose how quickly. It also hides your notes whenever
          the app is not in front.
        </AppText>
        <Segmented
          value={String(settings.autoLockMinutes)}
          onChange={(v) => update({ autoLockMinutes: Number(v) })}
          options={LOCK_OPTIONS}
        />
      </Card>

      <SectionTitle>Keeping notes</SectionTitle>
      <Card style={{ marginBottom: spacing.xl }}>
        <AppText variant="label" style={{ marginBottom: spacing.sm }}>
          Delete notes after
        </AppText>
        <AppText variant="caption" tone="muted" style={{ marginBottom: spacing.md, lineHeight: 19 }}>
          Old notes are cleared automatically when the app opens. Keeping less is the safest setting
          — you have already pasted the real entry into the chart.
        </AppText>
        <Segmented
          value={String(settings.retentionDays)}
          onChange={(v) => {
            const days = Number(v);
            update({ retentionDays: days });
            if (days > 0) {
              const removed = purgeOlderThan(days);
              if (removed > 0) {
                Alert.alert('Cleaned up', `${removed} note${removed === 1 ? '' : 's'} past the new window ${removed === 1 ? 'was' : 'were'} deleted.`);
              }
            }
          }}
          options={RETENTION_OPTIONS}
        />
      </Card>

      <SectionTitle>How things look</SectionTitle>
      <Card style={{ marginBottom: spacing.xl }}>
        <Segmented
          label="Time format"
          value={settings.use24h ? '24' : '12'}
          onChange={(v) => update({ use24h: v === '24' })}
          options={[
            { value: '24', label: '1430' },
            { value: '12', label: '2:30 PM' },
          ]}
        />
        <Segmented
          label="Temperature"
          value={settings.tempUnit}
          onChange={(v) => update({ tempUnit: v })}
          options={[
            { value: 'F', label: 'Fahrenheit' },
            { value: 'C', label: 'Celsius' },
          ]}
        />
        <SettingRow
          title="Haptics"
          subtitle="A small tap when something is saved or inserted."
          icon="phone-portrait-outline"
          value={settings.haptics}
          onValueChange={(v) => update({ haptics: v })}
        />
        <AppText variant="caption" tone="faint" style={{ marginTop: spacing.sm, lineHeight: 18 }}>
          Light and dark follow your iPhone's appearance setting.
        </AppText>
      </Card>

      <SectionTitle>More</SectionTitle>
      <Card padded={false} style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.xl }}>
        <NavRow
          title="My phrases"
          subtitle="The lines you type every shift, one tap away."
          icon="chatbox-ellipses-outline"
          onPress={() => router.push('/phrases')}
        />
        <Divider />
        <NavRow
          title="Privacy & security"
          subtitle="Exactly what this app stores and where."
          icon="shield-checkmark-outline"
          onPress={() => router.push('/privacy')}
        />
        <Divider />
        <NavRow
          title="Access log"
          subtitle="Every time a record was opened, changed, or copied."
          icon="list-outline"
          onPress={() => router.push('/audit')}
        />
        <Divider />
        <NavRow
          title="Replay the intro"
          icon="refresh-outline"
          onPress={() => {
            update({ onboarded: false });
            router.replace('/onboarding');
          }}
        />
      </Card>

      <Button label="Erase everything on this phone" kind="danger" icon="trash-outline" onPress={confirmWipe} />

      <Row style={{ justifyContent: 'center', marginTop: spacing.xl }} gap={spacing.sm}>
        <Ionicons name="medkit-outline" size={15} color={c.textFaint} />
        <AppText variant="caption" tone="faint">
          NurseNotes {Constants.expoConfig?.version ?? '1.0.0'}
        </AppText>
      </Row>
      <AppText variant="caption" tone="faint" style={{ textAlign: 'center', marginTop: spacing.sm, lineHeight: 18 }}>
        A drafting tool for nurses. Not a medical record, and not a substitute for your facility's
        documentation policy.
      </AppText>
    </Screen>
  );
}
