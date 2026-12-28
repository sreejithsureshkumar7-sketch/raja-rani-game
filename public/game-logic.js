'use strict';
/* Raja Rani shared game logic — used by the browser (Pass & Play),
   the server (online rooms) and the tests, so the rules exist once. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RajaRaniLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var ROLE_POINTS = {
    Raja: 1000, Rani: 800, Mantri: 600, Senapathi: 500,
    Sipai: 400, Praja: 300, Kallan: 0,
  };
  var ROLE_DUTY = {
    Raja: 'You are the King. The court reveals you openly.',
    Rani: 'You are the Queen. The court reveals you openly.',
    Mantri: 'You are the Minister. Find the Kallan!',
    Senapathi: 'You are the Commander. Stay calm and watch everyone.',
    Sipai: 'You are the Soldier. Stay calm and watch everyone.',
    Praja: 'You are one of the people. Stay calm and watch everyone.',
    Kallan: 'You are the thief. Bluff well — do not get caught!',
  };

  function rolesForCount(count) {
    if (!Number.isInteger(count) || count < 4 || count > 10) {
      throw new Error('Player count must be between 4 and 10');
    }
    var roles = ['Raja', 'Rani', 'Mantri', 'Kallan'];
    if (count >= 5) roles.push('Sipai');
    if (count >= 6) roles.push('Senapathi');
    for (var i = 7; i <= count; i++) roles.push('Praja');
    return roles;
  }

  function guessesAllowed(count) { return count >= 8 ? 2 : 1; }

  /* players: [{id, role}] — outcome: {caughtOnGuess: 1|2|null}
     Returns {playerId: points} for the round. Mantri/Kallan split the
     600: caught 1st guess 600/0, caught 2nd 300/300, escape 0/600. */
  function scoreRound(players, outcome) {
    var points = {};
    players.forEach(function (p) {
      if (p.role === 'Mantri') {
        points[p.id] = outcome.caughtOnGuess === 1 ? 600
          : outcome.caughtOnGuess === 2 ? 300 : 0;
      } else if (p.role === 'Kallan') {
        points[p.id] = outcome.caughtOnGuess === 1 ? 0
          : outcome.caughtOnGuess === 2 ? 300 : 600;
      } else {
        points[p.id] = ROLE_POINTS[p.role] || 0;
      }
    });
    return points;
  }

  function shuffle(list, rng) {
    var rand = rng || Math.random;
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  return {
    ROLE_POINTS: ROLE_POINTS,
    ROLE_DUTY: ROLE_DUTY,
    rolesForCount: rolesForCount,
    guessesAllowed: guessesAllowed,
    scoreRound: scoreRound,
    shuffle: shuffle,
  };
});
