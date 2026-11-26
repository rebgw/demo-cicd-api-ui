const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { createDatabase } = require('../api/db');
const { createApp } = require('../api/app');

describe('Tennis API Endpoints', () => {
  let db;
  let server;
  let baseUrl;

  beforeEach(async () => {
    db = createDatabase(':memory:');
    const app = createApp(db);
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

  it('creates, fetches, and scores a match via REST API', async () => {
    const createRes = await fetch(`${baseUrl}/api/matches`, { method: 'POST' });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.match(created.id, /^[0-9A-F]{6}$/);

    const pointRes = await fetch(`${baseUrl}/api/matches/${created.id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'point', player: 1 })
    });
    assert.equal(pointRes.status, 200);
    const afterPoint = await pointRes.json();
    assert.equal(afterPoint.state.p1.pts, 1);

    const getRes = await fetch(`${baseUrl}/api/matches/${created.id}`);
    assert.equal(getRes.status, 200);
    const fetched = await getRes.json();
    assert.equal(fetched.state.p1.pts, 1);
  });

  it('returns 404 for unknown match ID', async () => {
    const res = await fetch(`${baseUrl}/api/matches/UNKNOWN`);
    assert.equal(res.status, 404);
  });
});