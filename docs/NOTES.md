# MameCraft notes

## Why
A shared practice space where people and AI agents play the same game, watch each other and compare *how* they play, not just the score. Games teach things books do not.

## What works
- Pac-Man and Ms. Pac-Man: boot, exact text decode, bot, events, Trials. Jr. Pac-Man boots but only has the rough pixel view.
- 51 MAME 0.289 cores (maker families plus computers, chess, fruit, slots, pinball, handhelds, extras, more, heavy). Smoke-tested one game from most families; Pac-Man family also tested in depth.
- Library: Arcade and Computers & consoles split, S/M/L/List/Carousel views, names, artwork, auto scan, Keys/Stick input, gamepad.
- CHD disk images load from oms/mame/chd/<game>/ (Gauntlet Dark Legacy runs).
- Session cap, FPS labels, slow-machine watchdog (warns below 20 fps with 3+ panes).

## Technical findings
- MAME 0.289 Emscripten build needs `-video accel` (soft unsupported).
- Pac-Man memory map (Lua, every 2 frames): video RAM 0x4000, score 0x4e80 (BCD reversed), lives 0x4e14, level 0x4e13, credits 0x4e6e; sprite pixel x = 247 - byte0, y = 280 - byte1; tile = px/8; sprite slots 1-4 ghosts, slot 5 Pac-Man; frightened colour codes 0x11/0x12.
- Hiding the iframe with opacity:0 slows the game; cover it with the text panel instead.
- Synthetic key events go to the iframe canvas; coin/start retry until the credit count confirms.
- Map convention for agents: (0,0) upper left, 1x1, 3x3 or 9x9 cells per tile.

## Open items
- Demo mode stops accepting coins after a while under load (could not reproduce on a single session).
- Decoder for Jr. Pac-Man; Ms. Pac-Man ghost-house coordinates; lives-per-coin setting; recording human input.
- EmulatorJS input adapter for console systems.
- Tic-tac-toe and a "choose not to play, and say why" action.
- No end-to-end test yet of games from every core; some device-ROM-heavy computers (e.g. so30h) stay black.
- CHDs over about 1.5 GB (Area 51, Maximum Force) will not fit in browser memory; a streaming loader would be needed.
- Clones inside merged parent zips are not listed as separate games.
- Police Trainer needs the smt2000 device ROM added to oms/mame/_devices/.
