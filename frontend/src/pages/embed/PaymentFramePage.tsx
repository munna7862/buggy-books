import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { PaymentData, ValidationErrors } from '../../utils/validators';
import { isParentPaymentMessage } from '../../components/checkout/paymentIframeProtocol';

export default function PaymentFramePage() {
  const [searchParams] = useSearchParams();
  const channelId = searchParams.get('channel') ?? '';

  const [formData, setFormData] = useState<PaymentData>({
    creditCard: '',
    expiry: '',
    cvv: '',
  });
  const formDataRef = useRef<PaymentData>({
    creditCard: '',
    expiry: '',
    cvv: '',
  });
  const dirtyFieldsRef = useRef<Set<keyof PaymentData>>(new Set());
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [injectA11yViolations, setInjectA11yViolations] = useState<boolean>(false);

  useEffect(() => {
    if (!channelId) return;

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== window.parent) return;
      if (!isParentPaymentMessage(event.data, channelId)) return;

      if (event.data.type === 'BB_PAYMENT_SYNC') {
        const merged: PaymentData = {
          creditCard: dirtyFieldsRef.current.has('creditCard')
            ? formDataRef.current.creditCard
            : event.data.data.creditCard,
          expiry: dirtyFieldsRef.current.has('expiry')
            ? formDataRef.current.expiry
            : event.data.data.expiry,
          cvv: dirtyFieldsRef.current.has('cvv')
            ? formDataRef.current.cvv
            : event.data.data.cvv,
        };
        formDataRef.current = merged;
        setFormData(merged);
        setErrors(event.data.errors);
        setInjectA11yViolations(event.data.injectA11yViolations);
      } else if (event.data.type === 'BB_PAYMENT_META') {
        setErrors(event.data.errors);
        setInjectA11yViolations(event.data.injectA11yViolations);
      }
    };

    window.addEventListener('message', handleMessage);

    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        { type: 'BB_PAYMENT_READY', channelId },
        window.location.origin,
      );
    }

    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [channelId]);

  const updateField = (field: keyof PaymentData, value: string) => {
    dirtyFieldsRef.current.add(field);
    const nextData: PaymentData = {
      ...formDataRef.current,
      [field]: value,
    };
    formDataRef.current = nextData;
    setFormData(nextData);

    if (channelId && window.parent && window.parent !== window) {
      window.parent.postMessage(
        { type: 'BB_PAYMENT_CHANGE', channelId, payload: nextData },
        window.location.origin,
      );
    }
  };

  return (
    <div className="embed-frame-shell" id="payment-frame-root">
      <div className="iframe-security-badge">🔒 Isolated Payment Frame</div>

      <div className="input-group-rnd-9182">
        <label
          className="lbl-t1"
          {...(!injectA11yViolations ? { htmlFor: 'iframe-card-number' } : {})}
        >
          Credit Card Number
        </label>
        <input
          type="text"
          id="iframe-card-number"
          name="iframe_cc_num"
          value={formData.creditCard}
          onChange={(e) => updateField('creditCard', e.target.value)}
          placeholder="16-digit card number"
          className={`input-field-general secure-field ${errors.creditCard ? 'input-error' : ''}`}
          required
        />
        {errors.creditCard && <span className="field-error-msg">{errors.creditCard}</span>}
      </div>

      <div className="embed-frame-grid">
        <div className="input-group-rnd-9182">
          <label
            className="lbl-t1"
            {...(!injectA11yViolations ? { htmlFor: 'iframe-card-expiry' } : {})}
          >
            Expiry (MM/YY)
          </label>
          <input
            type="text"
            id="iframe-card-expiry"
            name="iframe_cc_exp"
            value={formData.expiry}
            onChange={(e) => updateField('expiry', e.target.value)}
            placeholder="MM/YY"
            className={`input-field-general ${errors.expiry ? 'input-error' : ''}`}
            required
          />
          {errors.expiry && <span className="field-error-msg">{errors.expiry}</span>}
        </div>

        <div className="input-group-rnd-9182">
          <label
            className="lbl-t1"
            {...(!injectA11yViolations ? { htmlFor: 'iframe-card-cvv' } : {})}
          >
            CVV
          </label>
          <input
            type="text"
            id="iframe-card-cvv"
            name="iframe_cc_cvv"
            value={formData.cvv}
            onChange={(e) => updateField('cvv', e.target.value)}
            placeholder="3 digits"
            className={`input-field-general ${errors.cvv ? 'input-error' : ''}`}
            required
          />
          {errors.cvv && <span className="field-error-msg">{errors.cvv}</span>}
        </div>
      </div>
    </div>
  );
}
