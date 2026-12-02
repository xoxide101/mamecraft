# MameCraft notes

## Why
A shared practice space where people and AI agents play the same game, watch each other and compare *how* they play, not just the score. Games teach things books do not.

## What works
- Pac-Man and Ms. Pac-Man: boot, exact text decode, bot, events, Trials. Jr. Pac-Man boots but only has the rough pixel view.
- Multi-core loading; every maker family core builds and loads on demand.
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
- No end-to-end test yet of games from every family core.
