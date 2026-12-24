import {rules} from './ctf.js';
const $=id=>document.getElementById(id);
const team=['▲ Rouge','◆ Bleu'], colors=['#ff5772','#4bcfff'];
const labels={START:'À vous de jouer !',STEAL:'Drapeau volé',DROP:'Drapeau lâché',
  RECOVER:'Drapeau repris',RETURN:'Retour à la base',CAPTURE:'Capture !',MINUTE:'Dernière minute',
  OVERTIME:'Prolongation · prochaine capture décisive',VICTORY:'Victoire !',DEFEAT:'Défaite'};
const clock=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
const status=(f,now)=>f.owner?'Porté':f.state==='AT_BASE'?'En base':'Au sol · '+Math.ceil((f.until-now)/rules.hz)+' s';
const put=(id,value)=>{ if($(id).textContent!==String(value)) $(id).textContent=value; };

export function setupMatchUI(match,actions) {
  const ctx=$('flags').getContext('2d');
  const board=$('scoreboard');
  let noticeUntil=0;
  const rows=match.actors.map(p=>{
    const tr=document.createElement('tr');
    const button=document.createElement('button');
    button.textContent=team[p.team][0]+' '+p.name;
    button.onclick=()=>{actions.select(p);if(match.running) board.hidden=true;};
    tr.insertCell().append(button);
    for(let i=0;i<7;i++) tr.insertCell();
    tr.className='side'+p.team;
    return tr;
  });
  $('scores').replaceChildren(...rows);
  $('beginMatch').onclick=()=>{ match.start();board.hidden=true;actions.clear(); };
  $('leaveMatch').onclick=actions.leave;
  $('againMatch').onclick=actions.again;
  $('scoreKey').onclick=()=>match.toggle();
  match.toggle=()=>{
    if(!match.running) return;
    actions.clear();
    board.hidden=!board.hidden;
    match.hud();
  };
  $('lab').checked=false;
  for(const [i,el] of ['redBase','blueBase','middle'].entries()) $(el).onclick=()=>{
    const p=match.current;
    if(!match.running||!$('lab').checked||p.dead) return;
    // Local placement tool only. Never edits a score or flag.
    const [x,y]=i===2?[4304,2256]:match.flags[i].home;
    p.e.place(x+(i===0?65:i===1?-65:0),y);
    p.old.set(p.s);
    actions.select(p);
    board.hidden=true;
  };
  match.announce=(type,p,side)=>{
    if(type==='END') type=match.current.team===side?'VICTORY':'DEFEAT';
    put('notice',labels[type]+(side==null?'':'  ·  '+team[side])+(p?'  /  '+p.name:''));
    $('notice').animate([{transform:'scale(.82)'},{transform:'scale(1.09)'},{transform:'scale(1)'}],245);
    noticeUntil=match.now+100;
    actions.call(type,p);
    if(type==='VICTORY'||type==='DEFEAT') board.hidden=false;
  };
  match.hud=()=>{
    const p=match.current, done=match.phase==='FINISHED', waiting=match.phase==='WAITING';
    const countdown=match.phase==='COUNTDOWN';
    for(const f of match.flags) {
      put('score'+f.team,match.score[f.team]);
      put('status'+f.team,status(f,match.now));
    }
    put('timer',match.phase==='OVERTIME'?'PROL.':clock(Math.ceil(match.left/rules.hz)));
    put('playerTag',team[p.team]+'  /  '+p.name+'   ·   Tab');
    $('notice').hidden=!countdown&&match.now>=noticeUntil;
    if(countdown) put('notice',Math.ceil(match.wait/rules.hz));
    $('carrying').hidden=!p.flag;
    $('gear').classList.toggle('locked',!!p.flag);
    if(board.hidden) return;
    put('boardTitle',done?team[match.winner]+' gagne  ·  '+match.score.join(' – '):waiting?'Choisis ton joueur':'Tableau des scores');
    put('boardHelp',done?'Partie terminée · Statistiques finales':
      '5 captures ou 8 minutes · Un joueur à la fois. Clique sur un nom pour prendre le contrôle.');
    $('beginMatch').hidden=!waiting;
    $('againMatch').hidden=!done;
    $('labTools').hidden=done;
    $('places').hidden=!match.running||!$('lab').checked;
    for(const q of match.actors) {
      const row=rows[q.id],s=q.stats;
      row.classList.toggle('selected',q===p);
      row.querySelector('button').disabled=done;
      [s.kills,s.deaths,s.captures,s.returns,s.damage,s.blocked,clock(Math.floor(s.held/rules.hz))]
        .forEach((v,i)=>{ if(row.cells[i+1].textContent!==String(v)) row.cells[i+1].textContent=v; });
    }
  };
  match.visible=(p,x,y,cx,cy)=>p.team===match.current.team||match.current.e.ropeClear(cx,cy,x,y);
  match.overlay=(cx,cy,w,h,t)=>{
    const c=ctx.canvas,d=Math.min(2,devicePixelRatio);
    if(c.width!==Math.round(innerWidth*d)||c.height!==Math.round(innerHeight*d)) {
      c.width=Math.round(innerWidth*d); c.height=Math.round(innerHeight*d);
    }
    ctx.setTransform(d,0,0,d,0,0);
    ctx.clearRect(0,0,innerWidth,innerHeight);
    const z=innerWidth/w,X=x=>innerWidth/2+(x-cx)*z,Y=y=>innerHeight/2+(y-cy)*z;
    for(const f of match.flags) {
      const p=f.owner, s=p?.s;
      const px=p?p.old[0]+t*(s[0]-p.old[0]):f.point[0];
      const py=p?p.old[1]+t*(s[1]-p.old[1]):f.point[1];
      if(p&&!match.visible(p,s[0],s[1],cx,cy)) continue;
      const side=p?(Math.abs(s[2])>2?-Math.sign(s[2]):Math.cos(p.angle)>0?-1:1):f.team?-1:1;
      const x=px+(p?side*29:0), y=py+(p?-12:14);
      ctx.save();ctx.translate(X(x),Y(y));ctx.scale(side*z,z);
      drawFlag(ctx,f.team,match.now+t,s?.[2]||0,s?.[3]||0,f.state==='DROPPED');
      ctx.restore();
    }
    ctx.font='bold 13px Barlow, sans-serif';ctx.textAlign='center';
    for(const p of match.actors) {
      const x=p.old[0]+t*(p.s[0]-p.old[0]), y=p.old[1]+t*(p.s[1]-p.old[1]);
      if(!p.active||!match.visible(p,x,y,cx,cy)) continue;
      const text=team[p.team][0]+' '+p.name+(p.flag?' ⚑':'');
      const size=ctx.measureText(text).width+12;
      const u=X(x),v=Y(y-39)-(p.flag?26*z:0);
      ctx.fillStyle=p===match.current?'#fffbec':'#140e29e8';
      ctx.beginPath();ctx.roundRect(u-size/2,v-15,size,19,6);ctx.fill();
      ctx.fillStyle=p===match.current?(p.team?'#005088':'#a20a3a'):colors[p.team];
      ctx.fillText(text,u,v-1);
    }
  };
  board.hidden=false;
  match.hud();
}

