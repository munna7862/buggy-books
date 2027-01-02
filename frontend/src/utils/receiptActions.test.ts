import { describe, it, expect, vi, afterEach } from 'vitest';
import { copyTextToClipboard, openReceiptPopup, triggerBlobDownload } from './receiptActions';

describe('receiptActions utilities', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('triggers a hidden anchor download and revokes the object URL', () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn().mockReturnValue('blob:mock-receipt-url');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true, writable: true });

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const blob = new Blob(['a,b,c'], { type: 'text/csv' });

    triggerBlobDownload(blob, 'receipt.csv');

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(document.querySelector('a[download="receipt.csv"]')).toBeNull();

    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-receipt-url');
  });

  it('copies text via navigator.clipboard and returns false on rejection or missing API', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    await expect(copyTextToClipboard('ORD-123')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('ORD-123');

    writeText.mockRejectedValueOnce(new Error('Permission denied'));
    await expect(copyTextToClipboard('ORD-123')).resolves.toBe(false);

    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    await expect(copyTextToClipboard('ORD-123')).resolves.toBe(false);
  });

  it('opens same-origin receipt popup with encoded order ID and expected target', () => {
    const fakeWindow = { closed: false } as Window;
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(fakeWindow);

    const popup = openReceiptPopup('ord/123 45');
    expect(popup).toBe(fakeWindow);
    expect(openSpy).toHaveBeenCalledWith(
      '/orders/ord%2F123%2045/receipt?view=popup',
      'buggybooks_receipt_popup',
      'width=720,height=840,resizable=yes,scrollbars=yes',
    );
  });
});
