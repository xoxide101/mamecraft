# images/

Game pictures, one folder per kind, files named by ROM short name. The library uses `select` first, then `artpreview`, then `logo` for tiles; `icons` are kept for small uses. The 🖼 button in the library hides pictures for speed.

| Folder | Contents |
|---|---|
| `select/` | game select screens |
| `artpreview/` | artwork previews |
| `logo/` | marquee logos |
| `icons/` | small ICO icons |

Populate with `build/fetch-images.ps1` from the MAME extras packs, or drop your own files in. Nothing here is committed.