// Glossy chewing-gum pennants. A bitten fly edge and an alien emblem give
// each team a different silhouette even without the red/blue tint.
function drawFlag(c,team,t,vx,vy,down) {
  c.lineCap='round';c.lineJoin='round';
  const ink='#180c2a',paint=colors[team];
  const wave=Math.sin(t*.17)*3+Math.max(-6,Math.min(6,-vy*.34));
  const width=39+Math.min(10,Math.abs(vx)*.5);
  c.rotate(down ? .46:Math.sin(t*.11)*.035);
  for(const [color,line] of [[ink,6],['#fff5ca',2.3]]) {
    c.beginPath();c.moveTo(0,0);c.lineTo(0,-62);c.strokeStyle=color;c.lineWidth=line;c.stroke();
  }
  c.translate(0,-59);
  c.beginPath();c.moveTo(1,0);c.bezierCurveTo(14,-7,25,6,width,wave);
  if(team) {c.lineTo(width-10,13+wave);c.lineTo(width,27+wave);}
  else {c.quadraticCurveTo(width-2,9+wave,width+4,10+wave);c.lineTo(width-3,28+wave);}
  c.bezierCurveTo(25,35,12,21,2,29);c.closePath();
  c.fillStyle=paint;c.fill();c.strokeStyle=ink;c.lineWidth=3;c.stroke();
  c.strokeStyle='#fff6';c.lineWidth=2;c.beginPath();c.moveTo(5,3);c.quadraticCurveTo(12,0,20,4);c.stroke();
  c.fillStyle=ink;
  for(const x of [13,23]) {c.beginPath();c.ellipse(x,13,3.3,4.8,x===13?-.5:.5,0,7);c.fill();}
  c.beginPath();c.moveTo(12,19);c.quadraticCurveTo(18,25,26,18);c.strokeStyle=ink;c.stroke();
  c.beginPath();c.arc(0,-4,4,0,7);c.fillStyle='#ccff44';c.fill();c.stroke();
}
