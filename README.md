# best-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Arifeantz/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Arifeantz/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleworks is an original 2D physics sandbox game that runs in a desktop browser from static files, with no network requests. It ships a small custom physics engine written from scratch — gravity, circle and rectangle rigid bodies, SAT collision, stacking, friction, restitution, sleeping bodies and distance joints for chains — so everything you build really falls, stacks, swings and tumbles.

You build in a warm little workshop: spawn crates, bouncy balls, planks, wheels and chains from the toolbar, drag parts around with the mouse, and play with a gravity slider, wind gusts, bombs and zero gravity. The collapse challenge gives the sandbox a goal: build a tower up to the gold target line in 90 seconds, then press TEST IT! and a wrecking ball swings in — whatever still stands is your score. A title screen, live HUD (height, parts, timer), an end screen with your score breakdown and a restart button round out the game. All sound is synthesised WebAudio (thuds, clacks, booms, a win chime) — no audio files.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. Or serve it with any static server: `game/index.html` is the entry point and every file it loads lives under `game/`.

Deterministic screenshot scenes are built in: open `?shot=start&seed=1`, `?shot=play&seed=1`, `?shot=collapse&seed=1` or `?shot=build&seed=1` and the game auto-runs the real simulation from a fixed seed, so each screenshot is a real render of the game's own code.

---

<sub>Entered on [make.fun](https://make.fun/?ref=x2bp757s&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
