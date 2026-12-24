import {createMatch,rules} from '../ctf.js';

export async function scenarios(data) {
  const check=(v,msg)=>{if(!v) throw Error('CTF: '+msg);};
  const events=[];
  const game=async()=>{
    const m=await createMatch(data,k=>events.push(k));
    check(m.phase==='WAITING'&&m.actors.every(p=>p.sim.supplies[0]===100&&p.sim.blaster[0]===8&&p.sim.launcher[0]===3),'full spawn');
    m.start();
    for(let i=0;i<250;i++) m.tick([{weapon:0,keys:[0,0,0,1,0,1]}]);
    check(m.now===0 && m.phase==='PLAYING'&&m.actors[0].sim.blaster[0]===8,'countdown');
    return m;
  };
  const at=(p,[x,y],offset=0)=>p.e.place(x+offset,y);
  const cmd=(id,weapon,keys)=>({[id]:{weapon,keys}});
  const pass=(m,n)=>{while(n-->0)m.tick();};
  let m=await game();
  let [red,blue]=m.flags;
  const [a,b,c,d]=m.actors;
  at(a,blue.home);
  m.tick(cmd(0,0,[0,0,0,1,0,0,1]));
  check(blue.owner===a&&!a.s[30]&&a.sim.defense[21]===500,'pickup lowers shield');
  for(let i=0;i<90;i++) m.tick(cmd(0,i%3,[0,0,0,1,0,i%2,1]));
  check(!a.s[30]&&a.sim.blaster[0]===8&&a.sim.launcher[0]===3&&!a.sim.hammer[2],'carrier fire');
  at(a,blue.home,100);
  m.tick(cmd(0,1,[0,0,1,0,1000]));
  check(a.s[6]===5,'carrier rope');
  at(d,red.home);
  m.tick();
  at(a,red.home);
  m.tick();
  check(!m.score[0]&&red.owner===d,'capture denied');
  m.disconnect(d.id);
  m.tick();
  check(a.stats.returns===1&&m.score[0]===1&&a.stats.captures===1,'return and capture');
  check(a.stats.held>90,'possession');
  for(let i=0;i<4;i++) {
    at(a,blue.home);m.tick();
    at(a,red.home);m.tick();
  }
  check(m.winner===0&&m.score[0]===5&&m.phase==='FINISHED','five captures');
  const end=m.now;
  pass(m,20);check(m.now===end&&m.score[0]===5,'frozen');

  m=await game();
  const [carrier,boost,friend,foe]=m.actors;
  [red,blue]=m.flags;
  at(carrier,blue.home);at(boost,blue.home);
  m.tick();
  check(blue.owner===carrier&&!boost.flag,'simultaneous steal');
  at(carrier,red.home,100);
  at(boost,red.home,42);
  m.tick(cmd(1,1,[0,0,0,1000,0,1]));
  pass(m,7);
  check(carrier.s[2]>30&&carrier.sim.supplies[0]===100&&carrier.flag===blue,'friendly hammer');
  at(carrier,red.home,100);
  at(boost,red.home,-90);
  at(foe,red.home,30);
  // A real semi-automatic burst, 5 x 20, no training refill or HP writes.
  for(let i=0;i<5;i++) {
    m.tick(cmd(3,0,[0,0,0,1000,0,1]));
    m.tick();
    if(i!==4) pass(m,16);
  }
  check(carrier.dead===200&&carrier.stats.deaths===1&&foe.stats.kills===1&&foe.stats.damage===100,'elimination');
  check(blue.state==='DROPPED'&&!carrier.flag,'drop');
  at(friend,blue.point);
  m.tick();
  check(blue.owner===friend&&!blue.until,'recover');
  m.disconnect(2);
  pass(m,199);
  check(!carrier.dead&&carrier.sim.supplies[0]===100&&carrier.sim.blaster[0]===8&&carrier.sim.launcher[0]===3,'respawn');
  check(blue.state==='DROPPED','disconnect');
  pass(m,550);
  check(blue.state==='DROPPED','not early');
  m.tick();
  check(blue.state==='AT_BASE','automatic return');
  check(!m.changeTeam(0,1),'full side');

  m=await game();
  const [target,guard,,shooter]=m.actors;
  const home=m.flags[0].home;
  at(target,home,30);at(guard,home,100);at(shooter,home,190);
  for(let i=0;i<5;i++) m.tick({1:{weapon:0,keys:[0,0,0,1,0,0,1]},3:{weapon:0,keys:[0,0,0,-1,0,+(i===0)]}});
  check(guard.stats.blocked===20&&target.sim.supplies[0]===100&&shooter.stats.damage===0,'ally shield');
  at(target,m.flags[1].home);m.tick();
  m.disconnect(4);check(m.changeTeam(0,1)&&!target.flag,'team switch');
  m=await game();
  const p=m.actors[0];
  at(p,m.flags[1].home);m.tick();
  at(p,[-150,0]);m.tick();
  check(m.flags[1].state==='AT_BASE'&&!p.flag,'out of bounds');
  m=await game();
  // Race for one ammo box with two actual depleted magazines.
  const [one,two,,three]=m.actors;
  for(const q of [one,two]) at(q,[124*32+16,72*32+16]);
  const fire={weapon:0,keys:[0,0,0,0,-1,1]};
  m.tick([fire,fire]);
  check(one.sim.blaster[0]===8&&two.sim.blaster[0]===7,'one shared pickup');
  check(m.actors.every(q=>q.sim.supplies[23]===500),'shared respawn clock');
  m.tick();
  check(m.actors.every(q=>q.sim.supplies[23]===499),'once per tick');
  // Crossfire resolves on the same frame, independent of slot order.
  at(one,m.flags[0].home,20);at(three,m.flags[0].home,90);
  pass(m,20);
  for(let i=0;i<5;i++) {
    m.tick({0:{weapon:0,keys:[0,0,0,1,0,1]},3:{weapon:0,keys:[0,0,0,-1,0,1]}});
    pass(m,17);
  }
  check(one.dead&&three.dead&&one.stats.kills===1&&three.stats.kills===1,'simultaneous KOs');
  m=await game();
  const runner=m.actors[0];
  at(runner,m.flags[1].home,-65);
  for(let i=0;i<13;i++)m.tick(cmd(0,1,[1,0,0,1000,0]));
  check(runner.flag&&runner.s[2]===8.5,'running carrier motor');
  const [,,mate]=m.actors;
  at(mate,m.flags[1].home,-40);
  at(runner,m.flags[1].home,-40);
  m.tick(cmd(2,2,[0,0,0,0,1,1]));
  pass(m,102);
  check(runner.flag&&runner.sim.supplies[0]===100&&runner.s[3]<-2,'allied bubble boost');
  m=await game();
  pass(m,rules.duration*rules.hz);
  check(m.phase==='OVERTIME'&&events.includes('MINUTE'),'overtime');
  at(m.actors[3],m.flags[0].home);m.tick();
  at(m.actors[3],m.flags[1].home);m.tick();
  check(m.phase==='FINISHED'&&m.winner===1,'sudden death');
  m=await game();
  at(m.actors[0],m.flags[1].home);m.tick();
  at(m.actors[0],m.flags[0].home);m.tick();
  pass(m,rules.duration*rules.hz-2);
  check(m.winner===0&&m.phase==='FINISHED','timer win');
  // Full match on unmodified Outpost. No placement commands, refill or clock edit.
  // Cross the middle lane using only horizontal movement and the two jumps.
  m=await game();
  const volt=m.actors[0];
  const hops=new Set([134,187,253,420,491,550,568,615,636,
    794,858,922,1040,1179,1252,1381,1402,1450,1471]);
  for(let lap=1;lap<=5;lap++) {
    let step=0;
    for(let i=0;i<1650 && m.score[0]<lap;i++) {
      const dir=volt.flag?-1:1;
      // Align to the exit of the base after changing direction.
      if(!step && volt.s[0]>=38*32) step=10;
      if(step) step++;
      m.tick(cmd(0,1,[dir,+hops.has(step),0,dir,0]));
    }
    check(m.score[0]===lap&&!volt.stats.deaths,'full traversal '+lap);
  }
  check(m.winner===0&&volt.stats.captures===5&&m.phase==='FINISHED','unassisted win');
  return 'OK: CTF 3v3, five base-to-base runs, two full clocks, overtime, rules, combat, respawn and stats';
}
