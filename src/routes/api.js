'use strict';
/* REST-ish JSON API for online rooms. Player identity = playerId +
   secret token header (x-player-token). Only names + scores are stored. */

const { HttpError, cleanRoomCode } = require('../utils/validate');
const { readJsonBody, clientIp } = require('../middleware/security');

const ACTIONS = ['start', 'ready', 'continue', 'guess', 'next',
  'play-again', 'remove', 'leave', 'end'];

function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-store',
  });
  res.end(text);
}

function createApiHandler({ service, store, joinLimiter }) {
  return async function apiHandler(req, res, url) {
    const parts = url.pathname.split('/').filter(Boolean); // api, rooms, ...
    try {
      if (req.method === 'GET' && url.pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, app: 'raja-rani-game', db: store.kind });
      }

      if (req.method === 'POST' && url.pathname === '/api/rooms') {
        const body = await readJsonBody(req);
        const result = await service.createRoom(body);
        return sendJson(res, 201, result);
      }

      if (parts[0] === 'api' && parts[1] === 'rooms' && parts.length >= 3) {
        const code = cleanRoomCode(parts[2]);
        const playerId = String(req.headers['x-player-id'] || '');
        const token = String(req.headers['x-player-token'] || '');

        if (req.method === 'POST' && parts[3] === 'join' && parts.length === 4) {
          const ip = clientIp(req);
          joinLimiter.assertAllowed(ip);
          const body = await readJsonBody(req);
          try {
            const result = await service.joinRoom(code, body);
            joinLimiter.recordSuccess(ip);
            return sendJson(res, 200, result);
          } catch (err) {
            if (err.code === 'room_not_found' || err.code === 'room_expired') {
              joinLimiter.recordFailure(ip);
            }
            throw err;
          }
        }

        if (req.method === 'GET' && parts[3] === 'state' && parts.length === 4) {
          const state = await service.getState(code, playerId, token);
          return sendJson(res, 200, { state });
        }

        if (req.method === 'POST' && parts.length === 4 && ACTIONS.includes(parts[3])) {
          const body = await readJsonBody(req);
          const result = await service.act(code, playerId, token, parts[3], body);
          return sendJson(res, 200, result);
        }
      }

      throw new HttpError(404, 'not_found', 'Not found.');
    } catch (err) {
      if (err instanceof HttpError) {
        return sendJson(res, err.status, { error: err.code, message: err.message });
      }
      console.error('API error:', err);
      return sendJson(res, 500, { error: 'server_error', message: 'Something went wrong. Please try again.' });
    }
  };
}

module.exports = { createApiHandler, sendJson };
