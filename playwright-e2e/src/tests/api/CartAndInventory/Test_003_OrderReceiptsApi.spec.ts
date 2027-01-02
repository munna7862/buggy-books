import { randomBytes } from 'crypto';
import { test, expect } from '@playwright/test';
import { envConfig } from '../../../config/env.config';
import TestData from '../../../test-data/api/CartAndInventory/Test_003_OrderReceiptsApi.json';

test.describe('Order Detail & Receipt Download API', () => {
  let sessionId = '';

  test.beforeEach(async ({ request }) => {
    sessionId = `rec-api-${Date.now()}-${randomBytes(4).toString('hex')}`;
    const resetRes = await request.post(`${envConfig.apiBaseUrl}/api/test/reset`, {
      headers: { 'x-test-session-id': sessionId },
    });
    expect(resetRes.status()).toBe(200);

    const configRes = await request.post(`${envConfig.apiBaseUrl}/api/test/config`, {
      headers: { 'x-test-session-id': sessionId },
      data: { checkoutFailureRate: 0, inventoryLockingRate: 0 },
    });
    expect(configRes.status()).toBe(200);
  });

  test.afterEach(async ({ request }) => {
    if (sessionId) {
      await request.delete(`${envConfig.apiBaseUrl}/api/test/session/${sessionId}`);
      sessionId = '';
    }
  });

  test('API_REC_01: Order Detail & Receipt CSV/PDF Download Contract, Formula Sanitization, and Format Validation @smoke @regression', async ({ request }) => {
    const headers = { 'x-test-session-id': sessionId };
    const username = `${TestData.USER_PREFIX}${Date.now()}_${randomBytes(3).toString('hex')}`;

    const regRes = await request.post(`${envConfig.apiBaseUrl}/api/register`, {
      headers,
      data: { username, password: TestData.PASSWORD, fullName: `Full ${username}` },
    });
    expect(regRes.status()).toBe(201);
    const { token } = (await regRes.json()) as { token: string };
    const authHeaders = { ...headers, Authorization: `Bearer ${token}` };

    const addCartRes = await request.post(`${envConfig.apiBaseUrl}/api/cart`, {
      headers: authHeaders,
      data: { bookId: TestData.BOOK_ID },
    });
    expect(addCartRes.status()).toBe(200);

    const checkoutRes = await request.post(`${envConfig.apiBaseUrl}/api/checkout/process`, {
      headers: authHeaders,
      data: TestData.FORMULA_CUSTOMER,
    });
    expect(checkoutRes.status()).toBe(200);
    const { orderId } = (await checkoutRes.json()) as { orderId: string };
    expect(orderId).toBeTruthy();

    const orderRes = await request.get(`${envConfig.apiBaseUrl}/api/orders/${orderId}`, {
      headers: authHeaders,
    });
    expect(orderRes.status()).toBe(200);
    const order = (await orderRes.json()) as { id: string; customerName: string; items: unknown[] };
    expect(order.id).toBe(orderId);
    expect(order.items.length).toBe(1);

    const csvRes = await request.get(`${envConfig.apiBaseUrl}/api/orders/${orderId}/receipt?format=csv`, {
      headers: authHeaders,
    });
    expect(csvRes.status()).toBe(200);
    expect(csvRes.headers()['content-type']).toContain('text/csv');
    expect(csvRes.headers()['content-disposition']).toBe(`attachment; filename="buggybooks-receipt-${orderId}.csv"`);
    expect(csvRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(csvRes.headers()['cache-control']).toBe('no-store');
    const csvText = await csvRes.text();
    expect(csvText).toContain(TestData.EXPECTED_CSV_HEADER);
    expect(csvText).toContain("'=SUM(1,2) +cmd");

    const pdfRes = await request.get(`${envConfig.apiBaseUrl}/api/orders/${orderId}/receipt?format=pdf`, {
      headers: authHeaders,
    });
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()['content-type']).toContain('application/pdf');
    expect(pdfRes.headers()['content-disposition']).toBe(`attachment; filename="buggybooks-receipt-${orderId}.pdf"`);
    expect(pdfRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(pdfRes.headers()['cache-control']).toBe('no-store');
    const pdfBuffer = await pdfRes.body();
    const pdfText = pdfBuffer.toString('latin1');
    expect(pdfText.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdfText).toContain('xref\n');
    expect(pdfText).toContain('%%EOF\n');
    expect(pdfText).toContain(`Order ID: ${orderId}`);

    const invalidRes = await request.get(
      `${envConfig.apiBaseUrl}/api/orders/${orderId}/receipt?format=${TestData.INVALID_FORMAT}`,
      { headers: authHeaders },
    );
    expect(invalidRes.status()).toBe(400);
  });

  test('API_REC_02: Order Receipt Auth Guard (401) and Cross-User IDOR Protection (404) @regression', async ({ request }) => {
    const headers = { 'x-test-session-id': sessionId };

    expect((await request.get(`${envConfig.apiBaseUrl}/api/orders/fake-order`, { headers })).status()).toBe(401);
    expect((await request.get(`${envConfig.apiBaseUrl}/api/orders/fake-order/receipt?format=csv`, { headers })).status()).toBe(401);

    const ownerName = `${TestData.USER_PREFIX}owner_${Date.now()}_${randomBytes(3).toString('hex')}`;
    const otherName = `${TestData.USER_PREFIX}other_${Date.now()}_${randomBytes(3).toString('hex')}`;

    const ownerReg = await request.post(`${envConfig.apiBaseUrl}/api/register`, {
      headers,
      data: { username: ownerName, password: TestData.PASSWORD, fullName: 'Owner User' },
    });
    expect(ownerReg.status()).toBe(201);
    const ownerToken = ((await ownerReg.json()) as { token: string }).token;

    const otherReg = await request.post(`${envConfig.apiBaseUrl}/api/register`, {
      headers,
      data: { username: otherName, password: TestData.PASSWORD, fullName: 'Other User' },
    });
    expect(otherReg.status()).toBe(201);
    const otherToken = ((await otherReg.json()) as { token: string }).token;

    const ownerHeaders = { ...headers, Authorization: `Bearer ${ownerToken}` };
    const otherHeaders = { ...headers, Authorization: `Bearer ${otherToken}` };

    expect((await request.post(`${envConfig.apiBaseUrl}/api/cart`, {
      headers: ownerHeaders,
      data: { bookId: TestData.BOOK_ID },
    })).status()).toBe(200);

    const checkoutRes = await request.post(`${envConfig.apiBaseUrl}/api/checkout/process`, {
      headers: ownerHeaders,
      data: TestData.PDF_SPECIAL_CUSTOMER,
    });
    expect(checkoutRes.status()).toBe(200);
    const { orderId } = (await checkoutRes.json()) as { orderId: string };

    expect((await request.get(`${envConfig.apiBaseUrl}/api/orders/${orderId}`, { headers: otherHeaders })).status()).toBe(404);
    expect((await request.get(`${envConfig.apiBaseUrl}/api/orders/${orderId}/receipt?format=pdf`, { headers: otherHeaders })).status()).toBe(404);
  });
});
