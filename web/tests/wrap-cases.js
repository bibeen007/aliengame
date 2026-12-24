// Same assertions in Chromium and Node. Uses isolated instances of the
// shipped reactor so the fixture tiles cannot leak into an active game.
export async function wrappingCases(wasm, original) {
  function check(ok, message) {
    if (!ok) throw Error(message);
  }
  async function fixture(grid) {
    const {instance} = await WebAssembly.instantiate(wasm, {wasi_snapshot_preview1:{random_get(){return 0;}}});
    const e = instance.exports;
    e._initialize();
    const memory = e.memory.buffer;
    new Uint8Array(memory,e.indices(),grid.length).set(grid);
    check(e.init(grid.length), 'init');
    const s = new Float32Array(memory,e.state(),34);
    function inspect() {
      check(s[6]===5 && s.every(Number.isFinite),'lost anchor');
      const ptr = e.ropePath(s[0],s[1]);
      const count = new Float32Array(memory,ptr,1)[0];
      check(count>=1 && count<=17, 'path budget');
      const p = new Float32Array(memory,ptr,2+2*count);
      let u=s[0],v=s[1],used=0;
      for(let j=count;j>0;--j) {
        const x=p[j*2], y=p[j*2+1];
        check(e.ropeClear(x,y,u,v), 'segment inside terrain');
        const length=Math.hypot(x-u,y-v);
        // Independent check against the unmodified tile bytes.
        for(let k=1;k<length*2;k++) {
          const t=k/(length*2), a=x+(u-x)*t+.5,b=y+(v-y)*t+.5;
          if(a%32 && b%32)
            check(![1,3].includes(grid[Math.floor(b/32)*270+Math.floor(a/32)]),'solid interior');
        }
        used+=length;
        u=x;v=y;
      }
      check(used<=s[32]+.72, 'rope too long '+used+' / '+s[32]);
      return [...p];
    }
    return {e,s,inspect};
  }

  const tile = new Uint8Array(270*120);
  tile[30*270+50]=193;
  tile[20*270+50]=1;
  tile[25*270+52]=1;
  const {e,s,inspect}=await fixture(tile);
  // Complete a circuit and detonate a sticky bomb beside the wrapped body.
  e.equip(2);
  const bomb=new Float32Array(e.memory.buffer,e.bubbles(),12);
  const log=[];
  for(let i=0;i<169;i++) {
    e.step(i<16?1:i<65?-1:0,+(i===23),1,0,-1000,+(i===68),0,0,707,-707);
    if(i<3) continue;
    const p=inspect();
    if(p[0]!==log.at(-1)) log.push(p[0]);
    check(s[4]===1616 && s[5]===671,'anchor moved');
    if(i===13) check(Math.hypot(s[2],s[3])>9,'lost momentum');
  }
  check(log.join() === '1,2,3,4,5','full circuit '+log);
  check(bomb[0]===3 && bomb[8]>25 && s[3]>20,'tethered blast');
  e.step(0,0,1,0,-1000,0,0,0);
  inspect();
  e.step(0,0,0,0,1000,0,0,0);
  check(!s[32] && !new Float32Array(e.memory.buffer,e.ropePath(s[0],s[1]),1)[0],'release');

  // Incoming hammer at tick 50, then a fast swing past two corners.
  const lane=original.slice();
  lane[62*270+103]=1;
  lane[67*270+101]=1;
  const hit=await fixture(lane);
  hit.e.practice(5);
  let max=0;
  for(let i=0;i<90;i++){
    hit.e.step(0,0,1,0,-1000,0,0,i<50?1:0);
    if(i>=4) max=Math.max(max,hit.inspect()[0]);
    if(i===49) check(hit.s[2]===-38,'hammer impulse');
  }
  check(max>=3,'high speed wrap');
  hit.e.step(0,0,1,0,-1000,0,1,-1);
  check(!hit.s[32] && hit.s[30], 'shield release');

  // Independent instances replay the same controls at different render rates.
  const frames=[];
  for (const hz of [30,60,144,240]) {
    const sim=await fixture(original);
    sim.e.center(1);
    sim.e.reset();
    let tick=-12, last=0;
    for(let f=1;tick<112;f++){
      while(tick<112 && (tick+13)*hz<=f*50) {
        sim.e.step(tick<65?-1:1,0,+(tick>=0),-584,-812,0,0,
          tick>=31 && tick<45?1:tick>=48 && tick<56?-1:0);
        if(tick>=4) {
          const path=sim.inspect();
          const sample=[...sim.s,...path].join();
          if(hz===30) frames.push(sample);
          else check(sample===frames[tick-4], 'rate mismatch');
          last=Math.max(last,path[0]);
        }
        tick++;
      }
      sim.e.ropePath(sim.s[0]+.25,sim.s[1]-.25);
    }
    check(last===3 && sim.inspect()[0]===1 && sim.s[32]===348,'unwrap/length');
  }
  return 'OK: four corners, blast, hammer, guard, manual release, unwrap, 30–240 Hz';
}
