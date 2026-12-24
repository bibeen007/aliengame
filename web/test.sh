#!/bin/sh
set -eu
cd "$(dirname "$0")"
c++ -std=c++14 -O2 -ffunction-sections -fdata-sections -Idist -I../src \
  ../src/game/gamecore.cpp ../src/game/layers.cpp ../src/game/collision.cpp ../src/game/client/volt.cpp \
  bridge.cpp tests/native.cpp -Wl,--gc-sections -o dist/native
node tests/test.mjs
node tests/timing.mjs
c++ -std=c++14 -O2 -Idist -I../src tests/contact.cpp -o dist/contact
dist/contact
node tests/shield.mjs
node tests/rope.mjs
node tests/hammer.mjs
node tests/blaster.mjs
node tests/reactions.mjs
node tests/launcher.mjs
node tests/resources.mjs
node tests/hands.mjs
node tests/ctf.mjs
