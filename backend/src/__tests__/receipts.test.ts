import request from 'supertest';
import app from '../app';
import { escapeCsvCell, formatOrderReceiptCsv, formatOrderReceiptPdf, sanitizeReceiptFilenameId } from '../utils/receiptFormatter';
import type { Order } from '@buggybooks/types';

async function registerAndLogin(
  username: string,
  password: string,
  sessionId: string,
): Promise<{ token: string }> {
  const regRes = await request(app)
    .post('/api/register')
    .set('x-test-session-id', sessionId)
    .send({ username, password, fullName: `Full ${username}` });
  expect(regRes.status).toBe(201);

  return { token: regRes.body.token as string };
}

async function createOrderForUser(
  token: string,
  sessionId: string,
  firstName = 'Alice',
  lastName = 'Reader',
): Promise<string> {
  await request(app)
    .post('/api/test/config')
    .set('x-test-session-id', sessionId)
    .send({ checkoutFailureRate: 0, inventoryLockingRate: 0 });

  const cartRes = await request(app)
    .post('/api/cart')
    .set('x-test-session-id', sessionId)
    .set('Authorization', `Bearer ${token}`)
    .send({ bookId: '1' });
  expect(cartRes.status).toBe(200);

  const checkoutRes = await request(app)
    .post('/api/checkout/process')
    .set('x-test-session-id', sessionId)
    .set('Authorization', `Bearer ${token}`)
    .send({ firstName, lastName, creditCard: '4111222233334444' });
  expect(checkoutRes.status).toBe(200);
  return checkoutRes.body.orderId as string;
}

