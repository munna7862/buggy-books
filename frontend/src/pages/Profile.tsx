import { useEffect, useRef, useState } from 'react';
import { useProfile } from '../hooks/useProfile';
import { useOrders } from '../hooks/useOrders';
import { api } from '../api';
import { copyTextToClipboard, openReceiptPopup, triggerBlobDownload } from '../utils/receiptActions';

const BASE_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const SERVER_URL = BASE_API_URL.replace('/api', '');
const DEFAULT_AVATAR = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%23a0aec0"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>`;

export default function Profile() {
  const {
    username,
    fullName,
    avatarUrl,
    uploading,
    uploadError,
    uploadStatus,
    setUploadStatus,
    setUploadError,
    uploadAvatar
  } = useProfile();
  const { orders, loading: ordersLoading, error: ordersError } = useOrders();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState('');
  const [copiedState, setCopiedState] = useState<{ orderId: string; status: string } | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
      setUploadStatus('');
      setUploadError('');
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    try {
      await uploadAvatar(selectedFile);
      setSelectedFile(null);
      // Reset input element
      const fileInput = document.getElementById('profile-avatar-input') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
    } catch {
      // toast and uploadError are handled by the hook
    }
  };

  const handleCopyOrderId = async (orderId: string) => {
    setReceiptError('');
    const copied = await copyTextToClipboard(orderId);
    setCopiedState({ orderId, status: copied ? 'Copied!' : 'Copy failed' });
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedState(null);
    }, 2500);
  };

  const handleDownloadReceipt = async (orderId: string, format: 'csv' | 'pdf') => {
    if (downloadingKey) return;
    setReceiptError('');
    const key = `${orderId}:${format}`;
    setDownloadingKey(key);
    try {
      const { blob, filename } = await api.downloadOrderReceipt(orderId, format);
      triggerBlobDownload(blob, filename);
    } catch (err: unknown) {
      setReceiptError(err instanceof Error ? err.message : `Failed to download ${format.toUpperCase()} receipt`);
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleOpenPopup = (orderId: string) => {
    setReceiptError('');
    const popup = openReceiptPopup(orderId);
    if (!popup) {
      setReceiptError('Popup blocked by browser. Please allow popups or open in a new tab.');
    }
  };

  const resolvedAvatarSrc = avatarUrl 
    ? (avatarUrl.startsWith('http') ? avatarUrl : `${SERVER_URL}${avatarUrl}`)
    : DEFAULT_AVATAR;

  return (
    <div className="profile-page-container">
      <div className="profile-card">
        <h2>User Profile</h2>
        
        <div className="profile-avatar-wrapper">
          <img
            id="profile-avatar-preview"
            src={resolvedAvatarSrc}
            alt="Profile Avatar"
            className="profile-avatar-image"
          />
        </div>

        <div className="profile-info-section">
          <p><strong>Name:</strong> {fullName}</p>
          <p><strong>Username:</strong> {username}</p>
        </div>

        <hr style={{ borderColor: 'var(--border)', margin: '2rem 0' }} />

        <form onSubmit={handleUploadSubmit} className="profile-upload-form">
          <h3>Upload Avatar</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginBottom: '1rem' }}>
            JPEG, JPG, or PNG formats, under 2MB limit.
          </p>

          <div className="input-group-rnd-9182">
            <input
              type="file"
              name="avatar"
              id="profile-avatar-input"
              accept="image/png, image/jpeg"
              onChange={handleFileChange}
              className="input-field-file"
              required
            />
          </div>

          <button
            type="submit"
            id="profile-upload-btn"
            className="submit-action-btn primary-x2"
            disabled={uploading || !selectedFile}
            style={{ width: '100%', marginTop: '1rem' }}
          >
            {uploading ? 'Uploading Picture...' : 'Upload Image'}
          </button>

          {uploadStatus && (
            <p id="upload-status" className="upload-status-success">
              {uploadStatus}
            </p>
          )}

          {uploadError && (
            <p id="upload-error" className="upload-status-error">
              {uploadError}
            </p>
          )}
        </form>

        <hr style={{ borderColor: 'var(--border)', margin: '2rem 0' }} />

        <section id="profile-orders-section" className="profile-orders-section">
          <h3>Order History &amp; Receipts</h3>

          {receiptError && (
            <div id="profile-receipt-error" className="error-banner" role="alert">
              {receiptError}
            </div>
          )}

          {ordersLoading && <p className="profile-orders-state">Loading order history...</p>}
          {!ordersLoading && ordersError && (
            <p id="profile-orders-error" className="upload-status-error" role="alert">
              {ordersError}
            </p>
          )}
          {!ordersLoading && !ordersError && orders.length === 0 && (
            <p id="profile-orders-empty" className="profile-orders-state">
              No orders placed yet.
            </p>
          )}

          {!ordersLoading && !ordersError && orders.length > 0 && (
            <ul id="profile-orders-list" className="profile-orders-list">
              {orders.map((order) => {
                const formattedDate = Number.isNaN(Date.parse(order.date))
                  ? order.date
                  : new Date(order.date).toLocaleDateString();
                const csvKey = `${order.id}:csv`;
                const pdfKey = `${order.id}:pdf`;
                return (
                  <li key={order.id} className="profile-order-row" data-order-id={order.id}>
                    <div className="profile-order-meta">
                      <div className="profile-order-title-row">
                        <code className="profile-order-id">{order.id}</code>
                        <span className="profile-order-total">${order.total.toFixed(2)}</span>
                      </div>
                      <p className="profile-order-submeta">
                        {formattedDate} &middot; {order.customerName} &middot; {order.items.length} item{order.items.length === 1 ? '' : 's'}
                      </p>
                    </div>

                    <div className="profile-order-actions">
                      <button
                        type="button"
                        className="order-copy-btn"
                        data-testid={`copy-order-id-${order.id}`}
                        onClick={() => void handleCopyOrderId(order.id)}
                      >
                        Copy ID
                      </button>
                      {copiedState?.orderId === order.id && (
                        <span
                          className="order-copy-status"
                          role="status"
                          data-testid={`copy-status-${order.id}`}
                        >
                          {copiedState.status}
                        </span>
                      )}
                      <button
                        type="button"
                        className="order-action-link-btn"
                        data-testid={`download-csv-${order.id}`}
                        disabled={downloadingKey !== null}
                        onClick={() => void handleDownloadReceipt(order.id, 'csv')}
                      >
                        {downloadingKey === csvKey ? 'CSV...' : 'CSV'}
                      </button>
                      <button
                        type="button"
                        className="order-action-link-btn"
                        data-testid={`download-pdf-${order.id}`}
                        disabled={downloadingKey !== null}
                        onClick={() => void handleDownloadReceipt(order.id, 'pdf')}
                      >
                        {downloadingKey === pdfKey ? 'PDF...' : 'PDF'}
                      </button>
                      <a
                        href={`/orders/${encodeURIComponent(order.id)}/receipt`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="order-action-link-btn"
                        data-testid={`open-tab-${order.id}`}
                      >
                        New Tab
                      </a>
                      <button
                        type="button"
                        className="order-action-link-btn"
                        data-testid={`open-popup-${order.id}`}
                        onClick={() => handleOpenPopup(order.id)}
                      >
                        Popup
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
