
/* Cricket scoring engine */

export const freshMatch = () => ({
  matchTitle: 'LIVE CRICKET',
  format: 'T20',
  oversLimit: 20,
  inningsNo: 1,
  teams: [
    { name: 'TEAM A', players: [] },
    { name: 'TEAM B', players: [] }
  ],
  battingTeam: 0,
  bowlingTeam: 1,
  score: 0,
  wickets: 0,
  legalBalls: 0,
  striker: '',
  nonStriker: '',
  currentBowler: '',
  nextBatterIndex: 2,
  batters: {},
  bowlers: {},
  fallOfWickets: [],
  history: [],
  target: null,
  inningsComplete: false,
  matchComplete: false,
  lastEvent: 'Match ready'
});

export const oversText = balls =>
  `${Math.floor((Number(balls) || 0) / 6)}.${(Number(balls) || 0) % 6}`;

export const playerStats = name => ({
  name,
  runs: 0,
  balls: 0,
  fours: 0,
  sixes: 0,
  out: false,
  dismissal: ''
});

export const bowlerStats = name => ({
  name,
  balls: 0,
  runs: 0,
  wickets: 0,
  wides: 0,
  noBalls: 0
});

const ensureBowler = s =>
  s.bowlers[s.currentBowler] ||= bowlerStats(s.currentBowler);

const ensureBatter = (s, name) =>
  s.batters[name] ||= playerStats(name);

function record(s, event) {
  s.history.push(event);

  if (s.history.length > 200) {
    s.history.shift();
  }
}

