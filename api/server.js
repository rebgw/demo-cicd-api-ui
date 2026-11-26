const express = require('express');
const path = require('path');
const { createDatabase } = require('./repositories/db');
const { addMatchControllerEndpoints } = require('./controllers/scores.controller');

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

addMatchControllerEndpoints(app, db);

app.get('/', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.sendFile(path.join(uiDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Tennis Scoreboard running at http://localhost:${PORT}`);
});