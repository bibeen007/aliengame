// The match is the sole writer of objectives, time and combat results.
// One command per slot per 20 ms step. No DOM, wall clock or random choices.
import {initEngine, bytes} from './sim.js';

export const rules = Object.freeze({
  hz:50, teamSize:3, duration:480, countdown:5, goal:5, returnTime:15,
  carrierMotor:.85, touch:29,
});
const names=['Volt','Fizz','Spike','Mox','Zip','Bloop'];
const idle=[0,0,0,1000,0,0,0,0,0,0];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

export async function createMatch(data, announce=()=>{}) {
  const tiles=bytes(data.map.collision);
  const flags=[195,196].map((tile,team)=>{
    const i=tiles.indexOf(tile);
    if(i<0) throw Error('Missing Outpost flag');
    const col=i%270, row=Math.floor(i/270);
    const home=[col*32+16,row*32+16];
    const spawns=[3,-4,7,5,-2].map(offset=>[home[0]+(team?-1:1)*offset*32,home[1]]);
    return {home,team,spawns,point:home,state:'AT_BASE',owner:null,until:0};
  });
  const actors=await Promise.all(names.map(async(name,id)=>{
    const sim=await initEngine(data);
    const {engine:e,state:s}=sim;
    return {id,name,team:Math.floor(id/rules.teamSize),sim,e,s,old:s.slice(),active:true,
      peers:new Float32Array(e.memory.buffer,e.peers(),16*names.length),
      stock:new Int32Array(e.memory.buffer,e.ctfStock(),(sim.supplies.length-4)/2),
      angle:0,weapon:1,flag:null,dead:0,
      stats:{kills:0,deaths:0,captures:0,returns:0,damage:0,blocked:0,held:0}};
  }));
  const match=new Match(actors,flags,tiles,announce);
  for(const p of actors) match.spawn(p);
  return match;
}

