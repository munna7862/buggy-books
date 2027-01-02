import { describe, it, expect, vi, afterEach } from 'vitest';
import { api } from '../api';

describe('api.downloadOrderReceipt', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects empty orderId before calling fetch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await expect(api.downloadOrderReceipt('   ', 'csv')).rejects.toThrow('orderId is required');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('parses quoted Content-Disposition filename and strips unsafe path characters', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('a,b', {
        status: 200,
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename="../evil/receipt.csv"',
        },
      }),
    );

    const result = await api.downloadOrderReceipt('ord-1', 'csv');
    expect(result.filename).toBe('.._evil_receipt.csv');
    expect(await result.blob.text()).toBe('a,b');
  });

  it('falls back to sanitized orderId filename when Content-Disposition is missing', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('%PDF-1.4', { status: 200, headers: { 'Content-Type': 'application/pdf' } }),
    );

    const result = await api.downloadOrderReceipt('ord/bad?id', 'pdf');
    expect(result.filename).toBe('buggybooks-receipt-ordbadid.pdf');
  });

  it('retries once after silent token refresh on 401', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response('ok-csv', {
          status: 200,
          headers: { 'Content-Disposition': 'attachment; filename="ok.csv"' },
        }),
      );

    const result = await api.downloadOrderReceipt('ord-ref', 'csv');
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(String(fetchSpy.mock.calls[1][0])).toContain('/auth/refresh');
    expect(result.filename).toBe('ok.csv');
  });

  it('calls unauthorized handler when silent refresh fails', async () => {
    const onUnauthorized = vi.fn();
    api.onUnauthorized(onUnauthorized);
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Expired' }), { status: 401 }));

    await expect(api.downloadOrderReceipt('ord-exp', 'pdf')).rejects.toThrow('Session expired');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    api.onUnauthorized(null);
  });

  it('surfaces JSON and non-JSON error responses', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Order not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response('Bad Gateway', {
          status: 502,
          headers: { 'Content-Type': 'text/plain' },
        }),
      );

    await expect(api.downloadOrderReceipt('missing', 'csv')).rejects.toThrow('Order not found');
    await expect(api.downloadOrderReceipt('err', 'pdf')).rejects.toThrow('status 502');
  });
});
