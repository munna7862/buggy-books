import { useEffect, useRef, useState } from 'react';
import type { PaymentData, ValidationErrors } from '../../utils/validators';
import {
  createFrameChannelId,
  extractPaymentData,
  isPaymentFrameMessage,
} from './paymentIframeProtocol';

interface PaymentIframeFormProps {
  data: PaymentData;
  errors: ValidationErrors;
  onChange: (fields: Partial<PaymentData>) => void;
  injectA11yViolations?: boolean;
}

export function PaymentIframeForm({
  data,
  errors,
  onChange,
  injectA11yViolations = false,
}: PaymentIframeFormProps) {
  const [channelId] = useState<string>(() => createFrameChannelId('pay'));
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const isFrameReadyRef = useRef<boolean>(false);

  const latestDataRef = useRef<PaymentData>(data);
  const latestErrorsRef = useRef<ValidationErrors>(errors);
  const latestA11yRef = useRef<boolean>(injectA11yViolations);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    latestDataRef.current = data;
    latestErrorsRef.current = errors;
    latestA11yRef.current = injectA11yViolations;
    onChangeRef.current = onChange;
  }, [data, errors, injectA11yViolations, onChange]);

  useEffect(() => {
    isFrameReadyRef.current = false;

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const targetWindow = iframeRef.current?.contentWindow;
      if (!targetWindow || event.source !== targetWindow) return;
      if (!isPaymentFrameMessage(event.data, channelId)) return;

      if (event.data.type === 'BB_PAYMENT_READY') {
        isFrameReadyRef.current = true;
        targetWindow.postMessage(
          {
            type: 'BB_PAYMENT_SYNC',
            channelId,
            data: latestDataRef.current,
            errors: latestErrorsRef.current,
            injectA11yViolations: latestA11yRef.current,
          },
          window.location.origin,
        );
      } else if (event.data.type === 'BB_PAYMENT_CHANGE') {
        onChangeRef.current(extractPaymentData(event.data.payload));
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [channelId]);

  useEffect(() => {
    if (!isFrameReadyRef.current) return;
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow) return;

    targetWindow.postMessage(
      {
        type: 'BB_PAYMENT_META',
        channelId,
        errors,
        injectA11yViolations,
      },
      window.location.origin,
    );
  }, [errors, injectA11yViolations, channelId]);

  return (
    <div className="payment-iframe-container" data-testid="payment-iframe-container">
      <iframe
        ref={iframeRef}
        id="payment-card-iframe"
        name="payment-card-iframe"
        title="Secure Payment Card Form"
        className="payment-iframe"
        src={`/embed/payment-frame?channel=${encodeURIComponent(channelId)}`}
      />
    </div>
  );
}
