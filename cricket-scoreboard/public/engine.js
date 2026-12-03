/* Cricket scoring engine: legal balls, extras, batter/bowler figures and innings state. */
export const freshMatch = () => ({
  matchTitle: 'LIVE CRICKET', format: 'T20', oversLimit: 20, inningsNo: 1,
  teams: [{ name: 'TEAM A', players: [] }, { name: 'TEAM B', players: [] }],
  battingTeam: 0, bowlingTeam: 1, score: 0, wickets: 0, legalBalls: 0,
  striker: '', nonStriker: '', currentBowler: '', nextBatterIndex: 2,
  batters: {}, bowlers: {}, fallOfWickets: [], history: [], target: null,
  inningsComplete: false, matchComplete: false, lastEvent: 'Match ready',
});
export const oversText = balls => `${Math.floor(balls / 6)}.${balls % 6}`;
export const playerStats = name => ({ name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, dismissal: '' });
export const bowlerStats = name => ({ name, balls: 0, runs: 0, wickets: 0, wides: 0, noBalls: 0 });
export function setupMatch(state, data) {
  const s = structuredClone(state);
  s.matchTitle = data.matchTitle || 'LIVE CRICKET'; s.format = data.format || 'T20';
  s.oversLimit = Number(data.oversLimit) || (s.format === 'ODI' ? 50 : 20);
  s.teams = data.teams.map(t => ({ name: t.name.trim(), players: t.players.map(p => p.trim()).filter(Boolean) }));
  if (s.teams.some(t => t.players.length < 2)) throw new Error('প্রতিটি দলে কমপক্ষে ২ জন খেলোয়াড় দিন।');
  s.battingTeam = 0; s.bowlingTeam = 1; s.score = 0; s.wickets = 0; s.legalBalls = 0;
  s.batters = {}; s.bowlers = {}; s.fallOfWickets = []; s.history = []; s.target = null;
  s.striker = s.teams[0].players[0]; s.nonStriker = s.teams[0].players[1];
  s.currentBowler = s.teams[1].players[0]; s.nextBatterIndex = 2;
  s.batters[s.striker] = playerStats(s.striker); s.batters[s.nonStriker] = playerStats(s.nonStriker);
  s.bowlers[s.currentBowler] = bowlerStats(s.currentBowler);
  s.inningsNo = 1; s.inningsComplete = false; s.matchComplete = false; s.lastEvent = 'First innings started';
  return s;
}
const ensureBowler = (s) => s.bowlers[s.currentBowler] ||= bowlerStats(s.currentBowler);
const ensureBatter = (s, name) => s.batters[name] ||= playerStats(name);
function completeIfNeeded(s) {
  if (s.target && s.score >= s.target) { s.inningsComplete = true; s.matchComplete = true; s.lastEvent = `${s.teams[s.battingTeam].name} won`; }
  else if (s.wickets >= s.teams[s.battingTeam].players.length - 1 || (s.oversLimit && s.legalBalls >= s.oversLimit * 6)) {
    s.inningsComplete = true;
    if (s.inningsNo === 1) s.lastEvent = 'Innings complete';
    else { s.matchComplete = true; s.lastEvent = s.score === s.target - 1 ? 'Match tied' : `${s.teams[s.bowlingTeam].name} won`; }
  }
}
function swapStrike(s) { [s.striker, s.nonStriker] = [s.nonStriker, s.striker]; }
function record(s, event) { s.history.push(event); if (s.history.length > 200) s.history.shift(); }
export function applyBall(state, action) {
  if (state.inningsComplete || state.matchComplete) throw new Error('এই ইনিংস শেষ।');
  if (!state.striker || !state.nonStriker || !state.currentBowler) throw new Error('আগে ব্যাটার ও বোলার নির্বাচন করুন।');
  const s = structuredClone(state); const before = structuredClone(state);
  const bat = ensureBatter(s, s.striker), bowl = ensureBowler(s);
  const type = action.type || 'run'; const runs = Math.max(0, Number(action.runs) || 0);
  let teamRuns = 0, legal = true, batterRuns = 0, bowlerRuns = 0, description = '';
  if (type === 'wide') { legal = false; teamRuns = 1 + runs; bowlerRuns = teamRuns; bowl.wides += 1; description = `Wide +${runs}`; }
  else if (type === 'noball') { legal = false; teamRuns = 1 + runs; bowlerRuns = teamRuns; batterRuns = runs; bat.runs += runs; bat.balls += 1; if (runs === 4) bat.fours++; if (runs === 6) bat.sixes++; bowl.noBalls++; description = `No-ball +${runs}`; }
  else if (type === 'bye' || type === 'legbye') { teamRuns = runs; legal = true; bat.balls++; description = `${type === 'bye' ? 'Bye' : 'Leg-bye'} ${runs}`; }
  else if (type === 'wicket') {
    legal = action.dismissal !== 'Run Out' || action.completedRuns === undefined ? true : true;
    const outName = action.outBatter === 'nonStriker' ? s.nonStriker : s.striker;
    const out = ensureBatter(s, outName); out.out = true; out.dismissal = action.dismissal || 'Bowled';
    if (action.dismissal !== 'Run Out') bowl.wickets++;
    if (action.dismissal === 'Run Out') { teamRuns = Number(action.completedRuns) || 0; bowlerRuns += 0; }
    else { bat.balls++; bowl.balls++; s.legalBalls++; }
    s.wickets++; s.fallOfWickets.push({ score: s.score + teamRuns, wicket: s.wickets, over: oversText(s.legalBalls), batter: outName });
    const incoming = action.newBatter || '';
    if (outName === s.striker) s.striker = incoming; else s.nonStriker = incoming;
    if (incoming) ensureBatter(s, incoming);
    description = `Wicket: ${outName} (${out.dismissal})`;
  } else {
    teamRuns = runs; batterRuns = runs; bowlerRuns = runs; bat.runs += runs; bat.balls++; bowl.balls++; s.legalBalls++;
    if (runs === 4) bat.fours++; if (runs === 6) bat.sixes++;
    description = `${runs} run${runs === 1 ? '' : 's'}`;
  }
  if (type !== 'wicket') {
    if (type === 'wide') { /* wides do not count as a batter ball */ }
    else if (type === 'noball') { /* no-ball counts in batter balls-faced */ }
    else if (type === 'bye' || type === 'legbye') { bowl.balls++; s.legalBalls++; }
    s.score += teamRuns; bowl.runs += bowlerRuns;
  } else s.score += teamRuns;
  // Strike changes for completed odd runs; over-end change is applied separately.
  const runningRuns = type === 'wide' ? runs : type === 'noball' ? runs : (type === 'bye' || type === 'legbye') ? runs : type === 'wicket' ? (Number(action.completedRuns) || 0) : runs;
  if (runningRuns % 2 === 1) swapStrike(s);
  if (legal && s.legalBalls > 0 && s.legalBalls % 6 === 0) swapStrike(s);
  s.lastEvent = description; record(s, { before, description, at: Date.now() }); completeIfNeeded(s);
  return s;
}
export function undoLast(state) {
  if (!state.history.length) return state;
  return structuredClone(state.history[state.history.length - 1].before);
}
export function startNextInnings(state, firstBowler) {
  if (!state.inningsComplete || state.inningsNo !== 1) throw new Error('প্রথম ইনিংস শেষ হওয়ার পর এটি ব্যবহার করুন।');
  const s = structuredClone(state); const oldBat = s.battingTeam;
  s.battingTeam = s.bowlingTeam; s.bowlingTeam = oldBat; s.inningsNo = 2; s.target = s.score + 1;
  s.score = 0; s.wickets = 0; s.legalBalls = 0; s.batters = {}; s.bowlers = {}; s.fallOfWickets = []; s.history = [];
  const players = s.teams[s.battingTeam].players; s.striker = players[0]; s.nonStriker = players[1]; s.nextBatterIndex = 2;
  s.currentBowler = firstBowler || s.teams[s.bowlingTeam].players[0];
  s.batters[s.striker] = playerStats(s.striker); s.batters[s.nonStriker] = playerStats(s.nonStriker); s.bowlers[s.currentBowler] = bowlerStats(s.currentBowler);
  s.inningsComplete = false; s.matchComplete = false; s.lastEvent = `Target: ${s.target}`; return s;
}
export function replaceBatter(state, slot, name) {
  const s = structuredClone(state); if (!name) throw new Error('ব্যাটারের নাম নির্বাচন করুন।');
  s[slot] = name; ensureBatter(s, name); return s;
}
export function changeBowler(state, name) { const s = structuredClone(state); if (!name) throw new Error('বোলারের নাম নির্বাচন করুন।'); s.currentBowler = name; ensureBowler(s, name); return s; }
