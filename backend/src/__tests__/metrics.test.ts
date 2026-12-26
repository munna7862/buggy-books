import request from 'supertest';
import { metricsApp } from '../metrics';

process.env.BB_METRICS = '1';

test('scrapes are isolated and only registered templates identify traffic', async () => {
  const { default: app } = await import('../app');
  const path = '/api/metrics/prometheus';
  const scrape = () => request(metricsApp).get(path).expect(200).expect('Content-Type', /text\/plain/);
  await request(metricsApp).get('/api/books').expect(404);
  await request(app).get(path).expect(404);
  await request(app).get('/api/books?search=private-query').expect(200);
  await request(app).get('/api/books/private-id');
  await request(app).get('/api/private-miss').expect(404);
  const result = await scrape();
  expect(result.headers['set-cookie']).toBeUndefined();
  expect(result.text).toContain('http_request_duration_seconds_count{method="GET",route="/api/books",status="200"} 1');
  expect(result.text).toContain('route="/api/books/:id"');
  expect(result.text).toContain('route="unmatched",status="404"} 2');
  expect(result.text).not.toContain('private-');
  expect((await scrape()).text).toEqual(result.text);
});
