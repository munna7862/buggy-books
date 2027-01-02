import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { MOBILE_TEST_IDS } from '@buggybooks/contracts';
import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { CartProvider, useCart } from './src/cart/CartContext';
import { ChaosProvider, useChaos } from './src/chaos/ChaosContext';
import { BookDetailScreen } from './src/screens/BookDetailScreen';
import { CartScreen } from './src/screens/CartScreen';
import { CatalogScreen } from './src/screens/CatalogScreen';
import { ChaosScreen } from './src/screens/ChaosScreen';
import { CheckoutScreen } from './src/screens/CheckoutScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { OrdersScreen } from './src/screens/OrdersScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { WishlistScreen } from './src/screens/WishlistScreen';
import { colors } from './src/theme';
import { WishlistProvider, useWishlist } from './src/wishlist/WishlistContext';

type Tab = 'catalog' | 'wishlist' | 'cart' | 'orders' | 'profile' | 'chaos';

function OfflineBanner() {
  const { config, refreshChaosConfig } = useChaos();
  if (!config.mobileSimulatedOffline) return null;

  return (
    <View testID={MOBILE_TEST_IDS.app.offlineBanner} style={styles.offlineBanner} accessibilityRole="alert">
      <Text style={styles.offlineText}>Offline Mode: No network connection</Text>
      <Pressable
        testID={MOBILE_TEST_IDS.app.offlineRetry}
        accessibilityRole="button"
        accessibilityLabel="Retry network connection"
        onPress={() => void refreshChaosConfig()}
        style={({ pressed }) => [styles.offlineRetryButton, pressed && styles.pressed]}
      >
        <Text style={styles.offlineRetryText}>Retry</Text>
      </Pressable>
    </View>
  );
}

function SignedOutRoot() {
  const [registering, setRegistering] = useState(false);
  const showLogin = useCallback(() => setRegistering(false), []);
  return registering ? <RegisterScreen onShowLogin={showLogin} /> : <LoginScreen onShowRegister={() => setRegistering(true)} />;
}

