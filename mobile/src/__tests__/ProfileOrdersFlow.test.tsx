import { fireEvent, render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { API_ROUTES, MOBILE_TEST_IDS, orderRowTestId } from '@buggybooks/contracts';
import App from '../../App';
import { installFakeBackend } from '../test-utils/fakeBackend';

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const { nav, orders, profile, login } = MOBILE_TEST_IDS;

function storeSession(token = 'access-token', refreshToken = 'refresh-token') {
  store.set('buggybooks.accessToken', token);
  store.set('buggybooks.refreshToken', refreshToken);
}

beforeEach(() => {
  store.clear();
});

describe('Orders and Profile Flow (MOB_M1_18 & MOB_M1_19)', () => {
  it('displays past orders in the orders screen', async () => {
    storeSession();
    installFakeBackend({
      initialOrders: [
        {
          id: 'order-abc-123',
          total: 30,
          customerName: 'Jane Doe',
          date: '2026-11-28T12:00:00.000Z',
          items: [{ id: '1', title: 'Clean Code', author: 'Robert Martin', price: 30 }],
        },
      ],
    });
    await render(<App />);

    // Switch to Orders tab
    await fireEvent.press(await screen.findByTestId(nav.ordersTab));
    expect(await screen.findByTestId(orders.screen)).toBeTruthy();
    expect(await screen.findByTestId(orderRowTestId('order-abc-123'))).toBeTruthy();
    expect(screen.getByText('Order #order-ab')).toBeTruthy();
    expect(screen.getByText('$30.00')).toBeTruthy();
  });

  it('displays profile details and handles avatar upload', async () => {
    storeSession();
    const { requests } = installFakeBackend();
    await render(<App />);

    // Switch to Profile tab
    await fireEvent.press(await screen.findByTestId(nav.profileTab));
    expect(await screen.findByTestId(profile.screen)).toBeTruthy();
    expect(await screen.findByTestId(profile.username)).toHaveTextContent('testuser');
    expect(screen.getByTestId(profile.fullName)).toHaveTextContent('Test User');

    // Trigger upload
    await fireEvent.press(screen.getByTestId(profile.uploadButton));
    expect(await screen.findByTestId(profile.uploadSuccess)).toHaveTextContent('Avatar uploaded successfully!');

    // Verify multipart request did NOT send Content-Type: application/json
    const uploadReq = requests.find((r) => r.path === API_ROUTES.profileUpload.path);
    expect(uploadReq).toBeDefined();
    expect(uploadReq?.headers['Content-Type']).not.toBe('application/json');
  });

  it('signs out from profile and clears session tokens', async () => {
    storeSession();
    installFakeBackend();
    await render(<App />);

    // Switch to Profile tab
    await fireEvent.press(await screen.findByTestId(nav.profileTab));
    expect(await screen.findByTestId(profile.screen)).toBeTruthy();

    // Tap Sign Out
    await fireEvent.press(screen.getByTestId(profile.logout));

    // Redirected to Login
    expect(await screen.findByTestId(login.screen)).toBeTruthy();
    expect(store.size).toBe(0);
  });
});
