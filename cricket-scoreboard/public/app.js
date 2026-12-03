
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>ScoreCast Cricket Overlay</title>

<style>
* {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
}

html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: transparent;
    font-family: Arial, sans-serif;
}

.scoreboard {
    position: absolute;
    left: 50%;
    bottom: 35px;
    transform: translateX(-50%);

    width: 850px;
    height: 62px;

    display: flex;
    align-items: center;
    gap: 8px;

    padding: 5px 9px;

    color: #fff;
    background: rgba(12, 20, 34, 0.96);

    border-radius: 5px;
    border-left: 3px solid #e2b62e;
}

.team {
    width: 43px;
    flex-shrink: 0;
    text-align: center;
    font-size: 15px;
    font-weight: 800;
    overflow: hidden;
}

.score {
    width: 105px;
    flex-shrink: 0;
    text-align: center;
    border-right: 1px solid #536174;
}

.runs {
    font-size: 26px;
    line-height: 27px;
    font-weight: 800;
}

.overs {
    font-size: 10px;
    color: #c5d0df;
    margin-top: 2px;
}

.batters {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 7px;
    padding: 0 7px;
}

.player {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 5px;
    font-size: 11px;
    white-space: nowrap;
}

.player-name {
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
}

.player-score {
    flex-shrink: 0;
    font-weight: 700;
}

.bowler {
    width: 140px;
    flex-shrink: 0;
    border-left: 1px solid #536174;
    padding-left: 9px;
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.bowler-name {
    font-size: 11px;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.bowler-stats {
    font-size: 9px;
    color: #c5d0df;
    white-space: nowrap;
}

.history {
    display: flex;
    gap: 3px;
    min-height: 15px;
}

.ball {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    border-radius: 50%;
    background: #34445b;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 9px;
    font-weight: 700;
}

.ball.wicket {
    background: #d52d35;
}

.ball.boundary {
    background: #168b66;
}

.right-team {
    border-left: 1px solid #536174;
    padding-left: 8px;
}

</style>
</head>

<body>

<div class="scoreboard">

    <div class="team" id="team-left">TEAM A</div>

    <div class="score">
        <div class="runs" id="score">0/0</div>
        <div class="overs" id="overs">0.0 OV</div>
    </div>

    <div class="batters">

        <div class="player">
            <span class="player-name" id="batter1">Batter 1*</span>
            <span class="player-score" id="batter1-score">0 (0)</span>
        </div>

        <div class="player">
            <span class="player-name" id="batter2">Batter 2</span>
            <span class="player-score" id="batter2-score">0 (0)</span>
        </div>

    </div>

    <div class="bowler">

        <div class="bowler-name" id="bowler">Bowler</div>

        <div class="bowler-stats" id="bowler-stats">0.0 - 0 - 0</div>

        <div class="history" id="history"></div>

    </div>

    <div class="team right-team" id="team-right">TEAM B</div>

</div>

<script>
const API = "/api/state";

const $ = id => document.getElementById(id);

function oversText(balls) {
    balls = Number(balls) || 0;
    return Math.floor(balls / 6) + "." + (balls % 6);
}

function getBattingState(state) {
    const batting = state.teams?.[state.battingTeam];
    const bowling = state.teams?.[state.bowlingTeam];

    if (!batting || !bowling) return null;

    const striker = state.batters?.[state.striker];
    const nonStriker = state.batters?.[state.nonStriker];
    const bowler = state.bowlers?.[state.currentBowler];

    return { batting, bowling, striker, nonStriker, bowler };
}

function batterText(player) {
    if (!player) return "—";

    return `${player.runs || 0} (${player.balls || 0})`;
}

function renderHistory(history) {
    const box = $("history");
    box.innerHTML = "";

    // Show the most recent six deliveries in chronological order.
    const balls = (history || []).slice(-6);

    balls.forEach(item => {
        const value = String(item.description ?? "");

        const ball = document.createElement("span");
        ball.className = "ball";

        if (/^w$/i.test(value)) {
            ball.classList.add("wicket");
        } else if (value === "4" || value === "6") {
            ball.classList.add("boundary");
        }

        ball.textContent = value || "•";
        box.appendChild(ball);
    });
}

function render(state) {
    const data = getBattingState(state);

    if (!data) return;

    const { batting, bowling, striker, nonStriker, bowler } = data;

    // Team short names
    $("team-left").textContent =
        batting.shortName || batting.short || batting.name || "TEAM";

    $("team-right").textContent =
        bowling.shortName || bowling.short || bowling.name || "TEAM";

    // Main score
    $("score").textContent =
        `${state.score ?? 0}/${state.wickets ?? 0}`;

    $("overs").textContent =
        `${oversText(state.legalBalls)} OV`;

    // Batters
    $("batter1").textContent =
        (striker?.name || state.striker || "Batter 1") + "*";

    $("batter1-score").textContent = batterText(striker);

    $("batter2").textContent =
        nonStriker?.name || state.nonStriker || "Batter 2";

    $("batter2-score").textContent = batterText(nonStriker);

    // Bowler
    $("bowler").textContent =
        bowler?.name || state.currentBowler || "Bowler";

    $("bowler-stats").textContent =
        bowler
        ? `${oversText(bowler.balls)} - ${bowler.runs} - ${bowler.wickets}`
        : "0.0 - 0 - 0";

    // Recent deliveries
    renderHistory(state.history);
}

let lastState = null;

async function updateScoreboard() {
    try {
        const response = await fetch(API + "?t=" + Date.now(), {
            method: "GET",
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Server response: " + response.status);
        }

        const result = await response.json();

        const state = result.state || result;

        if (!state || !state.teams) return;

        lastState = state;
        render(state);

    } catch (error) {
        console.warn("Overlay update error:", error.message);
    }
}

updateScoreboard();
setInterval(updateScoreboard, 1000);

</script>

</body>
</html>
