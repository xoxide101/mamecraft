# MameCraft

A touch-first, multi-pane web front end for emulators, built so people **and AI agents** can play side by side, watch each other and compare how they play. Works on phones, tablets, foldables and desktop. Static files plus one small PHP listing (`api.php`).

## Prebuilt MAME 0.289 WebAssembly cores
Current MAME builds for the browser are hard to find. This project publishes **49 cores** (41 maker families, a Pac-Man core, and 7 extra cores for computers, chess machines, fruit machines, slots, pinball and handhelds) as release assets: see [docs/CORES.md](docs/CORES.md) for the full table, and the repository's Releases page to download. Build recipe and patches: [build/README.md](build/README.md).

## Features
- **Multi-core loader:** each core loads only when one of its games starts, in a throwaway frame, so closing it frees memory. `cores/cores.json` maps games to cores.
- **Panes:** up to 4 independent games, layouts (stacked / side by side / grid), per-pane Coin, Start, Bot, restart, text view, agent view, sound and graphics toggles. Session cap (default 4, max 6) protects slow machines.
- **Text / agent view (Pac-Man, Ms. Pac-Man):** exact state read from MAME memory through a Lua script (`states/*.lua`): a 3x3 characters-per-tile map, pixel positions, headings, events (ate, nearMiss, collision, lifeLost, levelClear, gameOver). `MameCraft.map(i, 1|3|9)` returns the map with (0,0) at the upper left.
- **Agent API:** `window.MameCraft` exposes `state, press, steer, goal, goTo, waitFor, events, map, text, ansi, play, bot, say, layout, sound, graphics, panes, restart ...`.
- **Bot and Trials:** a Pac-Man bot with adjustable risk; a Trials panel runs repeated games and exports CSV/JSON timelines.
- **Other systems:** EmulatorJS/libretro cores for consoles (download EmulatorJS 4.x into `ejs/`, not included here).

## ROMs
Not included and never will be. Put your own legally obtained files in `roms/mame/<game>.zip` (MAME 0.289 non-merged sets). See `roms/README.md`.

## Setup
Serve the folder with any PHP-capable web server (PHP 8+). The MAME core scripts need the cores from the release zips unpacked to `cores/<id>/<id>.js` and `.wasm`. Set the asset version string in `index.html` when you deploy changes.

## Notes
Design notes, findings and open items are in [docs/NOTES.md](docs/NOTES.md).

## Licence
Project code: MIT. The MAME cores are MAME 0.289 builds (GPL-2.0+ / BSD-3-Clause, source: https://github.com/mamedev/mame tag `mame0289`).

## Running from disk
Every `api.php` scan rewrites `library.js` automatically, so a page opened from disk lists the same games. Without a server, run `node gen-library.mjs` to write it.

Browsers block loading ROMs and cores from file://, so the library lists but games will not start that way. For local play run `serve.bat` (PHP, http://localhost:8080) instead.

## Input modes
Each pane has an input button: **Stick** (WASD and arrows play like a joystick, default for arcade games) or **Keys** (default for computers; everything you type goes to the machine through MAME's natural keyboard). Switching restarts the game. A connected gamepad always works: d-pad or left stick = arrows, A/B/X/Y = Ctrl/Alt/Space/Shift, Start = 1, Back = 5 (coin).

## Views
S / M / L tiles, a detailed List, and a Carousel (engines, then cores, then games; arrows, wheel, swipe, Enter, Esc) with a button to hide pictures for speed.

MAME is split in the library: **Arcade** (arcade machines) and **Computers & consoles** (home systems run by MAME). Both read ROMs from `roms/mame/`.