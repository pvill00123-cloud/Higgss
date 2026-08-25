import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { radius, spacing, TAP, type as typeScale, useColors } from '@/theme';
import { useHaptics } from './haptics';

type Kind = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'lg' | 'md' | 'sm';

export function Button({
  label,
  onPress,
  kind = 'primary',
  size = 'lg',
  icon,
  iconRight,
  disabled,
  loading,
  style,
  fullWidth = true,
  accessibilityHint,
}: {
  label: string;
  onPress?: () => void;
  kind?: Kind;
  size?: Size;
  icon?: keyof typeof Ionicons.glyphMap;
  iconRight?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  fullWidth?: boolean;
  accessibilityHint?: string;
}) {
  const c = useColors();
  const h = useHaptics();

  const height = size === 'lg' ? TAP + 4 : size === 'md' ? TAP : 40;
  const palette: Record<Kind, { bg: string; fg: string; border: string }> = {
    primary: { bg: c.primary, fg: c.primaryText, border: 'transparent' },
    secondary: { bg: c.surface, fg: c.text, border: c.border },
    ghost: { bg: 'transparent', fg: c.primary, border: 'transparent' },
    danger: { bg: c.dangerSoft, fg: c.danger, border: 'transparent' },
  };
  const p = palette[kind];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      onPress={() => {
        h.press();
        onPress?.();
      }}
      style={({ pressed }) => [
        {
          height,
          minWidth: fullWidth ? undefined : 96,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.lg,
          borderRadius: radius.md,
          backgroundColor: p.bg,
          borderWidth: p.border === 'transparent' ? 0 : StyleSheet.hairlineWidth,
          borderColor: p.border,
          opacity: isDisabled ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 17 : 20} color={p.fg} /> : null}
          <Text
            numberOfLines={1}
            style={[
              size === 'sm' ? typeScale.label : typeScale.bodyStrong,
              { color: p.fg },
            ]}
          >
            {label}
          </Text>
          {iconRight ? <Ionicons name={iconRight} size={size === 'sm' ? 17 : 20} color={p.fg} /> : null}
        </>
      )}
    </Pressable>
  );
}

/** Big square action used on the patient screen — easy to hit without looking. */
export function ActionTile({
  label,
  icon,
  onPress,
  tone = 'default',
  locked,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  tone?: 'default' | 'primary';
  locked?: boolean;
}) {
  const c = useColors();
  const h = useHaptics();
  const bg = tone === 'primary' ? c.primary : c.surface;
  const fg = tone === 'primary' ? c.primaryText : c.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={locked ? `${label}. Pro feature` : label}
      onPress={() => {
        h.tap();
        onPress();
      }}
      style={({ pressed }) => ({
        flex: 1,
        minWidth: 104,
        height: 92,
        borderRadius: radius.lg,
        backgroundColor: bg,
        borderWidth: tone === 'primary' ? 0 : StyleSheet.hairlineWidth,
        borderColor: c.border,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        padding: spacing.sm,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View>
        <Ionicons name={icon} size={26} color={tone === 'primary' ? fg : c.primary} />
        {locked ? (
          <View
            style={{
              position: 'absolute',
              right: -10,
              top: -4,
              backgroundColor: c.warningSoft,
              borderRadius: radius.pill,
              padding: 2,
            }}
          >
            <Ionicons name="lock-closed" size={11} color={c.warning} />
          </View>
        ) : null}
      </View>
      <Text numberOfLines={2} style={[typeScale.caption, { color: fg, textAlign: 'center' }]}>
        {label}
      </Text>
    </Pressable>
  );
}
