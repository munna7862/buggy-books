import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import PaymentFramePage from '../../pages/embed/PaymentFramePage';
import ThreeDSFramePage from '../../pages/embed/ThreeDSFramePage';
import { PaymentIframeForm } from './PaymentIframeForm';
import { ThreeDSChallengeModal } from './ThreeDSChallengeModal';
import {
  extractPaymentData,
  isParentPaymentMessage,
  isParentThreeDSMessage,
  isPaymentFrameMessage,
  isThreeDSFrameMessage,
  THREE_DS_DEMO_OTP,
} from './paymentIframeProtocol';

describe('Embedded Payment & 3DS Frame Pages', () => {
  const originalParent = window.parent;
  const mockParentPostMessage = vi.fn();
  const mockParentWindow = { postMessage: mockParentPostMessage } as unknown as Window;

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'parent', {
      configurable: true,
      value: mockParentWindow,
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'parent', {
      configurable: true,
      value: originalParent,
    });
  });

  it('PaymentFramePage posts ready, hydrates on sync, emits changes, updates meta safely, and toggles a11y labels', async () => {
    const channelId = 'pay-test-channel';

    render(
      <MemoryRouter initialEntries={[`/embed/payment-frame?channel=${channelId}`]}>
        <Routes>
          <Route path="/embed/payment-frame" element={<PaymentFramePage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(mockParentPostMessage).toHaveBeenCalledWith(
      { type: 'BB_PAYMENT_READY', channelId },
      window.location.origin,
    );

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: mockParentWindow,
          data: {
            type: 'BB_PAYMENT_SYNC',
            channelId,
            data: { creditCard: '4111222233334444', expiry: '12/30', cvv: '123' },
            errors: {},
            injectA11yViolations: false,
          },
        }),
      );
    });

    const cardInput = await screen.findByLabelText('Credit Card Number');
    expect(cardInput).toHaveValue('4111222233334444');

    fireEvent.change(cardInput, { target: { value: '5555666677778888' } });
    expect(mockParentPostMessage).toHaveBeenCalledWith(
      {
        type: 'BB_PAYMENT_CHANGE',
        channelId,
        payload: { creditCard: '5555666677778888', expiry: '12/30', cvv: '123' },
      },
      window.location.origin,
    );

    // Send BB_PAYMENT_META with errors and a11y violation active; typed value must remain intact
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: mockParentWindow,
          data: {
            type: 'BB_PAYMENT_META',
            channelId,
            errors: { creditCard: 'Credit card must be exactly 16 digits' },
            injectA11yViolations: true,
          },
        }),
      );
    });

    expect(await screen.findByText('Credit card must be exactly 16 digits')).toBeInTheDocument();
    expect(document.getElementById('iframe-card-number')).toHaveValue('5555666677778888');
    const cardLabel = screen.getByText('Credit Card Number');
    expect(cardLabel).not.toHaveAttribute('for');
  });

  it('PaymentFramePage preserves all fields across rapid batched edits and ignores delayed sync overwrites', async () => {
    const channelId = 'pay-batch-channel';

    render(
      <MemoryRouter initialEntries={[`/embed/payment-frame?channel=${channelId}`]}>
        <Routes>
          <Route path="/embed/payment-frame" element={<PaymentFramePage />} />
        </Routes>
      </MemoryRouter>,
    );

    const cardInput = screen.getByLabelText('Credit Card Number');
    const expiryInput = screen.getByLabelText('Expiry (MM/YY)');
    const cvvInput = screen.getByLabelText('CVV');

    await act(async () => {
      fireEvent.change(cardInput, { target: { value: '4222333344445555' } });
      fireEvent.change(expiryInput, { target: { value: '09/29' } });
      fireEvent.change(cvvInput, { target: { value: '777' } });
    });

    expect(mockParentPostMessage).toHaveBeenLastCalledWith(
      {
        type: 'BB_PAYMENT_CHANGE',
        channelId,
        payload: { creditCard: '4222333344445555', expiry: '09/29', cvv: '777' },
      },
      window.location.origin,
    );

    // Delayed sync must not clobber fields the user already edited locally
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: mockParentWindow,
          data: {
            type: 'BB_PAYMENT_SYNC',
            channelId,
            data: { creditCard: '', expiry: '', cvv: '' },
            errors: {},
            injectA11yViolations: false,
          },
        }),
      );
    });

    expect(cardInput).toHaveValue('4222333344445555');
    expect(expiryInput).toHaveValue('09/29');
    expect(cvvInput).toHaveValue('777');
  });

  it('PaymentFramePage ignores untrusted origin, wrong source, wrong channelId, and missing channel', async () => {
    const channelId = 'pay-sec-channel';

    const { unmount } = render(
      <MemoryRouter initialEntries={[`/embed/payment-frame?channel=${channelId}`]}>
        <Routes>
          <Route path="/embed/payment-frame" element={<PaymentFramePage />} />
        </Routes>
      </MemoryRouter>,
    );

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://evil.example',
          source: mockParentWindow,
          data: {
            type: 'BB_PAYMENT_SYNC',
            channelId,
            data: { creditCard: '9999999999999999', expiry: '01/99', cvv: '999' },
            errors: {},
            injectA11yViolations: false,
          },
        }),
      );

      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: window,
          data: {
            type: 'BB_PAYMENT_SYNC',
            channelId,
            data: { creditCard: '8888888888888888', expiry: '01/99', cvv: '888' },
            errors: {},
            injectA11yViolations: false,
          },
        }),
      );

      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: mockParentWindow,
          data: {
            type: 'BB_PAYMENT_SYNC',
            channelId: 'pay-wrong-channel',
            data: { creditCard: '7777777777777777', expiry: '01/99', cvv: '777' },
            errors: {},
            injectA11yViolations: false,
          },
        }),
      );
    });

    await waitFor(() => {
      expect(document.getElementById('iframe-card-number')).toHaveValue('');
    });

    unmount();
    vi.clearAllMocks();

    render(
      <MemoryRouter initialEntries={['/embed/payment-frame']}>
        <Routes>
          <Route path="/embed/payment-frame" element={<PaymentFramePage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(mockParentPostMessage).not.toHaveBeenCalled();
  });

  it('ThreeDSFramePage handles init, rejects untrusted messages, rejects invalid OTP, prevents double-submit, and cancels', async () => {
    const channelId = '3ds-test-channel';

    const { unmount } = render(
      <MemoryRouter initialEntries={[`/embed/three-ds-frame?channel=${channelId}`]}>
        <Routes>
          <Route path="/embed/three-ds-frame" element={<ThreeDSFramePage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(mockParentPostMessage).toHaveBeenCalledWith(
      { type: 'BB_3DS_READY', channelId },
      window.location.origin,
    );

    // Reject untrusted origin / wrong source / wrong channelId
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://evil.example',
          source: mockParentWindow,
          data: { type: 'BB_3DS_INIT', channelId, maskedCard: 'BAD', totalFormatted: '$0.01' },
        }),
      );
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: window,
          data: { type: 'BB_3DS_INIT', channelId, maskedCard: 'BAD', totalFormatted: '$0.02' },
        }),
      );
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: mockParentWindow,
          data: { type: 'BB_3DS_INIT', channelId: 'wrong', maskedCard: 'BAD', totalFormatted: '$0.03' },
        }),
      );
    });

    expect(screen.queryByText('BAD')).not.toBeInTheDocument();

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: mockParentWindow,
          data: {
            type: 'BB_3DS_INIT',
            channelId,
            maskedCard: '**** **** **** 4444',
            totalFormatted: '$25.99',
          },
        }),
      );
    });

    expect(await screen.findByText('**** **** **** 4444')).toBeInTheDocument();
    expect(screen.getByText('$25.99')).toBeInTheDocument();

    const otpInput = screen.getByLabelText('Verification Code');
    const submitBtn = screen.getByRole('button', { name: /Verify & Authorize/i });

    fireEvent.change(otpInput, { target: { value: '000000' } });
    fireEvent.click(submitBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid verification code. Please enter 123456.',
    );
    expect(mockParentPostMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'BB_3DS_RESULT', status: 'approved' }),
      expect.anything(),
    );

    fireEvent.change(otpInput, { target: { value: THREE_DS_DEMO_OTP } });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    const approvedCalls = mockParentPostMessage.mock.calls.filter(
      ([msg]) => msg?.type === 'BB_3DS_RESULT' && msg?.status === 'approved',
    );
    expect(approvedCalls).toHaveLength(1);
    expect(submitBtn).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();

    unmount();
    vi.clearAllMocks();

    render(
      <MemoryRouter initialEntries={[`/embed/three-ds-frame?channel=${channelId}`]}>
        <Routes>
          <Route path="/embed/three-ds-frame" element={<ThreeDSFramePage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockParentPostMessage).toHaveBeenCalledWith(
      { type: 'BB_3DS_RESULT', channelId, status: 'cancelled' },
      window.location.origin,
    );
  });

  it('PaymentIframeForm and ThreeDSChallengeModal reject untrusted messages, pick exact fields, and support Escape cancel', async () => {
    const onChange = vi.fn();
    const { unmount } = render(
      <PaymentIframeForm
        data={{ creditCard: '', expiry: '', cvv: '' }}
        errors={{}}
        onChange={onChange}
      />,
    );

    const iframe = document.getElementById('payment-card-iframe') as HTMLIFrameElement;
    const channelId = new URL(iframe.src, window.location.origin).searchParams.get('channel')!;

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://evil.example',
          source: iframe.contentWindow,
          data: {
            type: 'BB_PAYMENT_CHANGE',
            channelId,
            payload: { creditCard: '1111111111111111', expiry: '01/30', cvv: '111' },
          },
        }),
      );
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: iframe.contentWindow,
          data: {
            type: 'BB_PAYMENT_CHANGE',
            channelId: 'wrong-channel',
            payload: { creditCard: '1111111111111111', expiry: '01/30', cvv: '111' },
          },
        }),
      );
    });
    expect(onChange).not.toHaveBeenCalled();

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: iframe.contentWindow,
          data: {
            type: 'BB_PAYMENT_CHANGE',
            channelId,
            payload: { creditCard: '4111222233334444', expiry: '12/30', cvv: '321', extra: 'ignored' },
          },
        }),
      );
    });
    expect(onChange).toHaveBeenCalledWith({
      creditCard: '4111222233334444',
      expiry: '12/30',
      cvv: '321',
    });

    unmount();

    const onApproved = vi.fn();
    const onCancelled = vi.fn();
    render(
      <ThreeDSChallengeModal
        cardNumber="4111222233334444"
        total={19.99}
        onApproved={onApproved}
        onCancelled={onCancelled}
      />,
    );

    const threeDsIframe = document.getElementById('payment-3ds-iframe') as HTMLIFrameElement;
    const threeDsChannel = new URL(threeDsIframe.src, window.location.origin).searchParams.get('channel')!;

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: threeDsIframe.contentWindow,
          data: { type: 'BB_3DS_RESULT', channelId: 'wrong', status: 'approved' },
        }),
      );
    });
    expect(onApproved).not.toHaveBeenCalled();

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          source: threeDsIframe.contentWindow,
          data: { type: 'BB_3DS_RESULT', channelId: threeDsChannel, status: 'approved' },
        }),
      );
    });
    expect(onCancelled).toHaveBeenCalledTimes(1);
    expect(onApproved).not.toHaveBeenCalled();
  });

  it('paymentIframeProtocol guards and extractPaymentData validate payloads strictly', () => {
    expect(isPaymentFrameMessage({ type: 'BB_PAYMENT_READY', channelId: 'c1' }, 'c1')).toBe(true);
    expect(isPaymentFrameMessage({ type: 'BB_PAYMENT_READY', channelId: 'c1' }, 'c2')).toBe(false);
    expect(
      isPaymentFrameMessage(
        { type: 'BB_PAYMENT_CHANGE', channelId: 'c1', payload: { creditCard: '1', expiry: '2', cvv: '3' } },
        'c1',
      ),
    ).toBe(true);
    expect(isPaymentFrameMessage({ type: 'BB_PAYMENT_CHANGE', channelId: 'c1', payload: {} }, 'c1')).toBe(false);
    expect(
      isParentPaymentMessage(
        { type: 'BB_PAYMENT_META', channelId: 'c1', errors: { cvv: 'bad' }, injectA11yViolations: false },
        'c1',
      ),
    ).toBe(true);
    expect(
      isParentPaymentMessage(
        { type: 'BB_PAYMENT_META', channelId: 'c1', errors: { unknown: 'x' }, injectA11yViolations: false },
        'c1',
      ),
    ).toBe(false);
    expect(isThreeDSFrameMessage({ type: 'BB_3DS_RESULT', channelId: 'c1', status: 'invalid' }, 'c1')).toBe(false);
    expect(
      isParentThreeDSMessage({ type: 'BB_3DS_INIT', channelId: 'c1', maskedCard: '****', totalFormatted: '$1' }, 'c1'),
    ).toBe(true);
    expect(
      extractPaymentData({ creditCard: '1', expiry: '2', cvv: '3', extra: 'x' } as unknown as {
        creditCard: string;
        expiry: string;
        cvv: string;
      }),
    ).toEqual({ creditCard: '1', expiry: '2', cvv: '3' });
  });
});
