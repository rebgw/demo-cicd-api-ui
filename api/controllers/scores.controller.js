const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { createInitialState, scorePoint, scoreGame } = require('../services/scores.service');

function createApp(db) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'ui')));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/matches', (req, res) => {
    const matchId = crypto.randomBytes(3).toString('hex').toUpperCase();
    const initialState = createInitialState();

    try {
      const created = db.createMatch(matchId, initialState);
      res.status(201).json({ id: created.id, state: created.state });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/matches/:id', (req, res) => {
    const matchId = req.params.id.trim().toUpperCase();

    try {
      const match = db.getMatch(matchId);
      if (!match) return res.status(404).json({ error: 'Match not found' });
      res.json(match);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/matches/:id/action', (req, res) => {
    const matchId = req.params.id.trim().toUpperCase();
    const { type, player } = req.body || {};

    try {
      const match = db.getMatch(matchId);
      if (!match) return res.status(404).json({ error: 'Match not found' });

      let nextState = match.state;
      if (type === 'point') {
        nextState = scorePoint(match.state, player);
      } else if (type === 'game') {
        nextState = scoreGame(match.state, player);
      } else if (type === 'reset') {
        nextState = createInitialState();
        nextState.p1.name = match.state.p1.name;
        nextState.p2.name = match.state.p2.name;
      } else {
        return res.status(400).json({ error: 'Invalid action type' });
      }

      db.updateMatch(matchId, nextState);
      res.json({ id: matchId, state: nextState });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/matches/:id', (req, res) => {
    const matchId = req.params.id.trim().toUpperCase();
    const newState = req.body;

    if (!newState || !newState.p1 || !newState.p2) {
      return res.status(400).json({ error: 'Invalid match state payload' });
    }

    try {
      const updated = db.updateMatch(matchId, newState);
      if (!updated) return res.status(404).json({ error: 'Match ID not found' });
      res.json({ ok: true, id: matchId, state: newState });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return app;
}

module.exports = { createApp };