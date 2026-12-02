# MameCraft

A touch-first, multi-pane web front end for emulators, built so people **and AI agents** can play side by side, watch each other and compare how they play, not just the score. Works on phones, tablets, foldables and desktop. Static files plus one small PHP scan (`api.php`).

## Prebuilt MAME 0.289 WebAssembly cores
Current MAME builds for the browser are hard to find. This project publishes **51 cores** (about 33,500 game entries, parents and clones) as release assets: 41 maker families, a Pac-Man core, computers, chess machines, fruit machines, slots, pinball, handhelds, `extras`, `more` (every other ordinary arcade driver) and `heavy` (experimental large or 3D boards). See [docs/CORES.md](docs/CORES.md) for the table, and the repository's Releases page to download. Build recipe and patches: [build/README.md](build/README.md).

## Features
- **Library:** MAME is split into **Arcade** and **Computers & consoles**, plus EmulatorJS consoles. Views: S / M / L tiles, a detailed List, and a Carousel (engines, cores, games). Real game names, year and maker, artwork with a button to hide pictures for speed, search, favourites, light/dark theme.
- **Auto scan:** `api.php` scans `roms/` and the installed `cores/` on every load, maps each ROM to a core, and writes `library.js` so a page opened from disk lists the same games.
- **Panes:** up to 4 independent games, layouts (stacked, side by side, grid), per-pane Coin, Start, input switches, Controls, Bot, restart, text and agent views, sound and graphics toggles. Session cap (default 4, max 6).
- **Input switches:** each pane has separate switches for **WASD** (plays as the arrow keys), **↑↓←→** (real arrow keys), **🎮** (gamepad or joystick), **🖱** (mouse: paddle, light gun, cursor), **🎱** (trackball: click the game to capture the mouse, Esc releases it), **🌀** (spinner/dial/paddle: mouse wheel, [ and ] keys or a pad's right stick turn it) and **⌨** (everything typed goes to the machine through MAME's natural keyboard). Arcade games start with WASD, arrows, pad and mouse on; computers start with typing, arrows, pad and mouse on. Typing and WASD are mutually exclusive. They apply live and are remembered per game. A pad sends d-pad or left stick = arrows, A/B/X/Y = Ctrl/Alt/Space/Shift, Start = 1, Back = 5 (coin), with its axes read from their resting position.
- **Touch controls:** on touch screens each pane gets a floating joystick (8-way), Coin / Start chips and only as many A/B/X/Y buttons as the game uses; the **Touch** button forces them on or off.
- **Esc pauses** the game (and resumes); it never quits MAME.
- **Key legend:** a strip on every pane (button **Keys** toggles it) lists the keys for Up/Down/Left/Right, Coin, Start and buttons A/B/X/Y, taken from the bindings MAME reports for that game (defaults until it reports). Gauntlet shows Start as `fire` because it has no Start button.
- **Controls panel:** the Controls button shows what the buttons and pad send, plus the real bindings MAME reports for the running game (every player's coin, start, stick and fire buttons).
- **Agents:** `window.MameCraft` exposes `state, press, steer, goal, goTo, waitFor, events, map, text, ansi, play, bot, say, layout, sound, graphics, panes, restart, library, open ...`. Games with a memory reader in `states/` are listed under **AI + you**. `MameCraft.map(i, 1|3|9)` returns the map with (0,0) at the upper left.
- **Bot and Trials:** a Pac-Man bot with adjustable risk, and a Trials panel that runs repeated games and exports CSV/JSON.
- **Missing files:** the player retries with the parent, BIOS and device zips it finds in `roms/mame/_devices/`, and loads disk images from `roms/mame/chd/<game>/`.

## Folders
| Folder | What goes there |
|---|---|
| `roms/<system>/` | your own game files (never committed); `roms/mame/` has `_devices/` and `chd/` |
| `cores/` | `cores.json`, `names.json` and the unpacked core folders from the release |
| `images/` | game pictures by ROM name (`build/fetch-images.ps1` fills them from MAME extras packs) |
| `states/` | per-game Lua memory readers for the agent view |
| `ejs/` | EmulatorJS data for consoles (not included) |
| `build/` | build scripts and the source patches |
| `docs/` | `CORES.md` (core table), `NOTES.md` (design notes) |

Each folder has its own README.

## ROMs
Not included and never will be. Use your own legally obtained MAME 0.289 romsets (merged or non-merged zips) in `roms/mame/`; see `roms/README.md`.

## Setup
Serve the folder with any PHP-capable web server (PHP 8+), unpack the cores you need from the release into `cores/<id>/` (`<id>.js` and `<id>.wasm`), and drop in ROMs. For local play run `serve.bat` (http://localhost:8080). Opening `index.html` as a file lists games but cannot start them (browsers block loading ROMs and cores from file://). Bump the asset version in `index.html` when you deploy changes.

## Known limits
- Games needing a CHD disk image must fit in browser memory (about 1.5 GB at most). Gauntlet Dark Legacy (1.2 GB) runs; larger images such as Area 51 may not.
- Heavy 3D boards can be slow in a browser. Laserdisc games are not supported.
- Clones inside merged parent zips do not appear as separate games.

## Licence
Project code: MIT. The MAME cores are MAME 0.289 builds (GPL-2.0+ / BSD-3-Clause, source: https://github.com/mamedev/mame tag `mame0289`).

## Controls panel
The **Controls** button on each pane shows what the MameCraft buttons and a gamepad send, and the real bindings MAME reports for the running game (every player's coin, start, joystick and fire buttons, with the keys and joystick codes). Read-only for now; defaults are in use.
