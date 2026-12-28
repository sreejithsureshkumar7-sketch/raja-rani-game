'use strict';
/* Multi-client API simulation: full 4-player and 10-player online
   matches, secrecy assertions, rejoin, rate limit, expiry, validation. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');
const { createStore } = require('../src/models/store');

async function startServer(options = {}) {
  const store = createStore({ dbPath: ':memory:' });
  const { server } = createApp({ store, ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, store, close: () => new Promise((r) => server.close(r)) };
}

async function req(base, path, { method = 'GET', body, client } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (client) {
    headers['x-player-id'] = client.playerId;
    headers['x-player-token'] = client.token;
  }
  const res = await fetch(base + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch { /* html */ }
  return { status: res.status, data, text, headers: res.headers };
}

async function createClient(base, name, rounds = 5) {
  const r = await req(base, '/api/rooms', { method: 'POST', body: { name, rounds } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return { name, code: r.data.code, playerId: r.data.playerId, token: r.data.token };
}
async function joinClient(base, code, name, token) {
  const r = await req(base, `/api/rooms/${code}/join`,
    { method: 'POST', body: { name, token } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return { name, code, playerId: r.data.playerId, token: r.data.token, rejoined: r.data.rejoined };
}
async function state(base, client) {
  const r = await req(base, `/api/rooms/${client.code}/state`, { client });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data.state;
}
async function act(base, client, action, body) {
  return req(base, `/api/rooms/${client.code}/${action}`,
    { method: 'POST', body: body || {}, client });
}
async function roleMap(base, clients) {
  const map = {};
  for (const c of clients) map[(await state(base, c)).me.role] = c;
  return map;
}
async function readyAll(base, clients) {
  for (const c of clients) {
    const r = await act(base, c, 'ready');
    assert.equal(r.status, 200, JSON.stringify(r.data));
  }
}
function assertSecrecy(stateView, ownRole) {
  // No other player's hidden role, no token material, in any response.
  for (const p of stateView.players) {
    if (stateView.phase === 'chit') assert.equal(p.role, null, 'chit phase must hide all roles');
  }
  const raw = JSON.stringify(stateView);
  assert.ok(!raw.includes('tokenHash'), 'response must never contain token hashes');
  assert.equal(stateView.me.role, ownRole);
}

test('health, homepage and security headers', async () => {
  const srv = await startServer();
  try {
    const health = await req(srv.base, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);
    assert.equal(health.data.db, 'sqlite');
    const home = await req(srv.base, '/');
    assert.equal(home.status, 200);
    assert.match(home.text, /RAJA/);
    assert.match(home.headers.get('content-security-policy') || '', /default-src 'self'/);
    assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
    const manifest = await req(srv.base, '/manifest.webmanifest');
    assert.equal(manifest.status, 200);
  } finally { await srv.close(); }
});

test('validation errors', async () => {
  const srv = await startServer();
  try {
    let r = await req(srv.base, '/api/rooms', { method: 'POST', body: { name: '', rounds: 5 } });
    assert.equal(r.status, 400);
    r = await req(srv.base, '/api/rooms', { method: 'POST', body: { name: 'Asha', rounds: 7 } });
    assert.equal(r.status, 400);
    r = await req(srv.base, '/api/rooms/ABC/join', { method: 'POST', body: { name: 'Asha' } });
    assert.equal(r.status, 400); // code too short
  } finally { await srv.close(); }
});

test('full 4-player online match: secrecy, guess, rejoin, continue, final, play again, end', async () => {
  const srv = await startServer();
  try {
    const host = await createClient(srv.base, 'Host', 5);
    assert.match(host.code, /^[A-HJ-KM-NP-Z2-9]{6}$/);

    // Wrong code + duplicate name
    let r = await req(srv.base, '/api/rooms/ZZZZZZ/join', { method: 'POST', body: { name: 'Ghost' } });
    assert.equal(r.status, 404);
    r = await req(srv.base, `/api/rooms/${host.code}/join`, { method: 'POST', body: { name: 'host' } });
    assert.equal(r.status, 409);
    assert.equal(r.data.error, 'duplicate_name');

    const clients = [host];
    for (const name of ['Bala', 'Chitra', 'Deepa']) {
      clients.push(await joinClient(srv.base, host.code, name));
    }

    // Non-host cannot start
    r = await act(srv.base, clients[1], 'start');
    assert.equal(r.status, 403);

    r = await act(srv.base, host, 'start');
    assert.equal(r.status, 200);
    assert.equal(r.data.state.phase, 'chit');

    // Secrecy: each client sees only their own role
    const rolesSeen = new Set();
    for (const c of clients) {
      const s = await state(srv.base, c);
      assertSecrecy(s, s.me.role);
      rolesSeen.add(s.me.role);
    }
    assert.deepEqual([...rolesSeen].sort(), ['Police', 'Raja', 'Rani', 'Thief']);

    // Ready flow: court only after everyone is ready
    for (const c of clients.slice(0, 3)) await act(srv.base, c, 'ready');
    assert.equal((await state(srv.base, host)).phase, 'chit');
    await act(srv.base, clients[3], 'ready');
    let s = await state(srv.base, host);
    assert.equal(s.phase, 'court');
    const revealed = s.players.filter((p) => p.role).map((p) => p.role).sort();
    assert.deepEqual(revealed, ['Police']); // only Police shown; Raja/Rani/Thief secret until result

    const byRole = await roleMap(srv.base, clients);
    // Non-Police cannot guess; Police cannot guess themselves
    r = await act(srv.base, byRole.Raja, 'guess', { targetId: byRole.Thief.playerId });
    assert.equal(r.status, 403);
    r = await act(srv.base, byRole.Police, 'guess', { targetId: byRole.Police.playerId });
    assert.equal(r.status, 400);
    // Correct guess: Police 600, Thief 0, Raja 1000, Rani 800
    r = await act(srv.base, byRole.Police, 'guess', { targetId: byRole.Thief.playerId });
    assert.equal(r.status, 200);
    s = r.data.state;
    assert.equal(s.phase, 'result');
    const scoreOf = (role) => s.players.find((p) => p.role === role).score;
    assert.deepEqual([scoreOf('Raja'), scoreOf('Rani'), scoreOf('Police'), scoreOf('Thief')],
      [1000, 800, 600, 0]);
    // Guess is locked after the round
    r = await act(srv.base, byRole.Police, 'guess', { targetId: byRole.Thief.playerId });
    assert.equal(r.status, 409);

    // Rejoin: name alone cannot take over; name + token resumes role/score
    const someone = clients[1];
    const before = await state(srv.base, someone);
    r = await req(srv.base, `/api/rooms/${host.code}/join`, { method: 'POST', body: { name: someone.name } });
    assert.equal(r.status, 409);
    const rejoined = await joinClient(srv.base, host.code, someone.name, someone.token);
    assert.equal(rejoined.rejoined, true);
    const after = await state(srv.base, rejoined);
    assert.equal(after.me.role, before.me.role);
    assert.equal(after.me.score, before.me.score);

    // Round 2: host Continue anyway with nobody ready
    r = await act(srv.base, host, 'next');
    assert.equal(r.data.state.phase, 'chit');
    assert.equal(r.data.state.round, 2);
    r = await act(srv.base, clients[1], 'continue');
    assert.equal(r.status, 403); // host only
    r = await act(srv.base, host, 'continue');
    assert.equal(r.data.state.phase, 'court');

    // Finish rounds 2-5 by guessing the Thief each time
    for (let round = 2; round <= 5; round++) {
      const roles = await roleMap(srv.base, clients);
      if ((await state(srv.base, host)).phase === 'chit') {
        await readyAll(srv.base, clients);
      }
      r = await act(srv.base, roles.Police, 'guess', { targetId: roles.Thief.playerId });
      assert.equal(r.data.state.phase, 'result', `round ${round}`);
      r = await act(srv.base, host, 'next');
      assert.equal(r.status, 200);
    }
    s = await state(srv.base, host);
    assert.equal(s.phase, 'final');
    assert.ok(s.players.every((p) => p.role), 'final reveals all roles');
    const winner = s.players.slice().sort((a, b) => b.score - a.score)[0];
    assert.ok(winner.score > 0);

    // Play Again resets scores, same room
    r = await act(srv.base, host, 'play-again');
    assert.equal(r.data.state.phase, 'chit');
    assert.equal(r.data.state.round, 1);
    assert.ok(r.data.state.players.every((p) => p.score === 0));

    // End room deletes it for everyone
    r = await act(srv.base, host, 'end');
    assert.equal(r.data.ended, true);
    r = await req(srv.base, `/api/rooms/${host.code}/state`, { client: host });
    assert.equal(r.status, 404);
  } finally { await srv.close(); }
});

test('full 10-player online match: full room, remove, 2 guesses, 300/300, steal, winner', async () => {
  const srv = await startServer();
  try {
    const host = await createClient(srv.base, 'P1', 5);
    const clients = [host];
    for (let i = 2; i <= 10; i++) clients.push(await joinClient(srv.base, host.code, 'P' + i));

    // Room full
    let r = await req(srv.base, `/api/rooms/${host.code}/join`,
      { method: 'POST', body: { name: 'P11' } });
    assert.equal(r.status, 409);
    assert.equal(r.data.error, 'room_full');

    // Host removes P10 in the lobby; P10 can rejoin
    r = await act(srv.base, host, 'remove', { playerId: clients[9].playerId });
    assert.equal(r.status, 200);
    assert.equal(r.data.state.players.length, 9);
    clients[9] = await joinClient(srv.base, host.code, 'P10');
    assert.equal((await state(srv.base, host)).players.length, 10);

    r = await act(srv.base, host, 'start');
    assert.equal(r.data.state.phase, 'chit');
    assert.equal(r.data.state.guessesAllowed, 2);

    // Role composition + secrecy at 10 players
    const counts = {};
    for (const c of clients) {
      const s = await state(srv.base, c);
      assertSecrecy(s, s.me.role);
      counts[s.me.role] = (counts[s.me.role] || 0) + 1;
    }
    assert.deepEqual(counts, {
      Raja: 1, Rani: 1, Police: 1, Thief: 1, Sipai: 1, Senapathi: 1, Praja: 4,
    });

    // Round 1: wrong guess, same guess locked, then correct = 300/300
    await readyAll(srv.base, clients);
    let byRole = await roleMap(srv.base, clients);
    let s = await state(srv.base, host);
    const suspects = s.players.filter((p) => !p.role);
    const wrongSuspect = suspects.find((p) => p.id !== byRole.Thief.playerId && p.id !== byRole.Police.playerId);
    r = await act(srv.base, byRole.Police, 'guess', { targetId: wrongSuspect.id });
    assert.equal(r.status, 200);
    assert.equal(r.data.state.phase, 'court'); // one guess left
    assert.equal(r.data.state.guessesMade, 1);
    r = await act(srv.base, byRole.Police, 'guess', { targetId: wrongSuspect.id });
    assert.equal(r.status, 409); // cannot guess the same player twice
    r = await act(srv.base, byRole.Police, 'guess', { targetId: byRole.Thief.playerId });
    s = r.data.state;
    assert.equal(s.phase, 'result');
    assert.equal(s.players.find((p) => p.role === 'Police').roundPoints, 300);
    assert.equal(s.players.find((p) => p.role === 'Thief').roundPoints, 300);

    // Round 2: two wrong guesses = Thief steals 600, Police 0
    await act(srv.base, host, 'next');
    await readyAll(srv.base, clients);
    byRole = await roleMap(srv.base, clients);
    s = await state(srv.base, host);
    const wrongs = s.players.filter((p) => !p.role && p.id !== byRole.Thief.playerId && p.id !== byRole.Police.playerId);
    await act(srv.base, byRole.Police, 'guess', { targetId: wrongs[0].id });
    r = await act(srv.base, byRole.Police, 'guess', { targetId: wrongs[1].id });
    s = r.data.state;
    assert.equal(s.phase, 'result');
    assert.equal(s.guessOutcome.caughtOnGuess, null);
    assert.equal(s.players.find((p) => p.role === 'Thief').roundPoints, 600);
    assert.equal(s.players.find((p) => p.role === 'Police').roundPoints, 0);

    // Rounds 3-5: guess correctly, reach final + winner + play again
    for (let round = 3; round <= 5; round++) {
      await act(srv.base, host, 'next');
      await readyAll(srv.base, clients);
      byRole = await roleMap(srv.base, clients);
      r = await act(srv.base, byRole.Police, 'guess', { targetId: byRole.Thief.playerId });
      assert.equal(r.data.state.phase, 'result', `round ${round}`);
    }
    r = await act(srv.base, host, 'next');
    assert.equal(r.data.state.phase, 'final');
    const winner = r.data.state.players.slice().sort((a, b) => b.score - a.score)[0];
    assert.ok(winner.score > 0);
    r = await act(srv.base, host, 'play-again');
    assert.equal(r.data.state.phase, 'chit');
    assert.ok(r.data.state.players.every((p) => p.score === 0));
  } finally { await srv.close(); }
});

test('wrong room codes are rate-limited', async () => {
  const srv = await startServer();
  try {
    for (let i = 0; i < 10; i++) {
      const r = await req(srv.base, '/api/rooms/ZZZZZZ/join',
        { method: 'POST', body: { name: 'Ghost' + i } });
      assert.equal(r.status, 404, `attempt ${i + 1}`);
    }
    const blocked = await req(srv.base, '/api/rooms/ZZZZZZ/join',
      { method: 'POST', body: { name: 'Ghost' } });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.data.error, 'too_many_attempts');
  } finally { await srv.close(); }
});

test('rooms expire after 24 hours of inactivity', async () => {
  let clock = Date.now();
  const srv = await startServer({ now: () => clock });
  try {
    const host = await createClient(srv.base, 'Host', 5);
    clock += 25 * 60 * 60 * 1000;
    const r = await req(srv.base, `/api/rooms/${host.code}/state`, { client: host });
    assert.equal(r.status, 404);
    assert.equal(r.data.error, 'room_expired');
  } finally { await srv.close(); }
});

test('leave: non-host leaves, host leaving ends the room', async () => {
  const srv = await startServer();
  try {
    const host = await createClient(srv.base, 'Host', 5);
    const guest = await joinClient(srv.base, host.code, 'Guest');
    let r = await act(srv.base, guest, 'leave');
    assert.equal(r.data.left, true);
    assert.equal((await state(srv.base, host)).players.length, 1);
    r = await act(srv.base, host, 'leave');
    assert.equal(r.data.ended, true);
    r = await req(srv.base, `/api/rooms/${host.code}/state`, { client: host });
    assert.equal(r.status, 404);
  } finally { await srv.close(); }
});
