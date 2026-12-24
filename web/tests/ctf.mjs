import {readFileSync as read} from 'node:fs';
import {scenarios} from './ctf-cases.js';
console.log(await scenarios({wasm:read('dist/engine.wasm','base64'),map:{collision:read('dist/collision.bin','base64')}}));
