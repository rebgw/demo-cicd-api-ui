const pointLabels = ['0', '15', '30', '40'];

let currentMatchId = null;
let isSpectator = false;
let pollTimeout = null;
let abortController = null;
let copyResetTimeout = null;
let nameSaveTimeout = null;
let state = null;
let history = [];

function syncUrl(matchId, spectating) {
  const url = new URL(window.location.href);
  if (matchId) {
    url.searchParams.set('match', matchId);
    if (spectating) {
      url.searchParams.set('mode', 'spectate');
    } else {
      url.searchParams.delete('mode');
    }
  } else {
    url.searchParams.delete('match');
    url.searchParams.delete('mode');
  }
  window.history.replaceState({}, '', url);
}

function setEmptyUI() {
  currentMatchId = null;
  isSpectator = false;
  state = null;
  history = [];
  syncUrl(null, false);

  document.getElementById('active-match-id').textContent = '---';
  document.getElementById('btn-copy-id').disabled = true;

  const statusEl = document.getElementById('match-status');
  statusEl.textContent = 'NO ACTIVE MATCH';
  statusEl.style.color = '#94a3b8';

  const badge = document.getElementById('mode-badge');
  badge.textContent = 'IDLE';
  badge.style.color = '#94a3b8';

  document.getElementById('name-p1').value = 'Player 1';
  document.getElementById('name-p2').value = 'Player 2';
  document.getElementById('sets-p1').textContent = '0';
  document.getElementById('sets-p2').textContent = '0';
  document.getElementById('games-p1').textContent = '0';
  document.getElementById('games-p2').textContent = '0';
  document.getElementById('pts-p1').textContent = '0';
  document.getElementById('pts-p2').textContent = '0';
  document.getElementById('row-p1').classList.remove('serving');
  document.getElementById('row-p2').classList.remove('serving');

  document.getElementById('scorer-controls').classList.remove('hidden');
  document.querySelectorAll('.name-input').forEach(el => { el.disabled = true; });
  ['btn-pt-1', 'btn-pt-2', 'btn-gm-1', 'btn-gm-2', 'btn-undo', 'btn-reset'].forEach(id => {
    document.getElementById(id).disabled = true;
  });
}

function pushHistory() {
  if (!state) return;
  history.push(structuredClone(state));
  if (history.length > 30) history.shift();
}

function undoLastAction() {
  if (!history.length || isSpectator || !state) return;
  const previousState = history.pop();
  previousState.p1.name = state.p1.name;
  previousState.p2.name = state.p2.name;
  if (previousState.matchOver) {
    const winner = previousState.p1.sets === 2 ? previousState.p1.name : previousState.p2.name;
    previousState.statusText = `${winner.toUpperCase()} WINS`;
  }
  state = previousState;
  updateUI();
  pushStateToDB();
}

function showFeedback(msg, isError) {
  const el = document.getElementById('feedback-msg');
  el.textContent = msg;
  el.className = isError ? 'msg err' : 'msg';
}

function setModeUI(spectating) {
  isSpectator = spectating;
  const badge = document.getElementById('mode-badge');
  badge.textContent = spectating ? 'LIVE SPECTATOR' : 'SCORER MODE';
  badge.style.color = spectating ? '#fca5a5' : '#6ee7b7';
  document.getElementById('scorer-controls').classList.toggle('hidden', spectating);
  document.querySelectorAll('.name-input').forEach(el => { el.disabled = spectating; });
}

async function copyMatchId() {
  if (!currentMatchId) return;
  const btn = document.getElementById('btn-copy-id');

  try {
    await navigator.clipboard.writeText(currentMatchId);
  } catch (err) {
    const temp = document.createElement('input');
    temp.value = currentMatchId;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand('copy');
    document.body.removeChild(temp);
  }

  clearTimeout(copyResetTimeout);
  btn.textContent = 'Copied!';
  copyResetTimeout = setTimeout(() => {
    btn.textContent = 'Copy';
  }, 1500);
}

