#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p dist/generated
python3 ../datasrc/compile.py network_header >dist/generated/protocol.h
"${ZIG:-zig}" cc -target wasm32-wasi -mexec-model=reactor -nostdlib++ -std=c++14 -O3 -fno-stack-protector -Wl,--strip-all -fno-rtti -fno-exceptions -Idist -I../src \
  ../src/game/gamecore.cpp ../src/game/layers.cpp ../src/game/collision.cpp ../src/game/client/volt.cpp "${BRIDGE:-bridge.cpp}" -o "${OUTPUT:-dist/engine.wasm}"
