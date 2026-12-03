
import {
  freshMatch,
  setupMatch,
  applyBall,
  undoLast,
  startNextInnings,
  replaceBatter,
  changeBowler,
  oversText
} from './engine.js';

const $ = id => document.getElementById(id);
const KEY = 'scorecast-match-v1';

let state = load();
let syncQueue = Promise.resolve();
let syncVersion = 0;

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || freshMatch();
  } catch {
    return freshMatch();
  }
}

function syncServer() {
  const version = ++syncVersion;
  const snapshot = JSON.stringify(state);

  syncQueue = syncQueue
    .catch(() => {})
    .then(async () => {
      const response = await fetch('/api/state', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        cache: 'no-store',
        body: snapshot
      });

      if (!response.ok) {
        throw new Error(`Server sync failed: ${response.status}`);
      }

      const result = await response.json();

      console.log('Server sync successful:', version, result);

      return result;
    });

  return syncQueue;
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  localStorage.setItem(KEY + '-ping', String(Date.now()));

  render();

  syncServer().catch(error => {
    console.error('Score sync error:', error);
    $('match-status').textContent = 'SYNC ERROR';
  });
}

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function playerOptions(team, selected) {
  return (team?.players || []).map(player =>
    `<option value="${esc(player)}" ${player === selected ? 'selected' : ''}>${esc(player)}</option>`
  ).join('');
}

function fmtBat(player) {
  if (!player) return '—';

  const sr = player.balls
    ? (player.runs / player.balls * 100).toFixed(1)
    : '0.0';

  return `${player.runs} runs · ${player.balls} balls · 4s ${player.fours} · 6s ${player.sixes} · SR ${sr}`;
}

function fmtBowl(player) {
  if (!player) return '—';

  const economy = player.balls
    ? (player.runs / (player.balls / 6)).toFixed(2)
    : '0.00';

  return `${oversText(player.balls)} overs · ${player.runs} runs · ${player.wickets} wickets · Econ ${economy}`;
}

function render() {
  const batting = state.teams[state.battingTeam];
  const bowling = state.teams[state.bowlingTeam];

  if (!batting || !bowling) return;

  $('match-title').textContent = state.matchTitle;
  $('format-label').textContent = state.format;
  $('score').textContent = `${state.score}/${state.wickets}`;

  $('overs').textContent =
    `${oversText(state.legalBalls)} / ${state.oversLimit || '∞'}`;

  $('batting-name').textContent = batting.name;
  $('bowling-name').textContent = bowling.name;

  $('target-line').textContent = state.target
    ? `Target ${state.target} · Need ${Math.max(0, state.target - state.score)} runs`
    : 'First innings';

  $('striker-select').innerHTML =
    playerOptions(batting, state.striker);

  $('non-select').innerHTML =
    playerOptions(batting, state.nonStriker);

  $('bowler-select').innerHTML =
    playerOptions(bowling, state.currentBowler);

  $('striker-stats').textContent =
    fmtBat(state.batters[state.striker]);

  $('non-stats').textContent =
    fmtBat(state.batters[state.nonStriker]);

  $('bowler-stats').textContent =
    fmtBowl(state.bowlers[state.currentBowler]);

  $('batting-table').innerHTML =
    Object.values(state.batters).map(player => `
      <tr>
        <td>${esc(player.name)} ${player.out ? '✕' : ''}</td>
        <td>${player.runs}</td>
        <td>${player.balls}</td>
        <td>${player.fours}</td>
        <td>${player.sixes}</td>
        <td>${player.balls ? (player.runs / player.balls * 100).toFixed(1) : '0.0'}</td>
      </tr>
    `).join('') || '<tr><td colspan="6">No batting data</td></tr>';

  $('bowling-table').innerHTML =
    Object.values(state.bowlers).map(player => `
      <tr>
        <td>${esc(player.name)}</td>
        <td>${oversText(player.balls)}</td>
        <td>${player.runs}</td>
        <td>${player.wickets}</td>
        <td>${player.balls ? (player.runs / (player.balls / 6)).toFixed(2) : '0.00'}</td>
      </tr>
    `).join('') || '<tr><td colspan="5">No bowling data</td></tr>';

  $('recent').innerHTML = state.history
    .slice(-8)
    .reverse()
    .map(item =>
      `<span class="ball-chip">${esc(item.description)}</span>`
    )
    .join('') || '<span class="muted">No balls yet</span>';

  $('last-event').textContent = state.lastEvent;

  $('undo').disabled = !state.history.length;

  $('next-innings').hidden =
    !(state.inningsComplete && state.inningsNo === 1);

  $('match-status').textContent = state.matchComplete
    ? 'MATCH COMPLETE'
    : state.inningsComplete
      ? 'INNINGS COMPLETE'
      : 'LIVE';

  $('new-batter').innerHTML =
    '<option value="">Select incoming batter</option>' +
    batting.players
      .filter(player =>
        player !== state.striker &&
        player !== state.nonStriker &&
        !state.batters[player]?.out
      )
      .map(player =>
        `<option value="${esc(player)}">${esc(player)}</option>`
      )
      .join('');
}

