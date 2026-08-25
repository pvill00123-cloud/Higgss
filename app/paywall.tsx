import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';
import { useSubscription, type Plan, TRIAL_DAYS } from '@/subscription';
import { GATE_COPY, PRO_FEATURES, type Gate } from '@/subscription/gates';
import { radius, spacing, useColors } from '@/theme';
import { Button } from '@/ui/Button';
import { AppText, Badge, Callout, Card, Row, Screen } from '@/ui/primitives';

/** Replace both before you submit — the App Store review checks these load. */
const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
const PRIVACY_URL = 'https://example.com/nursenotes/privacy';

export default function Paywall() {
  const c = useColors();
  const router = useRouter();
  const { gate } = useLocalSearchParams<{ gate?: Gate }>();
  const { plans, purchase, restore, busy, error, storeAvailable, isSubscriber, inTrial, trialDaysLeft } =
    useSubscription();

  const [selected, setSelected] = useState<string | null>(plans[0]?.id ?? null);
  const plan = plans.find((p) => p.id === selected) ?? plans[0] ?? null;
  const copy = gate ? GATE_COPY[gate] : null;

  const buy = async () => {
    if (!plan) return;
    const ok = await purchase(plan);
    if (ok) router.back();
  };

  const doRestore = async () => {
    const ok = await restore();
    if (ok) router.back();
  };

  if (isSubscriber) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'NurseNotes Pro' }} />
        <View style={{ alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.md }}>
          <Ionicons name="checkmark-circle" size={56} color={c.success} />
          <AppText variant="title">You are on Pro</AppText>
          <AppText tone="muted" style={{ textAlign: 'center', lineHeight: 24 }}>
            Everything is unlocked. Manage or cancel any time in your Apple ID subscription settings.
          </AppText>
          <Button label="Done" onPress={() => router.back()} fullWidth={false} />
        </View>
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen
        footer={
          <View style={{ gap: spacing.sm }}>
            <Button
              label={plan ? `Continue — ${plan.price} ${plan.period}` : 'Plans unavailable'}
              onPress={buy}
              loading={busy}
              disabled={!plan || !storeAvailable}
            />
            <Pressable
              accessibilityRole="button"
              onPress={doRestore}
              style={{ alignItems: 'center', paddingVertical: spacing.sm }}
            >
              <AppText variant="caption" tone="primary">
                Restore a purchase
              </AppText>
            </Pressable>
          </View>
        }
      >
        <Row style={{ justifyContent: 'flex-end', marginBottom: spacing.md }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => router.back()}
            hitSlop={14}
          >
            <Ionicons name="close" size={26} color={c.textMuted} />
          </Pressable>
        </Row>

        <View style={{ alignItems: 'center', marginBottom: spacing.xl }}>
          <View
            style={{
              width: 68,
              height: 68,
              borderRadius: radius.xl,
              backgroundColor: c.primary,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: spacing.lg,
            }}
          >
            <Ionicons name="sparkles" size={32} color={c.primaryText} />
          </View>
          <AppText variant="display" style={{ textAlign: 'center' }}>
            {copy ? copy.title : 'NurseNotes Pro'}
          </AppText>
          <AppText tone="muted" style={{ textAlign: 'center', marginTop: spacing.sm, lineHeight: 24 }}>
            {copy
              ? copy.body
              : 'Everything the free version does, without the ceiling — for the whole assignment, every shift.'}
          </AppText>
          {inTrial ? (
            <View style={{ marginTop: spacing.md }}>
              <Badge
                label={`${trialDaysLeft} day${trialDaysLeft === 1 ? '' : 's'} left in your free trial`}
                tone="primary"
                icon="time-outline"
              />
            </View>
          ) : null}
        </View>

        <Card style={{ marginBottom: spacing.xl }}>
          {PRO_FEATURES.map((f) => (
            <Row key={f} style={{ marginBottom: spacing.md }} align="flex-start" gap={spacing.md}>
              <Ionicons name="checkmark-circle" size={20} color={c.primary} style={{ marginTop: 1 }} />
              <AppText style={{ flex: 1, lineHeight: 23 }}>{f}</AppText>
            </Row>
          ))}
        </Card>

        {storeAvailable && plans.length ? (
          <View style={{ gap: spacing.md, marginBottom: spacing.lg }}>
            {plans.map((p) => (
              <PlanCard key={p.id} plan={p} selected={p.id === plan?.id} onPress={() => setSelected(p.id)} />
            ))}
          </View>
        ) : (
          <Callout tone="warning" icon="cloud-offline-outline">
            {error ??
              'Plans are not loading right now. This is expected in Expo Go — build the app with EAS and set your RevenueCat key to see live pricing.'}
          </Callout>
        )}

        {busy ? (
          <View style={{ alignItems: 'center', marginVertical: spacing.md }}>
            <ActivityIndicator color={c.primary} />
          </View>
        ) : null}

        <AppText variant="caption" tone="faint" style={{ lineHeight: 19, marginTop: spacing.lg }}>
          New here? Your first {TRIAL_DAYS} days are free with everything unlocked. After that, the
          free version keeps working — Pro just lifts the limits.
        </AppText>

        <AppText variant="caption" tone="faint" style={{ lineHeight: 19, marginTop: spacing.md }}>
          Payment is charged to your Apple ID at confirmation. The subscription renews automatically
          for the same period and price unless it is cancelled at least 24 hours before the current
          period ends. Manage or cancel it in your Apple ID account settings.
        </AppText>

        <Row gap={spacing.lg} style={{ justifyContent: 'center', marginTop: spacing.lg }}>
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(TERMS_URL)}>
            <AppText variant="caption" tone="primary">Terms of use</AppText>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>
            <AppText variant="caption" tone="primary">Privacy policy</AppText>
          </Pressable>
        </Row>

        <AppText variant="caption" tone="faint" style={{ textAlign: 'center', marginTop: spacing.lg, lineHeight: 18 }}>
          Subscriptions are handled by the App Store. No patient information is ever part of a
          purchase — it never leaves your phone.
        </AppText>
      </Screen>
    </>
  );
}

function PlanCard({ plan, selected, onPress }: { plan: Plan; selected: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${plan.title}, ${plan.price} ${plan.period}`}
      onPress={onPress}
    >
      <Card
        style={{
          borderWidth: selected ? 2 : 1,
          borderColor: selected ? c.primary : c.border,
          backgroundColor: selected ? c.primarySoft : c.surface,
        }}
      >
        <Row>
          <View style={{ flex: 1 }}>
            <Row gap={spacing.sm}>
              <AppText variant="bodyStrong">{plan.title}</AppText>
              {plan.badge ? <Badge label={plan.badge} tone="primary" /> : null}
            </Row>
            {plan.subtitle ? (
              <AppText variant="caption" tone="muted" style={{ marginTop: 2 }}>
                {plan.subtitle}
              </AppText>
            ) : null}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <AppText variant="heading">{plan.price}</AppText>
            <AppText variant="caption" tone="muted">{plan.period}</AppText>
          </View>
          <Ionicons
            name={selected ? 'radio-button-on' : 'radio-button-off'}
            size={22}
            color={selected ? c.primary : c.textFaint}
          />
        </Row>
      </Card>
    </Pressable>
  );
}
