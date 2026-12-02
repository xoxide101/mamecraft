<?php
// Scans roms/<system>/ and the installed cores. Read-only; nothing outside roms/, cores/ and states/ is touched.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$base = __DIR__;
$cfg = json_decode(file_get_contents($base . '/cores/cores.json'), true);
// Real names: cores/names.json maps a ROM short name to [full name, year, maker, parent] (see gen-names.mjs).
$names = is_file($base . '/cores/names.json') ? (json_decode(file_get_contents($base . '/cores/names.json'), true) ?: []) : [];
$out = ['data' => $cfg['data'], 'systems' => []];

// Auto-discover wasm cores dropped into cores/<id>/ (needs <id>.wasm and a <id>.games or games.txt list of short names).
function discover(string $base, array $known): array {
    $found = [];
    foreach (glob($base . '/cores/*', GLOB_ONLYDIR) ?: [] as $d) {
        $id = basename($d);
        if (isset($known[$id]) || !is_file("$d/$id.wasm") || !is_file("$d/$id.js")) continue;
        $list = is_file("$d/$id.games") ? "$d/$id.games" : (is_file("$d/games.txt") ? "$d/games.txt" : null);
        if (!$list) continue;
        $games = array_values(array_filter(array_map('trim', file($list))));
        if ($games) $found[] = ['id' => $id, 'games' => $games];
    }
    return $found;
}

foreach ($cfg['systems'] as $s) {
    $cores = $s['cores'] ?? [];
    $map = []; // game short name -> core id (first core listing it wins)
    if (($s['engine'] ?? '') === 'wasm') {
        $known = [];
        foreach ($cores as $c) $known[$c['id']] = true;
        foreach (discover($base, $known) as $c) $cores[] = $c;
        foreach ($cores as $c) foreach ($c['games'] ?? [] as $g) if (!isset($map[$g])) $map[$g] = $c['id'];
    }
    $installed = [];
    foreach ($cores as $c) $installed[$c['id']] = is_file($base . '/cores/' . $c['id'] . '/' . $c['id'] . '.wasm');

    $dir = $base . '/roms/' . $s['id'];
    $games = [];
    if (is_dir($dir)) {
        foreach (scandir($dir) as $f) {
            if ($f[0] === '.' || stripos($f, 'readme') === 0) continue;
            $ext = strtolower(pathinfo($f, PATHINFO_EXTENSION));
            if (!in_array($ext, $s['ext'], true)) continue;
            $stem = strtolower(pathinfo($f, PATHINFO_FILENAME));
            $name = pathinfo($f, PATHINFO_FILENAME);
            $name = trim(preg_replace('/\s*[\(\[][^)\]]*[\)\]]/', '', $name)) ?: $name;
            $game = ['file' => $f, 'title' => $name, 'size' => filesize($dir . '/' . $f)];
            if (($s['engine'] ?? '') === 'wasm') {
                if (isset($map[$stem]) && !empty($installed[$map[$stem]])) {
                    $game['core'] = $map[$stem];
                } else {
                    $game['nocore'] = true; // ROM present, but no installed core lists this game
                }
                // AI-capable = a memory reader exists, so an agent gets exact state and not only pixels.
                $game['agent'] = is_file($base . '/states/' . $stem . '.lua');
                // Not a GAME() entry in the MAME sources = a computer or console, which needs a real keyboard.
                $game['kind'] = (isset($names[$stem]) && ($names[$stem][4] ?? '') !== 'c') ? 'arcade' : 'computer';
                if (isset($names[$stem])) {
                    [$game['name'], $game['year'], $game['maker'], $game['parent']] = $names[$stem] + [null, '', '', ''];
                }
                // Artwork in images/<kind>/<rom>.<ext>; a clone falls back to its parent's picture.
                $img = [];
                foreach ([$stem, $game['parent'] ?? ''] as $cand) {
                    if ($cand === '') continue;
                    foreach (['select' => 'tile', 'artpreview' => 'tile2', 'logo' => 'logo', 'icons' => 'icon'] as $kind => $slot) {
                        if (isset($img[$slot])) continue;
                        foreach (['png', 'jpg', 'ico'] as $x) {
                            if (is_file("$base/images/$kind/$cand.$x")) { $img[$slot] = "images/$kind/$cand.$x"; break; }
                        }
                    }
                }
                if ($img) $game['img'] = $img;
            }
            $games[] = $game;
        }
    }
    usort($games, fn($a, $b) => strcasecmp($a['name'] ?? $a['title'], $b['name'] ?? $b['title']));
    $s['games'] = $games;
    unset($s['cores']); // the per-core game lists are large and only the server needs them
    $s['coreCount'] = count($cores);
    $s['coresInstalled'] = count(array_filter($installed));
    if (($s['engine'] ?? '') === 'wasm') {
        // Arcade machines stay in MAME; computers, consoles and other systems get their own entry (same ROM folder).
        $arc = array_values(array_filter($games, fn($g) => ($g['kind'] ?? 'arcade') === 'arcade'));
        $sys = array_values(array_filter($games, fn($g) => ($g['kind'] ?? 'arcade') !== 'arcade'));
        $a = $s; $a['games'] = $arc; $a['name'] = 'Arcade (MAME 0.289)'; $a['label'] = 'Arcade'; $a['sub'] = 'MAME 0.289 arcade machines'; $a['dir'] = $s['id'];
        $b = $s; $b['games'] = $sys; $b['id'] = $s['id'] . 'sys'; $b['name'] = 'Computers & consoles (MAME 0.289)'; $b['label'] = 'Computers & consoles'; $b['sub'] = 'MAME 0.289 systems'; $b['dir'] = $s['id'];
        $out['systems'][] = $a; $out['systems'][] = $b;
        continue;
    }
    $out['systems'][] = $s;
}
$json = json_encode($out, JSON_UNESCAPED_SLASHES);
// Every scan also refreshes library.js, so the page lists the same games when opened from disk without PHP.
$js = 'window.CRAFT_LIBRARY = ' . $json . ";\n";
$target = $base . '/library.js';
if (!is_file($target) || @file_get_contents($target) !== $js) @file_put_contents($target, $js);
echo $json;
