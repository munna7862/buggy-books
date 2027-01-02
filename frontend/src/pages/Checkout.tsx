import { useEffect, useRef, useState } from 'react';
import { useChaos } from '../ChaosContext';
import OrderSummary from '../components/OrderSummary';
import { useCart } from '../hooks/useCart';
import { useCheckout } from '../hooks/useCheckout';
import { api } from '../api';
import { copyTextToClipboard, openReceiptPopup, triggerBlobDownload } from '../utils/receiptActions';
import { WizardStepper } from '../components/checkout/WizardStepper';
import { ShippingStep } from '../components/checkout/ShippingStep';
import { PaymentStep } from '../components/checkout/PaymentStep';
import { ConfirmStep } from '../components/checkout/ConfirmStep';
import { ThreeDSChallengeModal } from '../components/checkout/ThreeDSChallengeModal';

export default function Checkout() {
  const { config } = useChaos();
  const injectA11yViolations = config?.injectA11yViolations;
  const usePaymentIframe = Boolean(config?.usePaymentIframe);
  const [threeDsOpen, setThreeDsOpen] = useState(false);
  const [threeDsError, setThreeDsError] = useState('');
  const [downloadingFormat, setDownloadingFormat] = useState<'csv' | 'pdf' | null>(null);
  const [receiptActionError, setReceiptActionError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const copyTimerRef = useRef<number | null>(null);

  const { total, refreshCart } = useCart();
  const {
    shippingData,
    paymentData,
    step,
    errors,
    status,
    orderId,
    updateShipping,
    updatePayment,
    handleNextStep,
    handleBackStep,
    submit
  } = useCheckout({ total });

  // Refresh cart on mount to get current total
  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (usePaymentIframe) {
      setThreeDsError('');
      setThreeDsOpen(true);
      return;
    }
    submit();
  };

  const handleCopyOrderId = async () => {
    if (!orderId) return;
    const copied = await copyTextToClipboard(orderId);
    setCopyStatus(copied ? 'Copied!' : 'Copy failed');
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyStatus('');
    }, 2500);
  };

  const handleDownloadReceipt = async (format: 'csv' | 'pdf') => {
    if (!orderId || downloadingFormat) return;
    setReceiptActionError('');
    setDownloadingFormat(format);
    try {
      const { blob, filename } = await api.downloadOrderReceipt(orderId, format);
      triggerBlobDownload(blob, filename);
    } catch (err: unknown) {
      setReceiptActionError(err instanceof Error ? err.message : `Failed to download ${format.toUpperCase()} receipt`);
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handleOpenPopup = () => {
    if (!orderId) return;
    setReceiptActionError('');
    const popup = openReceiptPopup(orderId);
    if (!popup) {
      setReceiptActionError('Popup blocked by browser. Please allow popups or open in a new tab.');
    }
  };

  if (status === 'success') {
    return (
      <div className="payment-success-card">
        <h2>🎉 Payment Successful!</h2>
        <p>Thank you for your order. Your books are being prepared for shipping.</p>

        {orderId && (
          <div className="order-confirmation-actions">
            <div className="order-id-bar">
              <span className="order-id-label">Order ID:</span>
              <code id="order-confirmation-id">{orderId}</code>
              <button
                type="button"
                id="copy-order-id-btn"
                className="order-copy-btn"
                onClick={() => void handleCopyOrderId()}
              >
                Copy Order ID
              </button>
              {copyStatus && (
                <span id="copy-order-id-status" className="order-copy-status" role="status">
                  {copyStatus}
                </span>
              )}
            </div>

            <div className="order-action-grid">
              <button
                type="button"
                id="download-receipt-csv-btn"
                className="submit-action-btn secondary-x2"
                disabled={downloadingFormat !== null}
                onClick={() => void handleDownloadReceipt('csv')}
              >
                {downloadingFormat === 'csv' ? 'Downloading CSV...' : 'Download CSV Receipt'}
              </button>
              <button
                type="button"
                id="download-receipt-pdf-btn"
                className="submit-action-btn primary-x2"
                disabled={downloadingFormat !== null}
                onClick={() => void handleDownloadReceipt('pdf')}
              >
                {downloadingFormat === 'pdf' ? 'Downloading PDF...' : 'Download PDF Receipt'}
              </button>
              <a
                id="open-receipt-tab-link"
                href={`/orders/${encodeURIComponent(orderId)}/receipt`}
                target="_blank"
                rel="noopener noreferrer"
                className="submit-action-btn secondary-x2"
              >
                Open Printable Receipt (New Tab)
              </a>
              <button
                type="button"
                id="open-receipt-popup-btn"
                className="submit-action-btn secondary-x2"
                onClick={handleOpenPopup}
              >
                Open Receipt Popup
              </button>
            </div>

            {receiptActionError && (
              <div id="receipt-action-error" className="error-banner" role="alert">
                {receiptActionError}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="checkout-wizard-container">
      <h1>Checkout</h1>
      
      {/* Wizard Stepper Progress Bar */}
      <WizardStepper step={step} />

      <OrderSummary total={total} />

      {status === 'error' && (
        <div className="error-banner">
          Payment processing failed due to server error (Intentionally Flaky API). Please try again.
        </div>
      )}

      {threeDsError && (
        <div id="three-ds-error-banner" className="error-banner" role="alert">
          {threeDsError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="form-container-xyz">
        {step === 1 && (
          <ShippingStep 
            data={shippingData} 
            errors={errors} 
            onChange={updateShipping} 
            injectA11yViolations={injectA11yViolations} 
          />
        )}

        {step === 2 && (
          <PaymentStep 
            data={paymentData} 
            errors={errors} 
            onChange={updatePayment} 
            injectA11yViolations={injectA11yViolations} 
            usePaymentIframe={usePaymentIframe}
          />
        )}

        {step === 3 && (
          <ConfirmStep 
            shippingData={shippingData} 
            paymentData={paymentData} 
          />
        )}

        {/* Wizard Control Action Buttons */}
        <div className="wizard-actions-row">
          {step > 1 && (
            <button 
              type="button" 
              id="wizard-back-btn"
              onClick={() => {
                setThreeDsOpen(false);
                setThreeDsError('');
                handleBackStep();
              }}
              className="submit-action-btn secondary-x2"
              disabled={status === 'loading'}
            >
              Back
            </button>
          )}

          {step < 3 ? (
            <button
              key="wizard-next"
              type="button"
              id="wizard-next-btn"
              onClick={handleNextStep}
              className="submit-action-btn primary-x2"
              style={{ marginLeft: 'auto' }}
            >
              Next Step
            </button>
          ) : (
            <button
              key="wizard-submit"
              type="submit"
              name="btn_submit_rnd"
              className="submit-action-btn primary-x2"
              style={{ marginLeft: 'auto' }}
              disabled={status === 'loading'}
            >
              {status === 'loading' ? (
                <><span className="spinner"></span> Processing...</>
              ) : 'Complete Payment'}
            </button>
          )}
        </div>
      </form>

      {threeDsOpen && (
        <ThreeDSChallengeModal
          cardNumber={paymentData.creditCard}
          total={total}
          onApproved={() => {
            setThreeDsOpen(false);
            setThreeDsError('');
            void submit();
          }}
          onCancelled={() => {
            setThreeDsOpen(false);
            setThreeDsError('3D Secure verification was cancelled. Please try again.');
          }}
        />
      )}
    </div>
  );
}
