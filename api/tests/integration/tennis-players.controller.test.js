const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createDatabase } = require('../../repositories/tennis-players.repository');
const { addTennisPlayersControllerEndpoints } = require('../../controllers/tennis-players.controller');

describe('Tennis Players Controller (Integration Tests)', () => {
  let db;
  let server;
  let baseUrl;

  beforeEach(async () => {
    db = createDatabase(':memory:');
    const app = express();
    app.use(express.json());
    addTennisPlayersControllerEndpoints(app, db);

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it('GET /api/tennis-players returns an empty list initially', async () => {
    const res = await fetch(`${baseUrl}/api/tennis-players`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), []);
  });

  it('POST /api/tennis-players adds players and GET returns them in order', async () => {
    const first = await fetch(`${baseUrl}/api/tennis-players`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'carlos alcaraz' })
    });
    assert.equal(first.status, 201);
    assert.deepEqual(await first.json(), { id: 1, name: 'Carlos Alcaraz' });

    const second = await fetch(`${baseUrl}/api/tennis-players`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'jannik sinner' })
    });
    assert.equal(second.status, 201);

    const listRes = await fetch(`${baseUrl}/api/tennis-players`);
    assert.equal(listRes.status, 200);
    assert.deepEqual(await listRes.json(), [
      { id: 1, name: 'Carlos Alcaraz' },
      { id: 2, name: 'Jannik Sinner' }
    ]);
  });

  it('POST /api/tennis-players returns 400 on invalid input and 409 on duplicate', async () => {
    const badRes = await fetch(`${baseUrl}/api/tennis-players`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '' })
    });
    assert.equal(badRes.status, 400);

    await fetch(`${baseUrl}/api/tennis-players`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Coco Gauff' })
    });

    const dupRes = await fetch(`${baseUrl}/api/tennis-players`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'COCO GAUFF' })
    });
    assert.equal(dupRes.status, 409);
  });
});