// Snapshot header: HP, capacity, KO ticks, count. Slots: kind, x, y,
// remaining, period, recipient (-1 if none), delta, ticks since return.
export function createSupplies(batch) {
  const markers = batch('supplies', 32, 194);
  const icons = [];
  return (state, time) => {
    for (let i = 4, k = 0; i < state.length; i += 8, k++) {
      const icon = icons[k] ??= batch('supplies', 1, 195);
      const kind = state[i], x = state[i+1], y = state[i+2];
      const left = state[i+3], age = state[i+7], since = state[i+4] - left;
      const pulse = left ? 0 : Math.exp(-age/6)*Math.sin(age*.5);
      const size = 34 + pulse * 10;
      if (left) {
        markers.quad(x, y+6, 26, 12, 384, 76, 128, 52);
        if (since < 18) for (const sign of [-1, 1]) {
          const d = 16 * (1-since/18);
          markers.quad(x+sign*(8+since), y-10-since*1.6, d, d, 410, 0, 76, 76, sign*since*.1);
        }
      }
      icon.mesh.material.opacity = left ? Math.max(0, 1-left/150)*.7 : 1;
      if (left < 150) icon.quad(x, y-5+2*Math.sin(time*.1+k), size, size, 128*kind, 0, 128, 128);
      icon.flush();
    }
    markers.flush();
  };
}

export function stockHud(sim, sound) {
  const r = sim.supplies;
  let ammoChanged = false;
  const hp = document.getElementById('hp');
  const text = r[2] ? 'KO · ' + Math.ceil(r[2]*sim.defense[7]/1000) + ' s' : r[0]+'/'+r[1]+' HP';
  if (hp.textContent !== text) hp.textContent = text;
  hp.classList.toggle('danger', r[0] <= r[1]/4);
  for (let i=4; i<r.length; i+=8) {
    if (!r[i+6] || r[i+5] !== 0) continue;
    const kind = r[i];
    if (kind) ammoChanged = true;
    sound(['heal','pellets','pod'][kind]);
    const label = document.getElementById(['hp','ammo','bombAmmo'][kind]);
    label.animate([{color:'#fff',transform:'scale(1.3)'},{}], 430);
    const toast = document.getElementById('gain');
    toast.textContent = '+'+r[i+6]+' '+['HP','Gum Ammo','Bubble Ammo'][kind];
    toast.animate([{opacity:1,transform:'translateY(8px)'},{opacity:1,offset:.7},{opacity:0,transform:'translateY(-16px)'}], 1100);
  }
  return ammoChanged;
}