function SignedInRoot() {
  const [currentTab, setCurrentTab] = useState<Tab>('catalog');
  const [bookId, setBookId] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const { itemCount } = useCart();
  const { itemCount: wishlistCount } = useWishlist();
  const { isQa } = useChaos();

  const closeBook = useCallback(() => setBookId(null), []);
  const closeCheckout = useCallback(() => setCheckingOut(false), []);
  const handleOrderCompleted = useCallback(() => {
    setCheckingOut(false);
    setCurrentTab('orders');
  }, []);

  const nav = MOBILE_TEST_IDS.nav;
  const isOverlayOpen = Boolean(checkingOut || bookId);

  return (
    <View style={styles.fill}>
      {/* The main tab content area stays mounted so search and scroll state survive visiting overlays */}
      <View style={isOverlayOpen ? styles.hidden : styles.fill}>
        <View style={styles.contentArea}>
          <View style={currentTab === 'catalog' ? styles.fill : styles.hidden}>
            <CatalogScreen onOpenBook={setBookId} />
          </View>

          {currentTab === 'wishlist' ? <WishlistScreen /> : null}

          {currentTab === 'cart' ? <CartScreen onProceedToCheckout={() => setCheckingOut(true)} /> : null}

          {currentTab === 'orders' ? <OrdersScreen /> : null}

          {currentTab === 'profile' ? <ProfileScreen /> : null}

          {isQa && currentTab === 'chaos' ? <ChaosScreen /> : null}
        </View>

        <View style={styles.tabBar}>
          <Pressable
            testID={nav.catalogTab}
            accessibilityRole="tab"
            accessibilityLabel="Catalog"
            accessibilityState={{ selected: currentTab === 'catalog' }}
            onPress={() => setCurrentTab('catalog')}
            style={styles.tabButton}
          >
            <Text numberOfLines={1} style={[styles.tabLabel, currentTab === 'catalog' && styles.tabLabelActive]}>
              Catalog
            </Text>
          </Pressable>

          <Pressable
            testID={nav.wishlistTab}
            accessibilityRole="tab"
            accessibilityLabel={`Wishlist, ${wishlistCount} ${wishlistCount === 1 ? 'item' : 'items'}`}
            accessibilityState={{ selected: currentTab === 'wishlist' }}
            onPress={() => setCurrentTab('wishlist')}
            style={styles.tabButton}
          >
            <Text numberOfLines={1} style={[styles.tabLabel, currentTab === 'wishlist' && styles.tabLabelActive]}>
              Wishlist
            </Text>
            {wishlistCount > 0 ? (
              <View style={styles.badge}>
                <Text testID={nav.wishlistBadge} style={styles.badgeText}>
                  {wishlistCount}
                </Text>
              </View>
            ) : null}
          </Pressable>

          <Pressable
            testID={nav.cartTab}
            accessibilityRole="tab"
            accessibilityLabel={`Cart, ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
            accessibilityState={{ selected: currentTab === 'cart' }}
            onPress={() => setCurrentTab('cart')}
            style={styles.tabButton}
          >
            <Text numberOfLines={1} style={[styles.tabLabel, currentTab === 'cart' && styles.tabLabelActive]}>
              Cart
            </Text>
            {itemCount > 0 ? (
              <View style={styles.badge}>
                <Text testID={nav.cartBadge} style={styles.badgeText}>
                  {itemCount}
                </Text>
              </View>
            ) : null}
          </Pressable>

          <Pressable
            testID={nav.ordersTab}
            accessibilityRole="tab"
            accessibilityLabel="Orders"
            accessibilityState={{ selected: currentTab === 'orders' }}
            onPress={() => setCurrentTab('orders')}
            style={styles.tabButton}
          >
            <Text numberOfLines={1} style={[styles.tabLabel, currentTab === 'orders' && styles.tabLabelActive]}>
              Orders
            </Text>
          </Pressable>

          <Pressable
            testID={nav.profileTab}
            accessibilityRole="tab"
            accessibilityLabel="Profile"
            accessibilityState={{ selected: currentTab === 'profile' }}
            onPress={() => setCurrentTab('profile')}
            style={styles.tabButton}
          >
            <Text numberOfLines={1} style={[styles.tabLabel, currentTab === 'profile' && styles.tabLabelActive]}>
              Profile
            </Text>
          </Pressable>

          {isQa ? (
            <Pressable
              testID={nav.chaosTab}
              accessibilityRole="tab"
              accessibilityLabel="QA Chaos"
              accessibilityState={{ selected: currentTab === 'chaos' }}
              onPress={() => setCurrentTab('chaos')}
              style={styles.tabButton}
            >
              <Text numberOfLines={1} style={[styles.tabLabel, currentTab === 'chaos' && styles.tabLabelActive]}>
                Chaos
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Modals / Overlays on top */}
      {checkingOut ? (
        <CheckoutScreen onBack={closeCheckout} onOrderCompleted={handleOrderCompleted} />
      ) : bookId ? (
        <BookDetailScreen key={bookId} bookId={bookId} onBack={closeBook} />
      ) : null}
    </View>
  );
}

function Root() {
  const { state } = useAuth();

  if (state.status === 'loading') {
    return (
      <View style={styles.loading} testID={MOBILE_TEST_IDS.app.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }
  return (
    <View style={styles.fill}>
      <OfflineBanner />
      {state.status === 'signedIn' ? (
        <CartProvider key={state.username}>
          <WishlistProvider key={state.username}>
            <SignedInRoot />
          </WishlistProvider>
        </CartProvider>
      ) : (
        <SignedOutRoot />
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.fillBackground}>
        <StatusBar style="light" />
        <ChaosProvider>
          <AuthProvider>
            <Root />
          </AuthProvider>
        </ChaosProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
  fillBackground: { flex: 1, backgroundColor: colors.background },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  contentArea: { flex: 1 },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.danger,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  offlineText: { color: '#ffffff', fontSize: 13, fontWeight: '700', flex: 1, marginRight: 8 },
  offlineRetryButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  offlineRetryText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    paddingVertical: 10,
    paddingBottom: 14,
  },
  tabButton: {
    flex: 1,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 2,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
  },
  tabLabelActive: {
    color: colors.primary,
    fontWeight: '800',
  },
  badge: {
    position: 'absolute',
    top: 1,
    right: 4,
    backgroundColor: colors.primary,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: colors.background,
    fontSize: 10,
    fontWeight: '800',
  },
});
