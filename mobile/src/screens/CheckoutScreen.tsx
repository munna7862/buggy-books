import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_ROUTES, MOBILE_TEST_IDS } from '@buggybooks/contracts';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { useChaos } from '../chaos/ChaosContext';
import { colors } from '../theme';

const ids = MOBILE_TEST_IDS.checkout;

interface CheckoutResponse {
  success: boolean;
  orderId: string;
  message?: string;
}

export function CheckoutScreen({ onBack, onOrderCompleted }: { onBack: () => void; onOrderCompleted: () => void }) {
  const { authedRequest } = useAuth();
  const { itemCount, total, refreshCart } = useCart();
  const { config, tid } = useChaos();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [creditCard, setCreditCard] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRetryable, setIsRetryable] = useState(false);
  const [completedOrderId, setCompletedOrderId] = useState<string | null>(null);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (submitting) return true;
      if (completedOrderId) {
        onOrderCompleted();
        return true;
      }
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [submitting, completedOrderId, onBack, onOrderCompleted]);

  const sanitizedCard = creditCard.replace(/\s+/g, '');
  const cardDigits = creditCard.replace(/\D/g, '');
  const isValid =
    itemCount > 0 && firstName.trim().length > 0 && lastName.trim().length > 0 && cardDigits.length >= 16;

  async function handleCheckout() {
    if (!isValid || submitting) return;
    setSubmitting(true);
    setErrorMessage(null);
    setIsRetryable(false);

    try {
      const response = await authedRequest<CheckoutResponse>(API_ROUTES.checkout, {
        body: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          creditCard: sanitizedCard,
        },
      });

      if (response?.orderId) {
        setCompletedOrderId(response.orderId);
        void refreshCart();
      } else {
        throw new Error('Order was placed but no order ID was received');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Checkout failed';
      setErrorMessage(msg);
      // Backend chaos simulates 500 stochastic Payment Gateway Timeout; status 0 indicates network/timeout.
      const status = err instanceof ApiError ? err.status : 0;
      if (status === 500 || status === 0 || msg.includes('Payment Gateway Timeout') || msg.includes('Timeout')) {
        setIsRetryable(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (completedOrderId) {
    return (
      <View style={styles.container} testID={ids.screen}>
        <View style={styles.confirmationCard} testID={ids.confirmation}>
          <Text style={styles.successIcon}>✓</Text>
          <Text style={styles.confirmHeader}>Order Confirmed!</Text>
          <Text style={styles.confirmSub}>Thank you for your purchase.</Text>
          <View style={styles.orderIdBadge}>
            <Text style={styles.orderIdLabel}>Order ID:</Text>
            <Text testID={ids.orderId} style={styles.orderIdValue}>
              {completedOrderId}
            </Text>
          </View>
          <Pressable
            testID={ids.continueShopping}
            accessibilityRole="button"
            accessibilityLabel="Continue shopping"
            onPress={onOrderCompleted}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>Continue Shopping</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container} testID={ids.screen}>
      <Pressable
        testID={ids.back}
        accessibilityRole="button"
        accessibilityLabel="Back to cart"
        disabled={submitting}
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, submitting && styles.disabledButton, pressed && styles.pressed]}
      >
        <Text style={styles.buttonText}>‹ Cart</Text>
      </Pressable>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <Text style={styles.header} accessibilityRole="header">
          Checkout
        </Text>

        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Order Total:</Text>
          <Text testID={ids.summaryTotal} style={styles.summaryTotal}>
            ${total.toFixed(2)}
          </Text>
        </View>

        {isRetryable ? (
          <View testID={ids.retryBanner} style={styles.retryBanner} accessibilityRole="alert" accessibilityLiveRegion="assertive">
            <Text style={styles.retryTitle}>⚠️ Payment Error</Text>
            <Text style={styles.retryText}>{errorMessage ?? 'Payment Gateway Timeout. Your cart is preserved.'}</Text>
            <Pressable
              testID={ids.retryButton}
              accessibilityRole="button"
              accessibilityLabel="Retry payment"
              disabled={submitting}
              onPress={() => void handleCheckout()}
              style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            >
              <Text style={styles.retryButtonText}>{submitting ? 'Retrying...' : 'Try Again'}</Text>
            </Pressable>
          </View>
        ) : errorMessage ? (
          <Text testID={ids.error} style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {errorMessage}
          </Text>
        ) : null}

        {config.mobileKeyboardOcclusion ? <View style={styles.occlusionSpacer} /> : null}

        <View style={styles.formGroup}>
          <Text style={styles.label}>First Name</Text>
          <TextInput
            testID={tid(ids.firstName)}
            accessibilityLabel="First Name"
            style={styles.input}
            value={firstName}
            onChangeText={setFirstName}
            placeholder="Jane"
            placeholderTextColor={colors.muted}
            autoCapitalize="words"
            editable={!submitting}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Last Name</Text>
          <TextInput
            testID={tid(ids.lastName)}
            accessibilityLabel="Last Name"
            style={styles.input}
            value={lastName}
            onChangeText={setLastName}
            placeholder="Doe"
            placeholderTextColor={colors.muted}
            autoCapitalize="words"
            editable={!submitting}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Credit Card Number</Text>
          <TextInput
            testID={tid(ids.creditCard)}
            accessibilityLabel="Credit Card Number"
            style={styles.input}
            value={creditCard}
            onChangeText={setCreditCard}
            placeholder="4111 2222 3333 4444"
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
            maxLength={19}
            editable={!submitting}
          />
        </View>

        <Pressable
          testID={tid(ids.submit)}
          accessibilityRole="button"
          accessibilityLabel="Place order"
          disabled={!isValid || submitting}
          onPress={() => void handleCheckout()}
          style={({ pressed }) => [
            styles.primaryButton,
            (!isValid || submitting) && styles.disabledButton,
            pressed && isValid && !submitting && styles.pressed,
          ]}
        >
          {submitting ? (
            <ActivityIndicator color={colors.background} size="small" />
          ) : (
            <Text style={styles.primaryButtonText}>Place Order (${total.toFixed(2)})</Text>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: colors.background },
  scrollContent: { paddingBottom: 32 },
  occlusionSpacer: { height: 320 },
  backButton: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center', marginBottom: 8 },
  buttonText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  header: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 16 },
  summaryBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: 16,
    borderRadius: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryLabel: { fontSize: 16, color: colors.muted, fontWeight: '600' },
  summaryTotal: { fontSize: 20, color: colors.text, fontWeight: '800' },
  retryBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: colors.danger,
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  retryTitle: { color: colors.danger, fontWeight: '800', fontSize: 16, marginBottom: 4 },
  retryText: { color: colors.text, fontSize: 14, marginBottom: 12 },
  retryButton: {
    backgroundColor: colors.danger,
    borderRadius: 6,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  retryButtonText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  error: { color: colors.danger, fontSize: 14, marginBottom: 16 },
  formGroup: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: colors.muted, marginBottom: 6 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
    minHeight: 48,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: 8,
  },
  primaryButtonText: { color: colors.background, fontSize: 16, fontWeight: '700' },
  disabledButton: { opacity: 0.5 },
  confirmationCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  successIcon: { fontSize: 56, color: '#22c55e', marginBottom: 16 },
  confirmHeader: { fontSize: 26, fontWeight: '800', color: colors.text, marginBottom: 8 },
  confirmSub: { fontSize: 16, color: colors.muted, marginBottom: 24 },
  orderIdBadge: {
    backgroundColor: colors.surface,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    marginBottom: 32,
    width: '100%',
  },
  orderIdLabel: { fontSize: 14, color: colors.muted, marginBottom: 4 },
  orderIdValue: { fontSize: 18, fontWeight: '800', color: colors.primary },
  pressed: { opacity: 0.6 },
});
