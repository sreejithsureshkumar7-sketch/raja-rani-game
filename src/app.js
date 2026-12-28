'use strict';
/* HTTP app: static frontend + JSON API, Node built-ins only. */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createStore } = require('./models/store');
const { createGameService } = require('./services/gameService');
const { createApiHandler, sendJson } = require('./routes/api');
const { securityHeaders, FailureLimiter } = require('./middleware/security');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function createApp(options = {}) {
  const store = options.store || createStore(options);
  const service = createGameService({ store, now: options.now, rng: options.rng });
  const joinLimiter = options.joinLimiter || new FailureLimiter({ now: options.now });
  const apiHandler = createApiHandler({ service, store, joinLimiter });

  const server = http.createServer(async (req, res) => {
    securityHeaders(res);
    let url;
    try { url = new URL(req.url, 'http://localhost'); }
    catch { return sendJson(res, 400, { error: 'bad_url', message: 'Bad request.' }); }

    if (url.pathname.startsWith('/api/')) return apiHandler(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendJson(res, 405, { error: 'method_not_allowed', message: 'Method not allowed.' });
    }

    const relative = url.pathname === '/' ? 'index.html'
      : decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const filePath = path.join(PUBLIC_DIR, relative);
    if (!filePath.startsWith(PUBLIC_DIR)) {
      return sendJson(res, 403, { error: 'forbidden', message: 'Forbidden.' });
    }
    fs.readFile(filePath, (err, data) => {
      if (err) {
        // SPA fallback for unknown page routes; real files 404 as JSON.
        if (path.extname(relative)) {
          return sendJson(res, 404, { error: 'not_found', message: 'Not found.' });
        }
        return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (err2, index) => {
          if (err2) return sendJson(res, 500, { error: 'server_error', message: 'Server error.' });
          res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
          res.end(req.method === 'HEAD' ? undefined : index);
        });
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
        // App code must never sit in a phone's HTTP cache across a
        // deploy (old JS + new server roles = broken screens).
        'Cache-Control': /\.(html|js|css|webmanifest)$/.test(relative) || relative === 'sw.js'
          ? 'no-cache' : 'public, max-age=86400',
      });
      res.end(req.method === 'HEAD' ? undefined : data);
    });
  });

  // Periodic cleanup of expired rooms (also cleaned on access/create).
  const cleanup = setInterval(() => {
    store.deleteExpired(Date.now() - service.ROOM_TTL_MS).catch(() => {});
  }, 60 * 60 * 1000);
  cleanup.unref();

  return { server, store, service };
}

module.exports = { createApp };
