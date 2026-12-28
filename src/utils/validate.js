'use strict';
/* Input validation + token helpers. Names are the only user data we
   collect; they are length-limited and stripped of control characters,
   and the frontend always renders them as text (never HTML). */

const crypto = require('node:crypto');

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function cleanName(raw) {
  const name = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
  if (!name) throw new HttpError(400, 'name_required', 'Please enter your name (a nickname is fine).');
  return name;
}

function cleanRounds(raw) {
  const rounds = Number(raw);
  if (![5, 10, 20].includes(rounds)) {
    throw new HttpError(400, 'bad_rounds', 'Rounds must be 5, 10 or 20.');
  }
  return rounds;
}

function cleanRoomCode(raw) {
  const code = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (code.length !== 6) throw new HttpError(400, 'bad_code', 'Room code must be 6 characters.');
  return code;
}

/* Unambiguous alphabet: no 0/O, 1/I/L confusion. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newRoomCode() {
  let code = '';
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return code;
}

function newPlayerToken() { return crypto.randomBytes(32).toString('hex'); }
function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}
function tokenMatches(token, storedHash) {
  if (!token || !storedHash) return false;
  const a = Buffer.from(hashToken(token));
  const b = Buffer.from(storedHash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = {
  HttpError, cleanName, cleanRounds, cleanRoomCode,
  newRoomCode, newPlayerToken, hashToken, tokenMatches,
};
