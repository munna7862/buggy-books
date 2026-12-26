import express from 'express';
import request from 'supertest';
import { InMemorySpanExporter } from '@opentelemetry/sdk-trace';
import { catalogTracing } from '../tracing';

const traceId = 'a'.repeat(32);
const spanId = 'b'.repeat(16);
const parent = `00-${traceId}-${spanId}-01`;

test('tracing is off by default and rejects custom destinations', () => {
  for (const mode of [undefined, '1', 'http://example.invalid', '']) {
    expect(catalogTracing(mode)).toEqual([]);
  }
});

test('only sampled catalog GETs link to a valid remote parent with bounded attributes', async () => {
  const exporter = new InMemorySpanExporter();
  const app = express();
  app.get('/api/books', ...catalogTracing('loopback', exporter), (_req, res) => res.sendStatus(200));
  const catalog = () => request(app).get('/api/books');
  await catalog().expect(200);
  await request(app).head('/api/books').set('traceparent', parent).expect(200);
  for (const invalid of [
    parent.replace(traceId, '0'.repeat(32)), parent.replace(spanId, '0'.repeat(16)),
    parent.slice(0, -1) + '0', parent.toUpperCase(), parent + 'x', parent + ', ' + parent,
    '01' + parent.slice(2), 'x'.repeat(512),
  ]) {
    await catalog().set('traceparent', invalid).expect(200);
  }
  await catalog().query({ q: 'synthetic-marker' }).set({
    traceparent: parent, tracestate: 'test=synthetic-marker',
    baggage: 'test=synthetic-marker', Cookie: 'session=synthetic-marker',
  }).expect(200);
  for (let i = 0; i < 40 && !exporter.getFinishedSpans().length; i++) {
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  const spans = exporter.getFinishedSpans();
  expect(spans).toHaveLength(1);
  const span = spans[0];
  expect(span.name).toBe('GET /api/books');
  expect(span.spanContext().traceId).toBe(traceId);
  expect(span.parentSpanContext).toMatchObject({ traceId, spanId, isRemote: true });
  expect(span.parentSpanContext?.traceState).toBeUndefined();
  expect(span.resource.attributes).toEqual({ 'service.name': 'buggybooks-catalog' });
  expect(span.attributes).toEqual({
    'http.request.method': 'GET', 'http.route': '/api/books', 'http.response.status_code': 200,
  });
  expect(span.events).toEqual([]);
});
