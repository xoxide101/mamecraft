# roms/mame - Arcade (MAME 0.289)

Put your own **MAME 0.289 romset zips** here, one zip per game, named by MAME's short name (for example `pacman.zip`, `galaga.zip`). Use the **non-merged** set so each zip is complete; the zip is passed to the emulator untouched.

- Which core runs a game is found automatically from `cores/`; see `docs/CORES.md` for the maker families.
- Games that also have a memory reader in `states/<game>.lua` appear under **AI + you**; the rest under **Play only**.
- A zip with no installed core listing it appears under **Needs a core**.
- Skip CHD and laserdisc games; the browser cores leave them out.

No ROMs are shipped or committed.

## Parent, BIOS and device zips
Merged sets keep clones inside the parent zip and put device ROMs (for example `namco51.zip`) in their own zips. Put those in `roms/mame/_devices/` (kept out of the library list). When MAME reports a missing file the player reloads itself and adds any matching zip it finds in `_devices/` or `roms/mame/`, so nothing needs to be listed by hand.
