# PROJECT VELOCITY V4

![PROJECT VELOCITY — Night Run](public/night.webp)

**First-person cyberpunk rooftop parkour for the browser.**

Created by [Anis Abdesselamyene](https://github.com/XenosPro) with ChatGPT.

[**Play the live game**](https://project-velocity-rooftop.nutty-frost-9094.chatgpt.site)

Race across three rain-soaked rooftop courses, jump across gaps, slide beneath barriers, wall-run, and use cybernetic Pulse blasts to clear obstacles or collect shards. The game is designed for lightweight browser play with integrated graphics.

## Features

- Three courses: Skyline Run, Grid Shift and Blackout.
- WebGL rendering with a Canvas fallback and adaptive resolution in Performance mode.
- Animated robotic hands, lightning, rain, thunder and pulse effects.
- A countdown, forgiving jump input, landing feedback and optional camera motion.
- Global top-10 time rankings for each course, with server-side replay verification.
- 15 achievements and personal records stored in the browser.
- Keyboard, mouse and touch controls.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse | Look |
| Space | Jump / hold to wall-run near cyan walls |
| Shift | Slide |
| Click / F | Pulse |
| R | Retry |
| Esc | Pause |

## Architecture

The client renders the 3D game using JavaScript, WebGL and Canvas. The same deterministic 100 Hz simulation runs in the browser and on the server. Ranked runs submit changes to movement inputs, which the backend replays to compute time and score. Cloudflare D1 stores the accepted records. The backend uses Vinext and Drizzle.

| Path | Purpose |
| --- | --- |
| `game.html` and `public/game.js` | UI, rendering, input and audio |
| `race.js` | Shared simulation and replay validation |
| `app/api/runs/route.ts` | Leaderboard API |
| `db/schema.ts` and `drizzle/` | Database schema and migration |
| `tests/` | Automated course and leaderboard tests |

Times use simulated time, excluding pauses and the countdown. Catch-up is bounded during frame stalls. Replay verification checks physical feasibility; it does not guarantee that inputs were entered manually.

## Local development

Prerequisites: Node.js 24 and npm.

```sh
npm ci
npm run build
```

Apply the migration once to an empty local D1 database. The placeholder binding is configured in `.openai/hosting.json`; this copy does not contain the live site's project identifier.

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_wonderful_white_queen.sql
npm run dev
```

Open the development URL printed by the server. Local scores remain separate from the public leaderboard.

### Optional music

The live game uses the original uploaded `monume-cyberpunk-603951.mp3` soundtrack. It is omitted from this public repository because its separate redistribution terms have not been verified. The game works with music disabled. To enable music in a local copy, supply an authorized MP3 at `public/cyberpunk.mp3` and reload. The default game still includes generated thunder and pulse effects.

## Tests

```sh
node tests/course.mjs
node tests/leaderboard.mjs
```

The isolated tests exercise all three courses, replay validation and leaderboard insertion, duplicates and error handling. They never write to the production database.

## Demo and performance

The linked demo is the published V4 release. Performance depends on hardware, browser graphics acceleration and selected settings. Frame rates on the target Dell laptop have not been independently benchmarked.

