import request from 'supertest';
import type { IRouter } from 'express';
import app from '../app';
import apiRoutes from '../routes/api';
import { API_ROUTES, SEEDED_BOOKS, SEEDED_USERS, buildPath } from '@buggybooks/contracts';

interface RouteLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

/** Lists every `METHOD /api/path` the API router registers. */
function registeredRoutes(router: IRouter): Set<string> {
  const routes = new Set<string>();
  for (const layer of router.stack as RouteLayer[]) {
    if (!layer.route) continue;
    for (const [method, enabled] of Object.entries(layer.route.methods)) {
      if (enabled) routes.add(`${method.toUpperCase()} /api${layer.route.path}`);
    }
  }
  return routes;
}

describe('Shared API contract (@buggybooks/contracts)', () => {
  beforeEach(async () => {
    await request(app).post('/api/test/reset');
  });

  afterAll(async () => {
    await request(app).post('/api/test/reset');
  });

  const registered = registeredRoutes(apiRoutes);

  it.each(Object.entries(API_ROUTES))('backend registers %s', (_name, route) => {
    expect(registered).toContain(`${route.method} ${route.path}`);
  });

  it.each(Object.values(SEEDED_USERS))('seeded user "$username" can log in with the shared password', async (user) => {
    const res = await request(app)
      .post(API_ROUTES.login.path)
      .send({ username: user.username, password: user.password });

    // The mobile app reads exactly these fields from the login response.
    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ username: user.username, token: expect.any(String), refreshToken: expect.any(String) }),
    );
  });

  it('GET books without query params returns a plain list of books', async () => {
    // The mobile catalog relies on this shape; query params switch to a paginated object.
    const res = await request(app).get(API_ROUTES.books.path);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    for (const book of res.body) {
      expect(book).toEqual(expect.objectContaining({ id: expect.any(String), title: expect.any(String), price: expect.any(Number) }));
    }
  });

  it('a Bearer token from login reads the profile of the same user', async () => {
    const { username, password } = SEEDED_USERS.testuser;
    const login = await request(app).post(API_ROUTES.login.path).send({ username, password });

    const profile = await request(app)
      .get(API_ROUTES.profile.path)
      .set('Authorization', `Bearer ${login.body.token}`);

    expect(profile.status).toBe(200);
    expect(profile.body.username).toBe(username);
  });

  it.each(SEEDED_BOOKS)('seeded book "$id" exists with the shared title', async ({ id, title }) => {
    const res = await request(app).get(buildPath(API_ROUTES.bookById.path, { id }));
    expect(res.status).toBe(200);
    expect(res.body).toEqual(expect.objectContaining({ id, title }));
  });

  it('GET books with page, limit and q returns the paginated shape the catalog reads', async () => {
    const res = await request(app).get(API_ROUTES.books.path).query({ q: '1984', page: '1', limit: '8' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ books: [expect.objectContaining({ id: '3' })], total: 1, page: 1, totalPages: 1, limit: 8 });
  });

  it('the first catalog page leaves the book used by the Load more flow for page two', async () => {
    const first = await request(app).get(API_ROUTES.books.path).query({ page: '1', limit: '8' });
    const second = await request(app).get(API_ROUTES.books.path).query({ page: '2', limit: '8' });
    const ids = (res: request.Response) => (res.body.books as { id: string }[]).map((book) => book.id);

    expect(ids(first)).not.toContain('9');
    expect(ids(second)).toContain('9');
  });

  it('register returns the fields the app reads, and refresh rotates them', async () => {
    const register = await request(app)
      .post(API_ROUTES.register.path)
      .send({ username: 'contract-user', password: 'a-password', fullName: 'Contract User' });
    expect(register.status).toBe(201);
    expect(register.body).toEqual(
      expect.objectContaining({ username: 'contract-user', token: expect.any(String), refreshToken: expect.any(String) }),
    );

    const refresh = await request(app).post(API_ROUTES.refresh.path).send({ refreshToken: register.body.refreshToken });
    expect(refresh.status).toBe(200);
    expect(refresh.body).toEqual(expect.objectContaining({ token: expect.any(String), refreshToken: expect.any(String) }));
    expect(refresh.body.refreshToken).not.toBe(register.body.refreshToken);
  });

  it('wishlist contract routes support save, dedupe, reorder, move-to-cart, remove, and clear with Bearer auth', async () => {
    const unauth = await request(app).get(API_ROUTES.wishlist.path);
    expect(unauth.status).toBe(401);

    const { username, password } = SEEDED_USERS.testuser;
    const login = await request(app).post(API_ROUTES.login.path).send({ username, password });
    const auth = `Bearer ${login.body.token}`;

    const add1 = await request(app).post(API_ROUTES.addToWishlist.path).set('Authorization', auth).send({ bookId: '1' });
    expect(add1.status).toBe(201);
    expect(add1.body.added).toBe(true);
    expect(add1.body.items).toHaveLength(1);

    const addDup = await request(app).post(API_ROUTES.addToWishlist.path).set('Authorization', auth).send({ bookId: '1' });
    expect(addDup.status).toBe(200);
    expect(addDup.body.added).toBe(false);
    expect(addDup.body.items).toHaveLength(1);

    const add2 = await request(app).post(API_ROUTES.addToWishlist.path).set('Authorization', auth).send({ bookId: '3' });
    expect(add2.status).toBe(201);
    expect(add2.body.items).toHaveLength(2);

    const list = await request(app).get(API_ROUTES.wishlist.path).set('Authorization', auth);
    expect(list.status).toBe(200);
    expect(Array.isArray(list.body)).toBe(true);
    expect(list.body.map((item: { id: string }) => item.id)).toEqual(['1', '3']);

    const reorder = await request(app)
      .put(API_ROUTES.reorderWishlist.path)
      .set('Authorization', auth)
      .send({ bookIds: ['3', '1'] });
    expect(reorder.status).toBe(200);
    expect(reorder.body.items.map((item: { id: string }) => item.id)).toEqual(['3', '1']);
    expect(reorder.body.items.map((item: { priority: number }) => item.priority)).toEqual([1, 2]);

    const move = await request(app)
      .post(buildPath(API_ROUTES.moveWishlistToCart.path, { bookId: '3' }))
      .set('Authorization', auth);
    expect(move.status).toBe(200);
    expect(move.body.wishlist.map((item: { id: string }) => item.id)).toEqual(['1']);
    expect(move.body.cart.map((item: { id: string }) => item.id)).toEqual(['3']);

    const add3 = await request(app).post(API_ROUTES.addToWishlist.path).set('Authorization', auth).send({ bookId: '2' });
    expect(add3.status).toBe(201);
    expect(add3.body.items).toHaveLength(2);

    const remove = await request(app)
      .delete(buildPath(API_ROUTES.removeFromWishlist.path, { bookId: '1' }))
      .set('Authorization', auth);
    expect(remove.status).toBe(200);
    expect(remove.body.items.map((item: { id: string }) => item.id)).toEqual(['2']);

    const clear = await request(app).delete(API_ROUTES.clearWishlist.path).set('Authorization', auth);
    expect(clear.status).toBe(200);
    expect(clear.body).toEqual({ success: true, items: [] });
  });
});
