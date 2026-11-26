const POINT_LABELS = ['0', '15', '30', '40'];

function createInitialState() {
  return {
    p1: { name: 'Player 1', pts: 0, games: 0, sets: 0 },
    p2: { name: 'Player 2', pts: 0, games: 0, sets: 0 },
    server: 1,
    isTiebreak: false,
    matchOver: false,
    statusText: 'IN PROGRESS'
  };
}

function formatPoints(state) {
  const { p1, p2, isTiebreak } = state;
  if (isTiebreak) {
    return { p1: String(p1.pts), p2: String(p2.pts) };
  }
  if (p1.pts >= 3 && p2.pts >= 3) {
    return {
      p1: p1.pts > p2.pts ? 'AD' : '40',
      p2: p2.pts > p1.pts ? 'AD' : '40'
    };
  }
  return {
    p1: POINT_LABELS[p1.pts] || '40',
    p2: POINT_LABELS[p2.pts] || '40'
  };
}

function winSet(state, player) {
  const scorer = player === 1 ? state.p1 : state.p2;
  scorer.sets += 1;
  state.p1.games = 0;
  state.p2.games = 0;
  state.p1.pts = 0;
  state.p2.pts = 0;
  state.isTiebreak = false;
  state.statusText = 'IN PROGRESS';

  if (scorer.sets === 2) {
    state.matchOver = true;
    state.statusText = `${scorer.name.toUpperCase()} WINS`;
  }
}

function winGame(state, player) {
  const scorer = player === 1 ? state.p1 : state.p2;
  const opponent = player === 1 ? state.p2 : state.p1;

  if (state.isTiebreak) {
    scorer.games += 1;
    winSet(state, player);
    return;
  }

  scorer.games += 1;
  state.p1.pts = 0;
  state.p2.pts = 0;
  state.server = state.server === 1 ? 2 : 1;

  if (state.p1.games === 6 && state.p2.games === 6) {
    state.isTiebreak = true;
    state.statusText = 'TIEBREAK';
  } else if (scorer.games >= 6 && scorer.games - opponent.games >= 2) {
    winSet(state, player);
  }
}

function scorePoint(currentState, player) {
  if (currentState.matchOver || (player !== 1 && player !== 2)) {
    return currentState;
  }

  const next = structuredClone(currentState);
  const scorer = player === 1 ? next.p1 : next.p2;
  const opponent = player === 1 ? next.p2 : next.p1;
  scorer.pts += 1;

  if (next.isTiebreak) {
    if ((next.p1.pts + next.p2.pts) % 2 === 1) {
      next.server = next.server === 1 ? 2 : 1;
    }
    if (scorer.pts >= 7 && scorer.pts - opponent.pts >= 2) {
      scorer.games += 1;
      winSet(next, player);
    }
  } else if (scorer.pts >= 4 && scorer.pts - opponent.pts >= 2) {
    winGame(next, player);
  }

  return next;
}

function scoreGame(currentState, player) {
  if (currentState.matchOver || (player !== 1 && player !== 2)) {
    return currentState;
  }
  const next = structuredClone(currentState);
  winGame(next, player);
  return next;
}

module.exports = {
  createInitialState,
  formatPoints,
  scorePoint,
  scoreGame
};