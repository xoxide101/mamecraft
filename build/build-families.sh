#!/bin/bash
# Builds one WebAssembly core per maker folder of MAME 0.289, skipping the heavy 3D / laserdisc-era boards.
# Output: ~/mamebuild/out/<family>/<family>.{js,wasm} plus <family>.games (short names found in the sources). Progress: ~/mamebuild/families.status
cd ~/mamebuild
export MAMBA_ROOT_PREFIX=~/mamebuild/mm
eval "$(./bin/micromamba shell hook -s bash)"
micromamba activate b
source emsdk/emsdk_env.sh >/dev/null 2>&1
unset CFLAGS CXXFLAGS CPPFLAGS LDFLAGS DEBUG_CFLAGS DEBUG_CXXFLAGS CONDA_BUILD_SYSROOT CMAKE_ARGS CC CXX AR LD
mkdir -p out
STATUS=~/mamebuild/families.status
FAMILIES="namco sega konami taito capcom atari dataeast nintendo irem snk williams midway seibu jaleco nichibutsu toaplan gaelco seta kaneko cinematronics exidy bally universal technos tecmo galaxian cave nmk tatsumi midw8080 dynax itech merit atlus sanritsu igs vsystem sigma zaccaria ramtek robotron shared misc"
# heavy boards left out (3D hardware, huge, or laserdisc/CHD based)
SKIP='naomi|chihiro|triforce|model3|model2|hikaru|namcos22|namcos23|namcos12|namcos11|namcos10|namcos21|taitopjc|taitojc|taitotz|taitowlf|taitosj_x|konamim2|hornet|zr107|gticlub|viper|firebeat|cobra|cps3|lindbergh|midvunit|midzeus|seattle|vegas|gaelco3d|jaguar|dc|ps2|crystal|lasr|dlair|laserdisc|sega_pico|stv|saturn|megaplay_x|hng64|policetr|artmagic_x|atarigx2|atarisy4|mediagx|vp101|pgm2|zn\.|simpbowl'
echo "started $(date)" > $STATUS
for fam in $FAMILIES; do
  dir=src/mame/$fam
  [ -d mame/$dir ] || { echo "$fam: no such folder" >> $STATUS; continue; }
  files=$(cd mame && ls $dir/*.cpp | grep -Ev "/($SKIP)[^/]*\.cpp$" | tr '\n' ',' | sed 's/,$//')
  [ -n "$files" ] || { echo "$fam: no files" >> $STATUS; continue; }
  n=$(echo $files | tr ',' '\n' | wc -l)
  echo "$fam: building $n files $(date +%H:%M)" >> $STATUS
  cd mame
  t0=$(date +%s)
  emmake make SUBTARGET=$fam SOURCES=$files WEBASSEMBLY=1 NOWERROR=1 REGENIE=1 -j16 > ~/mamebuild/build-$fam.log 2>&1
  rc=$?
  t1=$(date +%s)
  if [ $rc -eq 0 ] && [ -f $fam.wasm ]; then
    mkdir -p ../out/$fam
    cp $fam.js $fam.wasm ../out/$fam/
    echo $files | tr ',' '\n' | xargs cat | grep -oE '^(GAME|GAMEL|GAMEB|CONS|COMP|SYST)\(\s*[0-9?]+\s*,\s*[a-z0-9_]+' | sed -E 's/.*,\s*//' | sort -u > ../out/$fam/$fam.games
    size=$(du -m ../out/$fam/$fam.wasm | cut -f1)
    echo "$fam: DONE ${size}MB, $(wc -l < ../out/$fam/$fam.games) games, $(( (t1-t0)/60 )) min" >> $STATUS
  else
    echo "$fam: FAILED (exit $rc) after $(( (t1-t0)/60 )) min, see build-$fam.log" >> $STATUS
  fi
  rm -f $fam.js $fam.wasm $fam.html $fam.wasm.map
  cd ..
done
echo "finished $(date)" >> $STATUS
