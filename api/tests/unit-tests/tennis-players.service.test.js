import { describe, test, expect } from 'vitest';
import { normalizePlayerName, addPlayer } from '../../services/tennis-players.service';

describe('Tennis Players Service', () => {
  test('formats player names cleanly', () => {
    // Arrange
    const rawName = '  rafael   nadal ';

    // Act
    const result = normalizePlayerName(rawName);

    // Assert
    expect(result).toBe('Rafael Nadal');
  });

  test('adds a valid player', () => {
    // Arrange
    const fakeDb = {
      getAllPlayers: () => [],
      insertPlayer: (name) => ({ id: 1, name })
    };
    const rawName = 'roger federer';

    // Act
    const created = addPlayer(fakeDb, rawName);

    // Assert
    expect(created).toEqual({ id: 1, name: 'Roger Federer' });
  });

  test('rejects empty names', () => {
    // Arrange
    const fakeDb = { getAllPlayers: () => [] };
    const emptyName = '  ';

    // Act & Assert
    expect(() => addPlayer(fakeDb, emptyName)).toThrow(/required/);
  });

  test('rejects duplicate names regardless of casing', () => {
    // Arrange
    const fakeDb = { getAllPlayers: () => [{ id: 1, name: 'Coco Gauff' }] };
    const duplicateName = 'coco gauff';

    // Act & Assert
    expect(() => addPlayer(fakeDb, duplicateName)).toThrow(/already exists/);
  });
});