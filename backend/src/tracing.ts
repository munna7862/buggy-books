import { request } from 'node:http';
import type { RequestHandler } from 'express';
import { ROOT_CONTEXT, SpanKind, TraceFlags, trace } from '@opentelemetry/api';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { ProtobufTraceSerializer } from '@opentelemetry/otlp-transformer';
import { BatchSpanProcessor, SpanExporter, TracerProvider } from '@opentelemetry/sdk-trace';

// Use the SDK's OTLP encoding with a fixed transport. No environment-derived
// headers, proxy, redirects, resource detectors or global instrumentation.
function localExporter(host: '127.0.0.1' | 'jaeger'): SpanExporter {
  return {
    export(spans, done) {
      const req = request({
        host, port: 4318, path: '/v1/traces', method: 'POST', agent: false,
        signal: AbortSignal.timeout(1500),
        headers: { 'Content-Type': 'application/x-protobuf' },
      });
      let completed = false;
      const finish = (code: 0 | 1) => {
        if (completed) return;
        completed = true;
        done({ code });
      };
      req.once('error', () => finish(1));
      req.once('response', res => {
        res.resume();
        finish(res.statusCode === 200 ? 0 : 1);
      });
      req.end(ProtobufTraceSerializer.serializeRequest(spans));
    },
    async shutdown() {},
  };
}

export function catalogTracing(mode: string | undefined, exporter?: SpanExporter): RequestHandler[] {
  if (mode !== 'loopback' && mode !== 'compose') return [];
  const provider = new TracerProvider({
    resource: resourceFromAttributes({ 'service.name': 'buggybooks-catalog' }),
    spanProcessors: [new BatchSpanProcessor({
      exporter: exporter ?? localExporter(mode === 'compose' ? 'jaeger' : '127.0.0.1'),
      maxQueueSize: 64, maxExportBatchSize: 16, scheduledDelayMillis: 200,
      exportTimeoutMillis: 2000,
    })],
  });
  const tracer = provider.getTracer('buggybooks');
  return [(req, res, next) => {
    const header = req.headers.traceparent;
    if (req.method !== 'GET' || typeof header !== 'string' || header.length !== 55) return next();
    const ids = /^00-([a-f0-9]{32})-([a-f0-9]{16})-01$/.exec(header);
    if (!ids || /^0+$/.test(ids[1]) || /^0+$/.test(ids[2])) return next();

    const parent = trace.setSpanContext(ROOT_CONTEXT, {
      traceId: ids[1], spanId: ids[2], isRemote: true, traceFlags: TraceFlags.SAMPLED,
    });
    const span = tracer.startSpan('GET /api/books', {
      kind: SpanKind.SERVER,
      attributes: { 'http.request.method': 'GET', 'http.route': '/api/books' },
    }, parent);
    res.once('close', () => {
      if (res.writableFinished) span.setAttribute('http.response.status_code', res.statusCode);
      span.end();
    });
    next();
  }];
}
