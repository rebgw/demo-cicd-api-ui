const { getAllPlayers, addPlayer } = require('../services/tennis-players.service');

function addTennisPlayersControllerEndpoints(app, db) {
  app.get('/api/tennis-players', (req, res) => {
    try {
      const players = getAllPlayers(db);
      res.json(players);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/tennis-players', (req, res) => {
    try {
      const created = addPlayer(db, req.body?.name);
      res.status(201).json(created);
    } catch (err) {
      const status = err.status || 500;
      res.status(status).json({ error: err.message });
    }
  });
}

module.exports = { addTennisPlayersControllerEndpoints };