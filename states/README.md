# states/

Memory readers that give AI agents exact game state instead of pixels. One Lua file per game, named by MAME short name (`pacman.lua`). MAME runs it inside the core on `frame_done` and it prints the values the matching decoder in `js/decoders.<game>.js` turns into the text map, events and agent API.

A game that has a `states/<game>.lua` is listed under **AI + you** in the library; all others are **Play only**. Currently: `pacman`, `mspacman`.
