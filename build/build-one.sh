#!/bin/bash
cd ~/mamebuild
export MAMBA_ROOT_PREFIX=~/mamebuild/mm
eval "$(./bin/micromamba shell hook -s bash)"
micromamba activate b
source emsdk/emsdk_env.sh >/dev/null 2>&1
unset CFLAGS CXXFLAGS CPPFLAGS LDFLAGS DEBUG_CFLAGS DEBUG_CXXFLAGS CONDA_BUILD_SYSROOT CMAKE_ARGS CC CXX AR LD
cd mame
emmake make SUBTARGET=pacfamily SOURCES=src/mame/pacman/pacman.cpp,src/mame/pacman/jrpacman.cpp WEBASSEMBLY=1 NOWERROR=1 REGENIE=1 -j24 > ~/mamebuild/build2.log 2>&1
echo "EXIT $?" >> ~/mamebuild/build2.log
ls -la pacfamily.* >> ~/mamebuild/build2.log 2>&1
