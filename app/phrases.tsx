import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { addCustomPhrase, deleteCustomPhrase, listCustomPhrases } from '@/db';
import { PHRASE_DECKS } from '@/lib/phrases';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { useSubscription } from '@/subscription';
import { spacing, useColors } from '@/theme';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Field } from '@/ui/Field';
import { useHaptics } from '@/ui/haptics';
import { AppText, Card, Divider, EmptyState, Row, Screen, SectionTitle } from '@/ui/primitives';

const CATEGORIES = Object.keys(PHRASE_DECKS);

export default function Phrases() {
  const c = useColors();
  const h = useHaptics();
  const router = useRouter();
  const { isPro } = useSubscription();
  const read = useCallback(() => listCustomPhrases(), []);
  const [phrases, refresh] = useRefreshOnFocus(read);
  const [text, setText] = useState('');
  const [category, setCategory] = useState('general');

  const add = () => {
    if (!isPro) {
      router.push({ pathname: '/paywall', params: { gate: 'phrases' } });
      return;
    }
    if (!text.trim()) return;
    addCustomPhrase(category, text.trim());
    setText('');
    h.success();
    refresh();
  };

  const remove = (id: string, phrase: string) => {
    Alert.alert('Remove this phrase?', phrase, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          deleteCustomPhrase(id);
          refresh();
        },
      },
    ]);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <AppText tone="muted" style={{ lineHeight: 24, marginBottom: spacing.xl }}>
          Save the lines you write every shift. They show up first in the quick-phrase tray under
          any note field.
        </AppText>

        <Field
          label="New phrase"
          placeholder="Repositioned with pillows, call light within reach."
          value={text}
          onChangeText={setText}
          multiline
          lines={2}
        />

        <SectionTitle>Where it appears</SectionTitle>
        <Row style={{ flexWrap: 'wrap', marginBottom: spacing.lg }} gap={spacing.sm}>
          {CATEGORIES.map((key) => (
            <Chip
              key={key}
              compact
              label={PHRASE_DECKS[key].label}
              selected={category === key}
              onPress={() => setCategory(key)}
            />
          ))}
        </Row>

        <Button
          label={isPro ? 'Save phrase' : 'Saving phrases is a Pro feature'}
          icon={isPro ? 'add' : 'lock-closed'}
          onPress={add}
          disabled={isPro && !text.trim()}
        />

        <View style={{ height: spacing.xl }} />

        <SectionTitle>
          {phrases.length} saved phrase{phrases.length === 1 ? '' : 's'}
        </SectionTitle>

        {phrases.length === 0 ? (
          <Card>
            <EmptyState
              icon="chatbox-ellipses-outline"
              title="Nothing saved yet"
              body="Next time you type the same sentence for the third time, save it here instead."
            />
          </Card>
        ) : (
          <Card padded={false}>
            {phrases.map((p, i) => (
              <View key={p.id}>
                {i > 0 ? <Divider inset={spacing.lg} /> : null}
                <Row style={{ padding: spacing.lg }} gap={spacing.md} align="flex-start">
                  <View style={{ flex: 1 }}>
                    <AppText style={{ lineHeight: 22 }}>{p.text}</AppText>
                    <AppText variant="caption" tone="faint" style={{ marginTop: 4 }}>
                      {PHRASE_DECKS[p.category]?.label ?? p.category}
                    </AppText>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove phrase"
                    onPress={() => remove(p.id, p.text)}
                    hitSlop={12}
                  >
                    <Ionicons name="close-circle" size={22} color={c.textFaint} />
                  </Pressable>
                </Row>
              </View>
            ))}
          </Card>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
