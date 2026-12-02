# MAME 0.289 WebAssembly cores

Prebuilt browser builds of **MAME 0.289**, one per maker family, published as release assets. Each zip holds `<id>.js` + `<id>.wasm` (an Emscripten module). Games per core are listed in `cores/cores.json` (`cores[].games`).

A game is assigned to the first core that lists it. Left out on purpose: 3D-era boards, laserdisc and CHD-based games, and `src/mame/shared` (helper code with no games).

| Core id | Games | .wasm size | Download (zip) | Release asset |
|---|---|---|---|---|
| `pacfamily` | 3 | 24 MB | 5.3 MB | `mame-0.289-pacfamily-wasm.zip` |
| `atari` | 548 | 44 MB | 8.3 MB | `mame-0.289-atari-wasm.zip` |
| `atlus` | 78 | 33 MB | 5.9 MB | `mame-0.289-atlus-wasm.zip` |
| `bally` | 130 | 36 MB | 6.6 MB | `mame-0.289-bally-wasm.zip` |
| `capcom` | 807 | 39 MB | 7.3 MB | `mame-0.289-capcom-wasm.zip` |
| `cave` | 33 | 27 MB | 5.9 MB | `mame-0.289-cave-wasm.zip` |
| `cinematronics` | 85 | 37 MB | 6.5 MB | `mame-0.289-cinematronics-wasm.zip` |
| `dataeast` | 414 | 36 MB | 6.7 MB | `mame-0.289-dataeast-wasm.zip` |
| `dynax` | 205 | 42 MB | 6.6 MB | `mame-0.289-dynax-wasm.zip` |
| `exidy` | 71 | 38 MB | 6.9 MB | `mame-0.289-exidy-wasm.zip` |
| `gaelco` | 214 | 38 MB | 6.9 MB | `mame-0.289-gaelco-wasm.zip` |
| `galaxian` | 406 | 28 MB | 6.1 MB | `mame-0.289-galaxian-wasm.zip` |
| `igs` | 738 | 38 MB | 7.1 MB | `mame-0.289-igs-wasm.zip` |
| `irem` | 209 | 30 MB | 6.3 MB | `mame-0.289-irem-wasm.zip` |
| `itech` | 153 | 38 MB | 7.0 MB | `mame-0.289-itech-wasm.zip` |
| `jaleco` | 165 | 39 MB | 7.2 MB | `mame-0.289-jaleco-wasm.zip` |
| `kaneko` | 193 | 33 MB | 6.1 MB | `mame-0.289-kaneko-wasm.zip` |
| `konami` | 859 | 44 MB | 8.5 MB | `mame-0.289-konami-wasm.zip` |
| `merit` | 157 | 52 MB | 8.3 MB | `mame-0.289-merit-wasm.zip` |
| `midw8080` | 136 | 27 MB | 5.8 MB | `mame-0.289-midw8080-wasm.zip` |
| `misc` | 3187 | 77 MB | 13.1 MB | `mame-0.289-misc-wasm.zip` |
| `namco` | 409 | 53 MB | 8.8 MB | `mame-0.289-namco-wasm.zip` |
| `nichibutsu` | 281 | 43 MB | 6.8 MB | `mame-0.289-nichibutsu-wasm.zip` |
| `nintendo` | 630 | 41 MB | 7.7 MB | `mame-0.289-nintendo-wasm.zip` |
| `nmk` | 123 | 34 MB | 6.1 MB | `mame-0.289-nmk-wasm.zip` |
| `ramtek` | 15 | 26 MB | 5.7 MB | `mame-0.289-ramtek-wasm.zip` |
| `robotron` | 20 | 26 MB | 5.7 MB | `mame-0.289-robotron-wasm.zip` |
| `sanritsu` | 24 | 25 MB | 5.4 MB | `mame-0.289-sanritsu-wasm.zip` |
| `sega` | 995 | 49 MB | 9.6 MB | `mame-0.289-sega-wasm.zip` |
| `seibu` | 228 | 34 MB | 6.4 MB | `mame-0.289-seibu-wasm.zip` |
| `seta` | 212 | 44 MB | 6.9 MB | `mame-0.289-seta-wasm.zip` |
| `sigma` | 37 | 24 MB | 5.4 MB | `mame-0.289-sigma-wasm.zip` |
| `snk` | 447 | 35 MB | 6.4 MB | `mame-0.289-snk-wasm.zip` |
| `taito` | 771 | 52 MB | 8.8 MB | `mame-0.289-taito-wasm.zip` |
| `tatsumi` | 21 | 33 MB | 5.9 MB | `mame-0.289-tatsumi-wasm.zip` |
| `technos` | 100 | 34 MB | 6.0 MB | `mame-0.289-technos-wasm.zip` |
| `tecmo` | 97 | 33 MB | 6.0 MB | `mame-0.289-tecmo-wasm.zip` |
| `toaplan` | 164 | 34 MB | 6.1 MB | `mame-0.289-toaplan-wasm.zip` |
| `universal` | 70 | 27 MB | 5.8 MB | `mame-0.289-universal-wasm.zip` |
| `vsystem` | 95 | 34 MB | 6.2 MB | `mame-0.289-vsystem-wasm.zip` |
| `williams` | 225 | 55 MB | 9.0 MB | `mame-0.289-williams-wasm.zip` |
| `zaccaria` | 22 | 27 MB | 5.8 MB | `mame-0.289-zaccaria-wasm.zip` |
| `chess` | 161 | 50 MB | 7.8 MB | `mame-0.289-chess-wasm.zip` |
| `computers` | 1209 | 71 MB | 12.7 MB | `mame-0.289-computers-wasm.zip` |
| `extras` | 1231 | 71 MB | 11.7 MB | `mame-0.289-extras-wasm.zip` |
| `fruit` | 11725 | 72 MB | 17.6 MB | `mame-0.289-fruit-wasm.zip` |
| `handhelds` | 1045 | 35 MB | 7.5 MB | `mame-0.289-handhelds-wasm.zip` |
| `pinball` | 1687 | 41 MB | 8.0 MB | `mame-0.289-pinball-wasm.zip` |
| `slots` | 1139 | 38 MB | 7.0 MB | `mame-0.289-slots-wasm.zip` |
| `heavy` | 202 | 43 MB | 8.0 MB | `mame-0.289-heavy-wasm.zip` |
| `more` | 1338 | 71 MB | 13.3 MB | `mame-0.289-more-wasm.zip` |

Total: 51 cores, 33514 game entries.

## Using a core

Load `<id>.js` with the matching `.wasm` next to it and start it with a ROM zip, e.g. `-video accel -nowindow <game>`. `-video soft` is not supported in the Emscripten build. See `js/mame-wasm.js` for the loader MameCraft uses.

## Building / source

See `build/README.md`. MAME is GPL-2.0+ / BSD-3-Clause (see its `COPYING` and `LICENSE`); the corresponding source is the upstream tag `mame0289` at https://github.com/mamedev/mame plus the small patches listed in `build/README.md`.
