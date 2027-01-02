import request from 'supertest';
import app from '../app';
import { config } from '../config';

describe('BuggyBooks API Integration Tests', () => {
  let cookies: string[];

  beforeEach(async () => {
    // Reset data before each test
    await request(app).post('/api/test/reset');
  });

  describe('Standard API Routes', () => {
    it('GET /api/books should return a list of books', async () => {
      const res = await request(app).get('/api/books');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBeTruthy();
      expect(res.body.length).toBeGreaterThanOrEqual(15);
    });

    it('GET /api/books?page=1&limit=6 should return paginated results', async () => {
      const res = await request(app).get('/api/books?page=1&limit=6');
      expect(res.status).toBe(200);
      expect(res.body.books).toHaveLength(6);
      expect(res.body.total).toBeGreaterThanOrEqual(15);
      expect(res.body.page).toBe(1);
      expect(res.body.totalPages).toBeGreaterThanOrEqual(2);
    });

    it('GET /api/books?q=dystopian should filter by genre', async () => {
      const res = await request(app).get('/api/books?q=dystopian&page=1&limit=10');
      expect(res.status).toBe(200);
      expect(res.body.books.length).toBeGreaterThanOrEqual(1);
      expect(res.body.books.every((b: { genre?: string }) =>
        b.genre?.toLowerCase().includes('dystopian')
      )).toBeTruthy();
    });

    it('GET /api/books/:id should return a specific book', async () => {
      const res = await request(app).get('/api/books/1');
      expect(res.status).toBe(200);
      expect(res.body.id).toBe('1');
      expect(res.body.title).toContain('Gatsby');
    });

    it('GET /api/books/:id should return 404 for a missing book', async () => {
      const res = await request(app).get('/api/books/999');
      expect(res.status).toBe(404);
      expect(res.body.error).toContain('Not Found');
    });

    it('POST /api/register should create a new user and return a token', async () => {
      const res = await request(app).post('/api/register').send({
        username: 'test_new_user',
        password: 'securepassword123'
      });
      expect(res.status).toBe(201);
      expect(res.headers['set-cookie']).toBeDefined();
      expect(res.body.message).toBe('Registration successful');
    });

    it('POST /api/register should fail if missing credentials', async () => {
      const res = await request(app).post('/api/register').send({
        username: 'test_new_user'
      });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Bad Request');
    });

    it('POST /api/register should fail if username already exists', async () => {
      // admin already exists
      const res = await request(app).post('/api/register').send({
        username: 'admin',
        password: 'newpassword123'
      });
      expect(res.status).toBe(409);
      expect(res.body.error).toContain('Conflict');
    });

    it('POST /api/login should authenticate a valid user', async () => {
      const res = await request(app).post('/api/login').send({
        username: 'admin',
        password: 'password123'
      });
      expect(res.status).toBe(200);
      expect(res.headers['set-cookie']).toBeDefined();
      cookies = (res.headers['set-cookie'] as unknown as string[]) || []; // save for subsequent tests
    });


    it('POST /api/login should fail with bad credentials', async () => {
      const res = await request(app).post('/api/login').send({
        username: 'admin',
        password: 'wrongpassword'
      });
      expect(res.status).toBe(401);
    });

    it('POST /api/cart should require authentication', async () => {
      const res = await request(app).post('/api/cart').send({ bookId: '1' });
      expect(res.status).toBe(401);
    });

    it('POST /api/cart should validate request body schema', async () => {
      const res = await request(app)
        .post('/api/cart')
        .set('Cookie', cookies)
        .send({ bookId: 123 }); // integer instead of string

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Validation failed');
    });

    it('POST /api/cart should add item to cart', async () => {
      const res = await request(app)
        .post('/api/cart')
        .set('Cookie', cookies)
        .send({ bookId: '1' });

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(1);
      expect(res.body[0].id).toBe('1');
    });

    it('DELETE /api/cart/:bookId should remove an item from the cart', async () => {
      // First add an item
      await request(app)
        .post('/api/cart')
        .set('Cookie', cookies)
        .send({ bookId: '1' });

      // Then remove it
      const res = await request(app)
        .delete('/api/cart/1')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(0);
    });

    it('DELETE /api/cart should clear the cart', async () => {
      // First add some items
      await request(app)
        .post('/api/cart')
        .set('Cookie', cookies)
        .send({ bookId: '1' });
      await request(app)
        .post('/api/cart')
        .set('Cookie', cookies)
        .send({ bookId: '2' });

      // Then clear the cart
      const res = await request(app)
        .delete('/api/cart')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify cart is empty
      const cartRes = await request(app)
        .get('/api/cart')
        .set('Cookie', cookies);
      expect(cartRes.body.length).toBe(0);
    });

    it('DELETE /api/cart/:bookId should return 404 if item is not in cart', async () => {
      const res = await request(app)
        .delete('/api/cart/999')
        .set('Cookie', cookies);

      expect(res.status).toBe(404);
      expect(res.body.error).toContain('Not Found');
    });

    it('POST /api/checkout/process should return 400 if validation fails', async () => {
      const res = await request(app)
        .post('/api/checkout/process')
        .set('Cookie', cookies)
        .send({ firstName: 'John' }); // Missing lastName and creditCard

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Validation failed');
    });


  });

  describe('Chaos API / Testing Configurations', () => {
    it('GET /api/inventory/report should be fast when delay is configured to 0', async () => {
      // 1. Configure to 0 delay
      await request(app).post('/api/test/config').send({ inventoryDelayMs: 0 });

      // 2. Fetch inventory
      const start = Date.now();
      const res = await request(app).get('/api/inventory/report');
      const duration = Date.now() - start;

      expect(res.status).toBe(200);
      expect(duration).toBeLessThan(1000); // definitely less than 3000ms
    });

    it('POST /api/checkout/process should fail 100% of the time when configured', async () => {
      // 1. Configure to 100% failure rate
      await request(app).post('/api/test/config').send({ checkoutFailureRate: 1.0 });

      // Add a book first so cart isn't empty
      await request(app)
        .post('/api/cart')
        .set('Cookie', cookies)
        .send({ bookId: '1' });

      // 2. Process checkout
      const res = await request(app)
        .post('/api/checkout/process')
        .set('Cookie', cookies)
        .send({ firstName: 'John', lastName: 'Doe', creditCard: '1234567812345678' });

      expect(res.status).toBe(500);
      expect(res.body.error).toContain('Payment Gateway Timeout');
    });

    it('POST /api/checkout/process should succeed and create an order', async () => {
      // Configure 0% failure rate
      await request(app).post('/api/test/config').send({ checkoutFailureRate: 0.0 });

      // Add a book
      await request(app).post('/api/cart').set('Cookie', cookies).send({ bookId: '1' });

      // Process checkout
      const res = await request(app)
        .post('/api/checkout/process')
        .set('Cookie', cookies)
        .send({ firstName: 'Jane', lastName: 'Doe', creditCard: '8765432187654321' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.orderId).toBeDefined();

      // Verify cart is empty
      const cartRes = await request(app).get('/api/cart').set('Cookie', cookies);
      expect(cartRes.body.length).toBe(0);

      // Verify order exists
      const ordersRes = await request(app).get('/api/orders').set('Cookie', cookies);
      expect(ordersRes.status).toBe(200);
      expect(ordersRes.body.length).toBe(1);
      expect(ordersRes.body[0].id).toBe(res.body.orderId);
      expect(ordersRes.body[0].customerName).toBe('Jane Doe');
    });
  });

  describe('System Telemetry & Health API', () => {
    it('GET /api/health should return status ok, uptime, memory, event loop, CPU, and handles metrics', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(typeof res.body.uptime).toBe('number');
      expect(res.body.memory).toBeDefined();
      expect(typeof res.body.memory.heapUsed).toBe('number');
      expect(res.body.memory.heapUsed).toBeGreaterThan(0);
      expect(typeof res.body.memory.rss).toBe('number');
      expect(res.body.memory.rss).toBeGreaterThan(0);

      // Event Loop Observability
      expect(res.body.eventLoop).toBeDefined();
      expect(typeof res.body.eventLoop.p50).toBe('number');
      expect(typeof res.body.eventLoop.p90).toBe('number');
      expect(typeof res.body.eventLoop.p95).toBe('number');
      expect(typeof res.body.eventLoop.p99).toBe('number');
      expect(typeof res.body.eventLoop.max).toBe('number');
      expect(typeof res.body.eventLoop.mean).toBe('number');

      // CPU Metrics
      expect(res.body.cpu).toBeDefined();
      expect(typeof res.body.cpu.percent).toBe('number');
      expect(res.body.cpu.percent).toBeGreaterThanOrEqual(0);
      expect(res.body.cpu.percent).toBeLessThanOrEqual(100);

      // Handles Count
      expect(res.body.handles).toBeDefined();
      expect(typeof res.body.handles.active).toBe('number');
      expect(res.body.handles.active).toBeGreaterThanOrEqual(0);

      expect(typeof res.body.timestamp).toBe('string');
    });

    it('GET /api/metrics should return identical runtime telemetry structure', async () => {
      const res = await request(app).get('/api/metrics');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.eventLoop).toBeDefined();
      expect(res.body.cpu).toBeDefined();
      expect(res.body.handles).toBeDefined();
      expect(res.body.memory).toBeDefined();
    });
  });

  describe('CORS Security Hardening (TC-SEC-002)', () => {
    it('should allow requests from verified production frontend origin with credentials', async () => {
      const res = await request(app)
        .get('/api/books')
        .set('Origin', 'https://buggy-books-fe.onrender.com');

      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe('https://buggy-books-fe.onrender.com');
      expect(res.headers['access-control-allow-credentials']).toBe('true');
    });

    it('should allow requests from local development origin', async () => {
      const res = await request(app)
        .get('/api/books')
        .set('Origin', 'http://localhost:5173');

      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
      expect(res.headers['access-control-allow-credentials']).toBe('true');
    });

    it('should reject requests from arbitrary onrender.com subdomains with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/books')
        .set('Origin', 'https://malicious-app.onrender.com');

      expect(res.status).toBe(403);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
      expect(res.body.error).toBe('Not allowed by CORS');
      expect(res.body.errorName).toBe('ForbiddenError');
    });

    it('should reject preflight OPTIONS requests from unauthorized origins', async () => {
      const res = await request(app)
        .options('/api/books')
        .set('Origin', 'https://attacker.onrender.com')
        .set('Access-Control-Request-Method', 'GET');

      expect(res.status).toBe(403);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('Middleware Ordering & Preflight Handling', () => {
    it('OPTIONS preflight should short-circuit in cors() before limiter with helmet and CORS headers', async () => {
      const originalIsTestDescriptor = Object.getOwnPropertyDescriptor(config, 'isTest');
      Object.defineProperty(config, 'isTest', { value: false, configurable: true, writable: true });
      try {
        const firstGet = await request(app)
          .get('/api/books')
          .set('Origin', 'http://localhost:5173');

        expect(firstGet.status).toBe(200);
        const remainingBefore = Number(firstGet.headers['ratelimit-remaining']);
        expect(firstGet.headers['ratelimit-remaining']).toBeDefined();
        expect(Number.isFinite(remainingBefore)).toBe(true);

        const preflight = await request(app)
          .options('/api/books')
          .set('Origin', 'http://localhost:5173')
          .set('Access-Control-Request-Method', 'POST');

        expect(preflight.status).toBe(204);
        expect(preflight.headers['access-control-allow-origin']).toBe('http://localhost:5173');
        expect(preflight.headers['access-control-allow-credentials']).toBe('true');
        expect(preflight.headers['x-content-type-options']).toBe('nosniff');
        expect(preflight.headers['ratelimit-limit']).toBeUndefined();
        expect(preflight.headers['ratelimit-remaining']).toBeUndefined();

        const secondGet = await request(app)
          .get('/api/books')
          .set('Origin', 'http://localhost:5173');

        expect(secondGet.status).toBe(200);
        expect(Number(secondGet.headers['ratelimit-remaining'])).toBe(remainingBefore - 1);
      } finally {
        if (originalIsTestDescriptor) {
          Object.defineProperty(config, 'isTest', originalIsTestDescriptor);
        }
      }
    });

    it('should include CORS headers on CSRF 403 rejections', async () => {
      const res = await request(app)
        .post('/api/wishlist')
        .set('Origin', 'http://localhost:5173')
        .set('x-enforce-csrf', 'true');

      expect(res.status).toBe(403);
      expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
      expect(res.headers['access-control-allow-credentials']).toBe('true');
    });
  });
});


