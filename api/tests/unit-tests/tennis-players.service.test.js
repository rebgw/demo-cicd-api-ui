const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizePlayerName,
  getAllPlayers,
  addPlayer
} = require('../../services/tennis-players.service');

function createFakeDb(initial = []) {
  const rows = [...initial];
  return {
    getAllPlayers() {
      return [...rows];
    },
    insertPlayer(name) {
      const record = { id: rows.length + 1, name };
      rows.push(record);
      return record;
    }
  };
}

describe('Tennis Players Service (Unit Tests)', () => {
  it('normalizes extra spaces and capitalizes words cleanly', () => {
    assert.equal(normalizePlayerName('  rafael   nadal  '), 'Rafael Nadal');
    assert.equal(normalizePlayerName('IGA SWIATEK'), 'Iga Swiatek');
  });

  it('adds a valid player and returns the formatted record', () => {
    const fakeDb = createFakeDb();
    const created = addPlayer(fakeDb, '  roger federer ');

    assert.deepEqual(created, { id: 1, name: 'Roger Federer' });
    assert.equal(getAllPlayers(fakeDb).length, 1);
  });

  it('rejects blank or too-short names', () => {
    const fakeDb = createFakeDb();

    assert.throws(() => addPlayer(fakeDb, '   '), /Player name is required/);
    assert.throws(() => addPlayer(fakeDb, 'A'), /between 2 and 50 characters/);
  });

  it('rejects duplicate player names regardless of casing', () => {
    const fakeDb = createFakeDb([{ id: 1, name: 'Novak Djokovic' }]);

    assert.throws(
      () => addPlayer(fakeDb, 'novak djokovic'),
      /already exists/
    );
  });
});