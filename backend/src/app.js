'use strict';

const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const { ApiError, ATTRIBUTION, SOURCE_NAME, SOURCE_URL, createNsqfService } = require('./nsqf-service');

function createApp(options = {}) {
  const service = options.service || createNsqfService(options);
  const distDir = options.distDir || path.resolve(__dirname, '..', '..', 'frontend', 'dist');
  const hasDist = fs.existsSync(path.join(distDir, 'index.html'));

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    cors({
      origin: '*',
      methods: ['GET', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    }),
  );

  if (options.rateLimit !== false) {
    app.use(
      '/v1',
      rateLimit({
        windowMs: options.rateLimitWindowMs || 15 * 60 * 1000,
        limit: options.rateLimitMax || 100,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        handler: (req, res) => {
          res.status(429).json({
            success: false,
            error: {
              code: 'RATE_LIMITED',
              message: 'Too many requests from this IP. Limit is 100 requests per 15 minutes.',
            },
          });
        },
      }),
    );
  }

  function sendOk(res, data, extraMeta = {}) {
    return res.json({
      success: true,
      data,
      meta: {
        source: SOURCE_NAME,
        source_url: SOURCE_URL,
        attribution: ATTRIBUTION,
        latest_fetched_at: service.getMeta().fetched_at,
        ...extraMeta,
      },
    });
  }

  if (hasDist) {
    app.use(
      express.static(distDir, {
        index: 'index.html',
        extensions: ['html'],
      }),
    );
  } else {
    app.get('/', (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      sendOk(res, {
        name: 'India National Qualifications Register (NSQF) API',
        status: 'operational',
        endpoints: [
          '/health',
          '/v1/qualifications',
          '/v1/qualifications/by-code',
          '/v1/qualifications/:slug',
          '/v1/sectors',
          '/v1/levels',
          '/v1/meta',
        ],
      });
    });
  }

  app.get('/health', (req, res) => {
    const meta = service.getMeta();
    res.setHeader('Cache-Control', 'no-store');
    sendOk(res, {
      name: 'India National Qualifications Register (NSQF) API',
      description: 'Keyless REST API indexing India NCVET NSQF qualifications, sectors, levels, and notional hours.',
      counts: meta.counts,
      endpoints: [
        '/health',
        '/v1/qualifications',
        '/v1/qualifications/by-code',
        '/v1/qualifications/:slug',
        '/v1/sectors',
        '/v1/levels',
        '/v1/meta',
      ],
      rate_limit: '100 requests per 15 minutes per IP',
      status: 'operational',
    });
  });

  const v1 = express.Router();

  v1.get('/qualifications', (req, res) => {
    const result = service.getQualifications(req.query);
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
    sendOk(res, result.items, {
      count: result.items.length,
      total_matched: result.totalMatched,
      ...result.filters,
    });
  });

  v1.get('/qualifications/by-code', (req, res) => {
    const item = service.getQualificationByCode(req.query);
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
    sendOk(res, item, { count: 1 });
  });

  v1.get('/qualifications/:slug', (req, res) => {
    const item = service.getQualificationBySlug(req.params.slug);
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
    sendOk(res, item, { count: 1 });
  });

  v1.get('/sectors', (req, res) => {
    const sectors = service.getSectors();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
    sendOk(res, sectors, { count: sectors.length });
  });

  v1.get('/levels', (req, res) => {
    const levels = service.getLevels();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
    sendOk(res, levels, { count: levels.length });
  });

  v1.get('/meta', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
    sendOk(res, service.getMeta(), { count: 1 });
  });

  v1.use((req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Endpoint not found: ${req.method} /v1${req.path}` },
    });
  });

  app.use('/v1', v1);

  app.use((req, res) => {
    if (req.accepts(['json', 'html']) === 'html' && !req.path.startsWith('/v1/') && fs.existsSync(path.join(distDir, '404.html'))) {
      return res.status(404).sendFile(path.join(distDir, '404.html'));
    }
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: `Route not found: ${req.method} ${req.path}` },
    });
  });

  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (err instanceof ApiError) {
      return res.status(err.status).json({
        success: false,
        error: { code: err.code, message: err.message, ...err.extra },
      });
    }
    if (err instanceof URIError || err?.status === 400) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_PARAM', message: 'Malformed URL parameter encoding.' },
      });
    }
    if (!options.quiet) {
      console.error(
        JSON.stringify({
          level: 'error',
          code: 'INTERNAL_ERROR',
          method: req.method,
          path: req.path,
          message: err?.message,
        }),
      );
    }
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected internal server error occurred.' },
    });
  });

  return { app, service };
}

module.exports = { createApp };
