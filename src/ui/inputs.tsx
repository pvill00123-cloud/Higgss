import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';
import { radius, spacing, TAP, type as typeScale, useColors } from '@/theme';
import { AppText, Row } from './primitives';
import { useHaptics } from './haptics';

/**
 * Number entry that can be driven entirely with two big buttons — nobody wants
 * to fight a numeric keyboard while holding a BP cuff.
 */
export function Stepper({
  label,
  unit,
  value,
  onChange,
  min,
  max,
  step = 1,
  decimals = 0,
  flag = 'normal',
  placeholder = '—',
}: {
  label: string;
  unit: string;
  value: number | null;
  onChange: (v: number | null) => void;
  min: number;
  max: number;
  step?: number;
  decimals?: number;
  flag?: 'low' | 'normal' | 'high';
  placeholder?: string;
}) {
  const c = useColors();
  const h = useHaptics();

  const tone =
    flag === 'high'
      ? { fg: c.danger, bg: c.dangerSoft }
      : flag === 'low'
        ? { fg: c.accent, bg: c.surfaceAlt }
        : { fg: c.text, bg: c.surface };

  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const round = (n: number) => Number(n.toFixed(decimals));

  const bump = (dir: 1 | -1) => {
    h.tap();
    const base = value ?? (min + max) / 2;
    onChange(round(clamp(base + dir * step)));
  };

  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Row style={{ justifyContent: 'space-between', marginBottom: spacing.sm }}>
        <AppText variant="label">{label}</AppText>
        {flag !== 'normal' && value != null ? (
          <Row gap={4}>
            <Ionicons
              name={flag === 'high' ? 'arrow-up-circle' : 'arrow-down-circle'}
              size={15}
              color={tone.fg}
            />
            <AppText variant="caption" style={{ color: tone.fg }}>
              Outside typical range
            </AppText>
          </Row>
        ) : null}
      </Row>

      <Row gap={spacing.sm}>
        <StepButton icon="remove" onPress={() => bump(-1)} label={`Decrease ${label}`} />
        <View
          style={{
            flex: 1,
            height: TAP + 4,
            borderRadius: radius.md,
            backgroundColor: tone.bg,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: flag === 'normal' ? c.border : tone.fg,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <TextInput
            value={value == null ? '' : String(value)}
            onChangeText={(t) => {
              const cleaned = t.replace(/[^0-9.]/g, '');
              if (!cleaned) return onChange(null);
              const n = Number(cleaned);
              if (Number.isNaN(n)) return;
              onChange(n);
            }}
            onBlur={() => {
              if (value != null) onChange(round(clamp(value)));
            }}
            keyboardType="decimal-pad"
            placeholder={placeholder}
            placeholderTextColor={c.textFaint}
            accessibilityLabel={`${label} value`}
            style={[
              typeScale.title,
              { color: tone.fg, minWidth: 70, textAlign: 'center', paddingVertical: 0 },
            ]}
          />
          <AppText tone="muted">{unit}</AppText>
        </View>
        <StepButton icon="add" onPress={() => bump(1)} label={`Increase ${label}`} />
      </Row>
    </View>
  );
}

function StepButton({
  icon,
  onPress,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  label: string;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: TAP + 4,
        height: TAP + 4,
        borderRadius: radius.md,
        backgroundColor: c.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={24} color={c.text} />
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  const c = useColors();
  const h = useHaptics();
  return (
    <View style={{ marginBottom: spacing.lg }}>
      {label ? <AppText variant="label" style={{ marginBottom: spacing.sm }}>{label}</AppText> : null}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: c.surfaceAlt,
          borderRadius: radius.md,
          padding: 4,
          gap: 4,
        }}
      >
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={o.label}
              onPress={() => {
                h.tap();
                onChange(o.value);
              }}
              style={{
                flex: 1,
                height: TAP - 8,
                borderRadius: radius.sm,
                backgroundColor: active ? c.surface : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AppText variant={active ? 'bodyStrong' : 'body'} tone={active ? 'default' : 'muted'}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function SettingRow({
  title,
  subtitle,
  value,
  onValueChange,
  icon,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const c = useColors();
  return (
    <Row style={{ paddingVertical: spacing.md }} gap={spacing.md}>
      {icon ? <Ionicons name={icon} size={22} color={c.textMuted} /> : null}
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" tone="muted" style={{ marginTop: 2, lineHeight: 18 }}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={title}
        trackColor={{ true: c.primary, false: c.border }}
      />
    </Row>
  );
}

export function NavRow({
  title,
  subtitle,
  icon,
  onPress,
  danger,
  trailing,
}: {
  title: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  danger?: boolean;
  trailing?: React.ReactNode;
}) {
  const c = useColors();
  const h = useHaptics();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => {
        h.tap();
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Row style={{ paddingVertical: spacing.md, minHeight: TAP }} gap={spacing.md}>
        {icon ? <Ionicons name={icon} size={22} color={danger ? c.danger : c.textMuted} /> : null}
        <View style={{ flex: 1 }}>
          <AppText variant="bodyStrong" tone={danger ? 'danger' : 'default'}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="caption" tone="muted" style={{ marginTop: 2, lineHeight: 18 }}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {trailing ?? <Ionicons name="chevron-forward" size={19} color={c.textFaint} />}
      </Row>
    </Pressable>
  );
}

/** 0–10 pain scale as eleven tappable dots. Faster and clearer than a slider. */
export function PainScale({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  const c = useColors();
  const h = useHaptics();
  const colorFor = (n: number) =>
    n === 0 ? c.success : n <= 3 ? c.success : n <= 6 ? c.warning : c.danger;

  return (
    <View style={{ marginBottom: spacing.lg }}>
      <AppText variant="label" style={{ marginBottom: spacing.sm }}>
        Pain (0–10)
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {Array.from({ length: 11 }, (_, n) => {
          const active = value === n;
          return (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={`Pain ${n} out of 10`}
              accessibilityState={{ selected: active }}
              onPress={() => {
                h.tap();
                onChange(active ? null : n);
              }}
              style={{
                width: 44,
                height: 44,
                borderRadius: radius.md,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: active ? colorFor(n) : c.surface,
                borderWidth: active ? 0 : StyleSheet.hairlineWidth,
                borderColor: c.border,
              }}
            >
              <AppText variant="bodyStrong" style={{ color: active ? c.primaryText : c.text }}>
                {n}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
