[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?ref=jfeejy4f)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/akhaananda27-tech/best-survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?ref=jfeejy4f)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/akhaananda27-tech/best-survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?ref=jfeejy4f)

# Emberfall — Survive the Long Night

A 2D survival game for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200?ref=jfeejy4f). One clearing in a pine forest, a wanderer with a lantern and an axe, and nights that bring wolves.

## How to play

- **Move** — WASD or arrow keys. Click far away to walk there.
- **Gather** — click a pine, a boulder, or a berry bush (or walk up and click) to chop, mine, and pick. Wood, stone, and berries land in your inventory.
- **Build** — press **B** (or the button) for a campfire (5 wood + 3 stone); **N** for a shelter (8 wood + 2 stone). The fire holds wolves back and warms you; the shelter heals you while you rest inside it.
- **Eat** — press **E** to eat a berry (+26 hunger, +5 health).
- **Survive** — hunger drains; starving drains health. Wolves hunt at night — drive them off with the axe. Survive 3 nights to win.

The HUD shows health and hunger, the day and a sun/moon dial, your inventory (wood / stone / berries), your score, and the build buttons with their costs. Day and night change what is safe: gather by daylight, hold the fire after dark.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files. Screenshots in `screenshots/` are real renders of the game's own code (`?shot=day|night|build|dawn`).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored `vendor/makefun-game.ts` library.

## License

MIT — see [LICENSE](LICENSE).
