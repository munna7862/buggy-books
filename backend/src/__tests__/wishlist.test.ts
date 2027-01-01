import request from 'supertest';
import app from '../app';

async function registerAndLogin(username: string, sessionId?: string): Promise<string> {
  const regReq = request(app).post('/api/register');
  if (sessionId) regReq.set('x-test-session-id', sessionId);
  await regReq.send({ username, password: 'Password123!', fullName: `Full ${username}` });

  const loginReq = request(app).post('/api/login');
  if (sessionId) loginReq.set('x-test-session-id', sessionId);
  const res = await loginReq.send({ username, password: 'Password123!' });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

describe('Wishlist API (/api/wishlist)', () => {
  const sessionA = 'wish-session-A-123';
  const sessionB = 'wish-session-B-456';

  beforeEach(async () => {
    await request(app).post('/api/test/reset');
  });

  afterEach(async () => {
    await request(app).delete(`/api/test/session/${sessionA}`);
    await request(app).delete(`/api/test/session/${sessionB}`);
  });

  afterAll(async () => {
    await request(app).post('/api/test/reset');
  });

  it('rejects unauthenticated requests across all wishlist routes with 401', async () => {
    expect((await request(app).get('/api/wishlist')).status).toBe(401);
    expect((await request(app).post('/api/wishlist').send({ bookId: '1' })).status).toBe(401);
    expect((await request(app).put('/api/wishlist/reorder').send({ bookIds: ['1'] })).status).toBe(401);
    expect((await request(app).post('/api/wishlist/1/move-to-cart')).status).toBe(401);
    expect((await request(app).delete('/api/wishlist/1')).status).toBe(401);
    expect((await request(app).delete('/api/wishlist')).status).toBe(401);
  });

  it('supports adding, deduplicating, validating, reordering, removing, moving to cart, and clearing', async () => {
    const token = await registerAndLogin('wish_user_1');
    const auth = `Bearer ${token}`;

    // Empty initially
    const initial = await request(app).get('/api/wishlist').set('Authorization', auth);
    expect(initial.status).toBe(200);
    expect(initial.body).toEqual([]);

    // Invalid payload / unknown book / unknown extra keys
    expect(
      (await request(app).post('/api/wishlist').set('Authorization', auth).send({ bookId: '' })).status,
    ).toBe(400);
    expect(
      (await request(app).post('/api/wishlist').set('Authorization', auth).send({ bookId: '1', extra: true })).status,
    ).toBe(400);
    expect(
      (await request(app).post('/api/wishlist').set('Authorization', auth).send({ bookId: 'non-existent' })).status,
    ).toBe(404);

    // Add 3 books
    const add1 = await request(app).post('/api/wishlist').set('Authorization', auth).send({ bookId: '1' });
    expect(add1.status).toBe(201);
    expect(add1.body.added).toBe(true);
    expect(add1.body.items).toHaveLength(1);
    expect(add1.body.items[0].priority).toBe(1);

    // Duplicate add returns 200 added: false without duplicating
    const dup = await request(app).post('/api/wishlist').set('Authorization', auth).send({ bookId: '1' });
    expect(dup.status).toBe(200);
    expect(dup.body.added).toBe(false);
    expect(dup.body.items).toHaveLength(1);

    await request(app).post('/api/wishlist').set('Authorization', auth).send({ bookId: '2' });
    await request(app).post('/api/wishlist').set('Authorization', auth).send({ bookId: '3' });

    // Invalid reorder cases return 400
    expect(
      (await request(app).put('/api/wishlist/reorder').set('Authorization', auth).send({ bookIds: ['1', '2'] })).status,
    ).toBe(400);
    expect(
      (await request(app).put('/api/wishlist/reorder').set('Authorization', auth).send({ bookIds: ['1', '1', '2'] })).status,
    ).toBe(400);
    expect(
      (await request(app).put('/api/wishlist/reorder').set('Authorization', auth).send({ bookIds: ['1', '2', '999'] })).status,
    ).toBe(400);

    // Valid reorder updates order and priority
    const reordered = await request(app)
      .put('/api/wishlist/reorder')
      .set('Authorization', auth)
      .send({ bookIds: ['3', '1', '2'] });
    expect(reordered.status).toBe(200);
    expect(reordered.body.items.map((i: { id: string; priority: number }) => [i.id, i.priority])).toEqual([
      ['3', 1],
      ['1', 2],
      ['2', 3],
    ]);

    // Move item '1' to cart removes it from wishlist and adds to cart
    const moved = await request(app)
      .post('/api/wishlist/1/move-to-cart')
      .set('Authorization', auth);
    expect(moved.status).toBe(200);
    expect(moved.body.wishlist.map((i: { id: string; priority: number }) => [i.id, i.priority])).toEqual([
      ['3', 1],
      ['2', 2],
    ]);
    expect(moved.body.cart.map((b: { id: string }) => b.id)).toContain('1');

    // Moving absent item returns 404
    expect(
      (await request(app).post('/api/wishlist/1/move-to-cart').set('Authorization', auth)).status,
    ).toBe(404);

    // Remove item '3' re-indexes priority
    const removed = await request(app).delete('/api/wishlist/3').set('Authorization', auth);
    expect(removed.status).toBe(200);
    expect(removed.body.items.map((i: { id: string; priority: number }) => [i.id, i.priority])).toEqual([
      ['2', 1],
    ]);

    // Removing absent item returns 404
    expect((await request(app).delete('/api/wishlist/999').set('Authorization', auth)).status).toBe(404);

    // Clear wishlist empties list
    const cleared = await request(app).delete('/api/wishlist').set('Authorization', auth);
    expect(cleared.status).toBe(200);
    expect(cleared.body).toEqual({ success: true, items: [] });
  });

  it('isolates wishlists per user and per x-test-session-id sandbox', async () => {
    const tokenUserA = await registerAndLogin('wish_alice');
    const tokenUserB = await registerAndLogin('wish_bob');

    await request(app).post('/api/wishlist').set('Authorization', `Bearer ${tokenUserA}`).send({ bookId: '1' });
    const bobList = await request(app).get('/api/wishlist').set('Authorization', `Bearer ${tokenUserB}`);
    expect(bobList.status).toBe(200);
    expect(bobList.body).toEqual([]);

    // Session sandboxing
    const sessAToken = await registerAndLogin('sess_user', sessionA);
    const sessBToken = await registerAndLogin('sess_user', sessionB);

    await request(app)
      .post('/api/wishlist')
      .set('x-test-session-id', sessionA)
      .set('Authorization', `Bearer ${sessAToken}`)
      .send({ bookId: '2' });

    const sessBGet = await request(app)
      .get('/api/wishlist')
      .set('x-test-session-id', sessionB)
      .set('Authorization', `Bearer ${sessBToken}`);
    expect(sessBGet.status).toBe(200);
    expect(sessBGet.body).toEqual([]);

    // Keep session B populated, reset session A only
    await request(app)
      .post('/api/wishlist')
      .set('x-test-session-id', sessionB)
      .set('Authorization', `Bearer ${sessBToken}`)
      .send({ bookId: '3' });

    await request(app).post('/api/test/reset').set('x-test-session-id', sessionA);

    // Session A itself is cleared after reset (re-registering the same username succeeds with empty wishlist)
    const sessAAfterToken = await registerAndLogin('sess_user', sessionA);
    const sessAAfter = await request(app)
      .get('/api/wishlist')
      .set('x-test-session-id', sessionA)
      .set('Authorization', `Bearer ${sessAAfterToken}`);
    expect(sessAAfter.status).toBe(200);
    expect(sessAAfter.body).toEqual([]);

    // Session B's wishlist remains intact
    const sessBAfter = await request(app)
      .get('/api/wishlist')
      .set('x-test-session-id', sessionB)
      .set('Authorization', `Bearer ${sessBToken}`);
    expect(sessBAfter.status).toBe(200);
    expect(sessBAfter.body.map((i: { id: string }) => i.id)).toEqual(['3']);
  });

  it('enforces CSRF protection on cookie-authenticated wishlist mutations while allowing Bearer tokens', async () => {
    const username = 'wish_csrf_user';
    await request(app)
      .post('/api/register')
      .send({ username, password: 'Password123!', fullName: 'CSRF User' });

    const loginRes = await request(app)
      .post('/api/login')
      .send({ username, password: 'Password123!' });
    expect(loginRes.status).toBe(200);

    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    const tokenCookie = cookies.find((c) => c.startsWith('token='))!;
    const bearerToken = loginRes.body.token as string;

    // Cookie-auth mutation without x-csrf-token is rejected with 403
    const cookieRes = await request(app)
      .post('/api/wishlist')
      .set('Cookie', [tokenCookie])
      .set('x-enforce-csrf', 'true')
      .send({ bookId: '1' });
    expect(cookieRes.status).toBe(403);

    // Fetch valid double-submit CSRF token tied to the auth cookie
    const csrfRes = await request(app)
      .get('/api/csrf-token')
      .set('Cookie', [tokenCookie]);
    expect(csrfRes.status).toBe(200);
    const csrfCookies = csrfRes.headers['set-cookie'] as unknown as string[];
    const csrfCookie = csrfCookies.find((c) => c.startsWith('psifi.x-csrf-token='))!;
    const csrfToken = csrfRes.body.csrfToken as string;

    // Cookie-auth mutation with mismatched x-csrf-token is rejected with 403
    const badCsrfRes = await request(app)
      .post('/api/wishlist')
      .set('Cookie', [tokenCookie, csrfCookie])
      .set('x-csrf-token', 'invalid')
      .set('x-enforce-csrf', 'true')
      .send({ bookId: '2' });
    expect(badCsrfRes.status).toBe(403);

    // Cookie-auth mutation with valid matching x-csrf-token succeeds with 201
    const validCsrfRes = await request(app)
      .post('/api/wishlist')
      .set('Cookie', [tokenCookie, csrfCookie])
      .set('x-csrf-token', csrfToken)
      .set('x-enforce-csrf', 'true')
      .send({ bookId: '2' });
    expect(validCsrfRes.status).toBe(201);

    // Bearer-auth mutation is exempt from CSRF
    const bearerRes = await request(app)
      .post('/api/wishlist')
      .set('Authorization', `Bearer ${bearerToken}`)
      .set('x-enforce-csrf', 'true')
      .send({ bookId: '1' });
    expect(bearerRes.status).toBe(201);
  });
});
