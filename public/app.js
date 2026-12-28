'use strict';
/* Raja Rani Game frontend — Play Online (room code) + Pass & Play.
   English only. Names are always rendered as text, never HTML. */
(function () {
  const Logic = window.RajaRaniLogic;
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');

  /* ---------------- helpers ---------------- */
  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }
  function load(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
  }
  function remove(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } }

  let toastTimer = null;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3400);
  }

  const ICONS = {
    crown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18h18M4 18l-1-9 5 4 4-7 4 7 5-4-1 9"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    mask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5c3 1.5 15 1.5 18 0-.5 7-3 12-9 12S3.5 12 3 5z"/><circle cx="8.5" cy="10" r="1" fill="currentColor"/><circle cx="15.5" cy="10" r="1" fill="currentColor"/><path d="M9 15c1.5 1 4.5 1 6 0"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4M12 14v3M8 20h8M10 17h4l.5 3h-5z"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.7-5.5 6-5.5s6 2 6 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.7c2.8.2 4.5 2 4.5 4.8"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l16 16"/><path d="M9.9 6.2A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.2 3.6M6 8.5A16.6 16.6 0 0 0 2.5 12S6 18 12 18c1.2 0 2.3-.2 3.3-.6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5 10-11"/></svg>',
    key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4.5"/><path d="M11.5 11.5L20 3M16 7l3 3"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/></svg>',
    volume: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3.5L12 18V6l-4.5 4z"/><path d="M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10"/></svg>',
    volumeX: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3.5L12 18V6l-4.5 4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    scroll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7z"/><path d="M7 4a2 2 0 0 0-2 2v1h4M10 9h6M10 13h6"/></svg>',
  };
  const ROLE_ICON = {
    Raja: 'crown', Rani: 'crown', Police: 'shield', Senapathi: 'shield',
    Sipai: 'shield', Praja: 'users', Thief: 'mask',
  };
  const AVATAR_COLORS = [
    ['#0F4C4C', '#fff'], ['#B23A22', '#fff'], ['#FFC53D', '#1D2A2A'],
    ['#2E7D6B', '#fff'], ['#7A5600', '#fff'], ['#EAF2EC', '#0F4C4C'],
  ];
  function avatar(name, index) {
    const [bg, fg] = AVATAR_COLORS[index % AVATAR_COLORS.length];
    const letter = esc((name || '?').trim().charAt(0).toUpperCase() || '?');
    return `<span class="avatar" style="background:${bg};color:${fg}" aria-hidden="true">${letter}</span>`;
  }

  /* ---------------- sound + confetti ---------------- */
  let soundOn = load('rr_sound', true);
  function renderSoundBtn() {
    document.getElementById('soundBtn').innerHTML = soundOn ? ICONS.volume : ICONS.volumeX;
  }
  function beep(freq = 660, ms = 140) {
    if (!soundOn) return;
    try {
      const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000);
      osc.connect(gain).connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + ms / 1000);
    } catch { /* sound is optional */ }
  }
  function confetti() {
    const canvas = document.getElementById('confetti');
    const ctx = canvas.getContext('2d');
    canvas.width = innerWidth; canvas.height = innerHeight;
    const colors = ['#0F4C4C', '#FF6B4A', '#FFC53D'];
    const parts = Array.from({ length: 90 }, () => ({
      x: Math.random() * canvas.width, y: -20 - Math.random() * canvas.height * 0.4,
      w: 7 + Math.random() * 6, h: 10 + Math.random() * 8,
      vy: 2.4 + Math.random() * 3, vx: -1.4 + Math.random() * 2.8,
      rot: Math.random() * Math.PI, vr: -0.12 + Math.random() * 0.24,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
    const start = performance.now();
    (function frame(t) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (t - start < 1800) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    })(start);
  }

  /* ---------------- app state ---------------- */
  let screen = 'home';
  let online = load('rr_online', null);       // {code, playerId, token, name}
  let onlineState = null;
  let pollTimer = null;
  let chitRevealedRound = 0;                  // online: which round I revealed
  let selectedSuspect = null;
  let pass = load('rr_pass', null);            // saved pass-and-play match
  // Matches saved before the Police/Thief rename keep playing.
  if (pass && Array.isArray(pass.players)) {
    pass.players.forEach((pl) => {
      if (pl.role === 'Mantri') pl.role = 'Police';
      if (pl.role === 'Kallan') pl.role = 'Thief';
    });
  }
  let tutorialStep = 0;
  let formError = '';

  function stopPolling() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }
  function go(next) { screen = next; formError = ''; window.scrollTo(0, 0); render(); }

  /* ---------------- API ---------------- */
  async function api(path, { method = 'GET', body, auth = false } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth && online) {
      headers['x-player-id'] = online.playerId;
      headers['x-player-token'] = online.token;
    }
    const res = await fetch(path, {
      method, headers, body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Something went wrong. Please try again.');
    return data;
  }

  /* ---------------- shared bits ---------------- */
  function errorBox() {
    return formError ? `<div class="error-box" role="alert">${esc(formError)}</div>` : '';
  }
  function roundsChips(selected, action) {
    return `<div class="chips" role="group" aria-label="Rounds">${[5, 10, 20].map((r) =>
      `<button type="button" class="chip ${r === selected ? 'selected' : ''}"
        data-action="${action}" data-value="${r}">${r}</button>`).join('')}</div>`;
  }
  function scoreboardRows(players, showRoundPoints) {
    const sorted = players.slice().sort((a, b) => b.score - a.score);
    return sorted.map((p, i) => `
      <div class="player-row">
        <span class="rank ${i === 0 ? 'first' : ''}">${i + 1}</span>
        ${avatar(p.name, players.indexOf(p))}
        <span class="grow"><span class="player-name">${esc(p.name)}</span>
        ${p.role ? `<span class="player-sub" style="display:block">${esc(p.role)}${showRoundPoints && p.roundPoints != null ? ` · +${p.roundPoints} this round` : ''}</span>` : ''}
        </span>
        <span class="score">${p.score}</span>
      </div>`).join('');
  }
  function chitCard(role, revealed) {
    if (!revealed) {
      return `<div class="chit hidden-chit">
        <div class="chit-icon">${ICONS.lock}</div>
        <div class="role-name">Secret Chit</div>
        <p class="role-duty">Only you should see this card.</p>
      </div>`;
    }
    return `<div class="chit">
      <div class="chit-icon">${ICONS[ROLE_ICON[role] || 'crown']}</div>
      <div class="role-name">${esc(role).toUpperCase()}</div>
      <div class="role-points">${Logic.ROLE_POINTS[role]} points</div>
      <p class="role-duty">${esc(Logic.ROLE_DUTY[role])}</p>
    </div>`;
  }

  /* ---------------- home ---------------- */
  function homeScreen() {
    const resumeOnline = online
      ? `<div class="card sage"><h3>Game in progress</h3>
           <p class="muted">You are in room <strong>${esc(online.code)}</strong> as ${esc(online.name)}.</p>
           <div class="btn-row">
             <button class="btn btn-teal" data-action="resume-online">Resume Game</button>
             <button class="btn btn-outline" data-action="forget-online">Leave</button>
           </div></div>` : '';
    const resumePass = pass && pass.phase !== 'final'
      ? `<div class="card sage"><h3>Pass &amp; Play in progress</h3>
           <p class="muted">Round ${pass.round} of ${pass.roundsTotal} · ${pass.players.length} players</p>
           <div class="btn-row">
             <button class="btn btn-teal" data-action="resume-pass">Resume Game</button>
             <button class="btn btn-outline" data-action="forget-pass">Discard</button>
           </div></div>` : '';
    return `
      <div class="hero-cards" aria-hidden="true">
        <div class="hero-card teal">${ICONS.shield}</div>
        <div class="hero-card mustard">${ICONS.crown}</div>
        <div class="hero-card coral">${ICONS.mask}</div>
      </div>
      <h1 class="center">RAJA <span style="color:var(--coral-dark)">RANI</span></h1>
      <p class="lead center">The secret chit game for <strong>4 to 10 players</strong>.<br>
      Everyone sees their card only on their own phone.</p>
      ${resumeOnline}${resumePass}
      <div class="stack">
        <button class="btn btn-primary mode-btn" data-action="goto-online">
          <span class="mode-icon" style="background:rgba(255,255,255,.22)">${ICONS.users}</span>
          <span><span class="mode-title">Play Online</span>
          <span class="mode-sub">Create a room, share the code, friends join from their mobiles</span></span>
        </button>
        <button class="btn btn-teal mode-btn" data-action="goto-pass-setup">
          <span class="mode-icon" style="background:rgba(255,255,255,.18)">${ICONS.phone}</span>
          <span><span class="mode-title">Pass &amp; Play</span>
          <span class="mode-sub">One phone, pass it around the group</span></span>
        </button>
        <button class="btn btn-outline" data-action="goto-tutorial">How to Play</button>
        <button class="btn btn-ghost" data-action="goto-privacy">Privacy &amp; Security</button>
      </div>`;
  }

  /* ---------------- online: create / join ---------------- */
  let createRounds = 10;
  function onlineHomeScreen() {
    const savedName = load('rr_name', '');
    return `
      <h1>Play Online</h1>
      <p class="lead">One host creates a room and shares the 6-character code.
      Friends join from their own mobiles — every card stays secret.</p>
      ${errorBox()}
      <div class="card">
        <h2 style="margin-top:0">Create a Room</h2>
        <label class="field-label" for="createName">Your name</label>
        <input type="text" id="createName" maxlength="24" autocomplete="off"
          placeholder="Nickname is fine" value="${esc(savedName)}">
        <label class="field-label">Rounds</label>
        ${roundsChips(createRounds, 'create-rounds')}
        <div style="height:16px"></div>
        <button class="btn btn-primary" data-action="create-room">Create Room</button>
      </div>
      <div class="card">
        <h2 style="margin-top:0">Join a Room</h2>
        <label class="field-label" for="joinCode">Room code</label>
        <input type="text" id="joinCode" class="code-input" maxlength="6" autocomplete="off"
          autocapitalize="characters" placeholder="ABC123">
        <label class="field-label" for="joinName">Your name</label>
        <input type="text" id="joinName" maxlength="24" autocomplete="off"
          placeholder="Nickname is fine" value="${esc(savedName)}">
        <div style="height:16px"></div>
        <button class="btn btn-teal" data-action="join-room">Join Room</button>
      </div>
      <button class="btn btn-ghost" data-action="goto-home">Back</button>`;
  }

  async function refreshOnlineState() {
    if (!online) return;
    try {
      const { state } = await api(`/api/rooms/${online.code}/state`, { auth: true });
      const changed = !onlineState || state.version !== onlineState.version
        || state.phase !== onlineState.phase;
      onlineState = state;
      if (screen === 'online-game' && changed) render();
    } catch (err) {
      stopPolling();
      online = null; onlineState = null; remove('rr_online');
      toast(err.message);
      go('home');
    }
  }
  function startPolling() {
    stopPolling();
    pollTimer = setInterval(refreshOnlineState, 2000);
  }
  async function onlineAction(action, body) {
    try {
      const result = await api(`/api/rooms/${online.code}/${action}`,
        { method: 'POST', body: body || {}, auth: true });
      if (result.ended || result.left) {
        stopPolling();
        online = null; onlineState = null; remove('rr_online');
        toast(result.ended ? 'Room closed.' : 'You left the room.');
        go('home');
        return result;
      }
      if (result.state) { onlineState = result.state; render(); }
      return result;
    } catch (err) {
      toast(err.message);
      refreshOnlineState();
      return null;
    }
  }

  function onlineGameScreen() {
    const s = onlineState;
    if (!s) return `<div class="card center"><p class="waiting-dots">Loading your room…</p></div>`;
    const me = s.me;
    const head = `<p class="muted center" style="font-weight:800;margin:6px 0 0">
      Room ${esc(s.code)}${s.phase !== 'lobby' ? ` · Round ${s.round} of ${s.roundsTotal}` : ''}</p>`;

    if (s.phase === 'lobby') {
      const canStart = s.players.length >= 4;
      return `${head}
        <div class="card mustard center">
          <div class="small" style="font-weight:900;letter-spacing:2px">ROOM CODE</div>
          <div class="room-code">${esc(s.code)}</div>
          <p class="small" style="font-weight:700;margin:0">Share this code only with your friends</p>
          <div class="btn-row" style="margin-top:14px">
            <button class="btn btn-teal" data-action="copy-code">${ICONS.copy} Copy Code</button>
            <button class="btn btn-outline" data-action="share-room">${ICONS.share} Share</button>
          </div>
        </div>
        <h2>Players in this room <span class="badge">${s.players.length} / 10</span></h2>
        ${s.players.map((p, i) => `
          <div class="player-row">${avatar(p.name, i)}
            <span class="grow"><span class="player-name">${esc(p.name)}${p.id === me.id ? ' (You)' : ''}</span></span>
            ${p.isHost ? '<span class="badge mustard">HOST</span>' : ''}
            ${me.isHost && !p.isHost
              ? `<button class="remove-btn" data-action="remove-player" data-id="${p.id}" aria-label="Remove ${esc(p.name)}">✕</button>` : ''}
          </div>`).join('')}
        <p class="waiting-dots">${canStart
          ? (me.isHost ? 'Everyone is here? Start the game!' : 'Waiting for the host to start…')
          : `Waiting for players… need at least 4 (${s.players.length} joined)`}</p>
        <div class="stack">
          ${me.isHost ? `<button class="btn btn-primary" data-action="start-game" ${canStart ? '' : 'disabled'}>Start Game</button>` : ''}
          <button class="btn btn-ghost" data-action="leave-room">${me.isHost ? 'End Room' : 'Leave Room'}</button>
        </div>`;
    }

    if (s.phase === 'chit') {
      const revealed = chitRevealedRound === s.round;
      const pending = s.players.filter((p) => !p.ready);
      return `${head}
        <h2 class="center">Your Secret Card</h2>
        ${chitCard(me.role, revealed)}
        ${!revealed
          ? `<button class="btn btn-primary" data-action="reveal-chit">${ICONS.eye} Reveal My Card</button>`
          : me.ready
            ? `<div class="card sage center"><strong>Ready!</strong>
                 <p class="muted" style="margin:6px 0 0">Waiting for: ${pending.length ? pending.map((p) => esc(p.name)).join(', ') : 'everyone'}</p></div>
               <button class="btn btn-ghost" data-action="hide-chit">Hide my card</button>`
            : `<button class="btn btn-teal" data-action="ready">I Saw My Card — Ready</button>
               <button class="btn btn-ghost" data-action="hide-chit">Hide my card</button>`}
        ${me.isHost && pending.length
          ? `<button class="btn btn-ghost" data-action="continue-anyway">Host: continue anyway (${pending.length} not ready)</button>` : ''}`;
    }

    if (s.phase === 'court') {
      const police = s.players.find((p) => p.role === 'Police');
      const suspects = s.players.filter((p) => !p.role);
      const iAmPolice = me.role === 'Police';
      const guessesLeft = s.guessesAllowed - s.guessesMade;
      return `${head}
        <h2 class="center">Who is the Thief?</h2>
        <div class="card sage" style="margin-top:0">
          <div class="player-row" style="margin:6px 0">${avatar(police.name, s.players.indexOf(police))}
            <span class="grow"><span class="player-name">Police</span>
            <span class="player-sub" style="display:block">${esc(police.name)}${police.id === me.id ? ' (You)' : ''}</span></span>
            <span class="badge">${Logic.ROLE_POINTS.Police} pts</span>
          </div>
        </div>
        <p class="lead center">Everyone else is names only — Raja, Rani and Thief stay secret until the final result.</p>
        ${iAmPolice
          ? `<p class="lead center">Police, choose carefully — ${guessesLeft} guess${guessesLeft === 1 ? '' : 'es'} left.
               Wrong guess? The Thief steals the points.</p>
             ${suspects.map((p) => `
               <button type="button" class="player-row ${selectedSuspect === p.id ? 'selected' : ''}"
                 data-action="select-suspect" data-id="${p.id}" ${s.guessedIds.includes(p.id) ? 'disabled style="opacity:.45"' : ''}>
                 ${avatar(p.name, s.players.indexOf(p))}
                 <span class="grow"><span class="player-name">${esc(p.name)}</span>
                 ${s.guessedIds.includes(p.id) ? '<span class="player-sub" style="display:block">Already guessed — not the Thief</span>' : ''}</span>
                 <span class="radio-dot"></span>
               </button>`).join('')}
             <div style="height:10px"></div>
             <button class="btn btn-primary" data-action="confirm-guess" ${selectedSuspect ? '' : 'disabled'}>Confirm Guess</button>`
          : `<div class="card center"><p class="waiting-dots">Waiting for the Police to guess…</p>
             <p class="muted">Your card: <strong>${esc(me.role)}</strong> · ${guessesLeft} guess${guessesLeft === 1 ? '' : 'es'} left</p></div>`}`;
    }

    if (s.phase === 'result') {
      const caught = s.guessOutcome && s.guessOutcome.caughtOnGuess;
      const thief = s.players.find((p) => p.role === 'Thief');
      return `${head}
        <h2 class="center">${caught ? 'Thief Caught!' : 'Thief Escaped!'}</h2>
        <p class="lead center">${caught
          ? `The Police found <strong>${esc(thief.name)}</strong> on guess ${caught}.`
          : `<strong>${esc(thief.name)}</strong> was the Thief and stole 600 points!`}</p>
        <h3>Scoreboard</h3>
        ${scoreboardRows(s.players, true)}
        <div class="stack" style="margin-top:16px">
          ${me.isHost
            ? `<button class="btn btn-primary" data-action="next-round">${s.round >= s.roundsTotal ? 'See Final Winner' : 'Next Round'}</button>`
            : '<p class="waiting-dots">Waiting for the host…</p>'}
        </div>`;
    }

    if (s.phase === 'final') {
      const sorted = s.players.slice().sort((a, b) => b.score - a.score);
      const winner = sorted[0];
      return `${head}
        <div class="card podium-first">
          <div class="trophy">${ICONS.trophy}</div>
          <div class="small" style="font-weight:900;letter-spacing:2px">WINNER</div>
          <div class="winner-name">${esc(winner.name)}${winner.id === me.id ? ' (You)' : ''}</div>
          <div class="winner-score">${winner.score} points</div>
        </div>
        <h3>Final Scoreboard</h3>
        ${scoreboardRows(s.players, false)}
        <div class="stack" style="margin-top:16px">
          ${me.isHost ? '<button class="btn btn-primary" data-action="play-again">Play Again</button>' : '<p class="waiting-dots">Waiting for the host…</p>'}
          <button class="btn btn-ghost" data-action="leave-room">${me.isHost ? 'End Room' : 'Leave Room'}</button>
        </div>`;
    }
    return `<div class="card center"><p class="waiting-dots">Loading…</p></div>`;
  }

  /* ---------------- Pass & Play ---------------- */
  let passCount = 6;
  let passRounds = 10;
  let passNames = [];
  let passRevealed = false;

  function passSetupScreen() {
    const saved = load('rr_pass_names', []);
    return `
      <h1>Pass &amp; Play</h1>
      <p class="lead">One phone for the whole group. Pass it around —
      each player sees only their own secret chit.</p>
      ${errorBox()}
      <div class="card">
        <label class="field-label" style="margin-top:0">How many players?</label>
        <div class="chips" role="group" aria-label="Players">
          ${[4, 5, 6, 7, 8, 9, 10].map((n) =>
            `<button type="button" class="chip ${n === passCount ? 'selected' : ''}"
              data-action="pass-count" data-value="${n}">${n}</button>`).join('')}
        </div>
        <label class="field-label">Player names</label>
        <div class="stack">
          ${Array.from({ length: passCount }, (_, i) => `
            <input type="text" class="pass-name" data-index="${i}" maxlength="24"
              autocomplete="off" placeholder="Player ${i + 1}"
              value="${esc(passNames[i] ?? saved[i] ?? '')}" aria-label="Player ${i + 1} name">`).join('')}
        </div>
        <label class="field-label">Rounds</label>
        ${roundsChips(passRounds, 'pass-rounds')}
        <div style="height:16px"></div>
        <button class="btn btn-primary" data-action="pass-start">Start Game</button>
      </div>
      <button class="btn btn-ghost" data-action="goto-home">Back</button>`;
  }

  function savePass() { save('rr_pass', pass); }
  function passAssignRoles() {
    const roles = Logic.shuffle(Logic.rolesForCount(pass.players.length));
    pass.players.forEach((p, i) => { p.role = roles[i]; p.roundPoints = null; });
    pass.guesses = [];
    pass.outcome = null;
    pass.chitIndex = 0;
    passRevealed = false;
    selectedSuspect = null;
  }
  function passStartMatch(names, rounds) {
    pass = {
      players: names.map((name, i) => ({ id: 'p' + i, name, score: 0, role: null, roundPoints: null })),
      roundsTotal: rounds, round: 1, phase: 'chit', guesses: [], outcome: null, chitIndex: 0,
    };
    passAssignRoles();
    savePass();
    save('rr_pass_names', names);
    go('pass-game');
  }
  function passFinishRound(caughtOnGuess) {
    const points = Logic.scoreRound(pass.players, { caughtOnGuess });
    pass.players.forEach((p) => { p.roundPoints = points[p.id]; p.score += points[p.id]; });
    pass.outcome = { caughtOnGuess };
    pass.phase = 'result';
    savePass();
    if (caughtOnGuess) { beep(880); confetti(); } else beep(330);
    render();
  }

  function passGameScreen() {
    if (!pass) return homeScreen();
    const head = `<p class="muted center" style="font-weight:800;margin:6px 0 0">
      Pass &amp; Play · Round ${pass.round} of ${pass.roundsTotal}</p>`;

    if (pass.phase === 'chit') {
      const player = pass.players[pass.chitIndex];
      return `${head}
        <p class="lead center" style="margin-top:14px">Pass the phone to</p>
        <h1 class="center" style="margin-top:0">${esc(player.name)}</h1>
        <p class="muted center small">Player ${pass.chitIndex + 1} of ${pass.players.length}</p>
        ${chitCard(player.role, passRevealed)}
        ${!passRevealed
          ? `<button class="btn btn-primary" data-action="pass-reveal">${ICONS.eye} I Am ${esc(player.name)} — Reveal</button>`
          : `<button class="btn btn-teal" data-action="pass-hide-next">Hide &amp; Pass</button>`}
        <button class="btn btn-ghost" data-action="pass-quit">Quit match</button>`;
    }

    if (pass.phase === 'court') {
      const police = pass.players.find((p) => p.role === 'Police');
      const suspects = pass.players.filter((p) => p.id !== police.id);
      const guessesLeft = Logic.guessesAllowed(pass.players.length) - pass.guesses.length;
      return `${head}
        <h2 class="center">Who is the Thief?</h2>
        <div class="card sage" style="margin-top:0">
          <div class="player-row" style="margin:6px 0">${avatar(police.name, pass.players.indexOf(police))}
            <span class="grow"><span class="player-name">Police</span>
            <span class="player-sub" style="display:block">${esc(police.name)}</span></span>
            <span class="badge">${Logic.ROLE_POINTS.Police} pts</span>
          </div>
        </div>
        <p class="lead center">Everyone else is names only — Raja, Rani and Thief stay secret until the final result.</p>
        <p class="lead center"><strong>${esc(police.name)}</strong> (Police), choose carefully —
          ${guessesLeft} guess${guessesLeft === 1 ? '' : 'es'} left. Wrong guess? The Thief steals the points.</p>
        ${suspects.map((p) => `
          <button type="button" class="player-row ${selectedSuspect === p.id ? 'selected' : ''}"
            data-action="select-suspect" data-id="${p.id}" ${pass.guesses.includes(p.id) ? 'disabled style="opacity:.45"' : ''}>
            ${avatar(p.name, pass.players.indexOf(p))}
            <span class="grow"><span class="player-name">${esc(p.name)}</span>
            ${pass.guesses.includes(p.id) ? '<span class="player-sub" style="display:block">Already guessed — not the Thief</span>' : ''}</span>
            <span class="radio-dot"></span>
          </button>`).join('')}
        <div style="height:10px"></div>
        <button class="btn btn-primary" data-action="pass-confirm-guess" ${selectedSuspect ? '' : 'disabled'}>Confirm Guess</button>`;
    }

    if (pass.phase === 'result') {
      const caught = pass.outcome && pass.outcome.caughtOnGuess;
      const thief = pass.players.find((p) => p.role === 'Thief');
      return `${head}
        <h2 class="center">${caught ? 'Thief Caught!' : 'Thief Escaped!'}</h2>
        <p class="lead center">${caught
          ? `The Police found <strong>${esc(thief.name)}</strong> on guess ${caught}.`
          : `<strong>${esc(thief.name)}</strong> was the Thief and stole 600 points!`}</p>
        <h3>Scoreboard</h3>
        ${scoreboardRows(pass.players, true)}
        <div class="stack" style="margin-top:16px">
          <button class="btn btn-primary" data-action="pass-next">
            ${pass.round >= pass.roundsTotal ? 'See Final Winner' : 'Next Round'}</button>
        </div>`;
    }

    if (pass.phase === 'final') {
      const sorted = pass.players.slice().sort((a, b) => b.score - a.score);
      const winner = sorted[0];
      return `${head}
        <div class="card podium-first">
          <div class="trophy">${ICONS.trophy}</div>
          <div class="small" style="font-weight:900;letter-spacing:2px">WINNER</div>
          <div class="winner-name">${esc(winner.name)}</div>
          <div class="winner-score">${winner.score} points</div>
        </div>
        <h3>Final Scoreboard</h3>
        ${scoreboardRows(pass.players, false)}
        <div class="stack" style="margin-top:16px">
          <button class="btn btn-primary" data-action="pass-play-again">Play Again</button>
          <button class="btn btn-outline" data-action="goto-pass-setup">New Game</button>
          <button class="btn btn-ghost" data-action="goto-home">Home</button>
        </div>`;
    }
    return homeScreen();
  }

  /* ---------------- tutorial ---------------- */
  const TUTORIAL = [
    { icon: 'users', bg: '#0F4C4C', fg: '#fff', title: '1. Gather 4 to 10 players',
      body: 'Play Online: one host creates a room and shares the 6-character code. Friends join from their own mobiles. Pass & Play: use one phone and pass it around.' },
    { icon: 'lock', bg: '#FFC53D', fg: '#0F4C4C', title: '2. See your secret card',
      body: 'Every player secretly sees only their own chit — Raja, Rani, Police, Thief and more. Keep it hidden and tap Ready.' },
    { icon: 'crown', bg: '#FF6B4A', fg: '#fff', title: '3. Police is revealed',
      body: 'Only the Police is shown to everyone. Raja, Rani and Thief stay secret — names only. Police guesses who the Thief is, and everyone is revealed in the final result.' },
    { icon: 'mask', bg: '#0F4C4C', fg: '#fff', title: '4. Police guesses the Thief',
      body: 'The Police guesses who the Thief is: 1 guess with 4–7 players, 2 guesses with 8–10 players. Watch faces, listen to bluffs!' },
    { icon: 'trophy', bg: '#FFC53D', fg: '#0F4C4C', title: '5. Points and winner',
      body: 'Correct guess: Police keeps 600 points. Wrong guess: the Thief steals them. Highest score after all rounds wins.' },
  ];
  function tutorialScreen() {
    const step = TUTORIAL[tutorialStep];
    const last = tutorialStep === TUTORIAL.length - 1;
    const pointsTable = `
      <div class="card"><h3 style="margin-top:0">Roles &amp; Points</h3>
      <table class="points">
        <tr><td>Raja (King)</td><td>1000</td></tr>
        <tr><td>Rani (Queen)</td><td>800</td></tr>
        <tr><td>Police</td><td>600 if the guess is right</td></tr>
        <tr><td>Senapathi (6+ players)</td><td>500</td></tr>
        <tr><td>Sipai (5+ players)</td><td>400</td></tr>
        <tr><td>Praja (7–10 players)</td><td>300</td></tr>
        <tr><td>Thief</td><td>0, or steals 600</td></tr>
      </table>
      <p class="muted small">Caught on the 2nd guess: Police and Thief get 300 each.<br>
      Tips: keep your chit secret, watch everyone’s reactions, and bluff if you are the Thief.</p></div>`;
    return `
      <h1 class="center">How to Play</h1>
      <div class="card center">
        <div class="step-icon" style="background:${step.bg};color:${step.fg}">${ICONS[step.icon]}</div>
        <h2 style="margin-top:4px">${esc(step.title)}</h2>
        <p class="lead" style="margin-bottom:4px">${esc(step.body)}</p>
        <div class="dots">${TUTORIAL.map((_, i) =>
          `<span class="${i === tutorialStep ? 'on' : ''}"></span>`).join('')}</div>
        <div class="btn-row">
          <button class="btn btn-outline" data-action="tutorial-back" ${tutorialStep === 0 ? 'disabled' : ''}>Back</button>
          ${last
            ? '<button class="btn btn-primary" data-action="tutorial-done">Start Playing</button>'
            : '<button class="btn btn-primary" data-action="tutorial-next">Next</button>'}
        </div>
        <button class="btn btn-ghost" data-action="tutorial-done">Skip</button>
      </div>
      ${last ? pointsTable : ''}`;
  }

  /* ---------------- privacy ---------------- */
  function privacyScreen() {
    const items = [
      ['No account or login', 'Play instantly with a nickname. We never ask for a password, phone number, email or location.'],
      ['Only names and scores', 'The game stores only player names (nicknames are fine) and scores — nothing else about you.'],
      ['Your card shows only on your phone', 'Secret roles are kept on the server and sent only to the player they belong to. Other players cannot see your card.'],
      ['Private rooms', 'Only people with your 6-character room code can join. Wrong-code guessing is blocked after repeated tries.'],
      ['No ads, no tracking', 'No advertising and no third-party tracking in this game.'],
      ['Rooms delete themselves', 'A room is deleted after 24 hours without play. The host can end and delete a room any time.'],
      ['You can clear everything', 'Clear all data below removes saved names, scores and settings from this phone.'],
    ];
    return `
      <h1>Privacy &amp; Security</h1>
      <div class="card sage center">
        <div class="step-icon" style="background:var(--teal);color:#fff">${ICONS.shield}</div>
        <h2 style="margin-top:4px">Your data stays yours.</h2>
        <p class="muted" style="margin:0">A safe chit game for friends — your secrets stay on your phone.</p>
      </div>
      <div class="card">
        <ul class="check-list">
          ${items.map(([title, body]) => `<li>
            <span class="check-mark">${ICONS.check}</span>
            <span><strong>${esc(title)}</strong><br><span class="muted">${esc(body)}</span></span>
          </li>`).join('')}
        </ul>
      </div>
      <button class="btn btn-danger-outline" data-action="clear-data">${ICONS.trash} Clear all data</button>
      <p class="muted small center">This removes saved names, scores, settings and any saved game from this phone.</p>
      <button class="btn btn-ghost" data-action="goto-home">Back</button>`;
  }

  /* ---------------- render + events ---------------- */
  function render() {
    const screens = {
      home: homeScreen,
      'online-home': onlineHomeScreen,
      'online-game': onlineGameScreen,
      'pass-setup': passSetupScreen,
      'pass-game': passGameScreen,
      tutorial: tutorialScreen,
      privacy: privacyScreen,
    };
    app.innerHTML = (screens[screen] || homeScreen)();
  }

  function readPassNames() {
    document.querySelectorAll('.pass-name').forEach((input) => {
      passNames[Number(input.dataset.index)] = input.value;
    });
  }

  document.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    const action = btn.dataset.action;
    const value = btn.dataset.value;

    switch (action) {
      case 'goto-home': stopPolling(); go('home'); break;
      case 'goto-online': go('online-home'); break;
      case 'goto-pass-setup': readPassNames(); go('pass-setup'); break;
      case 'goto-tutorial': tutorialStep = 0; go('tutorial'); break;
      case 'goto-privacy': go('privacy'); break;
      case 'tutorial-next': tutorialStep = Math.min(tutorialStep + 1, TUTORIAL.length - 1); render(); break;
      case 'tutorial-back': tutorialStep = Math.max(tutorialStep - 1, 0); render(); break;
      case 'tutorial-done': save('rr_tutorial_seen', true); go('home'); break;

      case 'create-rounds': createRounds = Number(value); render(); break;
      case 'pass-rounds': readPassNames(); passRounds = Number(value); render(); break;
      case 'pass-count': readPassNames(); passCount = Number(value); render(); break;

      case 'create-room': {
        const name = document.getElementById('createName').value.trim();
        if (!name) { formError = 'Please enter your name (a nickname is fine).'; render(); break; }
        btn.disabled = true;
        try {
          const result = await api('/api/rooms', { method: 'POST', body: { name, rounds: createRounds } });
          online = { code: result.code, playerId: result.playerId, token: result.token, name };
          save('rr_online', online); save('rr_name', name);
          onlineState = result.state;
          go('online-game'); startPolling(); beep(760);
        } catch (err) { formError = err.message; render(); }
        break;
      }
      case 'join-room': {
        const code = document.getElementById('joinCode').value.trim().toUpperCase();
        const name = document.getElementById('joinName').value.trim();
        if (code.length !== 6) { formError = 'Room code must be 6 characters.'; render(); break; }
        if (!name) { formError = 'Please enter your name (a nickname is fine).'; render(); break; }
        btn.disabled = true;
        try {
          const prior = online && online.code === code ? online.token : undefined;
          const result = await api(`/api/rooms/${code}/join`,
            { method: 'POST', body: { name, token: prior } });
          online = { code: result.code, playerId: result.playerId, token: result.token, name };
          save('rr_online', online); save('rr_name', name);
          onlineState = result.state;
          go('online-game'); startPolling(); beep(760);
          toast(result.rejoined ? 'Welcome back! Your card and score are restored.' : 'Joined the room!');
        } catch (err) { formError = err.message; render(); }
        break;
      }
      case 'resume-online':
        go('online-game'); startPolling(); refreshOnlineState(); break;
      case 'forget-online':
        online = null; onlineState = null; remove('rr_online'); render(); break;
      case 'copy-code': {
        const text = onlineState ? onlineState.code : (online && online.code) || '';
        try { await navigator.clipboard.writeText(text); toast('Room code copied: ' + text); }
        catch { toast('Room code: ' + text); }
        break;
      }
      case 'share-room': {
        const code = onlineState ? onlineState.code : online.code;
        const text = `Join my Raja Rani game! Open ${location.origin} and enter room code ${code}`;
        if (navigator.share) {
          try { await navigator.share({ title: 'Raja Rani Game', text, url: location.origin }); }
          catch { /* user cancelled */ }
        } else {
          try { await navigator.clipboard.writeText(text); toast('Invite copied — paste it to your friends!'); }
          catch { toast(text); }
        }
        break;
      }
      case 'start-game': await onlineAction('start'); beep(880); break;
      case 'remove-player':
        if (confirm('Remove this player from the room?')) {
          await onlineAction('remove', { playerId: btn.dataset.id });
        }
        break;
      case 'reveal-chit':
        chitRevealedRound = onlineState.round; beep(660); render(); break;
      case 'hide-chit': chitRevealedRound = 0; render(); break;
      case 'ready': await onlineAction('ready'); break;
      case 'continue-anyway':
        if (confirm('Continue even though some players are not ready?')) {
          await onlineAction('continue');
        }
        break;
      case 'select-suspect': selectedSuspect = btn.dataset.id; render(); break;
      case 'confirm-guess': {
        const before = onlineState.guessesMade;
        const result = await onlineAction('guess', { targetId: selectedSuspect });
        selectedSuspect = null;
        if (result && result.state) {
          if (result.state.phase === 'result') {
            if (result.state.guessOutcome.caughtOnGuess) { beep(880); confetti(); }
            else beep(330);
          } else if (result.state.guessesMade > before) {
            beep(330); toast('Wrong guess! One more chance.');
          }
          render();
        }
        break;
      }
      case 'next-round': chitRevealedRound = 0; await onlineAction('next'); break;
      case 'play-again': chitRevealedRound = 0; await onlineAction('play-again'); break;
      case 'leave-room': {
        const isHost = onlineState && onlineState.me.isHost;
        if (confirm(isHost ? 'End this room for everyone?' : 'Leave this room?')) {
          await onlineAction(isHost ? 'end' : 'leave');
        }
        break;
      }

      case 'pass-start': {
        readPassNames();
        const names = Array.from({ length: passCount }, (_, i) =>
          (passNames[i] || '').trim() || `Player ${i + 1}`);
        const seen = new Set();
        for (const n of names) {
          const key = n.toLowerCase();
          if (seen.has(key)) { formError = `Two players have the name "${n}". Please use different names.`; render(); return; }
          seen.add(key);
        }
        passStartMatch(names, passRounds);
        break;
      }
      case 'resume-pass': passRevealed = false; go('pass-game'); break;
      case 'forget-pass': pass = null; remove('rr_pass'); render(); break;
      case 'pass-reveal': passRevealed = true; beep(660); render(); break;
      case 'pass-hide-next': {
        passRevealed = false;
        if (pass.chitIndex < pass.players.length - 1) {
          pass.chitIndex += 1;
        } else {
          pass.phase = 'court';
        }
        savePass(); render();
        break;
      }
      case 'pass-confirm-guess': {
        const target = pass.players.find((p) => p.id === selectedSuspect);
        pass.guesses.push(target.id);
        selectedSuspect = null;
        if (target.role === 'Thief') passFinishRound(pass.guesses.length);
        else if (pass.guesses.length >= Logic.guessesAllowed(pass.players.length)) passFinishRound(null);
        else { savePass(); beep(330); toast('Wrong guess! One more chance.'); render(); }
        break;
      }
      case 'pass-next':
        if (pass.round >= pass.roundsTotal) { pass.phase = 'final'; savePass(); beep(880); confetti(); }
        else { pass.round += 1; pass.phase = 'chit'; passAssignRoles(); savePass(); }
        render();
        break;
      case 'pass-play-again': {
        const names = pass.players.map((p) => p.name);
        passStartMatch(names, pass.roundsTotal);
        break;
      }
      case 'pass-quit':
        if (confirm('Quit this match? Saved progress will be removed.')) {
          pass = null; remove('rr_pass'); go('home');
        }
        break;

      case 'clear-data':
        if (confirm('Clear all saved names, scores and settings from this phone?')) {
          ['rr_online', 'rr_pass', 'rr_pass_names', 'rr_name', 'rr_tutorial_seen', 'rr_sound']
            .forEach(remove);
          stopPolling();
          online = null; onlineState = null; pass = null;
          toast('All saved data cleared.');
          go('home');
        }
        break;
      default: break;
    }
  });

  document.getElementById('brandBtn').addEventListener('click', () => { stopPolling(); go('home'); });
  document.getElementById('helpBtn').addEventListener('click', () => { tutorialStep = 0; go('tutorial'); });
  document.getElementById('privacyBtn').addEventListener('click', () => go('privacy'));
  document.getElementById('soundBtn').addEventListener('click', () => {
    soundOn = !soundOn; save('rr_sound', soundOn); renderSoundBtn();
    if (soundOn) beep(760);
  });

  /* Secret chits auto-hide when the app/tab is switched away. */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (passRevealed) { passRevealed = false; if (screen === 'pass-game') render(); }
      if (chitRevealedRound) { chitRevealedRound = 0; if (screen === 'online-game') render(); }
    }
  });

  /* ---------------- init ---------------- */
  renderSoundBtn();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* PWA is optional */ });
  }
  if (!load('rr_tutorial_seen', false)) {
    tutorialStep = 0;
    screen = 'tutorial';
  }
  render();
})();
