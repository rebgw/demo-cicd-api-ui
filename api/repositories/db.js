const Database = require('better-sqlite3');

function createDatabase(dbPath = 'matches.db') {
  const db = new Database(dbPath);
  if (dbPath !== ':memory:') {
    db.pragma('journal_mode = WAL');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      state TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `);

  const insertStmt = db.prepare(
    'INSERT INTO matches (id, state, updated_at) VALUES (?, ?, ?)'
  );
  const getStmt = db.prepare(
    'SELECT id, state, updated_at FROM matches WHERE id = ?'
  );
  const updateStmt = db.prepare(
    'UPDATE matches SET state = ?, updated_at = ? WHERE id = ?'
  );

  return {
    createMatch(id, initialState) {
      const updatedAt = Date.now();
      insertStmt.run(id, JSON.stringify(initialState), updatedAt);
      return { id, state: initialState, updatedAt };
    },
    getMatch(id) {
      const row = getStmt.get(id);
      if (!row) return null;
      return {
        id: row.id,
        state: JSON.parse(row.state),
        updatedAt: row.updated_at
      };
    },
    updateMatch(id, state) {
      const result = updateStmt.run(JSON.stringify(state), Date.now(), id);
      return result.changes > 0;
    },
    close() {
      db.close();
    }
  };
}

module.exports = { createDatabase };