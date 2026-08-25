import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  UIManager,
  View,
} from 'react-native';
import { listCustomPhrases } from '@/db';
import { deckFor } from '@/lib/phrases';
import { radius, spacing, TAP, type as typeScale, useColors } from '@/theme';
import { Chip } from './Chip';
import { AppText, Row } from './primitives';
import { useHaptics } from './haptics';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export function Field({
  label,
  value,
  onChangeText,
  hint,
  placeholder,
  multiline,
  lines = 1,
  phrases,
  required,
  keyboardType,
  autoCapitalize = 'sentences',
  maxLength,
  onInsertTime,
  right,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  hint?: string;
  placeholder?: string;
  multiline?: boolean;
  lines?: number;
  phrases?: string[];
  required?: boolean;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'number-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
  onInsertTime?: () => string;
  right?: React.ReactNode;
}) {
  const c = useColors();
  const h = useHaptics();
  const [focused, setFocused] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [deckIndex, setDeckIndex] = useState(0);

  const decks = useMemo(() => {
    const base = deckFor(phrases);
    if (!phrases) return base;
    // Saved phrases come first — they are the ones this nurse actually reuses.
    const mine = listCustomPhrases().map((p) => p.text);
    return mine.length ? [{ key: 'mine', label: 'Mine', items: mine }, ...base] : base;
  }, [phrases, trayOpen]);
  const hasPhrases = decks.length > 0;
  const deck = decks[Math.min(deckIndex, decks.length - 1)];

  const insert = (text: string) => {
    const base = value.trimEnd();
    const needsSpace = base.length > 0 && !base.endsWith('\n');
    onChangeText(`${base}${needsSpace ? ' ' : ''}${text}`);
    h.tap();
  };

  const toggleTray = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setTrayOpen((o) => !o);
  };

  return (
    <View style={{ marginBottom: spacing.xl }}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 2 }}>
        <Row gap={6}>
          <AppText variant="label">{label}</AppText>
          {required ? <AppText variant="caption" tone="danger">Needed</AppText> : null}
        </Row>
        {right}
      </Row>
      {hint ? (
        <AppText variant="caption" tone="muted" style={{ marginBottom: spacing.sm, lineHeight: 18 }}>
          {hint}
        </AppText>
      ) : (
        <View style={{ height: spacing.sm }} />
      )}

      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => {
          setFocused(true);
          if (hasPhrases && !value) {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setTrayOpen(true);
          }
        }}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={c.textFaint}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
        textAlignVertical={multiline ? 'top' : 'center'}
        accessibilityLabel={label}
        style={[
          typeScale.body,
          {
            color: c.text,
            backgroundColor: c.surface,
            borderRadius: radius.md,
            borderWidth: focused ? 2 : StyleSheet.hairlineWidth,
            borderColor: focused ? c.primary : c.border,
            paddingHorizontal: spacing.md,
            paddingVertical: multiline ? spacing.md : 0,
            minHeight: multiline ? Math.max(TAP, lines * 24 + 24) : TAP,
            lineHeight: 24,
          },
        ]}
      />

      {(hasPhrases || onInsertTime) && (
        <Row gap={spacing.sm} style={{ marginTop: spacing.sm }}>
          {hasPhrases ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={trayOpen ? 'Hide quick phrases' : 'Show quick phrases'}
              onPress={toggleTray}
              hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4 }}
            >
              <Ionicons
                name={trayOpen ? 'chevron-down' : 'add-circle-outline'}
                size={17}
                color={c.primary}
              />
              <AppText variant="caption" tone="primary">
                {trayOpen ? 'Hide phrases' : 'Quick phrases'}
              </AppText>
            </Pressable>
          ) : null}
          {onInsertTime ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Insert the current time"
              onPress={() => insert(onInsertTime())}
              hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4 }}
            >
              <Ionicons name="time-outline" size={17} color={c.primary} />
              <AppText variant="caption" tone="primary">
                Time now
              </AppText>
            </Pressable>
          ) : null}
        </Row>
      )}

      {trayOpen && hasPhrases ? (
        <View style={{ marginTop: spacing.sm }}>
          {decks.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.sm }}
            >
              {decks.map((d, i) => (
                <Chip
                  key={d.key}
                  label={d.label}
                  compact
                  selected={i === deckIndex}
                  onPress={() => setDeckIndex(i)}
                />
              ))}
            </ScrollView>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {deck?.items.map((item) => (
              <Chip key={item} label={item} compact tone="primary" onPress={() => insert(item)} />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}
