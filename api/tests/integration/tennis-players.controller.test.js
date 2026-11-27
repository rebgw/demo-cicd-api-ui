import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import { createDatabase } from '../../repositories/tennis-players.repository';
import { addTennisPlayersControllerEndpoints } from '../../controllers/tennis-players.controller';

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
    // Arrange
    const endpoint = `${baseUrl}/api/tennis-players`;

    // Act
    const res = await fetch(endpoint);
    const body = await res.json();

    // Assert
    expect(res.status).toBe(200);
    expect(body).toEqual([]);
  });

  it('POST /api/tennis-players adds players and GET returns them in order', async () => {
    // Arrange
    const endpoint = `${baseUrl}/api/tennis-players`;
    const firstPlayer = { name: 'carlos alcaraz' };
    const secondPlayer = { name: 'jannik sinner' };

    // Act
    const firstRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(firstPlayer)
    });
    const firstCreated = await firstRes.json();

    const secondRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(secondPlayer)
    });

    const listRes = await fetch(endpoint);
    const players = await listRes.json();

    // Assert
    expect(firstRes.status).toBe(201);
    expect(firstCreated).toEqual({ id: 1, name: 'Carlos Alcaraz' });
    expect(secondRes.status).toBe(201);
    expect(listRes.status).toBe(200);
    expect(players).toEqual([
      { id: 1, name: 'Carlos Alcaraz' },
      { id: 2, name: 'Jannik Sinner' }
    ]);
  });

  it('POST /api/tennis-players returns 400 on invalid input', async () => {
    // Arrange
    const endpoint = `${baseUrl}/api/tennis-players`;
    const invalidPayload = { name: '' };

    // Act
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(invalidPayload)
    });

    // Assert
    expect(res.status).toBe(400);
  });

  it('POST /api/tennis-players returns 409 on duplicate player', async () => {
    // Arrange
    const endpoint = `${baseUrl}/api/tennis-players`;
    await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Coco Gauff' })
    });

    // Act
    const duplicateRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'COCO GAUFF' })
    });

    // Assert
    expect(duplicateRes.status).toBe(409);
  });
});