function swapStrike(s) {
  [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
}

function completeIfNeeded(s) {
  if (s.target && s.score >= s.target) {
    s.inningsComplete = true;
    s.matchComplete = true;
    s.lastEvent = `${s.teams[s.battingTeam].name} won`;
    return;
  }

  const allOut =
    s.wickets >= s.teams[s.battingTeam].players.length - 1;

  const oversFinished =
    s.oversLimit && s.legalBalls >= s.oversLimit * 6;

  if (allOut || oversFinished) {
    s.inningsComplete = true;

    if (s.inningsNo === 1) {
      s.lastEvent = 'Innings complete';
    } else {
      s.matchComplete = true;
      s.lastEvent =
        s.score === s.target - 1
          ? 'Match tied'
          : `${s.teams[s.bowlingTeam].name} won`;
    }
  }
}

export function setupMatch(state, data) {
  const s = structuredClone(state);

  s.matchTitle = data.matchTitle || 'LIVE CRICKET';
  s.format = data.format || 'T20';
  s.oversLimit =
    Number(data.oversLimit) || (s.format === 'ODI' ? 50 : 20);

  s.teams = data.teams.map(team => ({
    name: team.name.trim(),
    players: team.players.map(p => p.trim()).filter(Boolean)
  }));

  if (s.teams.some(team => team.players.length < 2)) {
    throw new Error('প্রতিটি দলে কমপক্ষে ২ জন খেলোয়াড় দিন।');
  }

  s.battingTeam = 0;
  s.bowlingTeam = 1;
  s.score = 0;
  s.wickets = 0;
  s.legalBalls = 0;

  s.batters = {};
  s.bowlers = {};
  s.fallOfWickets = [];
  s.history = [];
  s.target = null;

  s.striker = s.teams[0].players[0];
  s.nonStriker = s.teams[0].players[1];
  s.currentBowler = s.teams[1].players[0];

  s.nextBatterIndex = 2;

  s.batters[s.striker] = playerStats(s.striker);
  s.batters[s.nonStriker] = playerStats(s.nonStriker);
  s.bowlers[s.currentBowler] = bowlerStats(s.currentBowler);

  s.inningsNo = 1;
  s.inningsComplete = false;
  s.matchComplete = false;
  s.lastEvent = 'First innings started';

  return s;
}

export function applyBall(state, action) {
  if (state.inningsComplete || state.matchComplete) {
    throw new Error('এই ইনিংস শেষ।');
  }

  if (!state.striker || !state.nonStriker || !state.currentBowler) {
    throw new Error('আগে ব্যাটার ও বোলার নির্বাচন করুন।');
  }

  const s = structuredClone(state);

  // Save the previous state without its old history.
  // This prevents history from growing recursively.
  const before = structuredClone(state);
  before.history = [];

  const bat = ensureBatter(s, s.striker);
  const bowl = ensureBowler(s);

  const type = action.type || 'run';
  const runs = Math.max(0, Number(action.runs) || 0);

  let teamRuns = 0;
  let bowlerRuns = 0;
  let runningRuns = runs;
  let description = '';

  if (type === 'wide') {
    teamRuns = 1 + runs;
    bowlerRuns = teamRuns;
    bowl.wides += 1;
    runningRuns = runs;
    description = runs ? `Wide +${runs}` : 'Wide';
  }

  else if (type === 'noball') {
    teamRuns = 1 + runs;
    bowlerRuns = teamRuns;

    bat.runs += runs;
    bat.balls += 1;

    if (runs === 4) bat.fours++;
    if (runs === 6) bat.sixes++;

    bowl.noBalls += 1;
    runningRuns = runs;
    description = runs ? `No-ball +${runs}` : 'No-ball';
  }

  else if (type === 'bye' || type === 'legbye') {
    teamRuns = runs;

    // Batter faced a legal delivery.
    bat.balls += 1;
    bowl.balls += 1;
    s.legalBalls += 1;

    runningRuns = runs;
    description = `${type === 'bye' ? 'Bye' : 'Leg-bye'} ${runs}`;
  }

  else if (type === 'wicket') {
    const dismissal = action.dismissal || 'Bowled';

    const outName =
      action.outBatter === 'nonStriker'
        ? s.nonStriker
        : s.striker;

    const out = ensureBatter(s, outName);

    out.out = true;
    out.dismissal = dismissal;

    // A run out is not credited to the bowler.
    if (dismissal !== 'Run Out') {
      bowl.wickets += 1;
    }

    // Every wicket delivery in this engine is a legal ball.
    bat.balls += 1;
    bowl.balls += 1;
    s.legalBalls += 1;

    if (dismissal === 'Run Out') {
      teamRuns = Number(action.completedRuns) || 0;
    }

    runningRuns =
      dismissal === 'Run Out'
        ? teamRuns
        : 0;

    s.wickets += 1;

    s.fallOfWickets.push({
      score: s.score + teamRuns,
      wicket: s.wickets,
      over: oversText(s.legalBalls),
      batter: outName
    });

    const incoming = action.newBatter || '';

    if (outName === s.striker) {
      s.striker = incoming;
    } else {
      s.nonStriker = incoming;
    }

    if (incoming) {
      ensureBatter(s, incoming);
    }

    description = `Wicket: ${outName} (${dismissal})`;
  }

  else {
    teamRuns = runs;
    bowlerRuns = runs;

    bat.runs += runs;
    bat.balls += 1;

    bowl.balls += 1;
    s.legalBalls += 1;

    if (runs === 4) bat.fours++;
    if (runs === 6) bat.sixes++;

    runningRuns = runs;
    description = `${runs} run${runs === 1 ? '' : 's'}`;
  }

  s.score += teamRuns;
  bowl.runs += bowlerRuns;

  if (runningRuns % 2 === 1) {
    swapStrike(s);
  }

  // Change ends after every completed six legal balls.
  if (s.legalBalls > 0 && s.legalBalls % 6 === 0) {
    swapStrike(s);
  }

  s.lastEvent = description;

  record(s, {
    before,
    description,
    at: Date.now()
  });

  completeIfNeeded(s);

  return s;
}

export function undoLast(state) {
  if (!state.history.length) {
    return state;
  }

  const previousHistory = state.history.slice(0, -1);
  const lastEvent = state.history[state.history.length - 1];

  const restored = structuredClone(lastEvent.before);

  // Restore previous history separately.
  restored.history = previousHistory;

  return restored;
}

export function startNextInnings(state, firstBowler) {
  if (!state.inningsComplete || state.inningsNo !== 1) {
    throw new Error('প্রথম ইনিংস শেষ হওয়ার পর এটি ব্যবহার করুন।');
  }

  const s = structuredClone(state);

  const oldBat = s.battingTeam;

  s.battingTeam = s.bowlingTeam;
  s.bowlingTeam = oldBat;

  s.inningsNo = 2;
  s.target = s.score + 1;

  s.score = 0;
  s.wickets = 0;
  s.legalBalls = 0;

  s.batters = {};
  s.bowlers = {};
  s.fallOfWickets = [];
  s.history = [];

  const players = s.teams[s.battingTeam].players;

  s.striker = players[0];
  s.nonStriker = players[1];
  s.nextBatterIndex = 2;

  s.currentBowler =
    firstBowler || s.teams[s.bowlingTeam].players[0];

  s.batters[s.striker] = playerStats(s.striker);
  s.batters[s.nonStriker] = playerStats(s.nonStriker);
  s.bowlers[s.currentBowler] = bowlerStats(s.currentBowler);

  s.inningsComplete = false;
  s.matchComplete = false;
  s.lastEvent = `Target: ${s.target}`;

  return s;
}

export function replaceBatter(state, slot, name) {
  const s = structuredClone(state);

  if (!name) {
    throw new Error('ব্যাটারের নাম নির্বাচন করুন।');
  }

  if (slot !== 'striker' && slot !== 'nonStriker') {
    throw new Error('Invalid batter position.');
  }

  s[slot] = name;
  ensureBatter(s, name);

  return s;
}

export function changeBowler(state, name) {
  const s = structuredClone(state);

  if (!name) {
    throw new Error('বোলারের নাম নির্বাচন করুন।');
  }

  s.currentBowler = name;
  ensureBowler(s);

  return s;
}
