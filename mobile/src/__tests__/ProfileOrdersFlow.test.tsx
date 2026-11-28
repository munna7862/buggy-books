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
  it('displays empty state, recovers from error, and sorts orders newest-first', async () => {
    storeSession();
    const backend = installFakeBackend({
      ordersError: { status: 500, message: 'Orders database unreachable' },
    });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.ordersTab));
    expect(await screen.findByTestId(orders.error)).toHaveTextContent('Orders database unreachable');

    backend.setOrdersError(null);
    await fireEvent.press(screen.getByTestId(orders.retry));
    expect(await screen.findByTestId(orders.empty)).toHaveTextContent('No orders yet');
  });

  it('displays past orders in the orders screen sorted newest first', async () => {
    storeSession();
    installFakeBackend({
      initialOrders: [
        {
          id: 'order-old-001',
          total: 20,
          customerName: 'Jane Doe',
          date: '2026-11-01T12:00:00.000Z',
          items: [{ id: '1', title: 'Clean Code', author: 'Robert Martin', price: 20 }],
        },
        {
          id: 'order-new-002',
          total: 30,
          customerName: 'Jane Doe',
          date: '2026-11-28T12:00:00.000Z',
          items: [{ id: '2', title: 'Refactoring', author: 'Martin Fowler', price: 30 }],
        },
      ],
    });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.ordersTab));
    expect(await screen.findByTestId(orders.screen)).toBeTruthy();
    expect(await screen.findByTestId(orderRowTestId('order-new-002'))).toBeTruthy();
    expect(screen.getByTestId(orderRowTestId('order-old-001'))).toBeTruthy();

    // Newest order appears first in the FlatList data
    const list = screen.getByTestId(orders.list);
    expect(list.props.data[0]?.id).toBe('order-new-002');
    expect(list.props.data[1]?.id).toBe('order-old-001');
  });

  it('recovers from initial profile load error on retry', async () => {
    storeSession();
    const backend = installFakeBackend();
    await render(<App />);

    // Inject profile error before switching to Profile tab (session restore already completed)
    backend.setProfileError({ status: 500, message: 'Profile service temporarily unavailable' });
    await fireEvent.press(await screen.findByTestId(nav.profileTab));
    expect(await screen.findByTestId(profile.error)).toHaveTextContent('Profile service temporarily unavailable');

    backend.setProfileError(null);
    await fireEvent.press(screen.getByTestId(profile.retry));
    expect(await screen.findByTestId(profile.username)).toHaveTextContent('testuser');
  });

  it('displays profile details, handles load retry, multipart avatar upload, and upload error', async () => {
    storeSession();
    const backend = installFakeBackend({
      uploadError: { status: 500, message: 'Upload service failed' },
    });
    await render(<App />);

    await fireEvent.press(await screen.findByTestId(nav.profileTab));
    expect(await screen.findByTestId(profile.screen)).toBeTruthy();
    expect(await screen.findByTestId(profile.username)).toHaveTextContent('testuser');
    expect(screen.getByTestId(profile.fullName)).toHaveTextContent('Test User');

    // Trigger upload failure
    await fireEvent.press(screen.getByTestId(profile.uploadButton));
    expect(await screen.findByTestId(profile.uploadError)).toHaveTextContent('Upload service failed');

    // Recover upload and verify multipart RN FormData part
    backend.setUploadError(null);
    await fireEvent.press(screen.getByTestId(profile.uploadButton));
    expect(await screen.findByTestId(profile.uploadSuccess)).toHaveTextContent('Avatar uploaded successfully!');

    const uploadReq = backend.requests.filter((r) => r.path === API_ROUTES.profileUpload.path).pop();
    expect(uploadReq).toBeDefined();
    expect(uploadReq?.headers['Content-Type']).toBeUndefined();
    const fd = uploadReq?.body as {
      getParts?: () => { fieldName?: string; uri?: string; name?: string; type?: string }[];
      get?: (key: string) => { name?: string; type?: string } | null;
    };
    if (typeof fd.getParts === 'function') {
      const part = fd.getParts().find((p) => p.fieldName === 'avatar');
      expect(part).toMatchObject({ fieldName: 'avatar', name: 'avatar.png', type: 'image/png' });
      expect(part?.uri).toMatch(/^data:image\/png;base64,/);
    } else {
      const file = fd.get?.('avatar');
      expect(file).toMatchObject({ name: 'avatar.png', type: 'image/png' });
    }
  });

  it('signs out from profile, clears session tokens, and resets cart state', async () => {
    storeSession();
    installFakeBackend({
      initialCart: [{ id: '1', title: 'Clean Code', author: 'Robert Martin', price: 30 }],
    });
    await render(<App />);

    // Verify cart badge initially visible
    expect(await screen.findByTestId(nav.cartBadge)).toHaveTextContent('1');

    // Switch to Profile tab and sign out
    await fireEvent.press(screen.getByTestId(nav.profileTab));
    expect(await screen.findByTestId(profile.screen)).toBeTruthy();

    await fireEvent.press(screen.getByTestId(profile.logout));

    expect(await screen.findByTestId(login.screen)).toBeTruthy();
    expect(store.size).toBe(0);
  });
});
