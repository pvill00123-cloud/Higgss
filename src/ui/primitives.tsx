import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextProps,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing, type as typeScale, useColors } from '@/theme';

type Variant = keyof typeof typeScale;
type Tone = 'default' | 'muted' | 'faint' | 'primary' | 'danger' | 'success' | 'warning' | 'onPrimary';

export function AppText({
  variant = 'body',
  tone = 'default',
  style,
  ...rest
}: TextProps & { variant?: Variant; tone?: Tone }) {
  const c = useColors();
  const toneColor: Record<Tone, string> = {
    default: c.text,
    muted: c.textMuted,
    faint: c.textFaint,
    primary: c.primary,
    danger: c.danger,
    success: c.success,
    warning: c.warning,
    onPrimary: c.primaryText,
  };
  return <Text {...rest} style={[typeScale[variant], { color: toneColor[tone] }, style]} />;
}

export function Screen({
  children,
  scroll = true,
  padded = true,
  contentStyle,
  keyboardShouldPersistTaps = 'handled',
  footer,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  contentStyle?: ViewStyle;
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
  footer?: React.ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const padding = padded ? spacing.lg : 0;

  const body = scroll ? (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        { padding, paddingBottom: padding + insets.bottom + (footer ? 8 : 88) },
        contentStyle,
      ]}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      keyboardDismissMode="interactive"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, padding }, contentStyle]}>{children}</View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {body}
      {footer ? (
        <View
          style={{
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.md,
            paddingBottom: insets.bottom + spacing.md,
            backgroundColor: c.surface,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: c.border,
          }}
        >
          {footer}
        </View>
      ) : null}
    </View>
  );
}

export function Card({
  children,
  style,
  padded = true,
  ...rest
}: ViewProps & { padded?: boolean }) {
  const c = useColors();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: c.surface,
          borderRadius: radius.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.border,
          padding: padded ? spacing.lg : 0,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Row({ children, style, gap = spacing.md, align = 'center', ...rest }: ViewProps & { gap?: number; align?: ViewStyle['alignItems'] }) {
  return (
    <View {...rest} style={[{ flexDirection: 'row', alignItems: align, gap }, style]}>
      {children}
    </View>
  );
}

export function Spacer({ h = spacing.lg }: { h?: number }) {
  return <View style={{ height: h }} />;
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const c = useColors();
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: c.border,
        marginLeft: inset,
      }}
    />
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginBottom: spacing.sm }}>
      <AppText variant="label" tone="muted" style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
        {children}
      </AppText>
      {action}
    </Row>
  );
}

export type BadgeTone = 'neutral' | 'primary' | 'danger' | 'warning' | 'success';

export function Badge({ label, tone = 'neutral', icon }: { label: string; tone?: BadgeTone; icon?: keyof typeof Ionicons.glyphMap }) {
  const c = useColors();
  const map = {
    neutral: { bg: c.surfaceAlt, fg: c.textMuted },
    primary: { bg: c.primarySoft, fg: c.primary },
    danger: { bg: c.dangerSoft, fg: c.danger },
    warning: { bg: c.warningSoft, fg: c.warning },
    success: { bg: c.successSoft, fg: c.success },
  }[tone];

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: map.bg,
        paddingHorizontal: spacing.sm + 2,
        paddingVertical: 4,
        borderRadius: radius.pill,
      }}
    >
      {icon ? <Ionicons name={icon} size={13} color={map.fg} /> : null}
      <Text style={[typeScale.caption, { color: map.fg }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg }}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: c.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: spacing.lg,
        }}
      >
        <Ionicons name={icon} size={34} color={c.primary} />
      </View>
      <AppText variant="heading" style={{ textAlign: 'center', marginBottom: spacing.sm }}>
        {title}
      </AppText>
      <AppText tone="muted" style={{ textAlign: 'center', lineHeight: 24, maxWidth: 320 }}>
        {body}
      </AppText>
      {action ? <View style={{ marginTop: spacing.xl, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

export function Avatar({ initials, color, size = 44 }: { initials: string; color?: string | null; size?: number }) {
  const c = useColors();
  // The patient swatches are always pale, in either theme, so initials on one
  // need fixed dark ink — the themed text colour goes white in dark mode and
  // disappears. Without a swatch, fall back to the themed pair.
  const bg = color || c.primarySoft;
  const fg = color ? '#12211F' : c.primary;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontSize: size * 0.36, fontWeight: '700', color: fg }}>{initials}</Text>
    </View>
  );
}

export function Callout({
  tone = 'primary',
  icon = 'information-circle-outline',
  children,
}: {
  tone?: BadgeTone;
  icon?: keyof typeof Ionicons.glyphMap;
  children: React.ReactNode;
}) {
  const c = useColors();
  const map = {
    neutral: { bg: c.surfaceAlt, fg: c.textMuted },
    primary: { bg: c.primarySoft, fg: c.primary },
    danger: { bg: c.dangerSoft, fg: c.danger },
    warning: { bg: c.warningSoft, fg: c.warning },
    success: { bg: c.successSoft, fg: c.success },
  }[tone];

  return (
    <View
      style={{
        flexDirection: 'row',
        gap: spacing.md,
        backgroundColor: map.bg,
        padding: spacing.md,
        borderRadius: radius.md,
        alignItems: 'flex-start',
      }}
    >
      <Ionicons name={icon} size={20} color={map.fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        {typeof children === 'string' ? (
          <Text style={[typeScale.caption, { color: map.fg, lineHeight: 19, fontSize: 14 }]}>{children}</Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}
