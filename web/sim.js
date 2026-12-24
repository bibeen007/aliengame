export function bytes(value) {
  return Uint8Array.from(atob(value), (x) => x.charCodeAt(0));
}

export async function initEngine(data) {
  let memory;
  const { instance } = await WebAssembly.instantiate(bytes(data.wasm), {
    wasi_snapshot_preview1: {
      random_get(ptr, n) {
        crypto.getRandomValues(new Uint8Array(memory.buffer, ptr, n));
        return 0;
      },
    },
  });
  const engine = instance.exports;
  memory = engine.memory;
  engine._initialize();
  const tiles = bytes(data.map.collision);
  if (tiles.length !== 270 * 120) throw Error('Carte invalide');
  new Uint8Array(memory.buffer, engine.indices(), tiles.length).set(tiles);
  if (!engine.init(tiles.length)) throw Error('Point de départ introuvable');
  const launcher = new Float32Array(memory.buffer, engine.launcher(), 12);
  return {
    engine, launcher,
    ropePath(x, y) {
      const ptr = engine.ropePath(x, y);
      const n = new Float32Array(memory.buffer, ptr, 1)[0];
      return new Float32Array(memory.buffer, ptr, 2 + 2*n);
    },
    supplies: new Float32Array(memory.buffer, engine.supplies(), 4 + 8 * new Float32Array(memory.buffer, engine.supplies(), 4)[3]),
    bubbles: new Float32Array(memory.buffer, engine.bubbles(), 12 * launcher[11]),
    state: new Float32Array(memory.buffer, engine.state(), 34),
    blaster: new Float32Array(memory.buffer, engine.blaster(), 8),
    hammer: new Float32Array(memory.buffer, engine.hammer(), 28),
    defense: new Float32Array(memory.buffer, engine.defense(), 24),
    shots: new Float32Array(memory.buffer, engine.shots(), 100),
  };
}
