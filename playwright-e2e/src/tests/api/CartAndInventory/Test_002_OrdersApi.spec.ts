import { test, expect } from '@playwright/test';
import * as path from 'path';
import { randomBytes } from 'crypto';
import { envConfig } from '../../../config/env.config';
import { CommonFunctions } from '../../../utils/common.util';

const commonUtil = new CommonFunctions();

type OrdersApiTestData = {
  checkoutDetails: {
    firstName: string;
    lastName: string;
    cardNumber: string;
  };
  bookId: string;
};

const testDataPath = path.join(__dirname, '../../../test-data/api/CartAndInventory/Test_002_OrdersApi.json');
const TestData = require(testDataPath) as OrdersApiTestData;

function uniqueUsername(prefix: string = 'api_orders_user'): string {
  const timestamp = Date.now();
  const randomSuffix = randomBytes(4).toString('hex');
  return `${prefix}_${timestamp}_${randomSuffix}`;
}

test.describe('Orders API Endpoint', () => {
  let sessionId = '';

  test.beforeEach(async ({ request }) => {
    sessionId = `ord-api-${Date.now()}-${randomBytes(4).toString('hex')}`;
    const resetRes = await request.post(`${envConfig.apiBaseUrl}/api/test/reset`, {
      headers: { 'x-test-session-id': sessionId }
    });
    expect(resetRes.status()).toBe(200);
  });

  test.afterEach(async ({ request }) => {
    if (sessionId) {
      await request.delete(`${envConfig.apiBaseUrl}/api/test/session/${sessionId}`);
      sessionId = '';
    }
  });

  test('API_ORD_01: Authenticate user, complete checkout via API, and verify GET /api/orders history response @smoke @regression', async ({ request }) => {

    const username = uniqueUsername();
    const password = 'Password123!';
    const apiBase = envConfig.apiBaseUrl;
    const sessionHeaders = { 'x-test-session-id': sessionId };

    await test.step('Register and authenticate new user session via API', async () => {
      const regRes = await request.post(`${apiBase}/api/register`, {
        headers: sessionHeaders,
        data: { username, password, fullName: 'API Orders User' }
      });
      expect(regRes.status()).toBe(201);
    });

    await test.step('Add book to cart and process checkout via API', async () => {
      const addRes = await request.post(`${apiBase}/api/cart`, {
        headers: { ...sessionHeaders, 'x-bypass-csrf': 'true' },
        data: { bookId: TestData.bookId }
      });
      expect(addRes.status()).toBe(200);

      const checkoutRes = await request.post(`${apiBase}/api/checkout/process`, {
        headers: { ...sessionHeaders, 'x-bypass-csrf': 'true' },
        data: TestData.checkoutDetails
      });
      expect(checkoutRes.status()).toBe(200);
    });

    await test.step('Fetch GET /api/orders and verify orders list payload', async () => {
      const ordersRes = await request.get(`${apiBase}/api/orders`, {
        headers: sessionHeaders
      });
      expect(ordersRes.status()).toBe(200);
      const orders = await ordersRes.json();
      expect(Array.isArray(orders)).toBe(true);
      expect(orders.length).toBeGreaterThan(0);
      await commonUtil.logMessage(
        'INFO',
        'Verifying GET /api/orders returns 200 OK and non-empty array of placed orders'
      );
    });
  });

});
