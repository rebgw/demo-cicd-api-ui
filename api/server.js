const { createDatabase } = require('./repositories/db');
const { createApp } = require('./controllers/scores.controller');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || 'matches.db';

const db = createDatabase(DB_PATH);
const app = createApp(db);

app.listen(PORT, () => {
  console.log(`Tennis Scoreboard running at http://localhost:${PORT}`);
});