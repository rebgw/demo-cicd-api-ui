const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createInitialState, formatPoints, scorePoint, scoreGame } = require('../../services/scores.service');

describe('Tennis Scoring Logic', () => {
  it('progresses standard points 0 -> 15 -> 30 -> 40 -> Game', () => {
    let state = createInitialState();
    assert.deepEqual(formatPoints(state), { p1: '0', p2: '0' });

    state = scorePoint(state, 1);
    assert.deepEqual(formatPoints(state), { p1: '15', p2: '0' });

    state = scorePoint(state, 1);
    assert.deepEqual(formatPoints(state), { p1: '30', p2: '0' });

    state = scorePoint(state, 1);
    assert.deepEqual(formatPoints(state), { p1: '40', p2: '0' });

    state = scorePoint(state, 1);
    assert.equal(state.p1.games, 1);
    assert.deepEqual(formatPoints(state), { p1: '0', p2: '0' });
    assert.equal(state.server, 2);
  });

  it('handles Deuce and Advantage properly', () => {
    let state = createInitialState();
    for (let i = 0; i < 3; i++) {
      state = scorePoint(state, 1);
      state = scorePoint(state, 2);
    }
    assert.deepEqual(formatPoints(state), { p1: '40', p2: '40' });

    state = scorePoint(state, 1);
    assert.deepEqual(formatPoints(state), { p1: 'AD', p2: '40' });

    state = scorePoint(state, 2);
    assert.deepEqual(formatPoints(state), { p1: '40', p2: '40' });

    state = scorePoint(state, 2);
    state = scorePoint(state, 2);
    assert.equal(state.p2.games, 1);
  });

  it('triggers a tiebreak at 6-6 and wins set at 7-5 in tiebreak', () => {
    let state = createInitialState();
    for (let i = 0; i < 5; i++) {
      state = scoreGame(state, 1);
      state = scoreGame(state, 2);
    }
    state = scoreGame(state, 1);
    state = scoreGame(state, 2);

    assert.equal(state.isTiebreak, true);
    assert.equal(state.statusText, 'TIEBREAK');

    for (let i = 0; i < 5; i++) {
      state = scorePoint(state, 1);
      state = scorePoint(state, 2);
    }
    state = scorePoint(state, 1);
    state = scorePoint(state, 1);

    assert.equal(state.p1.sets, 1);
    assert.equal(state.p1.games, 0);
    assert.equal(state.isTiebreak, false);
  });

  it('ends the match after 2 sets won', () => {
    let state = createInitialState();
    for (let i = 0; i < 12; i++) {
      state = scoreGame(state, 1);
    }
    assert.equal(state.matchOver, true);
    assert.equal(state.statusText, 'PLAYER 1 WINS');
  });
});