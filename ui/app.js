const form = document.getElementById('player-form');
const input = document.getElementById('player-name');
const addBtn = document.getElementById('btn-add');
const listEl = document.getElementById('players-list');
const feedbackEl = document.getElementById('feedback');

function showFeedback(message, isError = false) {
  feedbackEl.textContent = message;
  feedbackEl.className = isError ? 'feedback err' : 'feedback';
}

function renderPlayers(players) {
  listEl.innerHTML = '';

  if (players.length === 0) {
    const emptyItem = document.createElement('li');
    emptyItem.className = 'empty';
    emptyItem.textContent = 'No tennis players added yet.';
    listEl.appendChild(emptyItem);
    return;
  }

  players.forEach((player) => {
    const li = document.createElement('li');
    li.textContent = player.name;
    listEl.appendChild(li);
  });
}

async function fetchPlayers() {
  try {
    const res = await fetch('/api/tennis-players');
    if (!res.ok) throw new Error('Failed to load tennis players');
    const players = await res.json();
    renderPlayers(players);
  } catch (err) {
    showFeedback(err.message, true);
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = input.value.trim();
  if (!name) return;

  addBtn.disabled = true;
  showFeedback('');

  try {
    const res = await fetch('/api/tennis-players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not add player');
    }

    input.value = '';
    showFeedback(`Added ${data.name}`);
    await fetchPlayers();
  } catch (err) {
    showFeedback(err.message, true);
  } finally {
    addBtn.disabled = false;
    input.focus();
  }
});

fetchPlayers();