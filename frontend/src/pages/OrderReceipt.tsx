import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import type { Order } from '@buggybooks/types';
import { copyTextToClipboard, triggerBlobDownload } from '../utils/receiptActions';

export default function OrderReceipt() {
  const { id = '' } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isPopup = searchParams.get('view') === 'popup';

  const trimmedId = id.trim();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [fetchedId, setFetchedId] = useState<string | null>(null);
  const [downloadingFormat, setDownloadingFormat] = useState<'csv' | 'pdf' | null>(null);
  const [actionError, setActionError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!trimmedId) {
      return;
    }
    let ignore = false;

    api.getOrderById(trimmedId)
      .then((data) => {
        if (!ignore) {
          setOrder(data);
          setError('');
          setFetchedId(trimmedId);
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          setOrder(null);
          setError(err instanceof Error ? err.message : 'Unable to load order receipt');
          setFetchedId(trimmedId);
        }
      });

    return () => {
      ignore = true;
    };
  }, [trimmedId]);

  const loading = Boolean(trimmedId) && fetchedId !== trimmedId;
  const displayError = !trimmedId ? 'Invalid order ID.' : error;

  const handleCopyOrderId = async () => {
    if (!order) return;
    const copied = await copyTextToClipboard(order.id);
    setCopyStatus(copied ? 'Copied!' : 'Copy failed');
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyStatus('');
    }, 2500);
  };

  const handleDownload = async (format: 'csv' | 'pdf') => {
    if (!order || downloadingFormat) return;
    setActionError('');
    setDownloadingFormat(format);
    try {
      const { blob, filename } = await api.downloadOrderReceipt(order.id, format);
      triggerBlobDownload(blob, filename);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : `Failed to download ${format.toUpperCase()} receipt`);
    } finally {
      setDownloadingFormat(null);
    }
  };

  if (loading) {
    return (
      <div className="order-receipt-container" id="order-receipt-loading">
        <div className="order-receipt-card">
          <p>Loading order receipt...</p>
        </div>
      </div>
    );
  }

  if (displayError || !order) {
    return (
      <div className="order-receipt-container">
        <div className="order-receipt-card">
          <h1>Order Receipt</h1>
          <div id="order-receipt-error" className="error-banner" role="alert">
            {displayError || 'Order not found.'}
          </div>
          <div className="receipt-actions-bar">
            <Link to="/profile" id="receipt-back-profile-link" className="submit-action-btn secondary-x2">
              Back to Profile
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const formattedDate = Number.isNaN(Date.parse(order.date))
    ? order.date
    : new Date(order.date).toLocaleString();

  return (
    <div className="order-receipt-container" id="order-receipt-page">
      <div className="order-receipt-card">
        <div className="receipt-header-row">
          <div>
            <h1>Order Receipt</h1>
            <p className="receipt-subtitle">Official BuggyBooks purchase record</p>
          </div>
          <span id="receipt-view-badge" className="receipt-view-badge">
            {isPopup ? 'Popup Window' : 'Printable View'}
          </span>
        </div>

        <dl className="receipt-meta-grid">
          <div className="receipt-meta-item">
            <dt>Order ID</dt>
            <dd>
              <code id="receipt-order-id">{order.id}</code>
            </dd>
          </div>
          <div className="receipt-meta-item">
            <dt>Customer</dt>
            <dd id="receipt-customer-name">{order.customerName}</dd>
          </div>
          <div className="receipt-meta-item">
            <dt>Date</dt>
            <dd id="receipt-order-date">{formattedDate}</dd>
          </div>
          <div className="receipt-meta-item">
            <dt>Total</dt>
            <dd id="receipt-order-total" className="receipt-total-value">
              ${order.total.toFixed(2)}
            </dd>
          </div>
        </dl>

        <table className="receipt-items-table" id="receipt-items-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Author</th>
              <th className="receipt-price-col">Price</th>
            </tr>
          </thead>
          <tbody>
            {order.items.length === 0 ? (
              <tr>
                <td colSpan={3}>No items recorded.</td>
              </tr>
            ) : (
              order.items.map((item, idx) => (
                <tr key={`${item.id}-${idx}`}>
                  <td>{item.title}</td>
                  <td>{item.author}</td>
                  <td className="receipt-price-col">${item.price.toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {actionError && (
          <div id="receipt-action-error" className="error-banner" role="alert">
            {actionError}
          </div>
        )}

        <div className="receipt-actions-bar">
          <button
            type="button"
            id="receipt-copy-id-btn"
            className="submit-action-btn secondary-x2"
            onClick={() => void handleCopyOrderId()}
          >
            Copy Order ID
          </button>
          {copyStatus && (
            <span id="receipt-copy-status" className="order-copy-status" role="status">
              {copyStatus}
            </span>
          )}
          <button
            type="button"
            id="receipt-download-csv-btn"
            className="submit-action-btn secondary-x2"
            disabled={downloadingFormat !== null}
            onClick={() => void handleDownload('csv')}
          >
            {downloadingFormat === 'csv' ? 'Downloading CSV...' : 'Download CSV'}
          </button>
          <button
            type="button"
            id="receipt-download-pdf-btn"
            className="submit-action-btn primary-x2"
            disabled={downloadingFormat !== null}
            onClick={() => void handleDownload('pdf')}
          >
            {downloadingFormat === 'pdf' ? 'Downloading PDF...' : 'Download PDF'}
          </button>
          <button
            type="button"
            id="receipt-print-btn"
            className="submit-action-btn secondary-x2"
            onClick={() => window.print()}
          >
            Print
          </button>
          {isPopup && (
            <button
              type="button"
              id="receipt-close-btn"
              className="submit-action-btn secondary-x2"
              onClick={() => window.close()}
            >
              Close Window
            </button>
          )}
          <Link to="/profile" id="receipt-back-profile-link" className="submit-action-btn secondary-x2">
            Back to Profile
          </Link>
        </div>
      </div>
    </div>
  );
}
