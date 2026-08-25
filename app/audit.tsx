import { Ionicons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import { View } from 'react-native';
import { countAudit, listAudit } from '@/db';
import type { AuditEntry } from '@/db/types';
import { formatDateTime } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { spacing, useColors } from '@/theme';
import { AppText, Card, Divider, EmptyState, Row, Screen } from '@/ui/primitives';

const LABELS: Record<string, { text: string; icon: keyof typeof Ionicons.glyphMap }> = {
  view: { text: 'Opened', icon: 'eye-outline' },
  create: { text: 'Created', icon: 'add-circle-outline' },
  update: { text: 'Changed', icon: 'create-outline' },
  sign: { text: 'Signed', icon: 'checkmark-done-outline' },
  addendum: { text: 'Addendum added', icon: 'attach-outline' },
  delete: { text: 'Deleted', icon: 'trash-outline' },
  export: { text: 'Copied out', icon: 'copy-outline' },
  purge: { text: 'Aged out', icon: 'time-outline' },
  wipe: { text: 'Everything erased', icon: 'nuclear-outline' },
  unlock: { text: 'Unlocked', icon: 'lock-open-outline' },
};

export default function AuditLog() {
  const read = useCallback(() => ({ entries: listAudit(300), total: countAudit() }), []);
  const [data] = useRefreshOnFocus(read);
  const { settings } = useSettings();

  return (
    <Screen>
      <AppText tone="muted" style={{ lineHeight: 24, marginBottom: spacing.lg }}>
        A record of every time something here was opened, changed, or copied. It holds identifiers
        only — no patient information is stored in the log itself.
      </AppText>

      {data.entries.length === 0 ? (
        <Card>
          <EmptyState icon="list-outline" title="Nothing logged yet" body="Activity will appear here as you use the app." />
        </Card>
      ) : (
        <Card padded={false}>
          {data.entries.map((entry, i) => (
            <View key={entry.id}>
              {i > 0 ? <Divider inset={spacing.lg} /> : null}
              <Entry entry={entry} use24h={settings.use24h} />
            </View>
          ))}
        </Card>
      )}

      <AppText variant="caption" tone="faint" style={{ textAlign: 'center', marginTop: spacing.lg, lineHeight: 18 }}>
        Showing the most recent {Math.min(300, data.total)} of {data.total}. Entries older than six
        months are cleared automatically.
      </AppText>
    </Screen>
  );
}

function Entry({ entry, use24h }: { entry: AuditEntry; use24h: boolean }) {
  const c = useColors();
  const label = LABELS[entry.action] ?? { text: entry.action, icon: 'ellipse-outline' as const };
  return (
    <Row style={{ padding: spacing.lg }} gap={spacing.md} align="flex-start">
      <Ionicons name={label.icon} size={18} color={c.textMuted} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>
        <AppText variant="label">
          {label.text} · {entry.entity}
        </AppText>
        <AppText variant="caption" tone="faint" style={{ marginTop: 2 }}>
          {formatDateTime(entry.at, use24h)}
          {entry.detail ? ` · ${entry.detail}` : ''}
        </AppText>
      </View>
    </Row>
  );
}
