'use strict';
/* Security headers, JSON body parsing and rate limiting. */

const { HttpError } = require('../utils/validate');

function securityHeaders(res) {
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; "
    + "connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; "
    + "frame-ancestors 'none'; form-action 'self'");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
}

function readJsonBody(req, limitBytes = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new HttpError(413, 'too_large', 'Request too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new HttpError(400, 'bad_json', 'Invalid request.')); }
    });
    req.on('error', reject);
  });
}

/* Sliding-window failure limiter (e.g. wrong room codes) so codes cannot
   be brute-forced. Keyed by client IP. */
class FailureLimiter {
  constructor({ maxFailures = 10, windowMs = 10 * 60 * 1000, now = Date.now } = {}) {
    this.maxFailures = maxFailures;
    this.windowMs = windowMs;
    this.now = now;
    this.failures = new Map();
  }
  _recent(key) {
    const cutoff = this.now() - this.windowMs;
    const list = (this.failures.get(key) || []).filter((t) => t > cutoff);
    this.failures.set(key, list);
    return list;
  }
  assertAllowed(key) {
    if (this._recent(key).length >= this.maxFailures) {
      throw new HttpError(429, 'too_many_attempts',
        'Too many wrong room codes. Please wait a few minutes and try again.');
    }
  }
  recordFailure(key) { this._recent(key).push(this.now()); }
  recordSuccess(key) { this.failures.delete(key); }
}

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket.remoteAddress || 'unknown';
}

module.exports = { securityHeaders, readJsonBody, FailureLimiter, clientIp };
