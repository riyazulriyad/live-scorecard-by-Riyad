# Brothers Scorecard V3
Cloudflare Workers + SQLite-backed Durable Objects. No Firebase or customer accounts. Public overlays poll every second; updates are saved persistently. Controller links contain a secret; never share them publicly. One active scoring device per match; transfer control by opening the private link and stop scoring on the original device. Match list and standings are device-local. No conflict resolution for simultaneous operators. Failed updates show status; use Retry cloud sync once connected. Public overlays expose match scores and rosters, not history or controller keys. Avoid entering sensitive personal data. Public match creation is not rate limited; monitor usage and abuse before commercial launch.

## GitHub deployment
1. Extract ZIP. Upload ALL extracted files and folders to the root of a GitHub repository (not the ZIP itself).
2. Cloudflare dashboard > Workers & Pages > Create application > import/connect Git repository. Choose a Worker, NOT Pages. Authorize GitHub and select the repo.
3. Production branch main, root directory repository root, build command blank, deploy command `npx wrangler deploy`. Cloudflare installs npm dependencies. Disable non-production preview builds if prompted (Durable Object migrations require full deployment).
4. Deploy. Wrangler creates the Durable Object binding and SQLite migration automatically. Enable workers.dev if needed. Open the URL Cloudflare provides.
5. Visit `/api/health` on that URL; expect {"ok":true}. Create a new match and wait for Synced to cloud. Copy public overlay link into OBS Browser Source (1920x1080). Open the link on another phone/computer and score on the first device. Verify score updates within a few seconds, refresh and verify persistence. Test private controller transfer separately. If cloud status reports failure, retry after checking connection. Do not use old V2 links.

Local alternative: `npm install`, `npx wrangler login`, `npm run deploy`. Tests: `npm test` (mock storage API, not live Cloudflare). Live deployment and OBS must be verified after publishing. Free plan limits apply; polling consumes requests. Use only while broadcasting. No exact ScoreCast clone; V2 sports logic/design retained.

## V4 — reference-inspired cricket studio
This ZIP replaces V3 files in the existing GitHub repository. Worker name `scorecard`, `MATCHES` binding and migration tag `v1` are retained for the existing deployment. Production workers.dev is enabled in config. Do not delete your Worker or Durable Object namespace. Existing browser-local matches remain on the same origin; create a new match for clean V4 statistics.

Create a cricket match with comma-separated player names and overs, then the full-width controller opens. Use display controller to switch score bar, mini score, blank, tournament title, batting/bowling tables, summary, target, partnership, fall of wickets and player cards. Tournament statistics are calculated from matches stored in the scoring browser. Top player of series uses a simple runs + 20×wickets metric, not an official ranking. Use stream output to copy the public URL; private controller URL is inside the sync section. Background transparent is default. OBS: Browser Source, 1920×1080, 30fps. PRISM: use a web overlay/browser source if supported by your app version; use the same URL and fit to canvas. No extra server setup. Test from mobile data and separate PC. No login/subscription/PWA.

Limitations: screenshot-inspired original interface, not original ScoreCast code or pixel-perfect clone. Other sports retain V3 controls. Standard limited-overs scoring only; complex dismissal types, no-ball bat runs, combined extras/wickets, DLS and penalty rules require manual adjustments or future extensions. Emergency adjustments do not rewrite player statistics. No shared tournament database; standings and roster lists are local. One operator per match. Polling is one second; free quotas apply. No public creation abuse limiter. Browser/live streaming compatibility requires actual testing. No warranty of production readiness.

## V5 changes
- After six legal deliveries, choose a different bowler in the score controller before scoring the next delivery. Wides and no-balls do not count. An innings ending does not require this selection.
- Add each player individually with + Add or Enter, and remove mistaken entries before creating a match.
- Reset match clears scoring, innings, player statistics and undo history after confirmation, retaining match ID, teams, roster, and overlay URL. Reset is synchronized using the same cloud save mechanism.
- Existing Worker name and Durable Object configuration unchanged. Upload extracted files over the existing GitHub repository and redeploy.
- Automated scoring and simulated cloud tests: `node --test test.js`. Live browser/OBS tests remain required.

## V6 — Toss
Before the first delivery, select Toss winner and Bat/Bowl, then Save toss. The batting side changes automatically. Show toss on overlay displays the result; Score bar restores the live graphic. Reset retains the toss, which can then be edited.

## V7 — Toss and player selection
- At match creation choose the toss winner, Bat/Bowl decision, and any two distinct opening batters plus opening bowler from their respective rosters. Roster order does not determine the opening lineup.
- Select active players in the cricket controller and confirm before scoring. A wicket or new innings requires confirmation again. A provisional default lineup may appear before confirmation; no deliveries are accepted until confirmed.
- Over-end bowler selection still applies. Dismissed batters cannot be selected; the same batter cannot occupy both ends.
- Reset preserves the toss and selected opening lineup. To change the toss for a different match, create a new match.
- Existing matches and cloud configuration remain compatible. No live browser/OBS or deployed Worker tests were performed for V7.

## V8 update
- Target reached: automatically ends the match, calculates winner and margin, and shows Match result overlay. Ties remain ties. Undo/reset remain available.
- OUT opens dismissal selection. Bowled, caught, LBW, stumped and hit wicket apply to striker; run out allows either batter. Run outs do not credit the bowler. Choose only the incoming batter after dismissal; over-end bowler selection remains independent.
- Dismissal entry currently assumes a legal delivery with zero completed runs. Run outs on extras or with completed runs are not modeled in this dialog.
- Automated tests cover results and dismissals. Live OBS/Cloudflare and browser testing are not verified.
