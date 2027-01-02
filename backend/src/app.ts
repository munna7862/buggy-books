import { measureRequests } from './metrics';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { doubleCsrf } from 'csrf-csrf';
import jwt from 'jsonwebtoken';
import apiRoutes from './routes/api';
import { correlationIdMiddleware } from './middleware/correlationId';
import { sessionMiddleware } from './middleware/session.middleware';
import { logger, loggerStore } from './utils/logger';
import { config } from './config';
import { errorHandler } from './middleware/error.middleware';
import { ForbiddenError } from './errors/app-error';

const app = express();
if (process.env.BB_METRICS === '1') app.use(measureRequests);

app.use(cookieParser());
app.use(correlationIdMiddleware);
app.use(sessionMiddleware);
app.use(express.json());

const hasVerifiedBearerToken = (authHeader?: string): boolean => {
  if (!authHeader?.startsWith('Bearer ')) return false;
  try {
    const claims = jwt.verify(authHeader.substring(7).trim(), config.jwtSecret);
    return typeof claims !== 'string' && claims.type === 'access';
  } catch {
    return false;
  }
};

const shouldSkipCsrfProtection = (req: express.Request): boolean => {
  // Native clients authenticate with a Bearer token and have no CSRF exposure,
  // but only a token that verifies may skip the check.
  if (hasVerifiedBearerToken(req.headers.authorization)) return true;

  // Skip for auth endpoints (login, register, logout, refresh)
  const authPaths = ['/api/login', '/api/register', '/api/logout', '/api/auth/refresh'];
  if (authPaths.includes(req.path)) return true;

  // Skip for test/chaos endpoints
  if (req.path.startsWith('/api/test/')) return true;

  // Allow test suite to explicitly enforce CSRF testing in test mode
  if (req.headers['x-enforce-csrf'] === 'true') return false;

  // Skip in test mode or if bypass headers are set (allows E2E tests to bypass CSRF)
  if (
    config.isTest ||
    req.headers['x-bypass-csrf'] === 'true' ||
    req.headers['x-bypass-rate-limit'] === 'true'
  ) return true;

  return false;
};

// --- CSRF Protection (Double-Submit Cookie Pattern) ---
const { generateCsrfToken, invalidCsrfTokenError, validateRequest } = doubleCsrf({
  getSecret: () => config.jwtSecret,
  getSessionIdentifier: (req) => req.cookies?.token || '',
  cookieName: 'psifi.x-csrf-token',
  cookieOptions: {
    httpOnly: true,
    sameSite: config.isProduction ? 'none' : 'lax',
    secure: config.isProduction,
    path: '/',
  },
  size: 64,
  ignoredMethods: ['GET', 'HEAD', 'OPTIONS'],
  getCsrfTokenFromRequest: (req) => req.headers['x-csrf-token'] as string,
  skipCsrfProtection: shouldSkipCsrfProtection,
});

export { generateCsrfToken };

const CSRF_IGNORED_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const verifyCsrfToken = (
  csrfCookie: unknown,
  csrfHeader: unknown,
  req: express.Request,
): boolean => {
  if (typeof csrfCookie !== 'string' || csrfCookie.length === 0) return false;
  if (typeof csrfHeader !== 'string' || csrfHeader.length === 0) return false;
  return validateRequest(req);
};

// Structured request logging
app.use((req, res, next) => {
  const start = Date.now();
  const store = loggerStore.getStore();
  res.on('finish', () => {
    const duration = Date.now() - start;
    loggerStore.run(store || {}, () => {
      logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`, {
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        durationMs: duration
      });
    });
  });
  next();
});

// Security Headers
app.use(helmet());

// Enable CORS with restricted origins (eliminates wildcard multi-tenant exploit)
const isAllowedOrigin = (origin: string): boolean => {
  const allowed: readonly string[] = config.cors.allowedOrigins;
  if (allowed.includes(origin)) return true;
  try {
    const parsed = new URL(origin);
    const hostname = parsed.hostname;
    // Allow local development on localhost / 127.0.0.1
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return true;
    }
    // Strict production frontend origin check
    if (hostname === 'buggy-books-fe.onrender.com' && parsed.protocol === 'https:') {
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      callback(new ForbiddenError('Not allowed by CORS', 'CORS_ERROR'));
    }
  },
  credentials: true,
  exposedHeaders: ['Content-Disposition'],
}));

// Real-world production rate limiter (600 max per IP per minute)
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  message: 'Too many requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    return config.isTest || req.headers['x-bypass-rate-limit'] === 'true';
  }
});

// Apply rate limiter before CSRF/JWT verification and all routes
app.use(limiter);

app.use((req, res, next) => {
  req.csrfToken = (options) => generateCsrfToken(req, res, options);
  if (CSRF_IGNORED_METHODS.has(req.method) || shouldSkipCsrfProtection(req)) {
    return next();
  }
  if (!req.cookies || !verifyCsrfToken(req.cookies['psifi.x-csrf-token'], req.headers['x-csrf-token'], req)) {
    return next(invalidCsrfTokenError);
  }
  return next();
});

// Endpoint for the frontend to fetch a CSRF token
app.get('/api/csrf-token', (req, res) => {
  const token = generateCsrfToken(req, res);
  res.json({ csrfToken: token });
});

// Serve uploads statically
app.use('/uploads', express.static(config.uploadsDir));

// API Routes
app.use('/api', apiRoutes);

// 404 handler for unknown routes (returns JSON)
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `The requested route ${req.originalUrl} was not found on this server. Make sure your API URL is correct.`
  });
});

// Centralized error handler
app.use(errorHandler);

export default app;