function act(type, runs = 0, extra = {}) {
  try {
    const oldOver = Math.floor(state.legalBalls / 6);
    const oldBowler = state.currentBowler;

    state = applyBall(state, { type, runs, ...extra });
    save();

    const newOver = Math.floor(state.legalBalls / 6);

    if (newOver > oldOver && !state.inningsComplete) {
      const choices = state.teams[state.bowlingTeam].players
        .filter(player => player !== oldBowler);

      const picked = prompt(
        `Over complete. Choose next bowler:\n${choices.join(', ')}`,
        choices[0] || ''
      );

      if (picked && choices.includes(picked)) {
        state = changeBowler(state, picked);
        save();
      }
    }
  } catch (error) {
    alert(error.message);
  }
}

$('setup-form').addEventListener('submit', event => {
  event.preventDefault();

  try {
    const read = id =>
      $(id).value.split('\n').map(x => x.trim()).filter(Boolean);

    state = setupMatch(freshMatch(), {
      matchTitle: $('setup-title').value,
      format: $('setup-format').value,
      oversLimit: $('setup-overs').value,
      teams: [
        {
          name: $('team-a').value,
          players: read('players-a')
        },
        {
          name: $('team-b').value,
          players: read('players-b')
        }
      ]
    });

    save();
    $('setup-dialog').close();
  } catch (error) {
    alert(error.message);
  }
});

document.querySelectorAll('[data-run]').forEach(button => {
  button.addEventListener('click', () => {
    act('run', Number(button.dataset.run));
  });
});

document.querySelectorAll('[data-extra]').forEach(button => {
  button.addEventListener('click', () => {
    const type = button.dataset.extra;
    let runs = 0;

    if (type === 'wide' || type === 'noball') {
      const answer = prompt('Additional runs after penalty:', '0');

      if (answer === null) return;

      runs = Number(answer);

      if (!Number.isFinite(runs) || runs < 0) return;
    }

    act(type, runs);
  });
});

$('wicket').addEventListener('click', () => {
  const dismissal = prompt(
    'Dismissal: Bowled, Caught, LBW, Run Out, Stumped, Hit Wicket',
    'Bowled'
  );

  if (!dismissal) return;

  const newBatter = $('new-batter').value;

  if (!newBatter) {
    alert('আগে incoming batter নির্বাচন করুন।');
    return;
  }

  const outBatter = confirm(
    'Striker out? OK = Striker, Cancel = Non-striker'
  ) ? 'striker' : 'nonStriker';

  let completedRuns = 0;

  if (dismissal.toLowerCase() === 'run out') {
    completedRuns = Number(
      prompt('Completed runs before run out?', '0')
    ) || 0;
  }

  act('wicket', 0, {
    dismissal: dismissal === 'Run Out' ? 'Run Out' : dismissal,
    outBatter,
    newBatter,
    completedRuns
  });
});

$('undo').addEventListener('click', () => {
  state = undoLast(state);
  save();
});

$('striker-select').addEventListener('change', event => {
  try {
    state = replaceBatter(state, 'striker', event.target.value);
    save();
  } catch (error) {
    alert(error.message);
  }
});

$('non-select').addEventListener('change', event => {
  try {
    state = replaceBatter(state, 'nonStriker', event.target.value);
    save();
  } catch (error) {
    alert(error.message);
  }
});

$('bowler-select').addEventListener('change', event => {
  try {
    state = changeBowler(state, event.target.value);
    save();
  } catch (error) {
    alert(error.message);
  }
});

$('next-innings').addEventListener('click', () => {
  const name = prompt(
    'Choose opening bowler:',
    state.teams[state.bowlingTeam].players[0]
  );

  if (name) {
    try {
      state = startNextInnings(state, name);
      save();
    } catch (error) {
      alert(error.message);
    }
  }
});

$('new-match').addEventListener('click', () => {
  $('setup-dialog').showModal();
});

$('overlay-link').addEventListener('click', () => {
  window.open('./overlay.html', '_blank');
});

$('copy-overlay').addEventListener('click', async () => {
  const url = new URL('./overlay.html', location.href).href;

  try {
    await navigator.clipboard.writeText(url);
    alert('Overlay URL copied!');
  } catch {
    prompt('Copy overlay URL:', url);
  }
});

window.addEventListener('storage', event => {
  if (event.key === KEY + '-ping') {
    state = load();
    render();
  }
});

async function restoreServerState() {
  try {
    const response = await fetch('/api/state', {
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(`Server restore failed: ${response.status}`);
    }

    const result = await response.json();

    if (result.state && result.state.teams) {
      state = result.state;

      localStorage.setItem(KEY, JSON.stringify(state));
      render();
    }
  } catch (error) {
    console.warn('Server restore unavailable:', error);
  }
}

render();
restoreServerState();
