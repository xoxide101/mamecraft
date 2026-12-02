# roms/

Your own game files, one folder per system. The folder name is the system id in `cores/cores.json`. Each folder has its own README with the accepted file types.

| Folder | System | Engine |
|---|---|---|
| `nes/` | NES / Famicom | ejs |
| `snes/` | Super Nintendo | ejs |
| `gb/` | Game Boy / Color | ejs |
| `gba/` | Game Boy Advance | ejs |
| `genesis/` | Genesis / Mega Drive | ejs |
| `sms/` | Master System | ejs |
| `gg/` | Game Gear | ejs |
| `pce/` | PC Engine | ejs |
| `atari2600/` | Atari 2600 | ejs |
| `atari7800/` | Atari 7800 | ejs |
| `lynx/` | Atari Lynx | ejs |
| `n64/` | Nintendo 64 | ejs |
| `psx/` | PlayStation | ejs |
| `mame/` | Arcade (MAME 0.289, per-maker cores) | wasm |
| `arcade/` | Arcade (MAME 2003+) | ejs |

The library page scans these folders on every load, so just drop a file in and refresh. No ROMs are shipped or committed.
