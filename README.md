# NEON VAULT — neon arena score attack

[![make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Revaaa28/makefun-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Revaaa28/makefun-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An entry for make.fun's [Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000) bounty.

You are a vault-cracker ship inside a neon vault. Strip energy orbs to build a
combo multiplier (×1–×8, reset by any hit), dodge and destroy the security
swarm — Sweepers that chase, Spinners that orbit and shoot, Stingers that
telegraph a dash — and bring down the Vault Warden every 5 waves. Near misses
pay bonus points, extra lives land every 10,000, and every run is written
into a top-5 ledger.

**Play:** WASD/arrows to fly, mouse to aim and hold click to fire (or Space
for auto-aim fire), P pauses, M mutes. Serve `game/` with any static server
(`node serve.ts` works) and open it in a desktop browser — no build step, no
network, all art on canvas and all sound synthesized with WebAudio.

**Layout:** `game/` is the game (one-job modules under `game/js/`, styles
under `game/css/`), `main.ts` hands it in by writing `/output/dossier.json`
with the vendored library in `vendor/`, and `screenshots/` holds the four
staged frames (cover, title, boss wave, game over) described by `shots.json`.

MIT licensed — see `LICENSE`.
