const express = require('express');
const Database = require('better-sqlite3');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// 1. Initialize SQLite database
const db = new Database('matches.db');
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    state TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);

// Prepared statements for clean, fast synchronous queries
const insertMatchStmt = db.prepare(
  'INSERT INTO matches (id, state, updated_at) VALUES (?, ?, ?)'
);
const getMatchStmt = db.prepare(
  'SELECT id, state, updated_at FROM matches WHERE id = ?'
);
const updateMatchStmt = db.prepare(
  'UPDATE matches SET state = ?, updated_at = ? WHERE id = ?'
);

function createInitialState() {
  return {
    p1: { name: 'Player 1', pts: 0, games: 0, sets: 0 },
    p2: { name: 'Player 2', pts: 0, games: 0, sets: 0 },
    server: 1,
    isTiebreak: false,
    matchOver: false,
    statusText: 'IN PROGRESS'
  };
}

// 2. API Endpoints

app.post('/api/matches', (req, res) => {
  const matchId = crypto.randomBytes(3).toString('hex').toUpperCase();
  const initialState = createInitialState();

  try {
    insertMatchStmt.run(matchId, JSON.stringify(initialState), Date.now());
    res.status(201).json({ id: matchId, state: initialState });
  } catch (err) {
    console.error('DB Insert Error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/matches/:id', (req, res) => {
  const matchId = req.params.id.trim().toUpperCase();

  try {
    const row = getMatchStmt.get(matchId);
    if (!row) return res.status(404).json({ error: 'Match not found' });

    res.json({
      id: row.id,
      state: JSON.parse(row.state),
      updatedAt: row.updated_at
    });
  } catch (err) {
    console.error('DB Select Error:', err);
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
    const result = updateMatchStmt.run(JSON.stringify(newState), Date.now(), matchId);
    if (result.changes === 0) return res.status(404).json({ error: 'Match ID not found' });
    res.json({ ok: true, id: matchId });
  } catch (err) {
    console.error('DB Update Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 3. Frontend HTML
const HTML_PAGE = String.raw`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Tennis Scoreboard</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; background: #121212; color: #fff; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; padding: 16px; }
    .board { background: #1e293b; border-radius: 12px; padding: 20px; width: 100%; max-width: 440px; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px; }
    .panel { background: #0f172a; padding: 10px; border-radius: 8px; margin-bottom: 12px; }
    input { background: #1e293b; border: 1px solid #334155; color: #fff; padding: 8px; border-radius: 6px; font-size: 0.9rem; width: 100%; }
    .name-input { background: transparent; border: 1px solid transparent; border-bottom: 1px dashed #475569; border-radius: 4px; font-size: 1.1rem; font-weight: 600; padding: 2px 6px; width: 150px; cursor: text; }
    .name-input:hover:not(:disabled) { background: rgba(15, 23, 42, 0.6); border-color: #475569; }
    .name-input:focus:not(:disabled) { background: #0f172a; border-color: #38bdf8; outline: none; }
    .name-input:disabled { border-bottom-color: transparent; cursor: default; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th { color: #94a3b8; font-size: 0.75rem; padding-bottom: 6px; }
    td { padding: 10px 6px; font-size: 1.2rem; font-weight: 600; text-align: center; border-top: 1px solid #334155; }
    th:first-child, td:first-child { text-align: left; }
    .pts { background: #0f172a; color: #38bdf8; border-radius: 6px; width: 56px; }
    .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #eab308; margin-right: 6px; visibility: hidden; }
    .serving .dot { visibility: visible; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .hidden { display: none; }
    button { background: #2563eb; color: #fff; border: none; border-radius: 6px; padding: 10px; font-weight: 600; cursor: pointer; }
    button:disabled { opacity: 0.4; cursor: not-allowed; }
    .alt { background: #0d9488; }
    .warn { background: #d97706; }
    .sec { background: #334155; width: 100%; }
    .copy-btn { background: #334155; padding: 3px 8px; font-size: 0.72rem; margin-left: 6px; }
    .copy-btn:hover:not(:disabled) { background: #475569; }
    .span2 { grid-column: span 2; }
    .msg { font-size: 0.8rem; margin-top: 6px; color: #4ade80; }
    .err { color: #f87171; }
  </style>
</head>
<body>

  <div class="board">
    <div class="row" style="border-bottom: 1px solid #334155; padding-bottom: 10px;">
      <strong style="color:#94a3b8; font-size:0.85rem;">COURT 1 • SINGLES</strong>
      <strong id="match-status" style="color:#94a3b8; font-size:0.85rem;">NO ACTIVE MATCH</strong>
    </div>

    <div class="panel">
      <div class="row" style="margin-bottom:8px;">
        <input type="text" id="lookup-id" placeholder="Match ID to Spectate" style="text-transform:uppercase;">
        <button type="button" id="btn-spectate">Spectate</button>
      </div>
      <button type="button" class="sec" id="btn-new-match">+ Start New Scored Match</button>
      <div id="feedback-msg" class="msg"></div>
    </div>

    <div class="row" style="font-size:0.8rem; color:#94a3b8;">
      <span style="display:flex; align-items:center;">
        ACTIVE ID: <strong id="active-match-id" style="color:#fff; margin-left:4px;">---</strong>
        <button type="button" class="copy-btn" id="btn-copy-id" disabled>Copy</button>
      </span>
      <strong id="mode-badge" style="color:#94a3b8;">IDLE</strong>
    </div>

    <table>
      <thead>
        <tr>
          <th>PLAYER</th>
          <th>SETS</th>
          <th>GAMES</th>
          <th>POINTS</th>
        </tr>
      </thead>
      <tbody>
        <tr id="row-p1">
          <td><span class="dot"></span><input type="text" class="name-input" id="name-p1" value="Player 1" placeholder="Player 1" disabled></td>
          <td id="sets-p1">0</td>
          <td id="games-p1">0</td>
          <td class="pts" id="pts-p1">0</td>
        </tr>
        <tr id="row-p2">
          <td><span class="dot"></span><input type="text" class="name-input" id="name-p2" value="Player 2" placeholder="Player 2" disabled></td>
          <td id="sets-p2">0</td>
          <td id="games-p2">0</td>
          <td class="pts" id="pts-p2">0</td>
        </tr>
      </tbody>
    </table>

    <div class="grid" id="scorer-controls">
      <button type="button" id="btn-pt-1" disabled>+ Point Player 1</button>
      <button type="button" id="btn-pt-2" disabled>+ Point Player 2</button>
      <button type="button" class="alt" id="btn-gm-1" disabled>+ Game Player 1</button>
      <button type="button" class="alt" id="btn-gm-2" disabled>+ Game Player 2</button>
      <button type="button" class="warn" id="btn-undo" disabled>Undo</button>
      <button type="button" class="sec" id="btn-reset" disabled>Reset Match</button>
    </div>
  </div>

  <script>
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
      history.push(JSON.parse(JSON.stringify(state)));
      if (history.length > 30) history.shift();
    }

    function undoLastAction() {
      if (!history.length || isSpectator || !state) return;
      const previousState = history.pop();
      previousState.p1.name = state.p1.name;
      previousState.p2.name = state.p2.name;
      if (previousState.matchOver) {
        const winner = previousState.p1.sets === 2 ? previousState.p1.name : previousState.p2.name;
        previousState.statusText = winner.toUpperCase() + ' WINS';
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
        if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));

        currentMatchId = data.id;
        state = data.state;
        history = [];

        syncUrl(currentMatchId, false);
        document.getElementById('active-match-id').textContent = currentMatchId;
        document.getElementById('btn-copy-id').disabled = false;
        document.getElementById('lookup-id').value = '';
        setModeUI(false);
        updateUI();
        showFeedback('Started new match: ' + currentMatchId, false);
      } catch (err) {
        showFeedback('Error: ' + err.message, true);
      } finally {
        btn.disabled = false;
        btn.textContent = '+ Start New Scored Match';
      }
    }

    async function loadExistingMatch(matchId, spectating, isInitialLoad) {
      clearTimeout(pollTimeout);
      showFeedback('', false);

      try {
        const res = await fetch('/api/matches/' + encodeURIComponent(matchId));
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
          showFeedback(isInitialLoad ? '' : 'Connected to live match: ' + currentMatchId, false);
          pollSpectatorFeed();
        } else {
          showFeedback(isInitialLoad ? '' : 'Loaded match: ' + currentMatchId, false);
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
        showFeedback('Match ID "' + inputId + '" not found.', true);
      }
    }

    async function pollSpectatorFeed() {
      if (!isSpectator || !currentMatchId) return;

      try {
        const res = await fetch('/api/matches/' + encodeURIComponent(currentMatchId));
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

    async function pushStateToDB() {
      if (isSpectator || !currentMatchId || !state) return;
      if (abortController) abortController.abort();
      abortController = new AbortController();

      try {
        await fetch('/api/matches/' + encodeURIComponent(currentMatchId), {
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
      const displayName = rawValue.trim() || ('Player ' + player);
      if (player === 1) state.p1.name = displayName;
      if (player === 2) state.p2.name = displayName;

      if (state.matchOver) {
        const winner = state.p1.sets === 2 ? state.p1.name : state.p2.name;
        state.statusText = winner.toUpperCase() + ' WINS';
      }

      updateUI();
      clearTimeout(nameSaveTimeout);
      nameSaveTimeout = setTimeout(pushStateToDB, 300);
    }

    function commitPlayerName(player, inputEl) {
      if (isSpectator || !state) return;
      const cleanName = inputEl.value.trim() || ('Player ' + player);
      inputEl.value = cleanName;
      if (player === 1) state.p1.name = cleanName;
      if (player === 2) state.p2.name = cleanName;

      if (state.matchOver) {
        const winner = state.p1.sets === 2 ? state.p1.name : state.p2.name;
        state.statusText = winner.toUpperCase() + ' WINS';
      }

      clearTimeout(nameSaveTimeout);
      updateUI();
      pushStateToDB();
    }

    function updateUI() {
      if (!state) return;
      const p1 = state.p1;
      const p2 = state.p2;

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

      document.getElementById('btn-pt-1').textContent = '+ Point ' + p1.name;
      document.getElementById('btn-pt-2').textContent = '+ Point ' + p2.name;
      document.getElementById('btn-gm-1').textContent = '+ Game ' + p1.name;
      document.getElementById('btn-gm-2').textContent = '+ Game ' + p2.name;

      ['btn-pt-1', 'btn-pt-2', 'btn-gm-1', 'btn-gm-2'].forEach(id => {
        document.getElementById(id).disabled = state.matchOver;
      });

      document.getElementById('btn-reset').disabled = false;
      document.getElementById('btn-undo').disabled = history.length === 0;
    }

    function scorePoint(player) {
      if (!state || state.matchOver || isSpectator) return;
      pushHistory();
      const scorer = player === 1 ? state.p1 : state.p2;
      const opponent = player === 1 ? state.p2 : state.p1;
      scorer.pts++;

      if (state.isTiebreak) {
        if ((state.p1.pts + state.p2.pts) % 2 === 1) state.server = state.server === 1 ? 2 : 1;
        if (scorer.pts >= 7 && scorer.pts - opponent.pts >= 2) {
          scorer.games++;
          winSet(player);
        }
      } else if (scorer.pts >= 4 && scorer.pts - opponent.pts >= 2) {
        winGame(player);
      }

      updateUI();
      pushStateToDB();
    }

    function scoreGame(player) {
      if (!state || state.matchOver || isSpectator) return;
      pushHistory();
      winGame(player);
      updateUI();
      pushStateToDB();
    }

    function winGame(player) {
      const scorer = player === 1 ? state.p1 : state.p2;
      const opponent = player === 1 ? state.p2 : state.p1;

      if (state.isTiebreak) {
        scorer.games++;
        winSet(player);
        return;
      }

      scorer.games++;
      state.p1.pts = 0;
      state.p2.pts = 0;
      state.server = state.server === 1 ? 2 : 1;

      if (state.p1.games === 6 && state.p2.games === 6) {
        state.isTiebreak = true;
        state.statusText = 'TIEBREAK';
      } else if (scorer.games >= 6 && scorer.games - opponent.games >= 2) {
        winSet(player);
      }
    }

    function winSet(player) {
      const scorer = player === 1 ? state.p1 : state.p2;
      scorer.sets++;
      state.p1.games = 0;
      state.p2.games = 0;
      state.p1.pts = 0;
      state.p2.pts = 0;
      state.isTiebreak = false;
      state.statusText = 'IN PROGRESS';

      if (scorer.sets === 2) {
        state.matchOver = true;
        state.statusText = scorer.name.toUpperCase() + ' WINS';
      }
    }

    function resetMatch() {
      if (!state || isSpectator || !confirm('Reset the current match score to 0-0?')) return;
      pushHistory();
      state = {
        p1: { name: state.p1.name, pts: 0, games: 0, sets: 0 },
        p2: { name: state.p2.name, pts: 0, games: 0, sets: 0 },
        server: 1,
        isTiebreak: false,
        matchOver: false,
        statusText: 'IN PROGRESS'
      };
      updateUI();
      pushStateToDB();
    }

    document.getElementById('btn-copy-id').addEventListener('click', copyMatchId);
    document.getElementById('btn-new-match').addEventListener('click', startNewMatch);
    document.getElementById('btn-spectate').addEventListener('click', spectateMatch);
    document.getElementById('btn-pt-1').addEventListener('click', () => scorePoint(1));
    document.getElementById('btn-pt-2').addEventListener('click', () => scorePoint(2));
    document.getElementById('btn-gm-1').addEventListener('click', () => scoreGame(1));
    document.getElementById('btn-gm-2').addEventListener('click', () => scoreGame(2));
    document.getElementById('btn-undo').addEventListener('click', undoLastAction);
    document.getElementById('btn-reset').addEventListener('click', resetMatch);

    [1, 2].forEach(num => {
      const inputEl = document.getElementById('name-p' + num);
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
        showFeedback('Match "' + urlMatchId + '" not found. Start a new match or spectate another ID.', true);
        return;
      }

      setEmptyUI();
    }

    init();
  </script>
</body>
</html>
`;

app.get('/', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.send(HTML_PAGE);
});

app.listen(PORT, () => {
  console.log('Tennis Scoreboard running at http://localhost:' + PORT);
});