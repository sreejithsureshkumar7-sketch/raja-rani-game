'use strict';
/* Online room game service — server-authoritative.
   Secret roles live only in server storage. A player's view contains
   ONLY their own role until the court/result reveal rules allow more;
   guesses and scores are computed and locked here, never by clients. */

const crypto = require('node:crypto');
const logic = require('../../public/game-logic');
const {
  HttpError, cleanName, cleanRounds, newRoomCode,
  newPlayerToken, hashToken, tokenMatches,
} = require('../utils/validate');

const ROOM_TTL_MS = 24 * 60 * 60 * 1000; // rooms auto-delete after 24h idle
const REVEALED_IN_COURT = ['Police']; // only the Police is shown to everyone; Raja/Rani/Thief stay secret (names only) until the result

function createGameService({ store, now = Date.now, rng = null } = {}) {
  const locks = new Map(); // serialize mutations per room (single process)
  function withRoomLock(code, fn) {
    const previous = locks.get(code) || Promise.resolve();
    const run = previous.then(fn, fn);
    locks.set(code, run.catch(() => {}));
    return run;
  }

  async function loadRoom(code) {
    const room = await store.getRoom(code);
    if (!room) throw new HttpError(404, 'room_not_found', 'Room not found. Check the code and try again.');
    // Rooms created before the Police/Thief rename keep playing.
    room.players.forEach((p) => {
      if (p.role === 'Mantri') p.role = 'Police';
      if (p.role === 'Kallan') p.role = 'Thief';
    });
    if (now() - room.updatedAt > ROOM_TTL_MS) {
      await store.deleteRoom(code);
      throw new HttpError(404, 'room_expired', 'This room has expired. Please create a new room.');
    }
    return room;
  }

  async function saveRoom(room) {
    room.updatedAt = now();
    room.version = (room.version || 0) + 1;
    await store.putRoom(room);
    return room;
  }

  function findPlayer(room, playerId, token) {
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !tokenMatches(token, player.tokenHash)) {
      throw new HttpError(403, 'not_in_room', 'You are not in this room. Join with the room code first.');
    }
    return player;
  }

  function assignRoles(room) {
    const roles = logic.shuffle(logic.rolesForCount(room.players.length), rng || undefined);
    room.players.forEach((p, i) => {
      p.role = roles[i];
      p.ready = false;
      p.roundPoints = null;
    });
    room.guesses = [];
    room.guessOutcome = null;
  }

  function finishRound(room, caughtOnGuess) {
    const points = logic.scoreRound(room.players, { caughtOnGuess });
    room.players.forEach((p) => {
      p.roundPoints = points[p.id];
      p.score += points[p.id];
    });
    room.guessOutcome = { caughtOnGuess };
    room.phase = 'result';
  }

  /* Tailored view: the ONLY shape clients ever receive. Hidden roles of
     other players are never included before their reveal phase. */
  function viewFor(room, me) {
    const revealAll = room.phase === 'result' || room.phase === 'final';
    const revealCourt = room.phase === 'court' || revealAll;
    return {
      code: room.code,
      phase: room.phase,
      round: room.round,
      roundsTotal: room.roundsTotal,
      guessesAllowed: logic.guessesAllowed(room.players.length),
      guessesMade: room.guesses.length,
      guessedIds: room.guesses.slice(),
      guessOutcome: revealAll ? room.guessOutcome : null,
      version: room.version,
      me: {
        id: me.id, name: me.name, isHost: me.id === room.hostId,
        role: room.phase === 'lobby' ? null : me.role,
        rolePoints: me.role ? logic.ROLE_POINTS[me.role] : null,
        ready: me.ready, score: me.score,
      },
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.id === room.hostId,
        score: p.score,
        ready: p.ready,
        roundPoints: revealAll ? p.roundPoints : null,
        role: revealAll || (revealCourt && REVEALED_IN_COURT.includes(p.role))
          ? p.role : null,
      })),
    };
  }

  async function createRoom({ name, rounds }) {
    await store.deleteExpired(now() - ROOM_TTL_MS).catch(() => {});
    const hostName = cleanName(name);
    const roundsTotal = cleanRounds(rounds);
    let code = newRoomCode();
    for (let attempt = 0; attempt < 20 && await store.getRoom(code); attempt++) {
      code = newRoomCode();
    }
    const token = newPlayerToken();
    const host = {
      id: crypto.randomUUID(), name: hostName, tokenHash: hashToken(token),
      score: 0, role: null, ready: false, roundPoints: null,
    };
    const room = {
      code, hostId: host.id, roundsTotal, round: 0, phase: 'lobby',
      players: [host], guesses: [], guessOutcome: null,
      createdAt: now(), updatedAt: now(), version: 0,
    };
    await saveRoom(room);
    return { code, playerId: host.id, token, state: viewFor(room, host) };
  }

  async function joinRoom(code, { name, token }) {
    return withRoomLock(code, async () => {
      const room = await loadRoom(code);
      const playerName = cleanName(name);
      const existing = room.players.find(
        (p) => p.name.toLowerCase() === playerName.toLowerCase());
      if (existing) {
        // Rejoin only with the secret device token — a name alone can
        // never take over another player's card or score.
        if (token && tokenMatches(token, existing.tokenHash)) {
          await saveRoom(room);
          return { code, playerId: existing.id, token, rejoined: true, state: viewFor(room, existing) };
        }
        throw new HttpError(409, 'duplicate_name',
          'That name is already in this room. Please use a different name.');
      }
      if (room.phase !== 'lobby') {
        throw new HttpError(409, 'game_started', 'This game has already started.');
      }
      if (room.players.length >= 10) {
        throw new HttpError(409, 'room_full', 'This room is full (10 players).');
      }
      const newToken = newPlayerToken();
      const player = {
        id: crypto.randomUUID(), name: playerName, tokenHash: hashToken(newToken),
        score: 0, role: null, ready: false, roundPoints: null,
      };
      room.players.push(player);
      await saveRoom(room);
      return { code, playerId: player.id, token: newToken, rejoined: false, state: viewFor(room, player) };
    });
  }

  async function getState(code, playerId, token) {
    const room = await loadRoom(code);
    const me = findPlayer(room, playerId, token);
    return viewFor(room, me);
  }

  function hostOnly(room, me) {
    if (me.id !== room.hostId) throw new HttpError(403, 'host_only', 'Only the host can do that.');
  }

  async function act(code, playerId, token, action, payload = {}) {
    return withRoomLock(code, async () => {
      const room = await loadRoom(code);
      const me = findPlayer(room, playerId, token);

      switch (action) {
        case 'start': {
          hostOnly(room, me);
          if (room.phase !== 'lobby') throw new HttpError(409, 'bad_phase', 'The game has already started.');
          if (room.players.length < 4) {
            throw new HttpError(409, 'need_players', 'You need at least 4 players to start.');
          }
          room.round = 1;
          assignRoles(room);
          room.phase = 'chit';
          break;
        }
        case 'ready': {
          if (room.phase !== 'chit') throw new HttpError(409, 'bad_phase', 'Cards are not being revealed now.');
          me.ready = true;
          if (room.players.every((p) => p.ready)) room.phase = 'court';
          break;
        }
        case 'continue': { // host moves on if someone is stuck
          hostOnly(room, me);
          if (room.phase !== 'chit') throw new HttpError(409, 'bad_phase', 'Nothing to continue right now.');
          room.phase = 'court';
          break;
        }
        case 'guess': {
          if (room.phase !== 'court') throw new HttpError(409, 'bad_phase', 'Guessing is not open now.');
          if (me.role !== 'Police') throw new HttpError(403, 'police_only', 'Only the Police can guess.');
          const target = room.players.find((p) => p.id === payload.targetId);
          if (!target || target.id === me.id || REVEALED_IN_COURT.includes(target.role)) {
            throw new HttpError(400, 'bad_guess', 'Choose one of the hidden players.');
          }
          if (room.guesses.includes(target.id)) {
            throw new HttpError(409, 'already_guessed', 'You already guessed that player.');
          }
          room.guesses.push(target.id);
          if (target.role === 'Thief') {
            finishRound(room, room.guesses.length); // caught on guess 1 or 2
          } else if (room.guesses.length >= logic.guessesAllowed(room.players.length)) {
            finishRound(room, null); // Thief escapes and steals 600
          }
          break;
        }
        case 'next': {
          hostOnly(room, me);
          if (room.phase !== 'result') throw new HttpError(409, 'bad_phase', 'The round is not finished yet.');
          if (room.round >= room.roundsTotal) {
            room.phase = 'final';
          } else {
            room.round += 1;
            assignRoles(room);
            room.phase = 'chit';
          }
          break;
        }
        case 'play-again': {
          hostOnly(room, me);
          if (room.phase !== 'final') throw new HttpError(409, 'bad_phase', 'Finish the match first.');
          room.players.forEach((p) => { p.score = 0; });
          room.round = 1;
          assignRoles(room);
          room.phase = 'chit';
          break;
        }
        case 'remove': {
          hostOnly(room, me);
          if (room.phase !== 'lobby') throw new HttpError(409, 'bad_phase', 'Players can be removed only in the lobby.');
          if (payload.playerId === room.hostId) throw new HttpError(400, 'bad_remove', 'The host cannot be removed.');
          const before = room.players.length;
          room.players = room.players.filter((p) => p.id !== payload.playerId);
          if (room.players.length === before) throw new HttpError(404, 'no_player', 'That player is not in the room.');
          break;
        }
        case 'leave': {
          if (me.id === room.hostId) {
            await store.deleteRoom(code); // host leaving ends the room
            return { ended: true };
          }
          room.players = room.players.filter((p) => p.id !== me.id);
          if (room.phase === 'chit' && room.players.length
              && room.players.every((p) => p.ready)) room.phase = 'court';
          await saveRoom(room);
          return { left: true };
        }
        case 'end': {
          hostOnly(room, me);
          await store.deleteRoom(code);
          return { ended: true };
        }
        default:
          throw new HttpError(400, 'bad_action', 'Unknown action.');
      }
      await saveRoom(room);
      return { state: viewFor(room, me) };
    });
  }

  return { createRoom, joinRoom, getState, act, ROOM_TTL_MS };
}

module.exports = { createGameService, ROOM_TTL_MS };
