// Physical keys. Reserve Q, Space, the arrows and browser/menu shortcuts.
// W may share its contextual jump shortcut only with a reel action.
export function setupBindings() {
  const available = 'ABCDEGHIJKNOPSUVXYZ';
  const definitions = {
    guardKey: 'ShiftLeft',
    reelIn: 'KeyW',
    reelOut: 'KeyS',
    leftKey: 'KeyA',
    rightKey: 'KeyD',
    hookKey: 'KeyH',
  };
  const controls = {};
  const storageKey = 'aliengame.controls.v1';
  let saved = {};
  try {
    const previous = localStorage.getItem('aliengame.shield.key');
    saved = JSON.parse(localStorage.getItem(storageKey)) || {
      guardKey:
        localStorage.getItem('aliengame.shield.key.v2') ?? (previous === 'KeyE' ? null : previous),
    };
  } catch {
    /* Local preferences are optional. */
  }

  const used = new Set();
  for (const [id, fallback] of Object.entries(definitions)) {
    const select = document.getElementById(id);
    const letters = id === 'reelIn' || id === 'reelOut' ? available + 'W' : available;
    if (id === 'guardKey') select.add(new Option('Maj gauche', 'ShiftLeft'));
    for (const letter of letters) select.add(new Option(letter, 'Key' + letter));
    const options = Array.from(select.options, (opt) => opt.value);
    // A legacy S shield binding takes precedence over the new reel default.
    const key = [saved[id], fallback, 'KeyX', ...options].find(
      (k) => options.includes(k) && !used.has(k),
    );
    select.value = key;
    controls[id] = select;
    used.add(key);
  }
  function update() {
    const values = {};
    for (const [id, control] of Object.entries(controls)) values[id] = control.value;
    const assigned = new Set(Object.values(values));
    for (const control of Object.values(controls)) {
      for (const option of control.options)
        option.disabled = option.value !== control.value && assigned.has(option.value);
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(values));
    } catch {
      /* Session only. */
    }
  }
  for (const control of Object.values(controls)) control.onchange = update;
  update();
  return controls;
}
