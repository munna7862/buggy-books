import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { API_ROUTES, MOBILE_TEST_IDS } from '@buggybooks/contracts';
import type { Book } from '@buggybooks/types';
import { apiRequest } from '../api/client';
import { useCart } from '../cart/CartContext';
import { useChaos } from '../chaos/ChaosContext';
import { colors } from '../theme';
import { useWishlist } from '../wishlist/WishlistContext';

const ids = MOBILE_TEST_IDS.bookDetail;

export function BookDetailScreen({ bookId, onBack }: { bookId: string; onBack: () => void }) {
  const { addToCart } = useCart();
  const { isInWishlist, addToWishlist } = useWishlist();
  const { config, tid } = useChaos();
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useState(false);
  const [addSuccessCount, setAddSuccessCount] = useState(0);
  const [addError, setAddError] = useState<string | null>(null);
  const [savingWishlist, setSavingWishlist] = useState(false);
  const [wishlistMessage, setWishlistMessage] = useState<{ text: string; seq: number } | null>(null);
  const [wishlistError, setWishlistError] = useState<string | null>(null);
  const delayTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (delayTimer.current) {
        clearTimeout(delayTimer.current);
        delayTimer.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<Book>(API_ROUTES.bookById, { params: { id: bookId } })
      .then((data) => {
        if (active) setBook(data);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load this book');
      });
    return () => {
      active = false;
    };
  }, [bookId, attempt]);

  function retry() {
    setError(null);
    setBook(null);
    setAttempt((current) => current + 1);
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack]);

  async function handleAddToCart() {
    if (!book || adding || (book.stock !== undefined && book.stock <= 0)) return;
    setAdding(true);
    setAddError(null);
    try {
      if (config.mobileAddToCartDelayMs > 0) {
        await new Promise<void>((resolve) => {
          delayTimer.current = setTimeout(() => {
            delayTimer.current = null;
            resolve();
          }, config.mobileAddToCartDelayMs);
        });
        if (!mounted.current) return;
      }
      await addToCart(book.id);
      if (mounted.current) setAddSuccessCount((c) => c + 1);
    } catch (err) {
      if (mounted.current) setAddError(err instanceof Error ? err.message : 'Could not add to cart');
    } finally {
      if (mounted.current) setAdding(false);
    }
  }

  async function handleSaveToWishlist() {
    if (!book || savingWishlist) return;
    setSavingWishlist(true);
    setWishlistError(null);
    setWishlistMessage(null);
    try {
      const result = await addToWishlist(book.id);
      if (mounted.current) {
        setWishlistMessage((prev) => ({
          text: result.added ? 'Saved to Wishlist!' : 'Already in Wishlist',
          seq: (prev?.seq ?? 0) + 1,
        }));
      }
    } catch (err) {
      if (mounted.current) {
        setWishlistMessage(null);
        setWishlistError(err instanceof Error ? err.message : 'Could not save to wishlist');
      }
    } finally {
      if (mounted.current) setSavingWishlist(false);
    }
  }

  useEffect(() => {
    if (addSuccessCount === 0) return;
    const timer = setTimeout(() => setAddSuccessCount(0), 2500);
    return () => clearTimeout(timer);
  }, [addSuccessCount]);

  useEffect(() => {
    if (!wishlistMessage) return;
    const timer = setTimeout(() => setWishlistMessage(null), 2500);
    return () => clearTimeout(timer);
  }, [wishlistMessage]);

  const isOutOfStock = book?.stock !== undefined && book.stock <= 0;
  const addSuccess = addSuccessCount > 0;
  const savedInWishlist = book ? isInWishlist(book.id) : false;

  return (
    <View style={styles.container} testID={ids.screen}>
      <Pressable
        testID={ids.back}
        accessibilityRole="button"
        accessibilityLabel="Back to catalog"
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
      >
        <Text style={styles.buttonText}>‹ Catalog</Text>
      </Pressable>

      {error ? (
        <View>
          <Text testID={ids.error} style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {error}
          </Text>
          <Pressable
            testID={ids.retry}
            accessibilityRole="button"
            accessibilityLabel="Try again"
            onPress={retry}
            style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
          >
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </View>
      ) : book ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {book.image ? (
            <Image
              source={{ uri: book.image }}
              style={[styles.image, config.mobileLandscapeShift && styles.imageShifted]}
              resizeMode="cover"
              accessible={false}
            />
          ) : null}
          <Text testID={ids.title} style={styles.title} accessibilityRole="header">
            {book.title}
          </Text>
          <Text testID={ids.author} style={styles.muted}>
            {book.author}
          </Text>
          <Text testID={ids.price} style={styles.price}>
            ${book.price.toFixed(2)}
          </Text>
          {book.stock !== undefined ? (
            <Text testID={ids.stock} style={isOutOfStock ? styles.outOfStock : styles.muted}>
              {isOutOfStock ? 'Out of stock' : `${book.stock} in stock`}
            </Text>
          ) : null}

          <View style={styles.actionSection}>
            <Pressable
              testID={tid(ids.addToCart)}
              accessibilityRole="button"
              accessibilityLabel={isOutOfStock ? 'Out of stock' : 'Add to cart'}
              disabled={isOutOfStock || adding}
              onPress={handleAddToCart}
              style={({ pressed }) => [
                styles.primaryButton,
                (isOutOfStock || adding) && styles.disabledButton,
                pressed && !isOutOfStock && styles.pressed,
              ]}
            >
              {adding ? (
                <ActivityIndicator color={colors.background} size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>{isOutOfStock ? 'Out of Stock' : 'Add to Cart'}</Text>
              )}
            </Pressable>

            {addSuccess ? (
              <View testID={ids.addedFeedback} style={styles.feedbackBadge} accessibilityLiveRegion="polite">
                <Text style={styles.feedbackText}>✓ Added to Cart!</Text>
              </View>
            ) : null}

            {addError ? (
              <Text testID={ids.addError} style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
                {addError}
              </Text>
            ) : null}

            <Pressable
              testID={tid(ids.saveWishlist)}
              accessibilityRole="button"
              accessibilityLabel="Save to wishlist"
              accessibilityHint={savedInWishlist ? 'Already saved in wishlist' : undefined}
              disabled={savingWishlist}
              onPress={handleSaveToWishlist}
              style={({ pressed }) => [
                styles.wishlistButton,
                savingWishlist && styles.disabledButton,
                pressed && styles.pressed,
              ]}
            >
              {savingWishlist ? (
                <ActivityIndicator color={colors.text} size="small" />
              ) : (
                <Text style={styles.buttonText}>{savedInWishlist ? 'Saved in Wishlist' : 'Save to Wishlist'}</Text>
              )}
            </Pressable>

            {wishlistMessage ? (
              <View testID={ids.wishlistFeedback} style={styles.feedbackBadge} accessibilityLiveRegion="polite">
                <Text style={styles.feedbackText}>{wishlistMessage.text}</Text>
              </View>
            ) : null}

            {wishlistError ? (
              <Text testID={ids.wishlistError} style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
                {wishlistError}
              </Text>
            ) : null}
          </View>

          {book.description ? (
            <Text testID={ids.description} style={styles.description}>
              {book.description}
            </Text>
          ) : null}
        </ScrollView>
      ) : (
        <ActivityIndicator color={colors.primary} size="large" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: colors.background },
  scrollContent: { paddingBottom: 32 },
  backButton: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center', marginBottom: 8 },
  image: { width: '100%', height: 220, borderRadius: 8, backgroundColor: colors.surface, marginBottom: 16 },
  imageShifted: { height: 340 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 4 },
  muted: { fontSize: 15, color: colors.muted },
  outOfStock: { fontSize: 15, color: colors.danger, fontWeight: '600' },
  price: { fontSize: 20, fontWeight: '700', color: colors.text, marginVertical: 12 },
  description: { fontSize: 16, lineHeight: 24, color: colors.text, marginTop: 16 },
  error: { color: colors.danger, fontSize: 14, marginTop: 8 },
  actionSection: { marginVertical: 16 },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  primaryButtonText: { color: colors.background, fontSize: 16, fontWeight: '700' },
  wishlistButton: {
    marginTop: 10,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    backgroundColor: colors.surface,
  },
  disabledButton: { opacity: 0.5 },
  outlineButton: { borderColor: colors.border, borderWidth: 1, borderRadius: 8, paddingVertical: 12, alignItems: 'center', minHeight: 48 },
  pressed: { opacity: 0.6 },
  buttonText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  feedbackBadge: {
    marginTop: 8,
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  feedbackText: { color: '#22c55e', fontSize: 14, fontWeight: '600' },
});
