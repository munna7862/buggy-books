import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Checkout from './Checkout';
import { AuthProvider } from '../AuthContext';
import { api } from '../api';
import * as receiptActions from '../utils/receiptActions';
import { vi, afterEach } from 'vitest';

const mockUseChaos = vi.fn(() => ({
  config: { injectA11yViolations: false, usePaymentIframe: false },
  refreshConfig: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('../ChaosContext', () => ({
  useChaos: () => mockUseChaos()
}));

vi.mock('../api', () => ({
  api: {
    getCart: vi.fn(),
    checkout: vi.fn(),
    downloadOrderReceipt: vi.fn()
  }
}));

vi.mock('../components/OrderSummary', () => ({
  default: () => <div data-testid="order-summary-mock">Order Summary</div>
}));

describe('Checkout Component Stepper Wizard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseChaos.mockReturnValue({
      config: { injectA11yViolations: false, usePaymentIframe: false },
      refreshConfig: vi.fn().mockResolvedValue(undefined)
    });
    localStorage.setItem('authUser', 'testuser');
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('renders step 1 by default and validates required fields', async () => {
    vi.mocked(api.getCart).mockResolvedValue([]);

    render(
      <AuthProvider>
        <MemoryRouter>
          <Checkout />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText('Checkout')).toBeInTheDocument();
    expect(screen.getByText('Shipping Details')).toBeInTheDocument();

    // Elements of step 1 are visible
    const firstNameInput = document.querySelector('input[name="txt_f1"]') as HTMLInputElement;
    expect(firstNameInput).toBeInTheDocument();

    // Check stepper indicators
    const stepIndicator1 = document.getElementById('step-indicator-1');
    expect(stepIndicator1).toHaveClass('step-active');

    // Click Next Step immediately to trigger validation errors
    const nextBtn = document.getElementById('wizard-next-btn') as HTMLButtonElement;
    fireEvent.click(nextBtn);

    // Validation messages should appear
    expect(await screen.findByText('First name is required')).toBeInTheDocument();
    expect(screen.getByText('Last name is required')).toBeInTheDocument();
    expect(screen.getByText('Address must be at least 5 characters')).toBeInTheDocument();
    expect(screen.getByText('City is required')).toBeInTheDocument();
  });

  it('navigates through steps when input is valid', async () => {
    vi.mocked(api.getCart).mockResolvedValue([]);

    render(
      <AuthProvider>
        <MemoryRouter>
          <Checkout />
        </MemoryRouter>
      </AuthProvider>
    );

    // 1. Fill step 1 inputs
    const firstNameInput = document.querySelector('input[name="txt_f1"]') as HTMLInputElement;
    const lastNameInput = document.querySelector('input[name="txt_f2"]') as HTMLInputElement;
    const addressInput = document.querySelector('input[name="txt_addr_12"]') as HTMLInputElement;
    const cityInput = document.querySelector('input[name="txt_city_34"]') as HTMLInputElement;

    fireEvent.change(firstNameInput, { target: { value: 'John' } });
    fireEvent.change(lastNameInput, { target: { value: 'Doe' } });
    fireEvent.change(addressInput, { target: { value: '123 Test Lane' } });
    fireEvent.change(cityInput, { target: { value: 'Test City' } });

    // 2. Click Next
    const nextBtn = document.getElementById('wizard-next-btn') as HTMLButtonElement;
    fireEvent.click(nextBtn);

    // 3. Assert on Step 2
    expect(screen.getByText('Billing & Payment')).toBeInTheDocument();
    const cardInput = document.querySelector('input[name="txt_c99"]') as HTMLInputElement;
    expect(cardInput).toBeInTheDocument();

    // Fill step 2 inputs
    const expInput = document.querySelector('input[name="txt_exp_56"]') as HTMLInputElement;
    const cvvInput = document.querySelector('input[name="txt_cvv_78"]') as HTMLInputElement;

    // Trigger validation error in Step 2
    fireEvent.change(cardInput, { target: { value: 'invalid-card' } });
    fireEvent.change(expInput, { target: { value: '12-30' } });
    fireEvent.change(cvvInput, { target: { value: '99' } });
    fireEvent.click(nextBtn);

    expect(await screen.findByText('Credit card must be exactly 16 digits')).toBeInTheDocument();
    expect(screen.getByText('Expiry date must be in MM/YY format')).toBeInTheDocument();
    expect(screen.getByText('CVV must be exactly 3 digits')).toBeInTheDocument();

    // Fill valid card details
    fireEvent.change(cardInput, { target: { value: '1234567812345678' } });
    fireEvent.change(expInput, { target: { value: '12/30' } });
    fireEvent.change(cvvInput, { target: { value: '999' } });

    // Click Next
    fireEvent.click(nextBtn);

    // 4. Assert on Step 3
    expect(screen.getByText('Review & Confirm')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('**** **** **** 5678')).toBeInTheDocument();
  });

  it('submits checkout form with proper payload on Step 3', async () => {
    vi.mocked(api.getCart).mockResolvedValue([{ id: '1', title: 'Book', price: 10 }]);
    vi.mocked(api.checkout).mockResolvedValue({ success: true, message: 'Order placed successfully', orderId: 'ORD-12345' });

    render(
      <AuthProvider>
        <MemoryRouter>
          <Checkout />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByTestId('order-summary-mock');

    // Fill Step 1
    fireEvent.change(document.querySelector('input[name="txt_f1"]')!, { target: { value: 'John' } });
    fireEvent.change(document.querySelector('input[name="txt_f2"]')!, { target: { value: 'Doe' } });
    fireEvent.change(document.querySelector('input[name="txt_addr_12"]')!, { target: { value: '123 Test Street' } });
    fireEvent.change(document.querySelector('input[name="txt_city_34"]')!, { target: { value: 'Gotham' } });
    fireEvent.click(document.getElementById('wizard-next-btn')!);

    // Fill Step 2
    fireEvent.change(document.querySelector('input[name="txt_c99"]')!, { target: { value: '1111222233334444' } });
    fireEvent.change(document.querySelector('input[name="txt_exp_56"]')!, { target: { value: '12/28' } });
    fireEvent.change(document.querySelector('input[name="txt_cvv_78"]')!, { target: { value: '123' } });
    fireEvent.click(document.getElementById('wizard-next-btn')!);

    // Submit on Step 3
    const submitBtn = document.querySelector('button[name="btn_submit_rnd"]') as HTMLButtonElement;
    expect(submitBtn).toBeInTheDocument();
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(api.checkout).toHaveBeenCalledWith({
        firstName: 'John',
        lastName: 'Doe',
        creditCard: '1111222233334444'
      });
    });

    expect(await screen.findByText(/Payment Successful!/)).toBeInTheDocument();
  });

  it('uses isolated payment iframe and 3DS challenge modal when usePaymentIframe is enabled', async () => {
    mockUseChaos.mockReturnValue({
      config: { injectA11yViolations: false, usePaymentIframe: true },
      refreshConfig: vi.fn().mockResolvedValue(undefined)
    });
    vi.mocked(api.getCart).mockResolvedValue([{ id: '1', title: 'Book', price: 15 }]);
    vi.mocked(api.checkout).mockResolvedValue({ success: true, message: 'Order placed successfully', orderId: 'ORD-999' });

    render(
      <AuthProvider>
        <MemoryRouter>
          <Checkout />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByTestId('order-summary-mock');

    // Fill Step 1
    fireEvent.change(document.querySelector('input[name="txt_f1"]')!, { target: { value: 'Jane' } });
    fireEvent.change(document.querySelector('input[name="txt_f2"]')!, { target: { value: 'Smith' } });
    fireEvent.change(document.querySelector('input[name="txt_addr_12"]')!, { target: { value: '456 Frame Ave' } });
    fireEvent.change(document.querySelector('input[name="txt_city_34"]')!, { target: { value: 'Metro' } });
    fireEvent.click(document.getElementById('wizard-next-btn')!);

    // Step 2 must render iframe, NOT direct card input
    const paymentIframe = document.getElementById('payment-card-iframe') as HTMLIFrameElement;
    expect(paymentIframe).toBeInTheDocument();
    expect(document.querySelector('input[name="txt_c99"]')).not.toBeInTheDocument();

    const payChannelId = new URL(paymentIframe.src, window.location.origin).searchParams.get('channel')!;
    expect(payChannelId).toBeTruthy();

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: paymentIframe.contentWindow,
          data: {
            type: 'BB_PAYMENT_CHANGE',
            channelId: payChannelId,
            payload: {
              creditCard: '4111222233334444',
              expiry: '12/30',
              cvv: '321'
            }
          }
        })
      );
    });

    fireEvent.click(document.getElementById('wizard-next-btn')!);
    expect(await screen.findByText('Review & Confirm')).toBeInTheDocument();
    expect(screen.getByText('**** **** **** 4444')).toBeInTheDocument();

    // Clicking Complete Payment opens 3DS challenge modal instead of submitting immediately
    const submitBtn = document.querySelector('button[name="btn_submit_rnd"]') as HTMLButtonElement;
    fireEvent.click(submitBtn);

    const threeDsModal = await screen.findByRole('dialog', { name: '3D Secure Verification' });
    expect(threeDsModal).toBeInTheDocument();
    const threeDsIframe = document.getElementById('payment-3ds-iframe') as HTMLIFrameElement;
    expect(threeDsIframe).toBeInTheDocument();
    expect(api.checkout).not.toHaveBeenCalled();

    const threeDsChannelId = new URL(threeDsIframe.src, window.location.origin).searchParams.get('channel')!;

    // Cancel flow closes modal, displays error banner, and does not submit checkout
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: threeDsIframe.contentWindow,
          data: {
            type: 'BB_3DS_RESULT',
            channelId: threeDsChannelId,
            status: 'cancelled'
          }
        })
      );
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('3D Secure verification was cancelled');
    expect(document.getElementById('three-ds-modal')).not.toBeInTheDocument();
    expect(api.checkout).not.toHaveBeenCalled();

    // Retry and approve flow submits checkout
    fireEvent.click(submitBtn);
    const retryThreeDsIframe = (await screen.findByTitle('3D Secure Verification Challenge')) as HTMLIFrameElement;
    const retryChannelId = new URL(retryThreeDsIframe.src, window.location.origin).searchParams.get('channel')!;

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: retryThreeDsIframe.contentWindow,
          data: {
            type: 'BB_3DS_RESULT',
            channelId: retryChannelId,
            status: 'approved'
          }
        })
      );
    });

    await waitFor(() => {
      expect(api.checkout).toHaveBeenCalledWith({
        firstName: 'Jane',
        lastName: 'Smith',
        creditCard: '4111222233334444'
      });
    });

    expect(await screen.findByText(/Payment Successful!/)).toBeInTheDocument();
  });

  it('renders order ID, clipboard copy, CSV/PDF downloads, new-tab link, and popup button on checkout success', async () => {
    vi.mocked(api.getCart).mockResolvedValue([{ id: '1', title: 'Book', price: 15 }]);
    vi.mocked(api.checkout).mockResolvedValue({ success: true, message: 'Order placed successfully', orderId: 'ORD-REC-42' });
    vi.mocked(api.downloadOrderReceipt).mockResolvedValue({
      blob: new Blob(['csv'], { type: 'text/csv' }),
      filename: 'buggybooks-receipt-ORD-REC-42.csv'
    });
    const copySpy = vi.spyOn(receiptActions, 'copyTextToClipboard').mockResolvedValue(true);
    const downloadSpy = vi.spyOn(receiptActions, 'triggerBlobDownload').mockImplementation(() => undefined);
    const popupSpy = vi.spyOn(receiptActions, 'openReceiptPopup').mockReturnValue(null);

    render(
      <AuthProvider>
        <MemoryRouter>
          <Checkout />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByTestId('order-summary-mock');
    fireEvent.change(document.querySelector('input[name="txt_f1"]')!, { target: { value: 'Ada' } });
    fireEvent.change(document.querySelector('input[name="txt_f2"]')!, { target: { value: 'Byron' } });
    fireEvent.change(document.querySelector('input[name="txt_addr_12"]')!, { target: { value: '12 Engine Way' } });
    fireEvent.change(document.querySelector('input[name="txt_city_34"]')!, { target: { value: 'London' } });
    fireEvent.click(document.getElementById('wizard-next-btn')!);

    fireEvent.change(document.querySelector('input[name="txt_c99"]')!, { target: { value: '4111222233334444' } });
    fireEvent.change(document.querySelector('input[name="txt_exp_56"]')!, { target: { value: '12/30' } });
    fireEvent.change(document.querySelector('input[name="txt_cvv_78"]')!, { target: { value: '123' } });
    fireEvent.click(document.getElementById('wizard-next-btn')!);

    fireEvent.click(document.querySelector('button[name="btn_submit_rnd"]')!);

    expect(await screen.findByText('ORD-REC-42')).toBeInTheDocument();

    const newTabLink = document.getElementById('open-receipt-tab-link') as HTMLAnchorElement;
    expect(newTabLink.getAttribute('href')).toBe('/orders/ORD-REC-42/receipt');
    expect(newTabLink.getAttribute('target')).toBe('_blank');

    fireEvent.click(document.getElementById('copy-order-id-btn')!);
    await waitFor(() => {
      expect(copySpy).toHaveBeenCalledWith('ORD-REC-42');
      expect(document.getElementById('copy-order-id-status')).toHaveTextContent('Copied!');
    });

    fireEvent.click(document.getElementById('download-receipt-csv-btn')!);
    await waitFor(() => {
      expect(api.downloadOrderReceipt).toHaveBeenCalledWith('ORD-REC-42', 'csv');
      expect(downloadSpy).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(document.getElementById('download-receipt-pdf-btn')!);
    await waitFor(() => {
      expect(api.downloadOrderReceipt).toHaveBeenCalledWith('ORD-REC-42', 'pdf');
    });

    fireEvent.click(document.getElementById('open-receipt-popup-btn')!);
    expect(popupSpy).toHaveBeenCalledWith('ORD-REC-42');
    expect(await screen.findByRole('alert')).toHaveTextContent('Popup blocked');
  });
});
