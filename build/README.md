# Building the MAME 0.289 WebAssembly cores

Reproduces the release cores. Tested on Ubuntu 24.04 (WSL2), 32 cores / 23 GB RAM. A single family builds in about a minute once objects are cached; the whole set takes about 15 minutes after the first build.

## Toolchain
- MAME source: tag `mame0289` from https://github.com/mamedev/mame, checked out in `~/mamebuild/mame`
- Emscripten SDK (`emsdk`) in `~/mamebuild/emsdk`
- A conda/micromamba env `b` with a C++ toolchain, python3 and make (no sudo needed)

## Recipe
```
emmake make SUBTARGET=<family> SOURCES=<comma-separated driver .cpp files> \
  WEBASSEMBLY=1 NOWERROR=1 REGENIE=1 -j16
```
Outputs `<family>.js` and `<family>.wasm`. `build-one.sh` builds the Pac-Man family; `build-families.sh` loops over the maker folders under `src/mame/`, skips heavy 3D/laserdisc boards, copies outputs to `out/<family>/` and extracts game short names from the sources into `<family>.games`.

Unset conda's `CFLAGS CXXFLAGS CPPFLAGS LDFLAGS CC CXX AR LD` first so they do not leak into the Emscripten build.

## Small source patches needed on 0.289 with this toolchain
- Add `#include <algorithm>` to `src/lib/netlist/plib/ptypes.h` (`std::copy` is otherwise undefined; hits any family that pulls in netlist audio).
- Add missing standard includes (`<cstdlib>`, `<cmath>`, `<vector>`) where the compiler reports unknown names.
- Provide `gcc`/`g++` names for the compiler wrapper via symlinks if the build looks for them.

## Notes
- `-video soft` is not available in the Emscripten OSD; run with `-video accel`.
- `src/mame/shared` has no system drivers, so it cannot be a core.
- Game to core mapping is generated with `gen-cores.mjs` from the `.games` lists; `gen-docs.mjs` writes `docs/CORES.md`.

## Extra cores (computers, fruit machines, ...)
`build-extra.sh` builds cores from the specific driver files behind ROMs that no maker core covered. Two more patches were needed: rename `PAGE_SIZE` to `CART_PAGE_SIZE` in `src/devices/bus/msx/cart/msxdos2.cpp` (clashes with an Emscripten macro), and raise `INITIAL_MEMORY` from 24MB to 96MB in `scripts/genie.lua` (the larger cores need more than 24MB of static data).