async function startNewMatch() {
  clearTimeout(pollTimeout);
  const btn = document.getElementById('btn-new-match');
  btn.disabled = true;
  btn.textContent = 'Creating match...';

  try {
    const res = await fetch('/api/matches', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

    currentMatchId = data.id;
    state = data.state;
    history = [];

    syncUrl(currentMatchId, false);
    document.getElementById('active-match-id').textContent = currentMatchId;
    document.getElementById('btn-copy-id').disabled = false;
    document.getElementById('lookup-id').value = '';
    setModeUI(false);
    updateUI();
    showFeedback(`Started new match: ${currentMatchId}`, false);
  } catch (err) {
    showFeedback(`Error: ${err.message}`, true);
  } finally {
    btn.disabled = false;
    btn.textContent = '+ Start New Scored Match';
  }
}

async function loadExistingMatch(matchId, spectating, isInitialLoad) {
  clearTimeout(pollTimeout);
  showFeedback('', false);

  try {
    const res = await fetch(`/api/matches/${encodeURIComponent(matchId)}`);
    if (!res.ok) return false;

    const data = await res.json();
    currentMatchId = data.id;
    state = data.state;
    history = [];

    syncUrl(currentMatchId, spectating);
    document.getElementById('active-match-id').textContent = currentMatchId;
    document.getElementById('btn-copy-id').disabled = false;
    setModeUI(spectating);
    updateUI();

    if (spectating) {
      showFeedback(isInitialLoad ? '' : `Connected to live match: ${currentMatchId}`, false);
      pollSpectatorFeed();
    } else {
      showFeedback(isInitialLoad ? '' : `Loaded match: ${currentMatchId}`, false);
    }
    return true;
  } catch (err) {
    if (!isInitialLoad) showFeedback('Error connecting to server.', true);
    return false;
  }
}

async function spectateMatch() {
  const inputId = document.getElementById('lookup-id').value.trim().toUpperCase();
  if (!inputId) return showFeedback('Please enter a Match ID to spectate.', true);

  const loaded = await loadExistingMatch(inputId, true, false);
  if (!loaded) {
    showFeedback(`Match ID "${inputId}" not found.`, true);
  }
}

async function pollSpectatorFeed() {
  if (!isSpectator || !currentMatchId) return;

  try {
    const res = await fetch(`/api/matches/${encodeURIComponent(currentMatchId)}`);
    if (res.ok) {
      const data = await res.json();
      state = data.state;
      updateUI();
    }
  } catch (err) {
    console.error('Polling error:', err);
  } finally {
    if (isSpectator) pollTimeout = setTimeout(pollSpectatorFeed, 2500);
  }
}

async function sendActionToAPI(type, player) {
  if (isSpectator || !currentMatchId || !state) return;
  pushHistory();

  try {
    const res = await fetch(`/api/matches/${encodeURIComponent(currentMatchId)}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, player })
    });
    if (!res.ok) throw new Error('Failed to update match');

    const data = await res.json();
    state = data.state;
    updateUI();
  } catch (err) {
    history.pop();
    updateUI();
    showFeedback('Failed to save score.', true);
  }
}

async function pushStateToDB() {
  if (isSpectator || !currentMatchId || !state) return;
  if (abortController) abortController.abort();
  abortController = new AbortController();

  try {
    await fetch(`/api/matches/${encodeURIComponent(currentMatchId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
      signal: abortController.signal
    });
  } catch (err) {
    if (err.name !== 'AbortError') showFeedback('Failed to save score.', true);
  }
}

function handlePlayerNameInput(player, rawValue) {
  if (isSpectator || !state) return;
  const displayName = rawValue.trim() || `Player ${player}`;
  if (player === 1) state.p1.name = displayName;
  if (player === 2) state.p2.name = displayName;

  if (state.matchOver) {
    const winner = state.p1.sets === 2 ? state.p1.name : state.p2.name;
    state.statusText = `${winner.toUpperCase()} WINS`;
  }

  updateUI();
  clearTimeout(nameSaveTimeout);
  nameSaveTimeout = setTimeout(pushStateToDB, 300);
}

function commitPlayerName(player, inputEl) {
  if (isSpectator || !state) return;
  const cleanName = inputEl.value.trim() || `Player ${player}`;
  inputEl.value = cleanName;
  if (player === 1) state.p1.name = cleanName;
  if (player === 2) state.p2.name = cleanName;

  if (state.matchOver) {
    const winner = state.p1.sets === 2 ? state.p1.name : state.p2.name;
    state.statusText = `${winner.toUpperCase()} WINS`;
  }

  clearTimeout(nameSaveTimeout);
  updateUI();
  pushStateToDB();
}

function updateUI() {
  if (!state) return;
  const { p1, p2 } = state;

  const nameP1El = document.getElementById('name-p1');
  const nameP2El = document.getElementById('name-p2');
  if (document.activeElement !== nameP1El) nameP1El.value = p1.name;
  if (document.activeElement !== nameP2El) nameP2El.value = p2.name;

  document.getElementById('sets-p1').textContent = p1.sets;
  document.getElementById('sets-p2').textContent = p2.sets;
  document.getElementById('games-p1').textContent = p1.games;
  document.getElementById('games-p2').textContent = p2.games;

  const statusEl = document.getElementById('match-status');
  statusEl.textContent = state.statusText;
  statusEl.style.color = '#4ade80';

  let p1Disp = state.isTiebreak ? p1.pts : (pointLabels[p1.pts] || '40');
  let p2Disp = state.isTiebreak ? p2.pts : (pointLabels[p2.pts] || '40');
  if (!state.isTiebreak && p1.pts >= 3 && p2.pts >= 3) {
    p1Disp = p1.pts > p2.pts ? 'AD' : '40';
    p2Disp = p2.pts > p1.pts ? 'AD' : '40';
  }

  document.getElementById('pts-p1').textContent = p1Disp;
  document.getElementById('pts-p2').textContent = p2Disp;
  document.getElementById('row-p1').classList.toggle('serving', state.server === 1);
  document.getElementById('row-p2').classList.toggle('serving', state.server === 2);

  document.getElementById('btn-pt-1').textContent = `+ Point ${p1.name}`;
  document.getElementById('btn-pt-2').textContent = `+ Point ${p2.name}`;
  document.getElementById('btn-gm-1').textContent = `+ Game ${p1.name}`;
  document.getElementById('btn-gm-2').textContent = `+ Game ${p2.name}`;

  ['btn-pt-1', 'btn-pt-2', 'btn-gm-1', 'btn-gm-2'].forEach(id => {
    document.getElementById(id).disabled = state.matchOver;
  });

  document.getElementById('btn-reset').disabled = false;
  document.getElementById('btn-undo').disabled = history.length === 0;
}

function resetMatch() {
  if (!state || isSpectator || !confirm('Reset the current match score to 0-0?')) return;
  sendActionToAPI('reset');
}

document.getElementById('btn-copy-id').addEventListener('click', copyMatchId);
document.getElementById('btn-new-match').addEventListener('click', startNewMatch);
document.getElementById('btn-spectate').addEventListener('click', spectateMatch);
document.getElementById('btn-pt-1').addEventListener('click', () => sendActionToAPI('point', 1));
document.getElementById('btn-pt-2').addEventListener('click', () => sendActionToAPI('point', 2));
document.getElementById('btn-gm-1').addEventListener('click', () => sendActionToAPI('game', 1));
document.getElementById('btn-gm-2').addEventListener('click', () => sendActionToAPI('game', 2));
document.getElementById('btn-undo').addEventListener('click', undoLastAction);
document.getElementById('btn-reset').addEventListener('click', resetMatch);

[1, 2].forEach(num => {
  const inputEl = document.getElementById(`name-p${num}`);
  inputEl.addEventListener('input', (e) => handlePlayerNameInput(num, e.target.value));
  inputEl.addEventListener('blur', (e) => commitPlayerName(num, e.target));
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') e.target.blur();
  });
});

async function init() {
  const params = new URLSearchParams(window.location.search);
  const urlMatchId = (params.get('match') || '').trim().toUpperCase();
  const spectating = params.get('mode') === 'spectate';

  if (urlMatchId) {
    const loaded = await loadExistingMatch(urlMatchId, spectating, true);
    if (loaded) return;
    setEmptyUI();
    showFeedback(`Match "${urlMatchId}" not found. Start a new match or spectate another ID.`, true);
    return;
  }

  setEmptyUI();
}

init();