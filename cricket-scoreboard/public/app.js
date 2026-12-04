const STORAGE_KEY = 'scorecast_live_state_v1';
const channel = new BroadcastChannel('scorecast_sync');

const defaultState = {
  tourName: 'MANIKGONJ TAPE BALL PREMIER LEAGUE',
  matchInfo: 'MATCH 1 • GROUP STAGE',
  teamA: 'Bangladesh',
  teamB: 'India',
  totalOvers: 2,
  target: 0,
  runs: 0,
  wickets: 0,
  legalBalls: 0,
  fours: 0,
  sixes: 0,
  extras: { wd: 0, nb: 0, b: 0, lb: 0 },
  striker: { name: 'Soumya Sarkar', runs: 0, balls: 0, fours: 0, sixes: 0, out: false },
  nonStriker: { name: 'Tamim Iqbal', runs: 0, balls: 0, fours: 0, sixes: 0, out: false },
  bowler: { name: 'Ashish Nehra', balls: 0, maidens: 0, runs: 0, wickets: 0 },
  battingCard: [
    { name: 'Soumya Sarkar', runs: 0, balls: 0, fours: 0, sixes: 0, out: false },
    { name: 'Tamim Iqbal', runs: 0, balls: 0, fours: 0, sixes: 0, out: false }
  ],
  bowlingCard: [
    { name: 'Ashish Nehra', balls: 0, maidens: 0, runs: 0, wickets: 0 }
  ],
  squadA: ['Tamim Iqbal', 'Soumya Sarkar', 'Sabbir Rahman', 'Mushfiqur Rahim', 'Shakib Al Hasan', 'Mahmudullah Riyad'],
  squadB: ['Virender Sehwag', 'Sachin Tendulkar', 'Gautam Gambhir', 'Virat Kohli', 'Yuvraj Singh', 'MS Dhoni', 'Ashish Nehra'],
  thisOver: [],
  history: [],
  overlayMode: 'scorebar',
  overlayScale: 100,
  tickerText: '',
  tickerVisible: false,
  eventBanner: ''
};

let state = loadState();
let eventTimer = null;

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...defaultState, ...JSON.parse(saved) } : structuredClone(defaultState);
  } catch {
    return structuredClone(defaultState);
  }
}

function saveAndSync() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  try {
    channel.postMessage(state);
  } catch {}
  renderAll();
}

channel.onmessage = (e) => {
  if (e.data) {
    state = e.data;
    renderAll();
  }
};

window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_KEY && e.newValue) {
    state = JSON.parse(e.newValue);
    renderAll();
  }
});

const isOverlayPage = new URLSearchParams(window.location.search).get('overlay') === '1';

window.addEventListener('DOMContentLoaded', () => {
  if (isOverlayPage) {
    document.body.classList.add('is-overlay');
    document.getElementById('control-app')?.classList.add('hidden');
    document.getElementById('overlay-app')?.classList.remove('hidden');
  }
  renderAll();
});

