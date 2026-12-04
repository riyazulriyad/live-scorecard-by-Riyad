const STORAGE_KEY = 'scorecast_platform_v2';
const channel = new BroadcastChannel('scorecast_platform_sync');

function createBlankMatch(tourName = 'Custom Tournament', matchLabel = 'MATCH 1', overs = 20) {
  return {
    id: 'm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    tourName,
    matchInfo: matchLabel,
    teamA: 'Team A',
    teamB: 'Team B',
    totalOvers: overs,
    target: 0,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    fours: 0,
    sixes: 0,
    extras: { wd: 0, nb: 0, b: 0, lb: 0 },
    striker: { name: 'Batter 1', runs: 0, balls: 0, fours: 0, sixes: 0, out: false },
    nonStriker: { name: 'Batter 2', runs: 0, balls: 0, fours: 0, sixes: 0, out: false },
    bowler: { name: 'Bowler 1', balls: 0, maidens: 0, runs: 0, wickets: 0 },
    battingCard: [
      { name: 'Batter 1', runs: 0, balls: 0, fours: 0, sixes: 0, out: false },
      { name: 'Batter 2', runs: 0, balls: 0, fours: 0, sixes: 0, out: false }
    ],
    bowlingCard: [
      { name: 'Bowler 1', balls: 0, maidens: 0, runs: 0, wickets: 0 }
    ],
    squadA: ['Batter 1', 'Batter 2'],
    squadB: ['Bowler 1'],
    thisOver: [],
    history: []
  };
}

function buildInitialPlatform() {
  const tourId = 't_default';
  const match = createBlankMatch('My Tournament', 'MATCH 1', 20);
  return {
    activeTournamentId: tourId,
    activeMatchId: match.id,
    tournaments: [
      { id: tourId, name: 'My Tournament', defaultOvers: 20, venue: '' }
    ],
    matches: [match],
    overlayMode: 'scorebar',
    overlayScale: 100,
    tickerText: '',
    tickerVisible: false,
    eventBanner: ''
  };
}

let appData = loadPlatform();
let eventTimer = null;

function loadPlatform() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialPlatform();
    const parsed = JSON.parse(raw);
    if (!parsed.tournaments || !parsed.matches || !parsed.matches.length) {
      return buildInitialPlatform();
    }
    return parsed;
  } catch {
    return buildInitialPlatform();
  }
}

function getActiveMatch() {
  const found = appData.matches.find((m) => m.id === appData.activeMatchId);
  return found || appData.matches[0];
}

function saveAndSync() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  try {
    channel.postMessage(appData);
  } catch {}
  renderAll();
}

channel.onmessage = (e) => {
  if (e.data && e.data.matches) {
    appData = e.data;
    renderAll();
  }
};

