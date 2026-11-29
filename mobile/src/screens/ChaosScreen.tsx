import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { MOBILE_TEST_IDS } from '@buggybooks/contracts';
import { type MobileChaosState, useChaos } from '../chaos/ChaosContext';
import { colors } from '../theme';

const ids = MOBILE_TEST_IDS.chaos;

type ChaosDraft = Partial<MobileChaosState> & { delayText?: string };

export function ChaosScreen() {
  const { config, updateChaosConfig, resetChaos } = useChaos();
  const [draft, setDraft] = useState<ChaosDraft>({});
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const obfuscatedIds = draft.mobileObfuscatedIds ?? config.mobileObfuscatedIds;
  const keyboardOcclusion = draft.mobileKeyboardOcclusion ?? config.mobileKeyboardOcclusion;
  const addToCartDelayText = draft.delayText ?? String(config.mobileAddToCartDelayMs);
  const simulatedOffline = draft.mobileSimulatedOffline ?? config.mobileSimulatedOffline;
  const landscapeShift = draft.mobileLandscapeShift ?? config.mobileLandscapeShift;

  async function handleApply() {
    if (saving) return;
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);
    const parsedDelay = Math.max(0, Math.min(30000, Number.parseInt(addToCartDelayText || '0', 10) || 0));
    try {
      await updateChaosConfig({
        mobileObfuscatedIds: obfuscatedIds,
        mobileKeyboardOcclusion: keyboardOcclusion,
        mobileAddToCartDelayMs: parsedDelay,
        mobileSimulatedOffline: simulatedOffline,
        mobileLandscapeShift: landscapeShift,
      });
      setDraft({});
      setStatusMessage('Mobile chaos configuration updated.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to apply chaos configuration');
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    if (saving) return;
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await resetChaos();
      setDraft({});
      setStatusMessage('Chaos configuration reset to defaults.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to reset chaos configuration');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} testID={ids.screen}>
      <Text style={styles.header} accessibilityRole="header">
        QA Mobile Chaos Control
      </Text>
      <Text style={styles.subtitle}>Toggle opt-in mobile test anti-patterns backed by /api/test/config.</Text>

      {statusMessage ? (
        <Text testID={ids.status} style={styles.statusText} accessibilityLiveRegion="polite">
          {statusMessage}
        </Text>
      ) : null}

      {errorMessage ? (
        <Text testID={ids.error} style={styles.errorText} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {errorMessage}
        </Text>
      ) : null}

      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowLabel}>
            <Text style={styles.title}>Obfuscated Test IDs</Text>
            <Text style={styles.desc}>Replaces primary action testIDs with dynamic strings.</Text>
          </View>
          <Switch
            testID={ids.obfuscatedIdsToggle}
            value={obfuscatedIds}
            onValueChange={(value) => setDraft((prev) => ({ ...prev, mobileObfuscatedIds: value }))}
          />
        </View>

        <View style={styles.row}>
          <View style={styles.rowLabel}>
            <Text style={styles.title}>Keyboard Occlusion</Text>
            <Text style={styles.desc}>Pushes checkout fields down where the soft keyboard covers Submit.</Text>
          </View>
          <Switch
            testID={ids.keyboardOcclusionToggle}
            value={keyboardOcclusion}
            onValueChange={(value) => setDraft((prev) => ({ ...prev, mobileKeyboardOcclusion: value }))}
          />
        </View>

        <View style={styles.row}>
          <View style={styles.rowLabel}>
            <Text style={styles.title}>Simulated Offline</Text>
            <Text style={styles.desc}>Drops app API calls with network errors and shows offline banner.</Text>
          </View>
          <Switch
            testID={ids.simulatedOfflineToggle}
            value={simulatedOffline}
            onValueChange={(value) => setDraft((prev) => ({ ...prev, mobileSimulatedOffline: value }))}
          />
        </View>

        <View style={styles.row}>
          <View style={styles.rowLabel}>
            <Text style={styles.title}>Landscape Layout Shift</Text>
            <Text style={styles.desc}>Compresses catalog grid and shifts action controls off-screen.</Text>
          </View>
          <Switch
            testID={ids.landscapeShiftToggle}
            value={landscapeShift}
            onValueChange={(value) => setDraft((prev) => ({ ...prev, mobileLandscapeShift: value }))}
          />
        </View>

        <View style={styles.inputRow}>
          <Text style={styles.title}>Add to Cart Delay (ms)</Text>
          <TextInput
            testID={ids.addToCartDelayInput}
            style={styles.input}
            keyboardType="number-pad"
            value={addToCartDelayText}
            onChangeText={(text) => setDraft((prev) => ({ ...prev, delayText: text }))}
            placeholder="0"
            placeholderTextColor={colors.muted}
          />
        </View>
      </View>

      <Pressable
        testID={ids.apply}
        accessibilityRole="button"
        accessibilityLabel="Apply mobile chaos configuration"
        disabled={saving}
        onPress={() => void handleApply()}
        style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
      >
        <Text style={styles.primaryText}>{saving ? 'Saving...' : 'Apply Config'}</Text>
      </Pressable>

      <Pressable
        testID={ids.reset}
        accessibilityRole="button"
        accessibilityLabel="Reset chaos configuration to defaults"
        disabled={saving}
        onPress={() => void handleReset()}
        style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
      >
        <Text style={styles.outlineText}>Reset Factory Defaults</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 32 },
  header: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 4 },
  subtitle: { fontSize: 13, color: colors.muted, marginBottom: 16 },
  statusText: { color: '#22c55e', fontSize: 14, fontWeight: '600', marginBottom: 12 },
  errorText: { color: colors.danger, fontSize: 14, marginBottom: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLabel: { flex: 1, marginRight: 12 },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  desc: { fontSize: 12, color: colors.muted, marginTop: 2 },
  inputRow: { paddingVertical: 14 },
  input: {
    marginTop: 8,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: colors.text,
    fontSize: 15,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryText: { color: colors.background, fontSize: 16, fontWeight: '700' },
  outlineButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  outlineText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
