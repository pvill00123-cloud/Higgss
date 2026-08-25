import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { checkDeviceSecurity } from '@/lib/security';
import { useSettings } from '@/lib/settings';
import { TRIAL_DAYS } from '@/subscription';
import { radius, spacing, useColors } from '@/theme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { AppText, Callout, Card, Row, Screen } from '@/ui/primitives';

const STEPS = 4;

export default function Onboarding() {
  const c = useColors();
  const router = useRouter();
  const { settings, update } = useSettings();
  const [step, setStep] = useState(0);
  const [author, setAuthor] = useState(settings.author);
  const [acknowledged, setAcknowledged] = useState(false);
  const [deviceProtected, setDeviceProtected] = useState<boolean | null>(null);

  useEffect(() => {
    checkDeviceSecurity().then((s) => setDeviceProtected(s.protected));
  }, []);

  const finish = () => {
    update({ author: author.trim(), onboarded: true });
    router.replace('/');
  };

  const next = () => (step === STEPS - 1 ? finish() : setStep((s) => s + 1));

  const canContinue = step === 1 ? acknowledged : true;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen
        footer={
          <View style={{ gap: spacing.sm }}>
            <Button
              label={step === STEPS - 1 ? 'Start my first note' : 'Continue'}
              onPress={next}
              disabled={!canContinue}
            />
            {step > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setStep((s) => s - 1)}
                style={{ alignItems: 'center', paddingVertical: spacing.sm }}
              >
                <AppText variant="caption" tone="muted">Back</AppText>
              </Pressable>
            ) : (
              <View style={{ height: 34 }} />
            )}
          </View>
        }
      >
        <Row gap={6} style={{ justifyContent: 'center', marginBottom: spacing.xxl, marginTop: spacing.xl }}>
          {Array.from({ length: STEPS }, (_, i) => (
            <View
              key={i}
              style={{
                width: i === step ? 24 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: i === step ? c.primary : c.border,
              }}
            />
          ))}
        </Row>

        {step === 0 ? (
          <StepBody
            icon="chatbubble-ellipses-outline"
            title="Say it how you'd say it"
            body="Type or dictate what happened in your own shorthand. NurseNotes picks the right format, cleans up the language, and hands you a note you can paste into the chart."
          >
            <Card style={{ backgroundColor: c.surfaceAlt, borderColor: 'transparent' }}>
              <AppText variant="caption" tone="muted" style={{ lineHeight: 20 }}>
                You type
              </AppText>
              <AppText variant="caption" style={{ lineHeight: 20, marginTop: 4 }}>
                pt c/o 8/10 pain rt hip, gave ordered oxy 5mg po, rechecked 1530 pain 3/10
              </AppText>
              <View style={{ height: 1, backgroundColor: c.border, marginVertical: spacing.md }} />
              <AppText variant="caption" tone="muted" style={{ lineHeight: 20 }}>
                You get
              </AppText>
              <AppText variant="caption" style={{ lineHeight: 20, marginTop: 4 }}>
                PAIN REPORTED: The patient reports 8/10 pain right hip.{'\n'}
                WHAT YOU DID: Administered ordered oxycodone 5 mg by mouth.{'\n'}
                REASSESSMENT: Rechecked at 1530, pain 3/10.
              </AppText>
            </Card>
          </StepBody>
        ) : null}

        {step === 1 ? (
          <StepBody
            icon="shield-checkmark-outline"
            title="It stays on your phone"
            body="Every note is encrypted on this device and never sent anywhere. There is no account, no cloud, no server that could be breached. The app locks itself when you put it down."
          >
            {deviceProtected === false ? (
              <View style={{ marginBottom: spacing.lg }}>
                <Callout tone="warning" icon="alert-circle-outline">
                  This device has no passcode or Face ID set up. Add one in iOS Settings before you
                  put patient information here — it is what protects the encryption key.
                </Callout>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: acknowledged }}
              onPress={() => setAcknowledged((v) => !v)}
            >
              <Card style={{ borderColor: acknowledged ? c.primary : c.border, borderWidth: acknowledged ? 2 : 1 }}>
                <Row align="flex-start" gap={spacing.md}>
                  <Ionicons
                    name={acknowledged ? 'checkbox' : 'square-outline'}
                    size={24}
                    color={acknowledged ? c.primary : c.textFaint}
                  />
                  <AppText variant="caption" style={{ flex: 1, lineHeight: 20 }}>
                    I understand NurseNotes is a drafting tool, not a medical record. The entry in my
                    facility's chart is the legal record, and I will follow my employer's policy on
                    what may be kept on a personal device.
                  </AppText>
                </Row>
              </Card>
            </Pressable>
          </StepBody>
        ) : null}

        {step === 2 ? (
          <StepBody
            icon="person-outline"
            title="How do you sign?"
            body="This goes at the bottom of every note you write. You can change it any time in Settings."
          >
            <Field
              label="Your signature"
              placeholder="J. Rivera, RN"
              value={author}
              onChangeText={setAuthor}
              autoCapitalize="words"
              maxLength={40}
            />
            <AppText variant="caption" tone="faint" style={{ lineHeight: 19 }}>
              Optional — skip it if you would rather add your name when you paste into the chart.
            </AppText>
          </StepBody>
        ) : null}

        {step === 3 ? (
          <StepBody
            icon="sparkles-outline"
            title={`Your first ${TRIAL_DAYS} days are free`}
            body="Everything is unlocked while you try it. After that the free version keeps working with two patients and two note formats — Pro lifts the limits."
          >
            <Card>
              <Row align="flex-start" gap={spacing.md} style={{ marginBottom: spacing.md }}>
                <Ionicons name="bulb-outline" size={20} color={c.primary} />
                <AppText variant="caption" style={{ flex: 1, lineHeight: 20 }}>
                  Add your patients with initials and a room number, then tap Write a note and start
                  talking. Nothing else to set up.
                </AppText>
              </Row>
              <Row align="flex-start" gap={spacing.md}>
                <Ionicons name="mic-outline" size={20} color={c.primary} />
                <AppText variant="caption" style={{ flex: 1, lineHeight: 20 }}>
                  Use the microphone on your keyboard to dictate. It is faster than typing with
                  gloves on.
                </AppText>
              </Row>
            </Card>
          </StepBody>
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function StepBody({
  icon,
  title,
  body,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: radius.xl,
          backgroundColor: c.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: spacing.xl,
        }}
      >
        <Ionicons name={icon} size={30} color={c.primary} />
      </View>
      <AppText variant="display" style={{ marginBottom: spacing.md }}>
        {title}
      </AppText>
      <AppText tone="muted" style={{ lineHeight: 26, marginBottom: spacing.xl }}>
        {body}
      </AppText>
      {children}
    </View>
  );
}
