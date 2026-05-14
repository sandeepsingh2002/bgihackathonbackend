import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { errorHandler, notFound } from './middleware/errorHandler';

// Import all module routes
import { producerRoutes } from './modules/producer';
import { manufacturerRoutes } from './modules/manufacturer';
import { distributorRoutes } from './modules/distributor';
import { retailerRoutes } from './modules/retailer';
import { consumerRoutes } from './modules/consumer';
import { adminRoutes } from './modules/admin';
import { batchEventRoutes } from './modules/batchEvent';
import { scanRoutes } from './modules/scan';
import { traceRoutes } from './modules/trace';

const app: Application = express();

// ─────────────────────────────────────────
// Security & General Middleware
// ─────────────────────────────────────────

// Security headers
app.use(helmet());

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging
if (env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Rate limiting for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per window
  message: 'Too many login attempts, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply rate limiting to auth routes
if (env.NODE_ENV !== 'test') {
  app.use('/api/v1/producers/register', authLimiter);
  app.use('/api/v1/producers/login', authLimiter);
  app.use('/api/v1/manufacturers/register', authLimiter);
  app.use('/api/v1/manufacturers/login', authLimiter);
  app.use('/api/v1/distributors/register', authLimiter);
  app.use('/api/v1/distributors/login', authLimiter);
  app.use('/api/v1/retailers/register', authLimiter);
  app.use('/api/v1/retailers/login', authLimiter);
  app.use('/api/v1/consumers/register', authLimiter);
  app.use('/api/v1/consumers/login', authLimiter);
  app.use('/api/v1/admin/login', authLimiter);
}

// Normalize API responses for integration tests and clients expecting envelope format
app.use((_req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = ((body: any) => {
    if (body && typeof body === 'object' && Object.prototype.hasOwnProperty.call(body, 'success')) {
      return originalJson(body);
    }

    if (res.statusCode >= 400) {
      if (body && typeof body === 'object') {
        return originalJson({ success: false, ...body });
      }
      return originalJson({ success: false, error: String(body) });
    }

    if (body && typeof body === 'object' && Object.prototype.hasOwnProperty.call(body, 'data')) {
      return originalJson({ success: true, ...body });
    }

    return originalJson({ success: true, data: body });
  }) as typeof res.json;
  next();
});

// ─────────────────────────────────────────
// Health Check
// ─────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

// ─────────────────────────────────────────
// API Routes
// ─────────────────────────────────────────

const API_VERSION = '/api/v1';

// Entity routes
app.use(`${API_VERSION}/producers`, producerRoutes);
app.use(`${API_VERSION}/manufacturers`, manufacturerRoutes);
app.use(`${API_VERSION}/distributors`, distributorRoutes);
app.use(`${API_VERSION}/retailers`, retailerRoutes);
app.use(`${API_VERSION}/consumers`, consumerRoutes);
app.use(`${API_VERSION}/admin`, adminRoutes);

// Batch events & scan routes (shared across entities)
app.use(`${API_VERSION}`, batchEventRoutes);
app.use(`${API_VERSION}`, scanRoutes);
app.use(`${API_VERSION}`, traceRoutes);

// ─────────────────────────────────────────
// Error Handling
// ─────────────────────────────────────────

// 404 handler
app.use(notFound);

// Global error handler
app.use(errorHandler);

// ─────────────────────────────────────────
// Server Start
// ─────────────────────────────────────────

const PORT = env.PORT;

const startServer = () => {
  app.listen(PORT, () => {
    console.log('🚀 Smart Traceability System Backend');
    console.log(`📡 Server running on port ${PORT}`);
    console.log(`🌍 Environment: ${env.NODE_ENV}`);
    console.log(`🔗 API Base URL: http://localhost:${PORT}${API_VERSION}`);
    console.log('');
    console.log('📋 Available Routes:');
    console.log(`   - ${API_VERSION}/producers`);
    console.log(`   - ${API_VERSION}/manufacturers`);
    console.log(`   - ${API_VERSION}/distributors`);
    console.log(`   - ${API_VERSION}/retailers`);
    console.log(`   - ${API_VERSION}/consumers`);
    console.log(`   - ${API_VERSION}/admin`);
    console.log(`   - ${API_VERSION}/events`);
    console.log(`   - ${API_VERSION}/scan/:uniqueProductId`);
    console.log('');
  });
};

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n👋 Shutting down gracefully...');
  process.exit(0);
});

// Start the server
if (env.NODE_ENV !== 'test') {
  startServer();
}

export default app;
