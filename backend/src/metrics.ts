import express, { RequestHandler } from 'express';
import { Histogram, Registry } from 'prom-client';

const registry = new Registry();
const duration = new Histogram({
  registers: [registry],
  name: 'http_request_duration_seconds',
  help: 'Completed HTTP requests from middleware entry to response finish.',
  labelNames: ['method', 'route', 'status'],
  buckets: [.0005, .001, .002, .003, .005, .01, .025, .05, .1, .25, .5, 1, 2.5, 5, 10, 30],
});

const methods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']);

export const measureRequests: RequestHandler = (req, res, next) => {
  const stop = duration.startTimer();
  res.once('finish', () => {
    // Only registered Express templates. All router paths are relative to /api.
    const template = req.route?.path;
    const route = typeof template !== 'string' ? 'unmatched'
      : template === '/api/csrf-token' ? template : '/api' + template;
    stop({
      method: methods.has(req.method) ? req.method : 'OTHER',
      route,
      status: String(res.statusCode),
    });
  });
  next();
};

export const metricsApp = express();
metricsApp.disable('x-powered-by');
metricsApp.get('/api/metrics/prometheus', async (_req, res) => {
  try {
    res.set('Cache-Control', 'no-store').type(registry.contentType).send(await registry.metrics());
  } catch {
    res.sendStatus(500);
  }
});
