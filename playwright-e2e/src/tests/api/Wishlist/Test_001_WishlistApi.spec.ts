import crypto from 'crypto';
import { test, expect } from '@playwright/test';
import { envConfig } from '../../../config/env.config';
import TestData from '../../../test-data/api/Wishlist/Test_001_WishlistApi.json';

test.describe('Wishlist API Contract & Lifecycle', () => {
  let sessionId = '';

  test.beforeEach(async ({ request }) => {
    sessionId = `wish-api-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    await request.post(`${envConfig.apiBaseUrl}/api/test/reset`, {
      headers: { 'x-test-session-id': sessionId },
    });
  });

  test.afterEach(async ({ request }) => {
    await request.delete(`${envConfig.apiBaseUrl}/api/test/session/${sessionId}`);
  });

  test('API_WISH_01: Unauthenticated Wishlist Endpoints Return 401 Unauthorized @smoke @regression', async ({ request }) => {
    const headers = { 'x-test-session-id': sessionId };
    expect((await request.get(`${envConfig.apiBaseUrl}/api/wishlist`, { headers })).status()).toBe(401);
    expect((await request.post(`${envConfig.apiBaseUrl}/api/wishlist`, { headers, data: { bookId: '1' } })).status()).toBe(401);
    expect((await request.put(`${envConfig.apiBaseUrl}/api/wishlist/reorder`, { headers, data: { bookIds: ['1'] } })).status()).toBe(401);
    expect((await request.post(`${envConfig.apiBaseUrl}/api/wishlist/1/move-to-cart`, { headers })).status()).toBe(401);
    expect((await request.delete(`${envConfig.apiBaseUrl}/api/wishlist/1`, { headers })).status()).toBe(401);
    expect((await request.delete(`${envConfig.apiBaseUrl}/api/wishlist`, { headers })).status()).toBe(401);
  });

  test('API_WISH_02: Full Wishlist Lifecycle - Add, Deduplicate, Reorder, Invalid Reorder 400, Move to Cart, Remove, and Reset @smoke @regression', async ({ request }) => {
    const sessionHeaders = { 'x-test-session-id': sessionId };
    const username = `${TestData.USER_PREFIX}${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const regRes = await request.post(`${envConfig.apiBaseUrl}/api/register`, {
      headers: sessionHeaders,
      data: { username, password: TestData.PASSWORD, fullName: `Full ${username}` },
    });
    expect(regRes.status()).toBe(201);

    const loginRes = await request.post(`${envConfig.apiBaseUrl}/api/login`, {
      headers: sessionHeaders,
      data: { username, password: TestData.PASSWORD },
    });
    expect(loginRes.status()).toBe(200);
    const { token } = (await loginRes.json()) as { token: string };
    const authHeaders = { ...sessionHeaders, Authorization: `Bearer ${token}` };

    // Add 3 items and verify duplicate returns 200 added: false
    const add1 = await request.post(`${envConfig.apiBaseUrl}/api/wishlist`, {
      headers: authHeaders,
      data: { bookId: TestData.BOOK_IDS[0] },
    });
    expect(add1.status()).toBe(201);

    const dup = await request.post(`${envConfig.apiBaseUrl}/api/wishlist`, {
      headers: authHeaders,
      data: { bookId: TestData.BOOK_IDS[0] },
    });
    expect(dup.status()).toBe(200);
    expect(((await dup.json()) as { added: boolean }).added).toBe(false);

    const add2 = await request.post(`${envConfig.apiBaseUrl}/api/wishlist`, {
      headers: authHeaders,
      data: { bookId: TestData.BOOK_IDS[1] },
    });
    expect(add2.status()).toBe(201);
    const add3 = await request.post(`${envConfig.apiBaseUrl}/api/wishlist`, {
      headers: authHeaders,
      data: { bookId: TestData.BOOK_IDS[2] },
    });
    expect(add3.status()).toBe(201);

    // Reject invalid reorder permutation
    const badReorder = await request.put(`${envConfig.apiBaseUrl}/api/wishlist/reorder`, {
      headers: authHeaders,
      data: { bookIds: ['1', '1', '2'] },
    });
    expect(badReorder.status()).toBe(400);

    // Valid reorder updates order and priority
    const goodReorder = await request.put(`${envConfig.apiBaseUrl}/api/wishlist/reorder`, {
      headers: authHeaders,
      data: { bookIds: TestData.REORDER_IDS },
    });
    expect(goodReorder.status()).toBe(200);
    const reorderedBody = (await goodReorder.json()) as { items: Array<{ id: string; priority: number }> };
    expect(reorderedBody.items.map((item) => item.id)).toEqual(TestData.REORDER_IDS);
    expect(reorderedBody.items.map((item) => item.priority)).toEqual([1, 2, 3]);

    // Move first item to cart
    const moveRes = await request.post(`${envConfig.apiBaseUrl}/api/wishlist/3/move-to-cart`, {
      headers: authHeaders,
    });
    expect(moveRes.status()).toBe(200);
    const movedBody = (await moveRes.json()) as {
      wishlist: Array<{ id: string }>;
      cart: Array<{ id: string }>;
    };
    expect(movedBody.wishlist.map((item) => item.id)).toEqual(['1', '2']);
    expect(movedBody.cart.map((book) => book.id)).toContain('3');

    // Remove item 1 (leaves item 2) and verify reset clears this same user's wishlist
    const delRes = await request.delete(`${envConfig.apiBaseUrl}/api/wishlist/1`, {
      headers: authHeaders,
    });
    expect(delRes.status()).toBe(200);

    await request.post(`${envConfig.apiBaseUrl}/api/test/reset`, {
      headers: sessionHeaders,
    });

    const afterResetReg = await request.post(`${envConfig.apiBaseUrl}/api/register`, {
      headers: sessionHeaders,
      data: { username, password: TestData.PASSWORD, fullName: `Full ${username}` },
    });
    expect(afterResetReg.status()).toBe(201);
    const afterLogin = await request.post(`${envConfig.apiBaseUrl}/api/login`, {
      headers: sessionHeaders,
      data: { username, password: TestData.PASSWORD },
    });
    expect(afterLogin.status()).toBe(200);
    const afterToken = ((await afterLogin.json()) as { token: string }).token;
    const afterList = await request.get(`${envConfig.apiBaseUrl}/api/wishlist`, {
      headers: { ...sessionHeaders, Authorization: `Bearer ${afterToken}` },
    });
    expect(afterList.status()).toBe(200);
    expect(await afterList.json()).toEqual([]);
  });
});
