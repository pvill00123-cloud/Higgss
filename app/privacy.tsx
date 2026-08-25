import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { checkDeviceSecurity } from '@/lib/security';
import { spacing, useColors } from '@/theme';
import { AppText, Callout, Card, Row, Screen, SectionTitle } from '@/ui/primitives';

const SAFEGUARDS: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string }[] = [
  {
    icon: 'cloud-offline-outline',
    title: 'Nothing is transmitted',
    body: 'There is no account, no sync, no analytics, and no server. Patient information never leaves this phone, so there is nothing in transit to intercept and no third party who would need a Business Associate Agreement.',
  },
  {
    icon: 'lock-closed-outline',
    title: 'Encrypted where it sits',
    body: 'Every field that could identify a patient is encrypted with AES-256 before it is written to storage, and authenticated so tampering is detected. The key is generated on this device and kept in the iOS Keychain behind your passcode.',
  },
  {
    icon: 'time-outline',
    title: 'Locks itself',
    body: 'The app locks after your chosen period of inactivity, whether it is open or in the background, and hides your notes from the app switcher. This cannot be turned off.',
  },
  {
    icon: 'list-outline',
    title: 'Keeps an access log',
    body: 'Opening, editing, signing, copying, or deleting a record is recorded with a timestamp. The log holds record identifiers only — never patient information.',
  },
  {
    icon: 'trash-outline',
    title: 'Forgets on a schedule',
    body: 'Notes older than your retention window are deleted automatically when the app opens. You can erase everything at once from Settings.',
  },
  {
    icon: 'person-outline',
    title: 'Asks for as little as possible',
    body: 'Initials and a room number instead of names. Age instead of a date of birth. No MRN field exists, because the app has no reason to hold one.',
  },
];

export default function Privacy() {
  const c = useColors();
  const [deviceProtected, setDeviceProtected] = useState<boolean | null>(null);

  useEffect(() => {
    checkDeviceSecurity().then((s) => setDeviceProtected(s.protected));
  }, []);

  return (
    <Screen>
      <AppText variant="title" style={{ marginBottom: spacing.md }}>
        Where your notes live
      </AppText>
      <AppText tone="muted" style={{ lineHeight: 25, marginBottom: spacing.xl }}>
        On this phone, encrypted, and nowhere else. Here is exactly what that means.
      </AppText>

      {deviceProtected === false ? (
        <View style={{ marginBottom: spacing.lg }}>
          <Callout tone="danger" icon="alert-circle-outline">
            This device has no passcode or biometric lock. That is what guards the encryption key —
            set one in iOS Settings before you keep patient information here.
          </Callout>
        </View>
      ) : deviceProtected ? (
        <View style={{ marginBottom: spacing.lg }}>
          <Callout tone="success" icon="checkmark-circle-outline">
            This device has a passcode or biometric lock, so the encryption key is protected.
          </Callout>
        </View>
      ) : null}

      {SAFEGUARDS.map((s) => (
        <Card key={s.title} style={{ marginBottom: spacing.md }}>
          <Row align="flex-start" gap={spacing.md}>
            <Ionicons name={s.icon} size={22} color={c.primary} style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <AppText variant="bodyStrong">{s.title}</AppText>
              <AppText variant="caption" tone="muted" style={{ marginTop: 4, lineHeight: 20 }}>
                {s.body}
              </AppText>
            </View>
          </Row>
        </Card>
      ))}

      <SectionTitle>What this does not do</SectionTitle>
      <Card>
        <AppText style={{ lineHeight: 24 }}>
          NurseNotes is a drafting tool. It is not a medical record, it does not connect to your
          EMR, and it does not make anyone HIPAA compliant on its own — compliance belongs to the
          organisation you work for.
        </AppText>
        <AppText tone="muted" style={{ lineHeight: 23, marginTop: spacing.md }}>
          What it does is hold the safeguards the HIPAA Security Rule asks of software: access
          control, automatic logoff, encryption, integrity checks, and an audit trail. Your employer
          may still have a policy about what can be kept on a personal phone. Follow it — this app
          cannot override it.
        </AppText>
      </Card>

      <SectionTitle>Purchases</SectionTitle>
      <Card>
        <AppText tone="muted" style={{ lineHeight: 23 }}>
          Subscriptions are processed by the App Store. The purchase service sees an anonymous
          identifier and what was bought — never a patient, a note, or anything you have typed here.
        </AppText>
      </Card>
    </Screen>
  );
}
