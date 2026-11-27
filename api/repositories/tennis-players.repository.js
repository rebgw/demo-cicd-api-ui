const Database = require('better-sqlite3');

function createDatabase(dbPath = 'matches.db') {
  const db = new Database(dbPath);
  if (dbPath !== ':memory:') {
    db.pragma('journal_mode = WAL');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS tennis_players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    )
  `);

  const selectAllStmt = db.prepare(
    'SELECT id, name FROM tennis_players ORDER BY id ASC'
  );
  // const insertStmt = db.prepare(
  //   'INSERT INTO tennis_players (name) VALUES (?)'
  // );

  return {
    getAllPlayers() {
      return selectAllStmt.all();
    },
    // insertPlayer(name) {
    //   const info = insertStmt.run(name);
    //   return { id: Number(info.lastInsertRowid), name };
    // },
    close() {
      db.close();
    }
  };
}

module.exports = { createDatabase };