import { useEffect, useRef, useState } from 'react';
import {
  createFrameChannelId,
  isThreeDSFrameMessage,
} from './paymentIframeProtocol';

interface ThreeDSChallengeModalProps {
  cardNumber: string;
  total: number;
  onApproved: () => void;
  onCancelled: () => void;
}

export function ThreeDSChallengeModal({
  cardNumber,
  total,
  onApproved,
  onCancelled,
}: ThreeDSChallengeModalProps) {
  const [channelId] = useState<string>(() => createFrameChannelId('3ds'));
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const settledRef = useRef<boolean>(false);

  const cleanedDigits = cardNumber.replace(/\s+/g, '');
  const maskedCard = `**** **** **** ${cleanedDigits.slice(-4) || '****'}`;
  const totalFormatted = `$${total.toFixed(2)}`;

  const latestMaskedCardRef = useRef<string>(maskedCard);
  const latestTotalRef = useRef<string>(totalFormatted);
  const onApprovedRef = useRef(onApproved);
  const onCancelledRef = useRef(onCancelled);

  useEffect(() => {
    latestMaskedCardRef.current = maskedCard;
    latestTotalRef.current = totalFormatted;
    onApprovedRef.current = onApproved;
    onCancelledRef.current = onCancelled;
  }, [maskedCard, totalFormatted, onApproved, onCancelled]);

  useEffect(() => {
    settledRef.current = false;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    iframeRef.current?.focus();

    const settle = (status: 'approved' | 'cancelled') => {
      if (settledRef.current) return;
      settledRef.current = true;
      if (status === 'approved') {
        onApprovedRef.current();
      } else {
        onCancelledRef.current();
      }
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const targetWindow = iframeRef.current?.contentWindow;
      if (!targetWindow || event.source !== targetWindow) return;
      if (!isThreeDSFrameMessage(event.data, channelId)) return;

      if (event.data.type === 'BB_3DS_READY') {
        targetWindow.postMessage(
          {
            type: 'BB_3DS_INIT',
            channelId,
            maskedCard: latestMaskedCardRef.current,
            totalFormatted: latestTotalRef.current,
          },
          window.location.origin,
        );
      } else if (event.data.type === 'BB_3DS_RESULT') {
        settle(event.data.status);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        settle('cancelled');
      }
    };

    window.addEventListener('message', handleMessage);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('message', handleMessage);
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [channelId]);

  return (
    <div className="three-ds-modal-backdrop">
      <div
        id="three-ds-modal"
        className="three-ds-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="3D Secure Verification"
      >
        <iframe
          ref={iframeRef}
          id="payment-3ds-iframe"
          name="payment-3ds-iframe"
          title="3D Secure Verification Challenge"
          className="three-ds-iframe"
          tabIndex={-1}
          src={`/embed/three-ds-frame?channel=${encodeURIComponent(channelId)}`}
        />
      </div>
    </div>
  );
}
