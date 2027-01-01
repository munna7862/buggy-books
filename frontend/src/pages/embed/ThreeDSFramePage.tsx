import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  isParentThreeDSMessage,
  THREE_DS_DEMO_OTP,
} from '../../components/checkout/paymentIframeProtocol';

export default function ThreeDSFramePage() {
  const [searchParams] = useSearchParams();
  const channelId = searchParams.get('channel') ?? '';

  const [maskedCard, setMaskedCard] = useState<string>('**** **** **** ****');
  const [totalFormatted, setTotalFormatted] = useState<string>('$0.00');
  const [otp, setOtp] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [submitted, setSubmitted] = useState<boolean>(false);
  const submittedRef = useRef<boolean>(false);

  useEffect(() => {
    if (!channelId) return;

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== window.parent) return;
      if (!isParentThreeDSMessage(event.data, channelId)) return;

      if (event.data.type === 'BB_3DS_INIT') {
        setMaskedCard(event.data.maskedCard);
        setTotalFormatted(event.data.totalFormatted);
      }
    };

    window.addEventListener('message', handleMessage);

    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        { type: 'BB_3DS_READY', channelId },
        window.location.origin,
      );
    }

    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [channelId]);

  const postResult = (status: 'approved' | 'cancelled') => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitted(true);
    if (channelId && window.parent && window.parent !== window) {
      window.parent.postMessage(
        { type: 'BB_3DS_RESULT', channelId, status },
        window.location.origin,
      );
    }
  };

  const handleCancel = () => {
    postResult('cancelled');
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submittedRef.current) return;
    if (otp.trim() !== THREE_DS_DEMO_OTP) {
      setError('Invalid verification code. Please enter 123456.');
      return;
    }

    setError('');
    postResult('approved');
  };

  return (
    <div className="embed-frame-shell three-ds-frame-shell" id="three-ds-frame-root">
      <div className="iframe-security-badge">🛡️ Bank Security Challenge</div>
      <h2 className="three-ds-heading">3-D Secure Verification</h2>

      <div className="three-ds-meta">
        <p>
          <strong>Card:</strong> <span id="three-ds-masked-card">{maskedCard}</span>
        </p>
        <p>
          <strong>Amount:</strong> <span id="three-ds-amount">{totalFormatted}</span>
        </p>
        <p className="three-ds-hint">Enter test OTP: {THREE_DS_DEMO_OTP}</p>
      </div>

      <form onSubmit={handleSubmit} className="three-ds-form">
        <div className="input-group-rnd-9182">
          <label className="lbl-t1" htmlFor="iframe-3ds-otp">
            Verification Code
          </label>
          <input
            type="text"
            id="iframe-3ds-otp"
            name="otp_code"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) => {
              setOtp(e.target.value);
              if (error) setError('');
            }}
            placeholder="Enter 6-digit code"
            autoComplete="one-time-code"
            className={`input-field-general secure-field ${error ? 'input-error' : ''}`}
          />
          {error && (
            <span id="iframe-3ds-error" className="field-error-msg" role="alert">
              {error}
            </span>
          )}
        </div>

        <div className="three-ds-actions">
          <button
            type="button"
            id="iframe-3ds-cancel"
            className="submit-action-btn secondary-x2"
            onClick={handleCancel}
            disabled={submitted}
          >
            Cancel
          </button>
          <button
            type="submit"
            id="iframe-3ds-submit"
            className="submit-action-btn primary-x2"
            disabled={submitted}
          >
            Verify &amp; Authorize
          </button>
        </div>
      </form>
    </div>
  );
}
