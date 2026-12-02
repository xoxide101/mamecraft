param([string]$Pack = '\\192.168.43.41\Data_1_55tb_Raid0\MAME\MAME 0.269 EXTRAs', [string]$Roms = '\\192.168.43.8\Web\craft\mame\roms\mame', [string]$Out = '\\192.168.43.8\Web\craft\mame\images', [string]$Names = 'C:\Users\raver\mamecraft\cores\names.json')
# Pulls artwork for the ROMs you have out of the EmuMovies/MAME-extras style packs (zip of <romname>.png). Only matching files are written.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$have = @{}
Get-ChildItem $Roms -Filter *.zip -File | ForEach-Object { $have[$_.BaseName.ToLower()] = 1 }
# Clones fall back to the parent's picture, so the parent counts as wanted too.
$nm = Get-Content $Names -Raw | ConvertFrom-Json
foreach ($k in @($have.Keys)) { $e = $nm.$k; if ($e -and $e[3]) { $have[$e[3].ToLower()] = 1 } }
foreach ($kind in 'select', 'artpreview', 'logo', 'icons') {
  $dest = Join-Path $Out $kind
  New-Item $dest -ItemType Directory -Force | Out-Null
  $z = [IO.Compression.ZipFile]::OpenRead((Join-Path $Pack "$kind.zip"))
  $n = 0
  foreach ($en in $z.Entries) {
    $base = [IO.Path]::GetFileNameWithoutExtension($en.Name).ToLower()
    if (-not $have.ContainsKey($base)) { continue }
    $target = Join-Path $dest $en.Name.ToLower()
    if (Test-Path $target) { continue }
    [IO.Compression.ZipFileExtensions]::ExtractToFile($en, $target, $true)
    $n++
  }
  $z.Dispose()
  "$kind : $n files"
}
