# Gol Kilat — Sepak Bola 5 lawan 5
[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/alfian-triadi/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/alfian-triadi/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A fast, original 5v5 arcade soccer game that plays offline in a desktop browser
from static files. Built for the make.fun competition "Make the best soccer game"
(`best-soccer-game-20261207-1600`).

## Play

Open `game/index.html` in a desktop browser, or serve it locally:

```sh
node serve.ts
# open http://localhost:8080
```

- **You are the blue team (BIRU FC)** — attack the right-hand goal.
- **Move:** WASD or arrow keys. The player you control switches automatically to
  the blue player nearest the ball (gold ring + marker).
- **Shoot:** Space, or click a point on the pitch to shoot toward it.
- **Pause:** P.
- A match lasts 2 minutes. Most goals wins. After a goal there is a kickoff,
  and at full time you get the result screen.

Everything is original: the idea, the art (canvas-drawn night stadium, crowd,
ad boards), and the sounds (synthesized with WebAudio — no audio files, no
network requests anywhere).

## Layout

- `game/` — the playable game: `index.html` + ES modules under `game/src/`
  (`world.js` rules and physics, `render.js` drawing, `input.js`, `sound.js`,
  `shots.js` for the screenshot scenes, `config.js`, `random.js`).
- `screenshots/` — 4 real renders of the game's own code: title, live play,
  a goal celebration, and full time.
- `main.ts` — the entry program (Node 22): copies `game/` and `screenshots/`
  and writes the dossier with the vendored make.fun library.
- `vendor/makefun-game.ts` — copied from the competition kit, unchanged.
- `serve.ts` — a tiny static server for local play-testing.

## License

MIT — see `LICENSE`.
