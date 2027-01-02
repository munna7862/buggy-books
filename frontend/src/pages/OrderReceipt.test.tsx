import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import OrderReceipt from './OrderReceipt';
import { api } from '../api';
import * as receiptActions from '../utils/receiptActions';

vi.mock('../api', () => ({
  api: {
    getOrderById: vi.fn(),
    downloadOrderReceipt: vi.fn(),
  },
}));

describe('OrderReceipt Page', () => {
  const sampleOrder = {
    id: 'ord-test-123',
    customerName: 'Ada Lovelace',
    date: '2027-01-02T10:00:00.000Z',
    total: 29.98,
    items: [
      { id: '1', title: 'Clean Code Chaos', author: 'Robert C. Bug', price: 19.99, description: 'Test', image: '' },
      { id: '2', title: 'Flaky Tests 101', author: 'Jane Doe', price: 9.99, description: 'Test', image: '' },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function renderAt(initialEntry: string) {
    return render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/orders/:id/receipt" element={<OrderReceipt />} />
          <Route path="/profile" element={<div>Profile Destination</div>} />
        </Routes>
      </MemoryRouter>
    );
  }

  it('renders printable order receipt details and triggers CSV/PDF downloads and copy', async () => {
    vi.mocked(api.getOrderById).mockResolvedValue(sampleOrder);
    vi.mocked(api.downloadOrderReceipt).mockResolvedValue({
      blob: new Blob(['csv'], { type: 'text/csv' }),
      filename: 'buggybooks-receipt-ord-test-123.csv',
    });
    const copySpy = vi.spyOn(receiptActions, 'copyTextToClipboard').mockResolvedValue(true);
    const downloadSpy = vi.spyOn(receiptActions, 'triggerBlobDownload').mockImplementation(() => undefined);

    renderAt('/orders/ord-test-123/receipt');

    expect(await screen.findByText('ord-test-123')).toBeInTheDocument();
    expect(screen.getByText('Printable View')).toBeInTheDocument();
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('Clean Code Chaos')).toBeInTheDocument();
    expect(screen.getByText('$29.98')).toBeInTheDocument();
    expect(document.getElementById('receipt-close-btn')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /copy order id/i }));
    await waitFor(() => {
      expect(copySpy).toHaveBeenCalledWith('ord-test-123');
      expect(screen.getByText('Copied!')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /download csv/i }));
    await waitFor(() => {
      expect(api.downloadOrderReceipt).toHaveBeenCalledWith('ord-test-123', 'csv');
      expect(downloadSpy).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /download pdf/i }));
    await waitFor(() => {
      expect(api.downloadOrderReceipt).toHaveBeenCalledWith('ord-test-123', 'pdf');
    });
  });

  it('shows Popup Window badge and Close Window button when view=popup', async () => {
    vi.mocked(api.getOrderById).mockResolvedValue(sampleOrder);
    const closeSpy = vi.spyOn(window, 'close').mockImplementation(() => undefined);

    renderAt('/orders/ord-test-123/receipt?view=popup');

    expect(await screen.findByText('Popup Window')).toBeInTheDocument();
    const closeBtn = screen.getByRole('button', { name: /close window/i });
    fireEvent.click(closeBtn);
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it('displays error banner when order lookup fails', async () => {
    vi.mocked(api.getOrderById).mockRejectedValue(new Error('Order not found'));

    renderAt('/orders/missing-id/receipt');

    expect(await screen.findByRole('alert')).toHaveTextContent('Order not found');
  });
});
