<?php
// Lists games found under roms/<system>/ . Read-only; no paths outside roms/.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$base = __DIR__;
$cfg = json_decode(file_get_contents($base . '/cores/cores.json'), true);
$out = ['data' => $cfg['data'], 'systems' => []];
foreach ($cfg['systems'] as $s) {
    $dir = $base . '/roms/' . $s['id'];
    $games = [];
    if (is_dir($dir)) {
        foreach (scandir($dir) as $f) {
            if ($f[0] === '.') continue;
            $ext = strtolower(pathinfo($f, PATHINFO_EXTENSION));
            if (!in_array($ext, $s['ext'], true)) continue;
            $name = pathinfo($f, PATHINFO_FILENAME);
            $name = trim(preg_replace('/\s*[\(\[][^)\]]*[\)\]]/', '', $name)) ?: $name;
            $game = ['file' => $f, 'title' => $name, 'size' => filesize($dir . '/' . $f)];
            // Which core runs this game: the first core whose games list contains it, else the system's default core.
            $stem = strtolower(pathinfo($f, PATHINFO_FILENAME));
            foreach (($s['cores'] ?? []) as $c) {
                if (in_array($stem, $c['games'] ?? [], true)) { $game['core'] = $c['id']; break; }
            }
            $games[] = $game;
        }
    }
    usort($games, fn($a, $b) => strcasecmp($a['title'], $b['title']));
    $s['games'] = $games;
    $out['systems'][] = $s;
}
echo json_encode($out, JSON_UNESCAPED_SLASHES);
