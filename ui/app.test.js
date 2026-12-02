// @vitest-environment jsdom
import { test, expect, beforeEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';

const html = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');

beforeEach(() => {
  delete require.cache[require.resolve('./app.js')];
  document.body.innerHTML = html;
});

test('displays title text', async () => {
  // 1. Arrange
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => []
  });

  // 2. Act: Load the page script
  require('./app.js');
  await vi.waitFor(() => {
    expect(document.querySelector('#players-list li')).not.toBeNull();
  });

  // 3. Assert
  const title = document.getElementById('tennis-players-title');
  expect(title.textContent).toBe('Tennis Single Player');
});

test('shows empty message when there are no players', async () => {
  // 1. Arrange
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => []
  });

  // 2. Act: Load the page script
  require('./app.js');
  await vi.waitFor(() => {
    expect(document.querySelector('#players-list li')).not.toBeNull();
  });

  // 3. Assert
  expect(document.querySelector('#players-list li').textContent).toBe(
    'No tennis players added yet.'
  );
});

test('typing a player name and clicking Add updates the list', async () => {
  // 1. Arrange
  const players = [{ id: 1, name: 'Iga Swiatek' }];
  global.fetch = vi.fn(async (url, opts) => {
    if (opts?.method === 'POST') {
      const created = { id: 2, name: 'Carlos Alcaraz' };
      players.push(created);
      return { ok: true, json: async () => created };
    }
    return { ok: true, json: async () => players };
  });

  require('./app.js');
  await vi.waitFor(() => {
    expect(document.querySelectorAll('#players-list li').length).toBe(1);
  });

  // 2. Act: Type name and click Add
  const input = document.querySelector('#player-name');
  const button = document.querySelector('#btn-add');
  input.value = 'carlos alcaraz';
  button.click();

  // 3. Assert
  await vi.waitFor(() => {
    expect(document.querySelectorAll('#players-list li').length).toBe(2);
  });

  const names = [...document.querySelectorAll('#players-list li')].map((li) => li.textContent);
  expect(names).toEqual(['Iga Swiatek', 'Carlos Alcaraz']);
  expect(document.querySelector('#feedback').textContent).toBe('Added Carlos Alcaraz');
});

test('displays error message when API rejects duplicate player', async () => {
  // 1. Arrange
  global.fetch = vi.fn(async (url, opts) => ({
    ok: opts?.method !== 'POST',
    json: async () => (opts?.method === 'POST' ? { error: 'Duplicate player' } : [])
  }));

  require('./app.js');

  // 2. Act
  document.querySelector('#player-name').value = 'Novak Djokovic';
  document.querySelector('#btn-add').click();

  // 3. Assert
  await vi.waitFor(() => {
    expect(document.querySelector('#feedback').textContent).toBe('Duplicate player');
  });
  expect(document.querySelector('#feedback').classList.contains('err')).toBe(true);
});