describe('Order Detail & Receipt Download API', () => {
  const sessionA = 'receipt-test-session-a';
  const sessionB = 'receipt-test-session-b';

  beforeEach(async () => {
    await request(app).post('/api/test/reset').set('x-test-session-id', sessionA);
    await request(app).post('/api/test/reset').set('x-test-session-id', sessionB);
  });

  afterAll(async () => {
    await request(app).delete(`/api/test/session/${sessionA}`);
    await request(app).delete(`/api/test/session/${sessionB}`);
  });

  it('requires authentication for GET /api/orders/:id and /receipt', async () => {
    const orderRes = await request(app)
      .get('/api/orders/does-not-exist')
      .set('x-test-session-id', sessionA);
    expect(orderRes.status).toBe(401);

    const receiptRes = await request(app)
      .get('/api/orders/does-not-exist/receipt?format=csv')
      .set('x-test-session-id', sessionA);
    expect(receiptRes.status).toBe(401);
  });

  it('returns order details for owner and 404 for missing or cross-user (IDOR) orders', async () => {
    const owner = await registerAndLogin('receipt_owner', 'Password123!', sessionA);
    const other = await registerAndLogin('receipt_other', 'Password123!', sessionA);
    const orderId = await createOrderForUser(owner.token, sessionA, 'Alice', 'Wonder');

    const ownRes = await request(app)
      .get(`/api/orders/${orderId}`)
      .set('x-test-session-id', sessionA)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownRes.status).toBe(200);
    expect(ownRes.body.id).toBe(orderId);
    expect(ownRes.body.customerName).toBe('Alice Wonder');
    expect(Array.isArray(ownRes.body.items)).toBe(true);
    expect(ownRes.body.items.length).toBe(1);

    const missingRes = await request(app)
      .get('/api/orders/non-existent-id')
      .set('x-test-session-id', sessionA)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(missingRes.status).toBe(404);

    const idorRes = await request(app)
      .get(`/api/orders/${orderId}`)
      .set('x-test-session-id', sessionA)
      .set('Authorization', `Bearer ${other.token}`);
    expect(idorRes.status).toBe(404);

    const idorReceiptRes = await request(app)
      .get(`/api/orders/${orderId}/receipt?format=csv`)
      .set('x-test-session-id', sessionA)
      .set('Authorization', `Bearer ${other.token}`);
    expect(idorReceiptRes.status).toBe(404);
  });

  it('isolates orders across x-test-session-id sessions', async () => {
    const ownerA = await registerAndLogin('same_name', 'Password123!', sessionA);
    const ownerB = await registerAndLogin('same_name', 'Password123!', sessionB);
    const orderIdA = await createOrderForUser(ownerA.token, sessionA);

    const resFromB = await request(app)
      .get(`/api/orders/${orderIdA}`)
      .set('x-test-session-id', sessionB)
      .set('Authorization', `Bearer ${ownerB.token}`);
    expect(resFromB.status).toBe(404);
  });

  it('returns valid CSV receipt with security headers and exposes Content-Disposition via CORS', async () => {
    const owner = await registerAndLogin('csv_user', 'Password123!', sessionA);
    const orderId = await createOrderForUser(owner.token, sessionA, '=SUM(1,2)', '+cmd');

    const res = await request(app)
      .get(`/api/orders/${orderId}/receipt?format=csv`)
      .set('x-test-session-id', sessionA)
      .set('Authorization', `Bearer ${owner.token}`)
      .set('Origin', 'http://localhost:5173');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toBe(`attachment; filename="buggybooks-receipt-${orderId}.csv"`);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['access-control-expose-headers']).toContain('Content-Disposition');
    expect(res.text).toContain('Order ID,Date,Customer Name,Book ID,Book Title,Author,Unit Price,Order Total');
    expect(res.text).toContain(orderId);
    // Formula neutralization prefixes '=' with a single quote
    expect(res.text).toContain("'=SUM(1,2) +cmd");
  });

  it('returns valid PDF 1.4 receipt for format=pdf and default omitted format', async () => {
    const owner = await registerAndLogin('pdf_user', 'Password123!', sessionA);
    const orderId = await createOrderForUser(owner.token, sessionA, 'Alice (QA)', 'O\\Brien');

    for (const query of ['?format=pdf', '']) {
      const res = await request(app)
        .get(`/api/orders/${orderId}/receipt${query}`)
        .set('x-test-session-id', sessionA)
        .set('Authorization', `Bearer ${owner.token}`)
        .buffer(true)
        .parse((response, callback) => {
          const chunks: Buffer[] = [];
          response.on('data', (chunk: Buffer) => chunks.push(chunk));
          response.on('end', () => callback(null, Buffer.concat(chunks)));
        });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/pdf');
      expect(res.headers['content-disposition']).toBe(`attachment; filename="buggybooks-receipt-${orderId}.pdf"`);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['cache-control']).toBe('no-store');

      const pdfText = (res.body as Buffer).toString('latin1');
      expect(pdfText.startsWith('%PDF-1.4\n')).toBe(true);
      expect(pdfText).toContain('xref\n');
      expect(pdfText).toContain('%%EOF\n');
      expect(pdfText).toContain(`Order ID: ${orderId}`);
      expect(pdfText).toContain('Customer: Alice \\(QA\\) O\\\\Brien');
      expect(pdfText).toContain('Total: $');
    }
  });

  it('rejects unsupported receipt format with 400 Bad Request', async () => {
    const owner = await registerAndLogin('bad_fmt_user', 'Password123!', sessionA);
    const orderId = await createOrderForUser(owner.token, sessionA);

    const res = await request(app)
      .get(`/api/orders/${orderId}/receipt?format=exe`)
      .set('x-test-session-id', sessionA)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('format must be csv or pdf');

    const repeatedRes = await request(app)
      .get(`/api/orders/${orderId}/receipt?format=csv&format=pdf`)
      .set('x-test-session-id', sessionA)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(repeatedRes.status).toBe(400);
    expect(repeatedRes.body.error).toContain('format must be csv or pdf');
  });

  it('unit-tests receiptFormatter edge cases', () => {
    expect(sanitizeReceiptFilenameId('../../evil"id\r\n')).toBe('evilid');
    expect(sanitizeReceiptFilenameId('...')).toBe('order');
    expect(escapeCsvCell('=1+1')).toBe("'=1+1");
    expect(escapeCsvCell('\n=cmd')).toBe('"\'\n=cmd"');
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(escapeCsvCell('-12.50', false)).toBe('-12.50');

    const emptyOrder: Order = {
      id: 'ord-empty',
      items: [],
      total: 0,
      customerName: 'Test User',
      date: '2027-01-02T00:00:00.000Z',
    };
    expect(formatOrderReceiptCsv(emptyOrder)).toContain('ord-empty,2027-01-02T00:00:00.000Z,Test User,,,,,0.00');
    const emptyPdf = formatOrderReceiptPdf(emptyOrder).toString('latin1');
    expect(emptyPdf).toContain('No items recorded.');
    expect(emptyPdf).toContain('Total: $0.00');

    const oversizedOrder: Order = {
      id: 'ord-huge',
      items: [{ id: '1', title: 'Book', author: 'Author', price: 12.5, description: 'D', image: '' }],
      total: 12.5,
      customerName: 'A'.repeat(3000),
      date: '2027-01-02T00:00:00.000Z',
    };
    const oversizedPdf = formatOrderReceiptPdf(oversizedOrder).toString('latin1');
    expect(oversizedPdf).toContain('Total: $12.50');
    expect(oversizedPdf).toContain('%%EOF\n');
  });
});