window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_KEY && e.newValue) {
    appData = JSON.parse(e.newValue);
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

// ================= TOURNAMENT & MATCH CREATION =================
function openTournamentModal() {
  document.getElementById('new-tour-name').value = '';
  document.getElementById('new-tour-overs').value = 20;
  document.getElementById('new-tour-venue').value = '';
  document.getElementById('tournament-modal').classList.remove('hidden');
}

function closeTournamentModal() {
  document.getElementById('tournament-modal').classList.add('hidden');
}

function createTournament() {
  const name = document.getElementById('new-tour-name').value.trim();
  if (!name) return alert('Please enter a tournament name.');
  const overs = Number(document.getElementById('new-tour-overs').value) || 20;
  const venue = document.getElementById('new-tour-venue').value.trim();

  const tourId = 't_' + Date.now();
  appData.tournaments.push({ id: tourId, name, defaultOvers: overs, venue });
  appData.activeTournamentId = tourId;

  const firstMatch = createBlankMatch(name, 'MATCH 1', overs);
  appData.matches.push(firstMatch);
  appData.activeMatchId = firstMatch.id;

  closeTournamentModal();
  saveAndSync();
  openMatchModal();
}

function openMatchModal() {
  const tour = appData.tournaments.find((t) => t.id === appData.activeTournamentId) || appData.tournaments[0];
  const count = appData.matches.filter((m) => m.tourName === tour.name).length + 1;
  document.getElementById('new-match-label').value = `MATCH ${count}`;
  document.getElementById('new-match-overs').value = tour.defaultOvers || 20;
  document.getElementById('new-match-team-a').value = '';
  document.getElementById('new-match-team-b').value = '';
  document.getElementById('new-match-striker').value = '';
  document.getElementById('new-match-nonstriker').value = '';
  document.getElementById('new-match-bowler').value = '';
  document.getElementById('new-match-target').value = 0;
  document.getElementById('match-modal').classList.remove('hidden');
}

function closeMatchModal() {
  document.getElementById('match-modal').classList.add('hidden');
}

function createMatch() {
  const tour = appData.tournaments.find((t) => t.id === appData.activeTournamentId) || appData.tournaments[0];
  const label = document.getElementById('new-match-label').value.trim() || 'MATCH 1';
  const overs = Number(document.getElementById('new-match-overs').value) || 20;
  const teamA = document.getElementById('new-match-team-a').value.trim() || 'Team A';
  const teamB = document.getElementById('new-match-team-b').value.trim() || 'Team B';
  const strikerName = document.getElementById('new-match-striker').value.trim() || 'Batter 1';
  const nonStrikerName = document.getElementById('new-match-nonstriker').value.trim() || 'Batter 2';
  const bowlerName = document.getElementById('new-match-bowler').value.trim() || 'Bowler 1';
  const target = Number(document.getElementById('new-match-target').value) || 0;

  const match = createBlankMatch(tour.name, label, overs);
  match.teamA = teamA;
  match.teamB = teamB;
  match.target = target;
  match.striker = { name: strikerName, runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
  match.nonStriker = { name: nonStrikerName, runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
  match.bowler = { name: bowlerName, balls: 0, maidens: 0, runs: 0, wickets: 0 };
  match.battingCard = [{ ...match.striker }, { ...match.nonStriker }];
  match.bowlingCard = [{ ...match.bowler }];
  match.squadA = [strikerName, nonStrikerName];
  match.squadB = [bowlerName];

  appData.matches.push(match);
  appData.activeMatchId = match.id;

  closeMatchModal();
  saveAndSync();
}

function switchTournament(tourId) {
  appData.activeTournamentId = tourId;
  const tour = appData.tournaments.find((t) => t.id === tourId);
  if (tour) {
    const matchInTour = appData.matches.find((m) => m.tourName === tour.name);
    if (matchInTour) {
      appData.activeMatchId = matchInTour.id;
    } else {
      const fresh = createBlankMatch(tour.name, 'MATCH 1', tour.defaultOvers || 20);
      appData.matches.push(fresh);
      appData.activeMatchId = fresh.id;
    }
  }
  saveAndSync();
}

function switchMatch(matchId) {
  appData.activeMatchId = matchId;
  const m = getActiveMatch();
  const tour = appData.tournaments.find((t) => t.name === m.tourName);
  if (tour) appData.activeTournamentId = tour.id;
  saveAndSync();
}

// ================= FORMATTING & CARD SYNC =================
function formatOvers(balls) {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

function calcStrikeRate(r, b) {
  return b === 0 ? '0.0' : ((r / b) * 100).toFixed(1);
}

function calcEcon(r, b) {
  return b === 0 ? '0.00' : (r / (b / 6)).toFixed(2);
}

function syncCards(m) {
  [m.striker, m.nonStriker].forEach((b) => {
    const idx = m.battingCard.findIndex((x) => x.name === b.name);
    if (idx >= 0) m.battingCard[idx] = { ...b };
    else m.battingCard.push({ ...b });
  });

  const bIdx = m.bowlingCard.findIndex((x) => x.name === m.bowler.name);
  if (bIdx >= 0) m.bowlingCard[bIdx] = { ...m.bowler };
  else m.bowlingCard.push({ ...m.bowler });
}

function pushHistory(m) {
  const copy = JSON.parse(JSON.stringify(m));
  copy.history = [];
  m.history.push(JSON.stringify(copy));
  if (m.history.length > 50) m.history.shift();
}

// ================= SCORING & EXACT 6-BALL OVER LOGIC =================
function scoreBall(runValue) {
  const m = getActiveMatch();

  // Enforce changing bowler once a 6-ball over is completed before starting the next ball
  if (m.legalBalls > 0 && m.legalBalls % 6 === 0 && m.bowler.balls > 0 && m.bowler.balls % 6 === 0 && m.needsNextBowler) {
    promptNewBowler();
    return;
  }

  pushHistory(m);

  // Start fresh over display when first delivery of a new over is bowled
  if (m.legalBalls > 0 && m.legalBalls % 6 === 0 && m.thisOver.length >= 6) {
    m.thisOver = [];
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
    m.extras.wd += 1 + runValue;
    legalDelivery = false;
    label = runValue > 0 ? `${runValue}wd` : 'wd';
  } else if (isNoBall) {
    totalBallRuns += 1;
    m.extras.nb += 1;
    legalDelivery = false;
    if (!isBye && !isLegBye) {
      m.striker.runs += runValue;
      if (runValue === 4) { m.striker.fours++; m.fours++; }
      if (runValue === 6) { m.striker.sixes++; m.sixes++; }
    } else {
      if (isBye) m.extras.b += runValue;
      if (isLegBye) m.extras.lb += runValue;
    }
    label = runValue > 0 ? `${runValue}nb` : 'nb';
  } else {
    m.striker.balls += 1;
    if (isBye) {
      m.extras.b += runValue;
      label = `${runValue}b`;
    } else if (isLegBye) {
      m.extras.lb += runValue;
      label = `${runValue}lb`;
    } else {
      m.striker.runs += runValue;
      if (runValue === 4) { m.striker.fours++; m.fours++; }
      if (runValue === 6) { m.striker.sixes++; m.sixes++; }
    }
  }

  m.runs += totalBallRuns;

  if (!isBye && !isLegBye) {
    m.bowler.runs += totalBallRuns;
  }

  if (legalDelivery) {
    m.legalBalls += 1;
    m.bowler.balls += 1;
  }

  if (isWicket) {
    m.wickets += 1;
    m.striker.out = true;
    if (!isWide) m.bowler.wickets += 1;
    label = 'W';
  }

  m.thisOver.push(label);

  if (runValue % 2 === 1) {
    [m.striker, m.nonStriker] = [m.nonStriker, m.striker];
  }

  const overCompleted = legalDelivery && m.legalBalls % 6 === 0;
  if (overCompleted) {
    [m.striker, m.nonStriker] = [m.nonStriker, m.striker];
    m.needsNextBowler = true;
  }

  ['chk-wide', 'chk-noball', 'chk-bye', 'chk-legbye', 'chk-wicket'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.checked = false;
  });

  syncCards(m);
  saveAndSync();

  if (isWicket) {
    triggerEventBanner('WICKET!');
    promptNewBatter('striker');
  } else if (runValue === 4 && !isBye && !isLegBye) {
    triggerEventBanner('FOUR!');
  } else if (runValue === 6 && !isBye && !isLegBye) {
    triggerEventBanner('SIX!');
  }

  if (overCompleted) {
    setTimeout(() => promptNewBowler(), 120);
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
  const m = getActiveMatch();
  if (!m.history.length) return alert('Nothing to undo!');
  const prev = JSON.parse(m.history.pop());
  prev.history = m.history;
  const idx = appData.matches.findIndex((x) => x.id === m.id);
  appData.matches[idx] = prev;
  saveAndSync();
}

function swapBatters() {
  const m = getActiveMatch();
  [m.striker, m.nonStriker] = [m.nonStriker, m.striker];
  syncCards(m);
  saveAndSync();
}

function promptNewBatter(slot) {
  const m = getActiveMatch();
  const name = prompt(`Enter new ${slot === 'striker' ? 'Striker' : 'Non-Striker'} name:`);
  if (!name || !name.trim()) return;
  const clean = name.trim();
  const existing = m.battingCard.find((b) => b.name.toLowerCase() === clean.toLowerCase());
  const batterObj = existing
    ? { ...existing, out: false }
    : { name: clean, runs: 0, balls: 0, fours: 0, sixes: 0, out: false };

  if (slot === 'striker') m.striker = batterObj;
  else m.nonStriker = batterObj;

  if (!m.squadA.includes(clean)) m.squadA.push(clean);
  syncCards(m);
  saveAndSync();
}

function promptNewBowler() {
  const m = getActiveMatch();
  const suggestions = m.squadB.filter((p) => p !== m.bowler.name);
  const hint = suggestions.length ? `\nAvailable bowlers: ${suggestions.join(', ')}` : '';
  const name = prompt(`Over complete! Enter next Bowler name:${hint}`);
  if (!name || !name.trim()) return;
  const clean = name.trim();
  const existing = m.bowlingCard.find((b) => b.name.toLowerCase() === clean.toLowerCase());
  m.bowler = existing ? { ...existing } : { name: clean, balls: 0, maidens: 0, runs: 0, wickets: 0 };
  m.needsNextBowler = false;
  if (!m.squadB.includes(clean)) m.squadB.push(clean);
  syncCards(m);
  saveAndSync();
}

function endInnings() {
  const m = getActiveMatch();
  if (!confirm('Start 2nd Innings? Current runs + 1 will be set as Target.')) return;
  m.target = m.runs + 1;
  [m.teamA, m.teamB] = [m.teamB, m.teamA];
  [m.squadA, m.squadB] = [m.squadB, m.squadA];
  m.runs = 0;
  m.wickets = 0;
  m.legalBalls = 0;
  m.fours = 0;
  m.sixes = 0;
  m.extras = { wd: 0, nb: 0, b: 0, lb: 0 };
  m.thisOver = [];
  m.needsNextBowler = false;
  m.striker = { name: m.squadA[0] || 'Batter 1', runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
  m.nonStriker = { name: m.squadA[1] || 'Batter 2', runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
  m.bowler = { name: m.squadB[0] || 'Bowler 1', balls: 0, maidens: 0, runs: 0, wickets: 0 };
  m.battingCard = [{ ...m.striker }, { ...m.nonStriker }];
  m.bowlingCard = [{ ...m.bowler }];
  saveAndSync();
}

// ================= PLAYER MANAGEMENT =================
function addSinglePlayer() {
  const m = getActiveMatch();
  const team = document.getElementById('select-player-team').value;
  const input = document.getElementById('input-player-name');
  const name = input.value.trim();
  if (!name) return;

  if (team === 'A') {
    if (!m.squadA.includes(name)) m.squadA.push(name);
  } else {
    if (!m.squadB.includes(name)) m.squadB.push(name);
  }
  input.value = '';
  saveAndSync();
}

function removePlayerFromSquad(team, name) {
  const m = getActiveMatch();
  if (team === 'A') m.squadA = m.squadA.filter((p) => p !== name);
  else m.squadB = m.squadB.filter((p) => p !== name);
  saveAndSync();
}

function assignFromSquad(team, name, role) {
  const m = getActiveMatch();
  if (team === 'A') {
    const existing = m.battingCard.find((b) => b.name === name);
    const obj = existing ? { ...existing, out: false } : { name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
    if (role === 'striker') m.striker = obj;
    else m.nonStriker = obj;
  } else {
    const existing = m.bowlingCard.find((b) => b.name === name);
    m.bowler = existing ? { ...existing } : { name, balls: 0, maidens: 0, runs: 0, wickets: 0 };
    m.needsNextBowler = false;
  }
  syncCards(m);
  saveAndSync();
}

// ================= OVERLAY & DISPLAY CONTROLS =================
function setOverlayMode(mode, btn) {
  appData.overlayMode = mode;
  document.querySelectorAll('.disp-btn').forEach((b) => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  saveAndSync();
}

function triggerEventBanner(text) {
  if (eventTimer) clearTimeout(eventTimer);
  appData.eventBanner = text;
  saveAndSync();
  eventTimer = setTimeout(() => {
    appData.eventBanner = '';
    saveAndSync();
  }, 3000);
}

function showTicker() {
  const val = document.getElementById('input-ticker').value.trim();
  if (!val) return;
  appData.tickerText = val;
  appData.tickerVisible = true;
  saveAndSync();
}

function hideTicker() {
  appData.tickerVisible = false;
  saveAndSync();
}

function updateOverlayScale(val) {
  appData.overlayScale = Number(val);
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

// ================= RENDER ENGINE =================
function renderAll() {
  const m = getActiveMatch();
  const oversStr = formatOvers(m.legalBalls);
  const crr = calcEcon(m.runs, m.legalBalls);

  if (!isOverlayPage) {
    document.getElementById('ui-active-tour-tag').textContent = `${m.tourName} • ${m.matchInfo}`;
    document.getElementById('ui-tour-name').textContent = m.tourName;
    document.getElementById('ui-match-info').textContent = `${m.matchInfo} • ${m.totalOvers} OVERS`;
    document.getElementById('ui-teams-title').textContent = `${m.teamA} vs ${m.teamB}`;

    // Dropdowns for Tournaments & Matches
    const tourSelect = document.getElementById('select-active-tournament');
    tourSelect.innerHTML = appData.tournaments
      .map((t) => `<option value="${t.id}" ${t.id === appData.activeTournamentId ? 'selected' : ''}>${t.name}</option>`)
      .join('');

    const matchSelect = document.getElementById('select-active-match');
    matchSelect.innerHTML = appData.matches
      .map((item) => `<option value="${item.id}" ${item.id === m.id ? 'selected' : ''}>${item.tourName} — ${item.matchInfo} (${item.teamA} vs ${item.teamB})</option>`)
      .join('');

    const strikerRow = document.getElementById('ui-striker-row');
    const nonStrikerRow = document.getElementById('ui-nonstriker-row');
    strikerRow.classList.add('active');
    nonStrikerRow.classList.remove('active');
    strikerRow.querySelector('.arrow').textContent = '▸';
    nonStrikerRow.querySelector('.arrow').textContent = '';

    document.getElementById('ui-striker-name').textContent = m.striker.name.toUpperCase();
    document.getElementById('ui-striker-score').textContent = `${m.striker.runs} (${m.striker.balls})`;
    document.getElementById('ui-nonstriker-name').textContent = m.nonStriker.name.toUpperCase();
    document.getElementById('ui-nonstriker-score').textContent = `${m.nonStriker.runs} (${m.nonStriker.balls})`;

    document.getElementById('ui-main-score').textContent = `${m.runs} - ${m.wickets}`;
    document.getElementById('ui-main-overs').textContent = `${oversStr} / ${m.totalOvers} ov`;

    document.getElementById('ui-bowler-name').textContent = m.bowler.name.toUpperCase();
    document.getElementById('ui-bowler-fig').textContent = `${m.bowler.wickets}-${m.bowler.runs} (${formatOvers(m.bowler.balls)})`;

    const overTrack = document.getElementById('ui-this-over');
    if (!m.thisOver.length) {
      overTrack.innerHTML = '<span class="empty-note">No deliveries yet</span>';
    } else {
      overTrack.innerHTML = m.thisOver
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
      `INNINGS — ${m.teamA.toUpperCase()} ${m.runs}/${m.wickets} (${oversStr})`;

    document.getElementById('ui-batting-tbody').innerHTML = m.battingCard
      .map((b) => {
        const isCurrent = b.name === m.striker.name || b.name === m.nonStriker.name;
        const star = b.name === m.striker.name ? ' *' : '';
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

    const totalEx = m.extras.wd + m.extras.nb + m.extras.b + m.extras.lb;
    document.getElementById('ui-extras-line').textContent =
      `Extras: ${totalEx} (wd ${m.extras.wd}, nb ${m.extras.nb}, b ${m.extras.b}, lb ${m.extras.lb})`;

    document.getElementById('ui-bowling-tbody').innerHTML = m.bowlingCard
      .map((bw) => `<tr>
        <td><strong>${bw.name}</strong></td>
        <td>${formatOvers(bw.balls)}</td>
        <td>${bw.maidens}</td>
        <td>${bw.runs}</td>
        <td><strong>${bw.wickets}</strong></td>
        <td>${calcEcon(bw.runs, bw.balls)}</td>
      </tr>`)
      .join('');

    document.getElementById('ui-squad-a-title').textContent = `${m.teamA} (${m.squadA.length})`;
    document.getElementById('ui-squad-b-title').textContent = `${m.teamB} (${m.squadB.length})`;

    document.getElementById('ui-squad-a-list').innerHTML = m.squadA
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

    document.getElementById('ui-squad-b-list').innerHTML = m.squadB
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
    if (scaleSlider) scaleSlider.value = appData.overlayScale || 100;
    if (scaleVal) scaleVal.textContent = `${appData.overlayScale || 100}%`;
  }

  // ================= OVERLAY RENDERING =================
  document.documentElement.style.setProperty('--ov-scale', (appData.overlayScale || 100) / 100);

  const bottomBar = document.getElementById('ov-bottom-bar');
  const popupCard = document.getElementById('ov-popup-card');

  if (appData.overlayMode === 'blank') {
    bottomBar.classList.add('hidden');
  } else {
    bottomBar.classList.remove('hidden');
  }

  document.getElementById('ov-team-a-badge').textContent = m.teamA.toUpperCase();
  document.getElementById('ov-team-b-badge').textContent = m.teamB.toUpperCase();
  const codeA = m.teamA.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'TMA';
  const codeB = m.teamB.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'TMB';
  document.getElementById('ov-vs-tag').textContent = `${codeA} v ${codeB}`;

  document.getElementById('ov-striker-name').textContent = m.striker.name.toUpperCase();
  document.getElementById('ov-striker-runs').textContent = m.striker.runs;
  document.getElementById('ov-striker-balls').textContent = `(${m.striker.balls})`;

  document.getElementById('ov-nonstriker-name').textContent = m.nonStriker.name.toUpperCase();
  document.getElementById('ov-nonstriker-runs').textContent = m.nonStriker.runs;
  document.getElementById('ov-nonstriker-balls').textContent = `(${m.nonStriker.balls})`;

  document.getElementById('ov-score-pill').textContent = `${m.runs}-${m.wickets}`;
  document.getElementById('ov-overs-text').textContent = `${oversStr} (${m.totalOvers})`;

  if (m.target > 0) {
    const need = Math.max(0, m.target - m.runs);
    const remBalls = Math.max(0, m.totalOvers * 6 - m.legalBalls);
    document.getElementById('ov-center-sub').textContent = `TARGET ${m.target} • NEED ${need} OFF ${remBalls} BALLS`;
  } else {
    document.getElementById('ov-center-sub').textContent = `CRR ${crr} • FOURS ${m.fours} • SIXES ${m.sixes}`;
  }

  document.getElementById('ov-bowler-name').textContent = m.bowler.name.toUpperCase();
  document.getElementById('ov-bowler-fig').textContent = `${m.bowler.wickets}-${m.bowler.runs} (${formatOvers(m.bowler.balls)})`;

  const dotsContainer = document.getElementById('ov-balls-dots');
  const slots = Array.from({ length: 6 }, (_, i) => m.thisOver[i] || '');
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
  if (appData.tickerVisible && appData.tickerText) {
    tickerBar.classList.remove('hidden');
    document.getElementById('ov-ticker-text').textContent = appData.tickerText;
  } else {
    tickerBar.classList.add('hidden');
  }

  const eventPill = document.getElementById('ov-event-pill');
  if (appData.eventBanner) {
    eventPill.textContent = appData.eventBanner;
    eventPill.classList.remove('hidden');
  } else {
    eventPill.classList.add('hidden');
  }

  if (['batting', 'bowling', 'teams', 'tourname', 'target', 'partnership'].includes(appData.overlayMode)) {
    popupCard.classList.remove('hidden');
    if (appData.overlayMode === 'tourname') {
      popupCard.innerHTML = `<div style="text-align:center"><strong style="color:#facc15;font-size:16px">${m.tourName}</strong><div>${m.matchInfo} — ${m.teamA} vs ${m.teamB}</div></div>`;
    } else if (appData.overlayMode === 'target' || appData.overlayMode === 'partnership') {
      popupCard.innerHTML = `<div style="text-align:center"><strong>${m.target > 0 ? `TARGET: ${m.target} • SCORE: ${m.runs}/${m.wickets} (${oversStr})` : `SCORE: ${m.runs}/${m.wickets} (${oversStr}) • CRR: ${crr}`}</strong></div>`;
    } else if (appData.overlayMode === 'batting') {
      popupCard.innerHTML = `<strong>${m.teamA.toUpperCase()} BATTING</strong><br>` +
        m.battingCard.map((b) => `${b.name}: <b>${b.runs}</b> (${b.balls})`).join(' &nbsp;|&nbsp; ');
    } else if (appData.overlayMode === 'bowling') {
      popupCard.innerHTML = `<strong>${m.teamB.toUpperCase()} BOWLING</strong><br>` +
        m.bowlingCard.map((bw) => `${bw.name}: <b>${bw.wickets}-${bw.runs}</b> (${formatOvers(bw.balls)})`).join(' &nbsp;|&nbsp; ');
    } else if (appData.overlayMode === 'teams') {
      popupCard.innerHTML = `<strong>${m.teamA}:</strong> ${m.squadA.join(', ')}<br><strong>${m.teamB}:</strong> ${m.squadB.join(', ')}`;
    }
  } else {
    popupCard.classList.add('hidden');
  }
}
