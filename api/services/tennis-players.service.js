// function normalizePlayerName(rawName) {
//   if (typeof rawName !== 'string') return '';
//   return rawName
//     .trim()
//     .replace(/\s+/g, ' ')
//     .split(' ')
//     .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
//     .join(' ');
// }

function getAllPlayers(db) {
  return db.getAllPlayers();
}

// function addPlayer(db, rawName) {
//   const name = normalizePlayerName(rawName);

//   if (!name) {
//     const err = new Error('Player name is required');
//     err.status = 400;
//     throw err;
//   }

//   if (name.length < 2 || name.length > 50) {
//     const err = new Error('Player name must be between 2 and 50 characters');
//     err.status = 400;
//     throw err;
//   }

//   const existing = db.getAllPlayers();
//   const isDuplicate = existing.some(
//     (p) => p.name.toLowerCase() === name.toLowerCase()
//   );
//   if (isDuplicate) {
//     const err = new Error(`Player "${name}" already exists`);
//     err.status = 409;
//     throw err;
//   }

//   return db.insertPlayer(name);
// }

module.exports = {
  normalizePlayerName,
  getAllPlayers,
  addPlayer
};