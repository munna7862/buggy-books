import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  MOBILE_TEST_IDS,
  wishlistItemMoveDownTestId,
  wishlistItemMoveToCartTestId,
  wishlistItemMoveUpTestId,
  wishlistItemPriorityTestId,
  wishlistItemRemoveTestId,
  wishlistItemRowTestId,
} from '@buggybooks/contracts';
import type { WishlistItem } from '@buggybooks/types';
import { useChaos } from '../chaos/ChaosContext';
import { colors } from '../theme';
import { useWishlist } from '../wishlist/WishlistContext';

const ids = MOBILE_TEST_IDS.wishlist;

export function WishlistScreen() {
  const { items, itemCount, loading, error, reorderWishlist, moveToCart, removeFromWishlist, clearWishlist, refreshWishlist } =
    useWishlist();
  const { tid } = useChaos();
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const busyRef = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function runAction(action: () => Promise<void>, successMessage: string) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setStatusMessage(null);
    try {
      await action();
      if (mounted.current) setStatusMessage(successMessage);
    } catch {
      // Context captures and displays the error alert.
    } finally {
      busyRef.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function handleMove(index: number, delta: -1 | 1, title: string) {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const nextIds = items.map((entry) => entry.id);
    const [moved] = nextIds.splice(index, 1);
    if (!moved) return;
    nextIds.splice(target, 0, moved);
    const direction = delta === -1 ? 'up' : 'down';
    void runAction(() => reorderWishlist(nextIds), `Moved "${title}" ${direction}.`);
  }

  function renderItem({ item, index }: { item: WishlistItem; index: number }) {
    const isFirst = index === 0;
    const isLast = index === items.length - 1;
    return (
      <View testID={wishlistItemRowTestId(item.id)} style={styles.itemRow}>
        <View style={styles.itemTop}>
          <View style={styles.priorityBadge}>
            <Text testID={wishlistItemPriorityTestId(item.id)} style={styles.priorityText}>
              {`#${item.priority}`}
            </Text>
          </View>
          <View style={styles.itemDetails}>
            <Text style={styles.itemTitle}>{item.title}</Text>
            <Text style={styles.itemAuthor}>{item.author}</Text>
            <Text style={styles.itemPrice}>${item.price.toFixed(2)}</Text>
          </View>
        </View>

        <View style={styles.itemActions}>
          <Pressable
            testID={wishlistItemMoveUpTestId(item.id)}
            accessibilityRole="button"
            accessibilityLabel={`Move ${item.title} up`}
            disabled={isFirst || busy}
            onPress={() => handleMove(index, -1, item.title)}
            style={({ pressed }) => [styles.actionButton, (isFirst || busy) && styles.disabledButton, pressed && styles.pressed]}
          >
            <Text style={styles.actionButtonText}>Up</Text>
          </Pressable>

          <Pressable
            testID={wishlistItemMoveDownTestId(item.id)}
            accessibilityRole="button"
            accessibilityLabel={`Move ${item.title} down`}
            disabled={isLast || busy}
            onPress={() => handleMove(index, 1, item.title)}
            style={({ pressed }) => [styles.actionButton, (isLast || busy) && styles.disabledButton, pressed && styles.pressed]}
          >
            <Text style={styles.actionButtonText}>Down</Text>
          </Pressable>

          <Pressable
            testID={wishlistItemMoveToCartTestId(item.id)}
            accessibilityRole="button"
            accessibilityLabel={`Move ${item.title} to cart`}
            disabled={busy}
            onPress={() => void runAction(() => moveToCart(item.id), `Moved "${item.title}" to cart.`)}
            style={({ pressed }) => [styles.moveToCartButton, busy && styles.disabledButton, pressed && styles.pressed]}
          >
            <Text style={styles.moveToCartText}>To Cart</Text>
          </Pressable>

          <Pressable
            testID={wishlistItemRemoveTestId(item.id)}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${item.title} from wishlist`}
            disabled={busy}
            onPress={() => void runAction(() => removeFromWishlist(item.id), `Removed "${item.title}" from wishlist.`)}
            style={({ pressed }) => [styles.removeButton, busy && styles.disabledButton, pressed && styles.pressed]}
          >
            <Text style={styles.removeText}>Remove</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container} testID={ids.screen}>
      <Text style={styles.header} accessibilityRole="header">
        Reading Wishlist ({itemCount})
      </Text>

      {statusMessage ? (
        <Text testID={ids.status} style={styles.statusText} accessibilityLiveRegion="polite">
          {statusMessage}
        </Text>
      ) : null}

      {error ? (
        <View style={styles.errorContainer}>
          <Text testID={ids.error} style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {error}
          </Text>
          <Pressable
            testID={ids.retry}
            accessibilityRole="button"
            accessibilityLabel="Retry wishlist load"
            onPress={() => void refreshWishlist()}
            style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
          >
            <Text style={styles.buttonText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {loading && itemCount === 0 ? (
        <ActivityIndicator color={colors.primary} size="large" style={styles.loader} />
      ) : itemCount === 0 ? (
        <View style={styles.emptyContainer}>
          <Text testID={ids.empty} style={styles.emptyText}>
            Your wishlist is empty
          </Text>
        </View>
      ) : (
        <>
          <FlatList
            testID={ids.list}
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
          />

          <View style={styles.footer}>
            <Pressable
              testID={tid(ids.clear)}
              accessibilityRole="button"
              accessibilityLabel="Clear wishlist"
              disabled={busy}
              onPress={() => void runAction(() => clearWishlist(), 'Wishlist cleared.')}
              style={({ pressed }) => [styles.clearButton, busy && styles.disabledButton, pressed && styles.pressed]}
            >
              <Text style={styles.clearButtonText}>Clear Wishlist</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: colors.background },
  header: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 12 },
  loader: { marginTop: 40 },
  statusText: {
    color: '#22c55e',
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 12,
  },
  errorContainer: { marginBottom: 16 },
  error: { color: colors.danger, fontSize: 14, marginBottom: 8 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 18, color: colors.muted, fontWeight: '600' },
  listContent: { paddingBottom: 16 },
  itemRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  priorityBadge: {
    minWidth: 34,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  priorityText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  itemDetails: { flex: 1 },
  itemTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  itemAuthor: { fontSize: 14, color: colors.muted, marginTop: 2 },
  itemPrice: { fontSize: 14, color: colors.primary, fontWeight: '600', marginTop: 4 },
  itemActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  moveToCartButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: colors.primary,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  moveToCartText: { color: colors.background, fontSize: 13, fontWeight: '700' },
  removeButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.danger,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeText: { color: colors.danger, fontSize: 13, fontWeight: '600' },
  disabledButton: { opacity: 0.45 },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 16,
    backgroundColor: colors.background,
  },
  clearButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  clearButtonText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  outlineButton: { borderColor: colors.border, borderWidth: 1, borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  buttonText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
