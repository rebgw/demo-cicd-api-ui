const express = require('express');
const path = require('path');
const { createDatabase } = require('./repositories/tennis-players.repository');
const { addTennisPlayersControllerEndpoints } = require('./controllers/tennis-players.controller');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || 'matches.db';

const db = createDatabase(DB_PATH);
const app = express();
const uiDir = path.resolve(__dirname, '..', 'ui');

app.use(express.json());
app.use(express.static(uiDir));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

addTennisPlayersControllerEndpoints(app, db);

app.get('/', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(uiDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Tennis Players running at http://localhost:${PORT}`);
});