// ================= HELPER FORMATTING =================
function formatOvers(balls) {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

function calcStrikeRate(r, b) {
  return b === 0 ? '0.0' : ((r / b) * 100).toFixed(1);
}

function calcEcon(r, b) {
  return b === 0 ? '0.00' : (r / (b / 6)).toFixed(2);
}

function syncCards() {
  [state.striker, state.nonStriker].forEach((b) => {
    const idx = state.battingCard.findIndex((x) => x.name === b.name);
    if (idx >= 0) state.battingCard[idx] = { ...b };
    else state.battingCard.push({ ...b });
  });

  const bIdx = state.bowlingCard.findIndex((x) => x.name === state.bowler.name);
  if (bIdx >= 0) state.bowlingCard[bIdx] = { ...state.bowler };
  else state.bowlingCard.push({ ...state.bowler });
}

function pushHistory() {
  const snapshot = JSON.stringify({ ...state, history: [] });
  state.history.push(snapshot);
  if (state.history.length > 40) state.history.shift();
}

// ================= SCORING ACTIONS =================
function scoreBall(runValue) {
  pushHistory();

  // Clear previous over dots right when a new over begins
  if (state.legalBalls > 0 && state.legalBalls % 6 === 0 && state.thisOver.length >= 6) {
    state.thisOver = [];
  }

  const isWide = document.getElementById('chk-wide')?.checked || false;
  const isNoBall = document.getElementById('chk-noball')?.checked || false;
  const isBye = document.getElementById('chk-bye')?.checked || false;
  const isLegBye = document.getElementById('chk-legbye')?.checked || false;
  const isWicket = document.getElementById('chk-wicket')?.checked || false;

  let totalBallRuns = runValue;
  let legalDelivery = true;
  let label = `${runValue}`;

  if (isWide) {
    totalBallRuns += 1;
    state.extras.wd += 1 + runValue;
    legalDelivery = false;
    label = runValue > 0 ? `${runValue}wd` : 'wd';
  } else if (isNoBall) {
    totalBallRuns += 1;
    state.extras.nb += 1;
    legalDelivery = false;
    if (!isBye && !isLegBye) {
      state.striker.runs += runValue;
      if (runValue === 4) { state.striker.fours++; state.fours++; }
      if (runValue === 6) { state.striker.sixes++; state.sixes++; }
    } else {
      if (isBye) state.extras.b += runValue;
      if (isLegBye) state.extras.lb += runValue;
    }
    label = runValue > 0 ? `${runValue}nb` : 'nb';
  } else {
    state.striker.balls += 1;
    if (isBye) {
      state.extras.b += runValue;
      label = `${runValue}b`;
    } else if (isLegBye) {
      state.extras.lb += runValue;
      label = `${runValue}lb`;
    } else {
      state.striker.runs += runValue;
      if (runValue === 4) { state.striker.fours++; state.fours++; }
      if (runValue === 6) { state.striker.sixes++; state.sixes++; }
    }
  }

  state.runs += totalBallRuns;

  if (!isBye && !isLegBye) {
    state.bowler.runs += totalBallRuns;
  }

  if (legalDelivery) {
    state.legalBalls += 1;
    state.bowler.balls += 1;
  }

  if (isWicket) {
    state.wickets += 1;
    state.striker.out = true;
    if (!isWide) state.bowler.wickets += 1;
    label = 'W';
  }

  state.thisOver.push(label);

  if (runValue % 2 === 1) {
    [state.striker, state.nonStriker] = [state.nonStriker, state.striker];
  }

  if (legalDelivery && state.legalBalls % 6 === 0) {
    [state.striker, state.nonStriker] = [state.nonStriker, state.striker];
  }

  ['chk-wide', 'chk-noball', 'chk-bye', 'chk-legbye', 'chk-wicket'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.checked = false;
  });

  syncCards();
  saveAndSync();

  if (isWicket) {
    triggerEventBanner('WICKET!');
    promptNewBatter('striker');
  } else if (runValue === 4 && !isBye && !isLegBye) {
    triggerEventBanner('FOUR!');
  } else if (runValue === 6 && !isBye && !isLegBye) {
    triggerEventBanner('SIX!');
  }
}

function quickExtra(type) {
  const el = document.getElementById(`chk-${type}`);
  if (el) el.checked = true;
  scoreBall(0);
}

function scoreWicketDirect() {
  const el = document.getElementById('chk-wicket');
  if (el) el.checked = true;
  scoreBall(0);
}

function undoLastBall() {
  if (!state.history.length) return alert('Nothing to undo!');
  const prev = JSON.parse(state.history.pop());
  prev.history = state.history;
  state = prev;
  saveAndSync();
}

function swapBatters() {
  [state.striker, state.nonStriker] = [state.nonStriker, state.striker];
  syncCards();
  saveAndSync();
}

