import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { MOBILE_TEST_IDS } from '@buggybooks/contracts';
import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { CartProvider, useCart } from './src/cart/CartContext';
import { BookDetailScreen } from './src/screens/BookDetailScreen';
import { CartScreen } from './src/screens/CartScreen';
import { CatalogScreen } from './src/screens/CatalogScreen';
import { CheckoutScreen } from './src/screens/CheckoutScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { OrdersScreen } from './src/screens/OrdersScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { colors } from './src/theme';

type Tab = 'catalog' | 'cart' | 'orders' | 'profile';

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

          {currentTab === 'cart' ? <CartScreen onProceedToCheckout={() => setCheckingOut(true)} /> : null}

          {currentTab === 'orders' ? <OrdersScreen /> : null}

          {currentTab === 'profile' ? <ProfileScreen /> : null}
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
            <Text style={[styles.tabLabel, currentTab === 'catalog' && styles.tabLabelActive]}>Catalog</Text>
          </Pressable>

          <Pressable
            testID={nav.cartTab}
            accessibilityRole="tab"
            accessibilityLabel={`Cart, ${itemCount} items`}
            accessibilityState={{ selected: currentTab === 'cart' }}
            onPress={() => setCurrentTab('cart')}
            style={styles.tabButton}
          >
            <View style={styles.cartTabContainer}>
              <Text style={[styles.tabLabel, currentTab === 'cart' && styles.tabLabelActive]}>Cart</Text>
              {itemCount > 0 ? (
                <View testID={nav.cartBadge} style={styles.badge}>
                  <Text style={styles.badgeText}>{itemCount}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>

          <Pressable
            testID={nav.ordersTab}
            accessibilityRole="tab"
            accessibilityLabel="Orders"
            accessibilityState={{ selected: currentTab === 'orders' }}
            onPress={() => setCurrentTab('orders')}
            style={styles.tabButton}
          >
            <Text style={[styles.tabLabel, currentTab === 'orders' && styles.tabLabelActive]}>Orders</Text>
          </Pressable>

          <Pressable
            testID={nav.profileTab}
            accessibilityRole="tab"
            accessibilityLabel="Profile"
            accessibilityState={{ selected: currentTab === 'profile' }}
            onPress={() => setCurrentTab('profile')}
            style={styles.tabButton}
          >
            <Text style={[styles.tabLabel, currentTab === 'profile' && styles.tabLabelActive]}>Profile</Text>
          </Pressable>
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
  return state.status === 'signedIn' ? (
    <CartProvider key={state.username}>
      <SignedInRoot />
    </CartProvider>
  ) : (
    <SignedOutRoot />
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.fillBackground}>
        <StatusBar style="light" />
        <AuthProvider>
          <Root />
        </AuthProvider>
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
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  cartTabContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.muted,
  },
  tabLabelActive: {
    color: colors.primary,
    fontWeight: '800',
  },
  badge: {
    marginLeft: 4,
    backgroundColor: colors.primary,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: colors.background,
    fontSize: 11,
    fontWeight: '800',
  },
});
