# Neon Market Rush

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/usb-star001/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/usb-star001/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

**[▶ Play Neon Market Rush in your browser](https://usb-star001.github.io/best-arcade-game-20261201-2000/)** — no install, works on phone and desktop.

[![Neon Market Rush cover](screenshots/1-play.jpg)](https://usb-star001.github.io/best-arcade-game-20261201-2000/)

**Neon Market Rush** — ride a hover-scooter down a neon night-market street,
catch glowing order lanterns, dodge stalls, noodle carts and rival courier
drones, and survive wave after wave of rush hour. An original arcade game for
the [make.fun best arcade game bounty](https://make.fun/c/best-arcade-game-20261201-2000).

## How to play

- **Steer** with Arrow keys / WASD, or move the mouse — the scooter chases it.
- **Dash** with Space or a click: a burst of speed with a short moment of
  invulnerability. It has a cooldown — spend it wisely.
- **Catch lanterns** to score. Lanterns caught in quick succession build a
  combo up to ×8; a DOUBLE power-up doubles it again.
- **Near misses pay**: slipping past a stall by a hair is worth points.
- **Dodge everything else**: stalls, crates, noodle carts, rival drones.
  Three lives. A shield power-up eats one hit for you.
- **Power-ups**: Shield, Magnet, Slow-Mo, Double Score.
- **Waves**: every 26 seconds the night gets faster and denser, with a clear
  bonus at each wave. **P** pauses, **M** mutes.

## Scoring

| Action | Points |
| --- | --- |
| Lantern | 10 × combo (up to ×8, ×2 with DOUBLE) |
| Near miss | 5 |
| Power-up | 25 |
| Wave clear | 150 + 50 per wave |

## Run it

```sh
node serve.ts   # serves game/ on http://localhost:8080
```

Open `game/index.html` in desktop Chrome. No build step, no network requests:
all art is drawn with canvas code and all sound is synthesised with WebAudio.

## Layout

- `game/` — the playable game as static files (`index.html` + `src/*.js`)
- `game/src/config.js` — tuning, palette, wave escalation
- `game/src/world.js` — state, spawning, collisions, scoring, waves
- `game/src/render.js` — all canvas drawing: sky, street, scooter, HUD, screens
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised SFX and music
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|rush|end`)
- `game/src/main.js` — boot and the game loop
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `screenshots/` — real renders of the game's own code in desktop Chrome

## License

MIT — see [LICENSE](LICENSE).
