import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { radius, spacing, type as typeScale, useColors } from '@/theme';
import { useHaptics } from './haptics';

export function Chip({
  label,
  onPress,
  selected,
  icon,
  tone = 'neutral',
  compact,
}: {
  label: string;
  onPress?: () => void;
  selected?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: 'neutral' | 'primary';
  compact?: boolean;
}) {
  const c = useColors();
  const h = useHaptics();
  const bg = selected ? c.primary : tone === 'primary' ? c.primarySoft : c.surface;
  const fg = selected ? c.primaryText : tone === 'primary' ? c.primary : c.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      onPress={() => {
        h.tap();
        onPress?.();
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: compact ? 34 : 40,
        paddingHorizontal: compact ? spacing.md : spacing.lg - 2,
        paddingVertical: compact ? 6 : 8,
        borderRadius: radius.pill,
        backgroundColor: bg,
        borderWidth: selected ? 0 : StyleSheet.hairlineWidth,
        borderColor: c.border,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {icon ? <Ionicons name={icon} size={15} color={fg} /> : null}
      <Text style={[compact ? typeScale.caption : typeScale.label, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}
