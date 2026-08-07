# Defend Your Castle

A browser-based castle defense game inspired by the classic Flash game
*Defend Your Castle*. Invaders march on your walls — pick them up with the
mouse and hurl them to their doom.

![genre](https://img.shields.io/badge/genre-castle%20defense-8f6f14)
![tech](https://img.shields.io/badge/tech-vanilla%20JS%20%2B%20canvas-4aa3df)
![build](https://img.shields.io/badge/build-none%20needed-58b45c)

## Play

No build step, no dependencies. Either:

- **Open `index.html` directly** in any modern browser, or
- serve the folder (nicer for some browsers):

  ```sh
  python3 -m http.server 8000
  # then visit http://localhost:8000
  ```

## How to play

| Action | Control |
| --- | --- |
| Grab an invader | Click and hold on them |
| Throw | Drag fast and release — hard landings kill |
| Instant kill | Fling them off the right edge of the screen |
| Convert (after buying the Pit) | Drop them behind your wall for double gold + mana |
| Cast spells | <kbd>1</kbd> Meteor · <kbd>2</kbd> Frost Nova · <kbd>3</kbd> Blessing, or click the spell bar |
| Pause | <kbd>Esc</kbd> or <kbd>P</kbd> |
| Next wave (in shop) | <kbd>Enter</kbd> |

## The horde

- **Grunts** — the rank and file. Light, slow, easy to launch.
- **Runners** (wave 2+) — fast and fragile. Don't let them slip past your aim.
- **Brutes** (wave 4+) — massive. They drag against your grip and shrug off
  soft landings; buy the *Giant's Gauntlet* to send them flying.
- **Bombers** (wave 6+) — sprint for the gate and detonate. Throw them back
  into the horde and their bomb works for you.

## The shop

Between waves, spend your gold:

- **Patch / Fortify Walls** — repair and raise max HP.
- **Archers & Wizards** — a garrison that fights while you throw.
- **Conversion Pit** — invaders dropped behind the wall become gold and mana.
- **Mana Well / Giant's Gauntlet** — more casting, harder throws.
- **Spells** — Meteor (targeted blast), Frost Nova (field-wide slow),
  Blessing of Stone (wall heal). Each upgradeable to level 3.

## Tech notes

Vanilla JavaScript + HTML5 canvas, ~zero dependencies:

```
index.html        shell + HUD/screen markup
css/style.css     UI styling
js/utils.js       helpers + localStorage wrapper
js/audio.js       WebAudio-synthesized sfx and music (no audio files)
js/upgrades.js    shop definitions
js/entities.js    world constants, enemy types, projectiles
js/render.js      all canvas drawing
js/game.js        state machine, waves, throw physics, spells
js/ui.js          DOM bindings, shop, spell bar
js/main.js        input + main loop
```

Best score is saved in `localStorage`.