class Match {
  constructor(actors,flags,tiles,announce) {
    Object.assign(this,{actors,flags,tiles,announce});
    this.phase='WAITING';
    this.winner=null;
    this.score=[0,0];
    this.now=0;
    this.left=rules.hz*rules.duration;
    this.shared=new Int32Array(actors[0].stock.length);
    this.respawn=actors[0].e.ctfRespawnTicks();
  }
  get running() { return this.phase==='PLAYING'||this.phase==='OVERTIME'; }
  start() {
    if(this.phase!=='WAITING'||this.actors.some(p=>!p.active)) return;
    this.phase='COUNTDOWN';
    this.wait=rules.hz*rules.countdown;
  }
  usable([x,y]) {
    if(!(x>=14&&y>=14&&x<270*32-14&&y<120*32-14)) return false;
    return ![1,2,3].includes(this.tiles[Math.floor(y/32)*270+Math.floor(x/32)]);
  }
  spawn(p) {
    const spots=this.flags[p.team].spawns;
    const safety=spot=>Math.min(600,...this.actors.filter(q=>q!==p&&q.active&&!q.dead)
      .map(q=>dist(q.s,spot)*(p.team===q.team?1:.6)));
    const point=this.now ? [...spots].sort((a,b)=>safety(b)-safety(a))[0] : spots[p.id%rules.teamSize];
    p.e.ctfSpawn(...point,Math.max(0,this.now-1));
    p.dead=0;
    p.weapon=1;
    p.angle=p.team?Math.PI:0;
    p.old.set(p.s);
  }
  home(f) {
    if(f.owner) {
      f.owner.flag=null;
      f.owner.e.carrier(0,1);
    }
    Object.assign(f,{state:'AT_BASE',point:f.home,owner:null,until:0});
  }
  drop(p) {
    if(!p.flag) return;
    const f=p.flag, point=[p.s[0],p.s[1]];
    this.home(f);
    if(!this.usable(point)) return this.announce('RETURN',null,f.team);
    Object.assign(f,{state:'DROPPED',point,until:this.now+rules.returnTime*rules.hz});
    this.announce('DROP',p,f.team);
  }
  disconnect(id) {
    if(this.phase==='FINISHED') return;
    const p=this.actors[id];
    this.drop(p);
    p.active=false;
  }
  changeTeam(id,team) {
    const p=this.actors[id];
    if(this.phase==='FINISHED'||!this.flags[team]||p.team===team||
      this.actors.filter(q=>q.active&&q.team===team).length>=rules.teamSize) return false;
    this.drop(p);
    p.team=team;
    this.spawn(p);
    return true;
  }
  touching(p,point) {
    const dx=p.s[0]-p.old[0],dy=p.s[1]-p.old[1];
    const t=Math.max(0,Math.min(1,((point[0]-p.old[0])*dx+(point[1]-p.old[1])*dy)/Math.max(.001,dx*dx+dy*dy)));
    const x=p.old[0]+t*dx,y=p.old[1]+t*dy;
    return Math.hypot(point[0]-x,point[1]-y)<=rules.touch && p.e.ropeClear(x,y,...point);
  }
  objectives(live) {
    // Defenders win simultaneous contacts. Slot order breaks equal-team ties.
    for(const f of this.flags) {
      if(f.owner) {
        f.point=[f.owner.s[0],f.owner.s[1]];
        continue;
      }
      if(f.state==='DROPPED') {
        const defender=live.find(p=>p.team===f.team&&this.touching(p,f.point));
        if(defender||this.now>=f.until||!this.usable(f.point)) {
          if(defender) defender.stats.returns++;
          this.home(f);
          this.announce('RETURN',defender,f.team);
          continue;
        }
      }
      const thief=live.find(p=>p.team!==f.team&&this.touching(p,f.point));
      if(!thief) continue;
      const event=f.state==='DROPPED'?'RECOVER':'STEAL';
      thief.flag=f;
      thief.e.carrier(1,rules.carrierMotor);
      Object.assign(f,{state:'CARRIED',owner:thief,point:[thief.s[0],thief.s[1]],until:0});
      this.announce(event,thief,f.team);
    }
    for(const p of live) {
      const own=this.flags[p.team];
      if(!p.flag||own.state!=='AT_BASE'||!this.touching(p,own.home)) continue;
      this.home(p.flag);
      p.stats.captures++;
      this.score[p.team]++;
      this.announce('CAPTURE',p,p.team);
      if(this.score[p.team]>=rules.goal||this.phase==='OVERTIME') return this.finish(p.team);
    }
  }
  finish(team) {
    this.phase='FINISHED';
    this.winner=team;
    this.announce('END',null,team);
  }
  tick(commands=[]) {
    if(this.phase==='COUNTDOWN') {
      if(!--this.wait) {
        this.phase='PLAYING';
        this.announce('START');
      }
      return;
    }
    if(!this.running) return;
    this.now++;
    const live=[];
    for(const p of this.actors) {
      if(!p.active) continue;
      if(p.dead) {
        // Keep the existing KO clock and guard countdown running.
        p.old.set(p.s);
        if(--p.dead) {
          p.e.step(...idle);
          continue;
        }
        this.spawn(p);
      }
      live.push(p);
      p.old.set(p.s);
      if(p.flag) p.stats.held++;
      // Check before the core's boundary clamp can hide an invalid position.
      p.invalid=!this.usable(p.s);
      if(p.invalid) continue;
      const input=commands[p.id];
      const command=input?.keys||idle;
      if(input) p.angle=Math.atan2(command[4],command[3]);
      if([0,1,2].includes(input?.weapon)) p.weapon=input.weapon;
      p.e.equip(p.weapon);
      p.e.step(...command);
    }

    // Gather against one post-movement frame, then apply. A simultaneous
    // elimination cannot remove an attack that already made contact.
    for(const p of live) {
      p.peers.fill(0);
      if(p.invalid) continue;
      for(const q of live) {
        if(p===q||q.invalid||!q.sim.supplies[0]) continue;
        const d=q.sim.defense;
        p.peers.set([p.team===q.team?1:2,q.old[0],q.old[1],q.s[0],q.s[1],q.s[2],q.s[3],
          q.s[30],d[18],d[19],q.s[32]],16*q.id);
      }
      p.e.ctfResolve();
    }
    for(const p of live) {
      const hp=p.sim.supplies[0];
      let damage=0,blocked=0,x=0,y=0,reaction=0;
      for(const source of live) {
        const row=source.peers,j=16*p.id;
        const dealt=Math.min(hp-damage,row[j+11]);
        source.stats.damage+=dealt;
        damage+=dealt;
        if(dealt&&damage===hp) source.stats.kills++;
        blocked+=row[j+12];
        x+=row[j+13];
        y+=row[j+14];
        reaction=Math.max(reaction,row[j+15]);
      }
      p.stats.blocked+=blocked;
      const lost=p.invalid||!this.usable(p.s);
      if(!hp||lost||damage===hp) {
        this.drop(p);
        p.dead=this.respawn;
        p.stats.deaths++;
      }
      p.e.ctfApply(lost?hp:damage,x,y,reaction,blocked,this.respawn);
    }
    const survivors=live.filter(p=>!p.dead);
    // A single shared stock, advanced just once per simulation tick.
    for(const [i,p] of live.entries()) {
      p.stock.set(this.shared);
      p.e.ctfCollect(+(i===0),p.id);
      this.shared.set(p.stock);
    }
    if(!live.length) for(let i=0;i<this.shared.length;i+=4) {
      if(this.shared[i]) this.shared[i]--;
    }
    for(const p of this.actors) {
      const stock=p.sim.supplies;
      for(let j=0;j<this.shared.length;j+=4) {
        const k=4+j*2;
        stock[k+3]=this.shared[j];
        stock[k+5]=this.shared[j+2]===p.id?0:-1;
        stock[k+6]=stock[k+5]===0?this.shared[j+1]:0;
        stock[k+7]=this.shared[j+3];
      }
    }
    this.objectives(survivors);
    if(this.phase!=='PLAYING') return;
    if(--this.left===60*rules.hz) this.announce('MINUTE');
    if(!this.left) {
      if(this.score[0]!==this.score[1]) this.finish(+(this.score[1]>this.score[0]));
      else {
        this.phase='OVERTIME';
        this.announce('OVERTIME');
      }
    }
  }
}
