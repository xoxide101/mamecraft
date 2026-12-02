# cores/

- `cores.json` - the system registry: every system, its file types, and for the MAME system the list of WebAssembly cores and the games each one runs.
- `<id>/<id>.js` + `<id>/<id>.wasm` - one MAME 0.289 WebAssembly core per maker family. Download them from the project's Releases page (`mame-0.289-<id>-wasm.zip`) and unpack each into its own folder.

New core folders are found automatically if they contain `<id>.js`, `<id>.wasm` and a `<id>.games` (or `games.txt`) file with one MAME short name per line. See `docs/CORES.md` for the table of cores and `build/README.md` to build your own. Binaries are git-ignored.
