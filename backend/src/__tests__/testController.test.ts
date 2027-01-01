import request from 'supertest';
import app from '../app';

describe('Test Controller Session Isolation & Chaos Sandboxing', () => {
  const sessionA = 'test-worker-session-A-123';
  const sessionB = 'test-worker-session-B-456';

  beforeEach(async () => {
    // Reset global baseline
    await request(app).post('/api/test/reset');
  });

  afterEach(async () => {
    await request(app).delete(`/api/test/session/${sessionA}`);
    await request(app).delete(`/api/test/session/${sessionB}`);
  });

  it('should isolate chaos configuration between different test session IDs', async () => {
    // Session A enables visual chaos and 0.5 failure rate
    const resA = await request(app)
      .post('/api/test/config')
      .set('x-test-session-id', sessionA)
      .send({ visualChaos: true, checkoutFailureRate: 0.5 });

    expect(resA.status).toBe(200);
    expect(resA.body.config.visualChaos).toBe(true);
    expect(resA.body.config.checkoutFailureRate).toBe(0.5);

    // Session B should have default chaos configuration (visualChaos: false, checkoutFailureRate: 0.0)
    const resB = await request(app)
      .get('/api/test/config')
      .set('x-test-session-id', sessionB);

    expect(resB.status).toBe(200);
    expect(resB.body.visualChaos).toBe(false);
    expect(resB.body.checkoutFailureRate).toBe(0.0);

    // Global default should remain false
    const resGlobal = await request(app).get('/api/test/config');
    expect(resGlobal.status).toBe(200);
    expect(resGlobal.body.visualChaos).toBe(false);
    expect(resGlobal.body.checkoutFailureRate).toBe(0.0);
  });

  it('should only reset the caller session when x-test-session-id is provided', async () => {
    // 1. Session A sets chaos
    await request(app)
      .post('/api/test/config')
      .set('x-test-session-id', sessionA)
      .send({ visualChaos: true });

    // 2. Session B sets chaos
    await request(app)
      .post('/api/test/config')
      .set('x-test-session-id', sessionB)
      .send({ checkoutFailureRate: 0.8 });

    // 3. Reset Session A only
    const resetA = await request(app)
      .post('/api/test/reset')
      .set('x-test-session-id', sessionA);

    expect(resetA.status).toBe(200);
    expect(resetA.body.sessionId).toBe(sessionA);

    // 4. Session A chaos should be back to false
    const checkA = await request(app)
      .get('/api/test/config')
      .set('x-test-session-id', sessionA);
    expect(checkA.body.visualChaos).toBe(false);

    // 5. Session B chaos MUST remain untouched (checkoutFailureRate: 0.8)
    const checkB = await request(app)
      .get('/api/test/config')
      .set('x-test-session-id', sessionB);
    expect(checkB.body.checkoutFailureRate).toBe(0.8);
  });

  it('should clean up session state cleanly via DELETE /api/test/session/:id', async () => {
    // Mutate Session A
    await request(app)
      .post('/api/test/config')
      .set('x-test-session-id', sessionA)
      .send({ visualChaos: true });

    const deleteRes = await request(app).delete(`/api/test/session/${sessionA}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);
    expect(deleteRes.body.deleted).toBe(true);

    // Subsequent delete reports deleted: false since session is already gone
    const secondDelete = await request(app).delete(`/api/test/session/${sessionA}`);
    expect(secondDelete.status).toBe(200);
    expect(secondDelete.body.deleted).toBe(false);
  });

  it('should keep the session active on reset and reset session-scoped book stock without affecting other sessions', async () => {
    await request(app)
      .post('/api/test/books/1/stock')
      .set('x-test-session-id', sessionA)
      .send({ stock: 0 });

    await request(app)
      .post('/api/test/books/1/stock')
      .set('x-test-session-id', sessionB)
      .send({ stock: 3 });

    const resetRes = await request(app)
      .post('/api/test/reset')
      .set('x-test-session-id', sessionA);
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.sessionId).toBe(sessionA);

    const bookA = await request(app)
      .get('/api/books/1')
      .set('x-test-session-id', sessionA);
    expect(bookA.body.stock).toBeGreaterThan(0);

    const bookB = await request(app)
      .get('/api/books/1')
      .set('x-test-session-id', sessionB);
    expect(bookB.body.stock).toBe(3);

    const deleteRes = await request(app).delete(`/api/test/session/${sessionA}`);
    expect(deleteRes.body.deleted).toBe(true);
  });

  it('should not corrupt defaultBooks when mutating stock after POST /api/test/reset', async () => {
    await request(app)
      .post('/api/test/reset')
      .set('x-test-session-id', sessionA);

    await request(app)
      .post('/api/test/books/1/stock')
      .set('x-test-session-id', sessionA)
      .send({ stock: 0 });

    // A fresh reset in another session or global state must still see default stock (> 0)
    await request(app)
      .post('/api/test/reset')
      .set('x-test-session-id', sessionB);

    const bookB = await request(app)
      .get('/api/books/1')
      .set('x-test-session-id', sessionB);
    expect(bookB.body.stock).toBeGreaterThan(0);

    const globalBook = await request(app).get('/api/books/1');
    expect(globalBook.body.stock).toBeGreaterThan(0);
  });

  it('should keep refresh token revocations isolated when another session resets', async () => {
    const loginA = await request(app)
      .post('/api/login')
      .set('x-test-session-id', sessionA)
      .send({ username: 'admin', password: 'password123' });
    const loginB = await request(app)
      .post('/api/login')
      .set('x-test-session-id', sessionB)
      .send({ username: 'admin', password: 'password123' });

    // Logout Session B to revoke its refresh token family
    await request(app)
      .post('/api/logout')
      .set('x-test-session-id', sessionB)
      .send({ refreshToken: loginB.body.refreshToken });

    // Reset Session A only
    await request(app)
      .post('/api/test/reset')
      .set('x-test-session-id', sessionA);

    // Session B's refresh token family must remain revoked
    const refreshB = await request(app)
      .post('/api/auth/refresh')
      .set('x-test-session-id', sessionB)
      .send({ refreshToken: loginB.body.refreshToken });
    expect(refreshB.status).toBe(403);

    // Session A can still log in cleanly after reset
    const reLoginA = await request(app)
      .post('/api/login')
      .set('x-test-session-id', sessionA)
      .send({ username: 'admin', password: 'password123' });
    expect(reLoginA.status).toBe(200);
    expect(loginA.status).toBe(200);
  });

  it('should persist, expose, and reset mobile chaos configuration flags', async () => {
    const updateRes = await request(app)
      .post('/api/test/config')
      .set('x-test-session-id', sessionA)
      .send({
        mobileObfuscatedIds: true,
        mobileKeyboardOcclusion: true,
        mobileAddToCartDelayMs: 2500,
        mobileSimulatedOffline: true,
        mobileLandscapeShift: true
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.config).toMatchObject({
      mobileObfuscatedIds: true,
      mobileKeyboardOcclusion: true,
      mobileAddToCartDelayMs: 2500,
      mobileSimulatedOffline: true,
      mobileLandscapeShift: true
    });

    const getRes = await request(app)
      .get('/api/test/config')
      .set('x-test-session-id', sessionA);
    expect(getRes.status).toBe(200);
    expect(getRes.body.mobileAddToCartDelayMs).toBe(2500);
    expect(getRes.body.mobileObfuscatedIds).toBe(true);

    await request(app)
      .post('/api/test/reset')
      .set('x-test-session-id', sessionA);

    const resetGet = await request(app)
      .get('/api/test/config')
      .set('x-test-session-id', sessionA);
    expect(resetGet.body).toMatchObject({
      mobileObfuscatedIds: false,
      mobileKeyboardOcclusion: false,
      mobileAddToCartDelayMs: 0,
      mobileSimulatedOffline: false,
      mobileLandscapeShift: false
    });
  });

  it('should default, isolate, validate, and reset usePaymentIframe chaos flag', async () => {
    const initialRes = await request(app).get('/api/test/config');
    expect(initialRes.status).toBe(200);
    expect(initialRes.body.usePaymentIframe).toBe(false);

    const invalidRes = await request(app)
      .post('/api/test/config')
      .set('x-test-session-id', sessionA)
      .send({ usePaymentIframe: 'yes' });
    expect(invalidRes.status).toBe(400);

    const updateRes = await request(app)
      .post('/api/test/config')
      .set('x-test-session-id', sessionA)
      .send({ usePaymentIframe: true });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.config.usePaymentIframe).toBe(true);

    const sessionBRes = await request(app)
      .get('/api/test/config')
      .set('x-test-session-id', sessionB);
    expect(sessionBRes.status).toBe(200);
    expect(sessionBRes.body.usePaymentIframe).toBe(false);

    const globalRes = await request(app).get('/api/test/config');
    expect(globalRes.status).toBe(200);
    expect(globalRes.body.usePaymentIframe).toBe(false);

    await request(app)
      .post('/api/test/reset')
      .set('x-test-session-id', sessionA);

    const afterResetRes = await request(app)
      .get('/api/test/config')
      .set('x-test-session-id', sessionA);
    expect(afterResetRes.status).toBe(200);
    expect(afterResetRes.body.usePaymentIframe).toBe(false);
  });

  it('should default, isolate, validate, and reset useVirtualizedCatalog chaos flag', async () => {
    const initialRes = await request(app).get('/api/test/config');
    expect(initialRes.status).toBe(200);
    expect(initialRes.body.useVirtualizedCatalog).toBe(false);

    const invalidRes = await request(app)
      .post('/api/test/config')
      .set('x-test-session-id', sessionA)
      .send({ useVirtualizedCatalog: 'yes' });
    expect(invalidRes.status).toBe(400);

    const updateRes = await request(app)
      .post('/api/test/config')
      .set('x-test-session-id', sessionA)
      .send({ useVirtualizedCatalog: true });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.config.useVirtualizedCatalog).toBe(true);

    const sessionBRes = await request(app)
      .get('/api/test/config')
      .set('x-test-session-id', sessionB);
    expect(sessionBRes.status).toBe(200);
    expect(sessionBRes.body.useVirtualizedCatalog).toBe(false);

    const globalRes = await request(app).get('/api/test/config');
    expect(globalRes.status).toBe(200);
    expect(globalRes.body.useVirtualizedCatalog).toBe(false);

    await request(app)
      .post('/api/test/reset')
      .set('x-test-session-id', sessionA);

    const afterResetRes = await request(app)
      .get('/api/test/config')
      .set('x-test-session-id', sessionA);
    expect(afterResetRes.status).toBe(200);
    expect(afterResetRes.body.useVirtualizedCatalog).toBe(false);
  });
});