function promptNewBatter(slot) {
  const name = prompt(`Enter new ${slot === 'striker' ? 'Striker' : 'Non-Striker'} name:`);
  if (!name || !name.trim()) return;
  const clean = name.trim();
  const existing = state.battingCard.find((b) => b.name.toLowerCase() === clean.toLowerCase());
  const batterObj = existing
    ? { ...existing, out: false }
    : { name: clean, runs: 0, balls: 0, fours: 0, sixes: 0, out: false };

  if (slot === 'striker') state.striker = batterObj;
  else state.nonStriker = batterObj;

  if (!state.squadA.includes(clean)) state.squadA.push(clean);
  syncCards();
  saveAndSync();
}

function promptNewBowler() {
  const name = prompt('Enter new Bowler name:');
  if (!name || !name.trim()) return;
  const clean = name.trim();
  const existing = state.bowlingCard.find((b) => b.name.toLowerCase() === clean.toLowerCase());
  state.bowler = existing ? { ...existing } : { name: clean, balls: 0, maidens: 0, runs: 0, wickets: 0 };
  if (!state.squadB.includes(clean)) state.squadB.push(clean);
  syncCards();
  saveAndSync();
}

function endInnings() {
  if (!confirm('Start 2nd Innings? Current runs + 1 will be set as Target.')) return;
  state.target = state.runs + 1;
  [state.teamA, state.teamB] = [state.teamB, state.teamA];
  [state.squadA, state.squadB] = [state.squadB, state.squadA];
  state.runs = 0;
  state.wickets = 0;
  state.legalBalls = 0;
  state.fours = 0;
  state.sixes = 0;
  state.extras = { wd: 0, nb: 0, b: 0, lb: 0 };
  state.thisOver = [];
  state.striker = { name: state.squadA[0] || 'Batter 1', runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
  state.nonStriker = { name: state.squadA[1] || 'Batter 2', runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
  state.bowler = { name: state.squadB[0] || 'Bowler 1', balls: 0, maidens: 0, runs: 0, wickets: 0 };
  state.battingCard = [{ ...state.striker }, { ...state.nonStriker }];
  state.bowlingCard = [{ ...state.bowler }];
  saveAndSync();
}

// ================= PLAYER MANAGEMENT =================
function addSinglePlayer() {
  const team = document.getElementById('select-player-team').value;
  const input = document.getElementById('input-player-name');
  const name = input.value.trim();
  if (!name) return;

  if (team === 'A') {
    if (!state.squadA.includes(name)) state.squadA.push(name);
  } else {
    if (!state.squadB.includes(name)) state.squadB.push(name);
  }
  input.value = '';
  saveAndSync();
}

function removePlayerFromSquad(team, name) {
  if (team === 'A') {
    state.squadA = state.squadA.filter((p) => p !== name);
  } else {
    state.squadB = state.squadB.filter((p) => p !== name);
  }
  saveAndSync();
}

function assignFromSquad(team, name, role) {
  if (team === 'A') {
    const existing = state.battingCard.find((b) => b.name === name);
    const obj = existing ? { ...existing, out: false } : { name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
    if (role === 'striker') state.striker = obj;
    else state.nonStriker = obj;
  } else {
    const existing = state.bowlingCard.find((b) => b.name === name);
    state.bowler = existing ? { ...existing } : { name, balls: 0, maidens: 0, runs: 0, wickets: 0 };
  }
  syncCards();
  saveAndSync();
}

// ================= OVERLAY & DISPLAY CONTROLS =================
function setOverlayMode(mode, btn) {
  state.overlayMode = mode;
  document.querySelectorAll('.disp-btn').forEach((b) => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  saveAndSync();
}

function triggerEventBanner(text) {
  if (eventTimer) clearTimeout(eventTimer);
  state.eventBanner = text;
  saveAndSync();
  eventTimer = setTimeout(() => {
    state.eventBanner = '';
    saveAndSync();
  }, 3000);
}

function showTicker() {
  const val = document.getElementById('input-ticker').value.trim();
  if (!val) return;
  state.tickerText = val;
  state.tickerVisible = true;
  saveAndSync();
}

function hideTicker() {
  state.tickerVisible = false;
  saveAndSync();
}

function updateOverlayScale(val) {
  state.overlayScale = Number(val);
  document.getElementById('ui-scale-val').textContent = `${val}%`;
  saveAndSync();
}

function openOverlayWindow() {
  const url = `${window.location.origin}${window.location.pathname}?overlay=1`;
  window.open(url, 'ScoreCastOverlay', 'width=1200,height=220');
}

function copyOverlayLink() {
  const url = `${window.location.origin}${window.location.pathname}?overlay=1`;
  navigator.clipboard?.writeText(url);
  alert('Overlay URL copied:\n' + url);
}

function toggleTheme() {
  document.body.classList.toggle('light-theme');
}

// ================= SETUP MODAL =================
function openSetupModal() {
  document.getElementById('set-tour').value = state.tourName;
  document.getElementById('set-match-info').value = state.matchInfo;
  document.getElementById('set-team-a').value = state.teamA;
  document.getElementById('set-team-b').value = state.teamB;
  document.getElementById('set-overs').value = state.totalOvers;
  document.getElementById('set-target').value = state.target;
  document.getElementById('setup-modal').classList.remove('hidden');
}

function closeSetupModal() {
  document.getElementById('setup-modal').classList.add('hidden');
}

function saveMatchSetup() {
  state.tourName = document.getElementById('set-tour').value.trim() || state.tourName;
  state.matchInfo = document.getElementById('set-match-info').value.trim() || state.matchInfo;
  state.teamA = document.getElementById('set-team-a').value.trim() || state.teamA;
  state.teamB = document.getElementById('set-team-b').value.trim() || state.teamB;
  state.totalOvers = Number(document.getElementById('set-overs').value) || 2;
  state.target = Number(document.getElementById('set-target').value) || 0;
  closeSetupModal();
  saveAndSync();
}

// ================= RENDER ENGINE =================
function renderAll() {
  const oversStr = formatOvers(state.legalBalls);
  const crr = calcEcon(state.runs, state.legalBalls);

  if (!isOverlayPage) {
    document.getElementById('ui-tour-name').textContent = state.tourName;
    document.getElementById('ui-match-info').textContent = `${state.matchInfo} • ${state.totalOvers} OVERS`;
    document.getElementById('ui-teams-title').textContent = `${state.teamA} vs ${state.teamB}`;

    const strikerRow = document.getElementById('ui-striker-row');
    const nonStrikerRow = document.getElementById('ui-nonstriker-row');
    strikerRow.classList.add('active');
    nonStrikerRow.classList.remove('active');
    strikerRow.querySelector('.arrow').textContent = '▸';
    nonStrikerRow.querySelector('.arrow').textContent = '';

    document.getElementById('ui-striker-name').textContent = state.striker.name.toUpperCase();
    document.getElementById('ui-striker-score').textContent = `${state.striker.runs} (${state.striker.balls})`;
    document.getElementById('ui-nonstriker-name').textContent = state.nonStriker.name.toUpperCase();
    document.getElementById('ui-nonstriker-score').textContent = `${state.nonStriker.runs} (${state.nonStriker.balls})`;

    document.getElementById('ui-main-score').textContent = `${state.runs} - ${state.wickets}`;
    document.getElementById('ui-main-overs').textContent = `${oversStr} / ${state.totalOvers} ov`;

    document.getElementById('ui-bowler-name').textContent = state.bowler.name.toUpperCase();
    document.getElementById('ui-bowler-fig').textContent = `${state.bowler.wickets}-${state.bowler.runs} (${formatOvers(state.bowler.balls)})`;

    const overTrack = document.getElementById('ui-this-over');
    if (state.thisOver.length === 0) {
      overTrack.innerHTML = '<span class="empty-note">No deliveries yet</span>';
    } else {
      overTrack.innerHTML = state.thisOver
        .map((b) => {
          let cls = 'ball-chip';
          if (b === '4') cls += ' four';
          if (b === '6') cls += ' six';
          if (b === 'W') cls += ' wicket';
          return `<span class="${cls}">${b}</span>`;
        })
        .join('');
    }

    document.getElementById('ui-innings-table-title').textContent =
      `INNINGS — ${state.teamA.toUpperCase()} ${state.runs}/${state.wickets} (${oversStr})`;

    document.getElementById('ui-batting-tbody').innerHTML = state.battingCard
      .map((b) => {
        const isCurrent = b.name === state.striker.name || b.name === state.nonStriker.name;
        const star = b.name === state.striker.name ? ' *' : '';
        return `<tr>
          <td><strong>${b.name}${star}</strong></td>
          <td>${b.out ? 'out' : isCurrent ? 'not out' : 'yet to bat'}</td>
          <td><strong>${b.runs}</strong></td>
          <td>${b.balls}</td>
          <td>${b.fours}</td>
          <td>${b.sixes}</td>
          <td>${calcStrikeRate(b.runs, b.balls)}</td>
        </tr>`;
      })
      .join('');

    const totalEx = state.extras.wd + state.extras.nb + state.extras.b + state.extras.lb;
    document.getElementById('ui-extras-line').textContent =
      `Extras: ${totalEx} (wd ${state.extras.wd}, nb ${state.extras.nb}, b ${state.extras.b}, lb ${state.extras.lb})`;

    document.getElementById('ui-bowling-tbody').innerHTML = state.bowlingCard
      .map((bw) => `<tr>
        <td><strong>${bw.name}</strong></td>
        <td>${formatOvers(bw.balls)}</td>
        <td>${bw.maidens}</td>
        <td>${bw.runs}</td>
        <td><strong>${bw.wickets}</strong></td>
        <td>${calcEcon(bw.runs, bw.balls)}</td>
      </tr>`)
      .join('');

    document.getElementById('ui-squad-a-title').textContent = `${state.teamA} (${state.squadA.length})`;
    document.getElementById('ui-squad-b-title').textContent = `${state.teamB} (${state.squadB.length})`;

    document.getElementById('ui-squad-a-list').innerHTML = state.squadA
      .map((p) => {
        const safe = p.replace(/'/g, "\\'");
        return `<li>
          <span>${p}</span>
          <span class="squad-mini-actions">
            <button onclick="assignFromSquad('A','${safe}','striker')">S</button>
            <button onclick="assignFromSquad('A','${safe}','nonStriker')">NS</button>
            <button class="del-btn" onclick="removePlayerFromSquad('A','${safe}')">×</button>
          </span>
        </li>`;
      })
      .join('');

    document.getElementById('ui-squad-b-list').innerHTML = state.squadB
      .map((p) => {
        const safe = p.replace(/'/g, "\\'");
        return `<li>
          <span>${p}</span>
          <span class="squad-mini-actions">
            <button onclick="assignFromSquad('B','${safe}','bowler')">Bowl</button>
            <button class="del-btn" onclick="removePlayerFromSquad('B','${safe}')">×</button>
          </span>
        </li>`;
      })
      .join('');

    const scaleSlider = document.getElementById('overlay-scale');
    const scaleVal = document.getElementById('ui-scale-val');
    if (scaleSlider) scaleSlider.value = state.overlayScale || 100;
    if (scaleVal) scaleVal.textContent = `${state.overlayScale || 100}%`;
  }

  // ================= OVERLAY RENDERING =================
  document.documentElement.style.setProperty('--ov-scale', (state.overlayScale || 100) / 100);

  const bottomBar = document.getElementById('ov-bottom-bar');
  const popupCard = document.getElementById('ov-popup-card');

  if (state.overlayMode === 'blank') {
    bottomBar.classList.add('hidden');
  } else {
    bottomBar.classList.remove('hidden');
  }

  document.getElementById('ov-team-a-badge').textContent = state.teamA.toUpperCase();
  document.getElementById('ov-team-b-badge').textContent = state.teamB.toUpperCase();
  const codeA = state.teamA.slice(0, 3).toUpperCase();
  const codeB = state.teamB.slice(0, 3).toUpperCase();
  document.getElementById('ov-vs-tag').textContent = `${codeA} v ${codeB}`;

  document.getElementById('ov-striker-name').textContent = state.striker.name.toUpperCase();
  document.getElementById('ov-striker-runs').textContent = state.striker.runs;
  document.getElementById('ov-striker-balls').textContent = `(${state.striker.balls})`;

  document.getElementById('ov-nonstriker-name').textContent = state.nonStriker.name.toUpperCase();
  document.getElementById('ov-nonstriker-runs').textContent = state.nonStriker.runs;
  document.getElementById('ov-nonstriker-balls').textContent = `(${state.nonStriker.balls})`;

  document.getElementById('ov-score-pill').textContent = `${state.runs}-${state.wickets}`;
  document.getElementById('ov-overs-text').textContent = `${oversStr} (${state.totalOvers})`;

  if (state.target > 0) {
    const need = Math.max(0, state.target - state.runs);
    const remBalls = Math.max(0, state.totalOvers * 6 - state.legalBalls);
    document.getElementById('ov-center-sub').textContent = `TARGET ${state.target} • NEED ${need} OFF ${remBalls} BALLS`;
  } else {
    document.getElementById('ov-center-sub').textContent = `CRR ${crr} • FOURS ${state.fours} • SIXES ${state.sixes}`;
  }

  document.getElementById('ov-bowler-name').textContent = state.bowler.name.toUpperCase();
  document.getElementById('ov-bowler-fig').textContent = `${state.bowler.wickets}-${state.bowler.runs} (${formatOvers(state.bowler.balls)})`;

  const dotsContainer = document.getElementById('ov-balls-dots');
  const slots = Array.from({ length: 6 }, (_, i) => state.thisOver[i] || '');
  dotsContainer.innerHTML = slots
    .map((val) => {
      if (!val) return `<span class="dot"></span>`;
      let cls = 'dot filled';
      if (val === '4') cls += ' four';
      if (val === '6') cls += ' six';
      if (val === 'W') cls += ' wicket';
      return `<span class="${cls}">${val}</span>`;
    })
    .join('');

  const tickerBar = document.getElementById('ov-ticker-bar');
  if (state.tickerVisible && state.tickerText) {
    tickerBar.classList.remove('hidden');
    document.getElementById('ov-ticker-text').textContent = state.tickerText;
  } else {
    tickerBar.classList.add('hidden');
  }

  const eventPill = document.getElementById('ov-event-pill');
  if (state.eventBanner) {
    eventPill.textContent = state.eventBanner;
    eventPill.classList.remove('hidden');
  } else {
    eventPill.classList.add('hidden');
  }

  if (['batting', 'bowling', 'teams', 'tourname', 'target'].includes(state.overlayMode)) {
    popupCard.classList.remove('hidden');
    if (state.overlayMode === 'tourname') {
      popupCard.innerHTML = `<div style="text-align:center"><strong style="color:#facc15;font-size:16px">${state.tourName}</strong><div>${state.matchInfo} — ${state.teamA} vs ${state.teamB}</div></div>`;
    } else if (state.overlayMode === 'target') {
      popupCard.innerHTML = `<div style="text-align:center"><strong>${state.target > 0 ? `TARGET: ${state.target} RUNS` : `1ST INNINGS • CRR: ${crr}`}</strong></div>`;
    } else if (state.overlayMode === 'batting') {
      popupCard.innerHTML = `<strong>${state.teamA.toUpperCase()} BATTING</strong><br>` +
        state.battingCard.map((b) => `${b.name}: <b>${b.runs}</b> (${b.balls})`).join(' &nbsp;|&nbsp; ');
    } else if (state.overlayMode === 'bowling') {
      popupCard.innerHTML = `<strong>${state.teamB.toUpperCase()} BOWLING</strong><br>` +
        state.bowlingCard.map((bw) => `${bw.name}: <b>${bw.wickets}-${bw.runs}</b> (${formatOvers(bw.balls)})`).join(' &nbsp;|&nbsp; ');
    } else if (state.overlayMode === 'teams') {
      popupCard.innerHTML = `<strong>${state.teamA}:</strong> ${state.squadA.join(', ')}<br><strong>${state.teamB}:</strong> ${state.squadB.join(', ')}`;
    }
  } else {
    popupCard.classList.add('hidden');
  }
}
