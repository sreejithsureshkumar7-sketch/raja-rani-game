'use strict';
/* Database layer — one async interface, two adapters (same pattern as
   OfferCheck / SevaiReady):
     DATABASE_URL set   -> Neon Postgres (production on Render; room data
                           survives free-host sleep/restart/redeploy)
     DATABASE_URL unset -> local SQLite file via node:sqlite (dev/tests,
                           fully offline)
   A room is one row: code + JSON state + updated_at. Only player names,
   scores and game state are stored — no account or personal data. */

const fs = require('node:fs');
const path = require('node:path');

function createStore(options = {}) {
  const databaseUrl = options.databaseUrl ?? process.env.DATABASE_URL;
  if (databaseUrl) return createPostgresStore(databaseUrl);
  return createSqliteStore(options.dbPath ?? process.env.DB_PATH
    ?? path.join(__dirname, '..', '..', 'data', 'raja-rani.db'));
}

function createSqliteStore(dbPath) {
  const { DatabaseSync } = require('node:sqlite');
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`CREATE TABLE IF NOT EXISTS rooms (
    code TEXT PRIMARY KEY,
    state_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  )`);
  return {
    kind: 'sqlite',
    async getRoom(code) {
      const row = db.prepare('SELECT state_json FROM rooms WHERE code = ?').get(code);
      return row ? JSON.parse(row.state_json) : null;
    },
    async putRoom(room) {
      db.prepare(`INSERT INTO rooms (code, state_json, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(code) DO UPDATE SET state_json = excluded.state_json,
          updated_at = excluded.updated_at`)
        .run(room.code, JSON.stringify(room), room.updatedAt);
    },
    async deleteRoom(code) {
      db.prepare('DELETE FROM rooms WHERE code = ?').run(code);
    },
    async deleteExpired(cutoff) {
      const r = db.prepare('DELETE FROM rooms WHERE updated_at < ?').run(cutoff);
      return Number(r.changes || 0);
    },
    async close() { db.close(); },
  };
}

function createPostgresStore(databaseUrl) {
  const { Pool } = require('pg'); // lazy: only needed in production
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: /sslmode=disable/.test(databaseUrl) ? false : { rejectUnauthorized: false },
    max: 5,
  });
  let ready = null;
  function init() {
    if (!ready) {
      ready = pool.query(`CREATE TABLE IF NOT EXISTS rooms (
        code TEXT PRIMARY KEY,
        state_json JSONB NOT NULL,
        updated_at BIGINT NOT NULL
      )`);
    }
    return ready;
  }
  return {
    kind: 'postgres',
    async getRoom(code) {
      await init();
      const r = await pool.query('SELECT state_json FROM rooms WHERE code = $1', [code]);
      return r.rows[0] ? r.rows[0].state_json : null;
    },
    async putRoom(room) {
      await init();
      await pool.query(`INSERT INTO rooms (code, state_json, updated_at)
        VALUES ($1, $2::jsonb, $3)
        ON CONFLICT (code) DO UPDATE SET state_json = EXCLUDED.state_json,
          updated_at = EXCLUDED.updated_at`,
        [room.code, JSON.stringify(room), room.updatedAt]);
    },
    async deleteRoom(code) {
      await init();
      await pool.query('DELETE FROM rooms WHERE code = $1', [code]);
    },
    async deleteExpired(cutoff) {
      await init();
      const r = await pool.query('DELETE FROM rooms WHERE updated_at < $1', [cutoff]);
      return r.rowCount || 0;
    },
    async close() { await pool.end(); },
  };
}

module.exports = { createStore };
