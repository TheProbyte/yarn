const storeKey='loopy-loom-3';
const speeds=[.1,.15,.2,.25,.3,.4,.5,.6,.75,.9,1,1.1,1.25,1.5,1.75,2,2.5,3,3.5,4,5];
const speedControl=document.getElementById('speed');
let save={level:0,unlocked:0,sound:true,speed:1};
try {
  const data=JSON.parse(localStorage.getItem(storeKey));
  if(data)Object.assign(save,data);
  else {
    const old=JSON.parse(localStorage.getItem('loopy-loom-2')||localStorage.getItem('loopy-loom-1'));
    if(old){save.level=old.level;save.sound=old.sound;save.unlocked=old.unlocked;}
  }
}catch{}
if(!speeds.includes(save.speed))save.speed=1;
speedControl.value=speeds.indexOf(save.speed);
function setSpeed(speed){
  // Keep the fractional stitch position when adjusting a paused pull.
  if(phase?.kind==='pull'){
    for(const p of phase.plans){
      if(p.wound===p.cells.length)continue;
      const ratio=save.speed/speed;
      p.duration*=ratio;
    }
  }
  save.speed=speed;
  speedControl.value=speeds.indexOf(speed);
  speedControl.setAttribute('aria-valuetext',speed+' times normal speed');
  wake();
}
speedControl.addEventListener('input',()=>setSpeed(speeds[speedControl.valueAsNumber]));
speedControl.addEventListener('change',persist);
let level,state,mode='',targets=[],hint=null,bursts=[],chimes;
let phase=null,flights=[],clothX,clothY,size,rackY,rowY,rowStep,toolY,background,pitch;
let departures=[];
let then=0,clock=0,scheduled=false;
const center=195,sx=i=>center+(i-(CAPACITY-1)/2)*51,laneX=i=>55+70*i;
const rowPos=i=>rowY+i*rowStep;
const ease=t=>1-(1-t)**3;
function persist(){
  save.level=level;save.state=state;
  try{localStorage.setItem(storeKey,JSON.stringify(save));}catch{}
}
function start(n,resume=false){
  level=n;state=resume&&save.state?save.state:puzzle(n);
  if(state.rack.length>CAPACITY){
    // Keep an active Magnet target even if it occupied an old outer slot.
    const selected=state.rack[state.magnetSlot];
    const held=state.rack.filter(Boolean);
    if(selected){
      held.splice(held.indexOf(selected),1);
      held.unshift(selected);
      state.magnetSlot=0;
    }
    const extra=held.splice(CAPACITY);
    state.rack=held.concat(Array(CAPACITY-held.length).fill(null));
    for(const sp of extra){
      const lane=state.lanes.find(l=>l.length<4);
      if(lane)lane.push(sp);
      else state.reserve.unshift(sp);
    }
  }
  state.remaining=state.grid.filter(Boolean).length;
  rearrange=null;magnetQueued=false;
  departures=[];flights=[];phase=null;hint=null;bursts=[];mode='';
  if(pitch)makeRoll();
  if(!state.remaining){mode='won';save.unlocked=max(level+1,save.unlocked);}
  else advance();
  persist();wake();
}
function resize(){
  H=max(690,min(930,Math.round(innerHeight*W/innerWidth)));
  const ratio=min(innerWidth/W,innerHeight/H);
  speedControl.style.width=280*ratio+'px';
  speedControl.style.height=52*ratio+'px';
  speedControl.style.marginTop=-120*ratio+'px';
  speedControl.style.setProperty('--thumb',28*ratio+'px');
  scale=min(3,ratio*devicePixelRatio);
  screenCanvas.width=W*scale;screenCanvas.height=H*scale;
  screenCanvas.style.width=W*ratio+'px';screenCanvas.style.height=H*ratio+'px';
  ctx.setTransform(scale,0,0,scale,0,0);ctx.lineJoin=ctx.lineCap='round';
  size=min(322,Math.round(238+(H-690)*.46));
  clothX=(W-size)/2;clothY=84;pitch=size/SIDE;
  rackY=clothY+size+55;toolY=H-39;
  rowStep=(toolY-43-rackY-47)/4;rowY=rackY+47+rowStep/2;
  background=offscreen(W,H,scale,landscape);makeRoll();wake();
}
function register(x,y,w,h,fn){targets.push({x,y,w,h,fn});}
function tone(note=0,duration=.12,volume=.05,delay=0){
  if(!save.sound||!chimes)return;
  const o=chimes.createOscillator(),g=chimes.createGain(),t=chimes.currentTime+delay;
  o.type='sine';o.frequency.value=392*2**(note/12);
  g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(volume,t+.012);
  g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g);g.connect(chimes.destination);o.start(t);o.stop(t+duration);
}
// Reuse a short noise sample. Overlapping, softly enveloped strokes give
// the thread texture without leaving an oscillator running between moves.
let fibers;
function brush(power){
  if(!save.sound||!chimes)return;
  if(!fibers){
    fibers=chimes.createBuffer(1,Math.ceil(chimes.sampleRate*.4),chimes.sampleRate);
    const data=fibers.getChannelData(0),rand=randomSource(93);
    for(let i=0;i<data.length;i++)data[i]=rand()*2-1;
  }
  const src=chimes.createBufferSource(),filter=chimes.createBiquadFilter();
  const gain=chimes.createGain(),t=chimes.currentTime;
  src.buffer=fibers;
  filter.type='bandpass';filter.frequency.value=570+power*680;filter.Q.value=.84;
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(.027+.045*power,t+.045);
  gain.gain.linearRampToValueAtTime(0,t+.18);
  src.connect(filter);filter.connect(gain);gain.connect(chimes.destination);
  src.start(t,Math.random()*.18,.19);
}
function windingSound(pull){
  let flow=0;
  for(const p of pull.plans)if(p.wound<p.cells.length)flow+=p.flow;
  if(!flow)return;
  const power=1-Math.exp(-flow/100);
  if(pull.t>=pull.nextBrush){
    brush(power);
    pull.nextBrush=pull.t+.105;
  }
  if(pull.t>=pull.nextClick){
    const step=pull.beat++%8;
    tone(-19+(step%2)*3,.045,.018+.011*power);
    if(step%4===0)tone(step?0:-5,.19,.013);
    pull.nextClick=pull.t+.16-.085*power;
  }
}
function burst(x,y,color,n=10){
  for(let i=0;i<Math.ceil(n/6);i++)bursts.push({x,y,c:i%2?color:cream,dx:(Math.random()-.5)*136,dy:-20-Math.random()*92,t:0,r:1+Math.random()*1.8});
}
let rearrange=null, magnetQueued=false;
function notice(text){hint={text,end:clock+1.6};}
function pick(col){
  if(mode||rearrange||!state.rack.includes(null))return;
  const slot=take(state,col);
  if(slot<0)return;
  // A normal pull can pause for a merge. Its counters and grid are already
  // current. A Magnet must finish its selected spool before any merge.
  if(phase?.kind==='pull'&&!phase.magnet&&triple(state.rack)){
    paintStrips(phase,true);
    phase=null;
  }
  // If this well was just freed, bring the outgoing curl home before
  // the incoming spool lands. Game state and input timing stay unchanged.
  for(const e of departures){
    if(e.p.slot===slot)e.handoff={elapsed:0,remaining:e.p.catchTime+liftTime-e.age};
  }
  flights.push({slot,col,x:laneX(col),y:rowY,t:0});
  hint=null;magnetQueued=false;tone(-10,.18);persist();
}
function beginPull(plans){
  plans.forEach(preparePull);
  for(const p of plans)p.start=0;
  phase={kind:'pull',plans,t:-launchTime,d:Infinity,beat:0,nextClick:0,nextBrush:0,
    magnet:!!plans[0].magnet,source:state.grid.slice(),
    cuts:Array.from({length:SIDE},()=>[]),shifts:new Uint16Array(state.grid.length)};
}
// Add pulls to the running animation without rewinding its fabric or clocks.
function joinPulls(layer=false){
  if(mode||triple(state.rack)||state.magnetSlot!=null)return;
  if(phase&&(phase.kind!=='pull'||phase.magnet))return;
  const rack=state.rack.slice();
  for(const f of flights)rack[f.slot]=null;
  const active=[],removed=new Uint16Array(SIDE),claimed=new Set();
  for(const p of phase?.plans||[]){
    for(let i=0;i<p.wound;i++)removed[column(p.cells[i])]++;
    if(p.wound===p.cells.length)continue;
    active.push(p);
    rack[p.slot]=null;
    for(let i=p.wound;i<p.ends[Math.floor(p.depth)];i++)claimed.add(column(p.cells[i]));
  }
  // Check every busy reel, not just empty or waiting slots. A column
  // stays owned until its current stitch has actually been removed.
  const base=state.grid.length-SIDE;
  for(const p of active){
    const extra=[];
    for(let x=0;x<SIDE;x++){
      if(!claimed.has(x)&&state.grid[base+x]===p.c)extra.push(base+x);
    }
    if(!extra.length)continue;
    widenPull(p,extra,removed);
    for(let i=p.wound;i<p.ends[Math.floor(p.depth)];i++)claimed.add(column(p.cells[i]));
    phase.d=max(...phase.plans.map(pullEnd));
  }
  if(magnetQueued||!rack.some(Boolean))return;
  const grid=state.grid.slice();
  for(const x of claimed)grid[base+x]=null;
  const ready=ripPlan({grid,rack});
  if(!ready.length)return;
  if(!phase){beginPull(ready);return;}
  for(const p of ready){
    // Cuts and shifts refer to rows at the beginning of the animation.
    p.cells=p.cells.map(k=>k-removed[column(k)]*SIDE);
    preparePull(p);
    p.start=phase.t+(layer?0:launchTime);
    if(layer)for(const stream of p.streams)stream.joined=phase.t;
    phase.plans.push(p);
    phase.d=max(phase.d,pullEnd(p));
  }
}
function advance(){
  if(phase||flights.length||mode)return;
  if(state.magnetSlot!=null){
    const plan=magnetPlan(state,state.magnetSlot);
    if(plan?.cells.length){beginPull([plan]);return;}
    delete state.magnetSlot;
  }
  const group=triple(state.rack);
  if(group){
    phase={kind:'merge',group,t:0,d:.52};
    [0,5,9].forEach((n,j)=>tone(n,.26,.055,j*.085));
    return;
  }
  if(magnetQueued){
    magnetQueued=false;hint=null;
    if(state.rack.some(Boolean)){mode='magnet';persist();return;}
  }
  const plans=ripPlan(state);
  if(plans.length){beginPull(plans);return;}
  if(!state.remaining){
    save.unlocked=max(level+1,save.unlocked);
    for(let i=0;i<8;i++)burst(center+Math.cos(i)*size*.4,clothY+size/2+Math.sin(i)*size*.4,yarn['yagrobwy'[i]],19);
    [0,4,7,12,16].forEach((n,i)=>tone(n,.65,.09,i*.09));
    phase={kind:'celebrate',t:0,d:1.08,chart:pattern(level)};
  }else if(stuck(state))mode='stuck';
  hint=null;
  persist();
}
// A short sweep of filtered air follows the last loose strand. It ends
// on the same beat as the wrap, with no additional input or wait.
function swish(seconds){
  if(!save.sound||!chimes||!fibers)return;
  const src=chimes.createBufferSource(),filter=chimes.createBiquadFilter();
  const gain=chimes.createGain(),t=chimes.currentTime;
  src.buffer=fibers;src.loop=true;
  filter.type='bandpass';filter.Q.value=1.4;
  filter.frequency.setValueAtTime(490,t);
  filter.frequency.exponentialRampToValueAtTime(1700,t+seconds*.7);
  filter.frequency.exponentialRampToValueAtTime(740,t+seconds);
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(.062,t+seconds*.63);
  gain.gain.linearRampToValueAtTime(0,t+seconds+.04);
  src.connect(filter);filter.connect(gain);gain.connect(chimes.destination);
  src.start(t);src.stop(t+seconds+.05);
}
const liftTime=.46;
function finishReel(p,sp){
  if(!state.rack[p.slot]){
    departures.push({p,sp:{...sp,left:0},age:0});
    swish(p.catchTime);
  }
  if(p.magnet)delete state.magnetSlot;
}
function reelEffects(dt){
  for(const e of departures){
    const before=e.age;
    e.age+=dt;
    if(e.handoff){
      const h=e.handoff;
      h.elapsed+=dt;
      const extra=max(0,h.remaining-.225)*smooth(min(1,h.elapsed/.225));
      e.age+=extra-(e.p.fastForward||0);
      e.p.fastForward=extra;
    }
    if(before<e.p.catchTime&&e.age>=e.p.catchTime){
      tone(4,.21,.038);tone(11,.34,.037,.052);tone(16,.48,.024,.12);
    }
  }
  departures=departures.filter(e=>e.age<e.p.catchTime+liftTime);
}
function drawReleases(){
  for(const {p,sp,age} of departures){
    const x=sx(p.slot),catchAt=p.catchTime;
    const u=min(1,max(0,(age-catchAt)/liftTime));
    const wind=min(1,age/catchAt);
    const angle=p.angle+coast(p,age);
    // Preserve the reel's size and angular velocity across zero. Compress
    // as the last wrap tightens, spring up, then taper into the empty well.
    const coil=smooth(wind);
    const press=.108*Math.exp(-Math.pow((age-catchAt)/.082,2));
    const spring=Math.sin(Math.PI*smooth(min(1,u*1.7)));
    const vanish=smooth(max(0,(u-.22)/.78));
    if(state.rack[p.slot]&&!flights.some(f=>f.slot===p.slot))continue;
    ctx.save();
    if(u>0){
      ctx.globalAlpha=(1-u)**2*.8;
      const ripple=18+9*ease(u);
      oval(x,rackY,ripple,ripple*.8,null,'#fff4ae',2.1*(1-u));
    }
    ctx.globalAlpha=1-smooth(min(1,u*1.4));
    rect(x-21,rackY-22,42,46,13,'#ffdf79','#fff4be',1.5);
    const size=.67*(1+.13*spring)*(1-vanish);
    if(size>.025){
      ctx.globalAlpha=1-vanish;
      const lift=22*smooth(min(1,u*1.38));
      local(x+Math.sin(angle)*1.5*coil,rackY-3+press*24-lift,size,()=>{
        ctx.scale(1+press,1-press);
        numbered(sp,0,0,1,true,{angle,wind});
        // One continuous turn of yarn winds across the front of the barrel.
        const c=yarn[sp.c],wrap=coil;
        const h=-10+11*wrap;
        ctx.beginPath();ctx.moveTo(-24,h-3);ctx.bezierCurveTo(-9,h+5,11,h+6,24,h-3);
        ctx.globalAlpha*=Math.sin(Math.PI*wrap);
        finish(null,shade(c,-.44),5.4);finish(null,shade(c,.22),3.9);
        ctx.translate(0,-1);finish(null,shade(c,.66),1.1);
      },.075*Math.sin(Math.PI*wind)+.2*spring);
    }
    ctx.restore();
  }
}
function update(dt){
  reelEffects(dt);
  if(rearrange){
    rearrange.t+=dt/.42;
    if(rearrange.t>=1)rearrange=null;
  }
  const landing=flights.length;
  for(const f of flights){
    f.t+=dt/.225;
    if(f.t>=1)tone(-5,.13);
  }
  flights=flights.filter(f=>f.t<1);
  if(landing>flights.length){
    if(!phase&&!flights.length)advance();
    else joinPulls();
  }
  if(phase){
    phase.t+=dt;
    if(phase.kind==='pull'&&phase.t>=0){
      // Commit every reel's layer before testing the new bottom. Carry
      // unused frame time forward, including at 5x or a low frame rate.
      let left=min(dt,phase.t);
      while(left>1e-8){
        const active=phase.plans.filter(p=>phase.t>=p.start&&p.finished===undefined);
        if(!active.length)break;
        // Blend the tempos so a single narrow, fast column cannot
        // force a full-width row to vanish in one frame.
        const rate=active.length/active.reduce((sum,p)=>sum+1/rowRate(p),0);
        const limit=min(...active.map(p=>Math.floor(p.depth)+1-p.depth));
        const rows=min(limit,rate*left);
        const step=rows/rate;
        const before=state.remaining;
        for(const p of active){
          const sp=state.rack[p.slot];
          if(!p.nextWave)tone(-5,.14,.03);
          pullTick(p,rows,step);
          if(p.finished!==undefined)finishReel(p,sp);
        }
        left-=step;
        if(state.remaining!==before){
          joinPulls(true);
          phase.d=max(...phase.plans.map(pullEnd));
        }
      }
      windingSound(phase);
    }
    if(phase.kind==='merge'&&!phase.popped&&phase.t>=phase.d*.72){
      phase.popped=true;
      const index=phase.group[0];
      burst(sx(index),rackY,yarn[state.rack[index].c],22);
      tone(16,.31,.085);
    }
    if(phase.t>=phase.d){
      const done=phase;phase=null;
      if(done.kind==='pull')paintStrips(done,true);
      if(done.kind==='merge')merge(state.rack,done.group);
      if(done.kind==='celebrate')mode='won';
      else advance();
    }
  }
  for(const b of bursts){b.t+=dt;b.x+=b.dx*dt;b.y+=b.dy*dt;b.dy+=220*dt;}
  bursts=bursts.filter(b=>b.t<.48);
  if(hint&&clock>hint.end)hint=null;
}
function header(progress){
  const title='Level '+(level+1);
  label(title,center,30,31,'#b07836',cream,5);
  label(title,center,27,31,'#284e3c',cream,4);
  const x=center-68;
  rect(x,48,136,13,7,'#79583a',cream,2.5);
  if(progress>0)rect(x+1,49,134*progress,11,5,grad(0,49,0,60,'#ffdf5b','#e99827'));
  label(Math.floor(progress*100)+'%',center,54.5,11.5,cream,'#664122',2.6,'Fredoka');
  register(34,34,56,55,()=>mode='settings');
  register(356,34,56,55,()=>{page=Math.floor((level%names.length)/12);mode='album';});
}
function board(){
  const plans=phase?.kind==='pull'?phase.plans:[];
  const group=phase?.group;
  state.rack.forEach((sp,slot)=>{
    if(!sp||group?.includes(slot)||flights.some(f=>f.slot===slot))return;
    const p=plans.find(p=>p.slot===slot&&p.wound<p.cells.length);
    const resting=!p&&plans.find(q=>q.slot===slot&&q.c===sp.c&&phase.t<pullEnd(q));
    const x=sx(slot);
    const age=p?phase.t-p.start:0;
    const winding=p&&age>=0;
    const tug=winding?Math.sin(age*30)*Math.exp(-age*9):0;
    if(p){
      const power=1-Math.exp(-p.flow/85);
      rect(x-21,rackY-22,42,46,13,'#ffdf79','#fff4be',1.5+power);
      oval(x,rackY+17,16+power*2,3,'#8d471d66');
    }
    const left=p?sp.left-Math.floor(p.progress-p.wound):sp.left;
    const reel=resting?{angle:resting.angle+coast(resting,phase.t-resting.finished)}:null;
    numbered(p?{...sp,left}:sp,x,rackY-3-3*tug,.67+.045*tug,true,winding?p:reel);
  });
  drawReleases();
  if(group)merging(group,phase.t/phase.d);
  const zoom=min(.94,rowStep/66);
  const point=level===0&&state.remaining===state.grid.length&&!state.rack.some(Boolean)?
    state.lanes.findIndex(l=>l[0]?.c==='b'):-1;
  ctx.save();
  ctx.beginPath();ctx.rect(12,rowY-rowStep*.5-4,366,4*rowStep+8);ctx.clip();
  state.lanes.forEach((lane,col)=>{
    const x=laneX(col);
    if(lane.length)register(x,rowY,69,rowStep,()=>pick(col));
    for(let i=lane.length-1;i>=0;i--){
      const offset=flights.filter(f=>f.col===col).reduce((sum,f)=>sum+1-ease(f.t),0);
      const y=rowPos(i+offset),selected=i===0&&point===col;
      const s=zoom*(i?.87:1);
      let a=x,b=y;
      if(rearrange){
        const from=rearrange.origins.get(lane[i]);
        const t=smooth(rearrange.t);
        a=lerp(from.x,x,t);
        b=lerp(from.y,y,t)-Math.sin(t*Math.PI)*12;
      }
      if(!i&&!rearrange){
        rect(x-32,y-rowStep/2+1,64,rowStep-2,16,selected?'#ffdf77':'#fff9da',selected?'#f4a82c':'#e3b56c',selected?2:1);
      }
      oval(a,b+25*s,26*s,8*s,'#50271144');
      numbered(lane[i],a,b,s);
    }
  });
  ctx.restore();
  if(point>=0&&!mode&&!rearrange){
    local(laneX(point),rowY-rowStep*.52,1,()=>path('M-10 -8 H10 L0 3Z','#ffbc22','#694022',2));
  }
  for(const {slot,x,y,t} of flights){
    const u=smooth(t),a=lerp(x,sx(slot),u),b=lerp(y,rackY-3,u)-36*Math.sin(t*Math.PI);
    const arc=Math.sin(Math.PI*t);
    local(a,b,1,()=>numbered(state.rack[slot],0,0,lerp(zoom,.67,u),u),
      arc*(sx(slot)-x)*.0017);
  }
  if(hint&&!mode){
    button(center,rowPos(2),330,39);
    label(hint.text,center,rowPos(2)+1,16,ink,null,0,'Fredoka');
  }
  register(105,toolY,157,55,()=>remix(false));
  register(285,toolY,157,55,openMagnet);
}
function remix(rescue){
  if(rearrange||flights.length)return;
  if(!rescue){
    const origins=new Map();
    state.lanes.forEach((lane,col)=>lane.forEach((sp,i)=>origins.set(sp,{x:laneX(col),y:rowPos(i)})));
    if(origins.size<2){notice('No other spools to swap.');return;}
    rearrange={origins,t:0};
  }
  mix(state,rescue);hint=null;magnetQueued=false;mode='';
  [0,3,7].forEach((n,i)=>tone(n,.12,.04,i*.045));
  if(rescue)for(let i=0;i<5;i++)burst(laneX(i),rowY,yarn[state.lanes[i][0]?.c]||cream,6);
  persist();
}
function openMagnet(){
  if(!state.rack.some(Boolean)){notice('Place a spool in the tray first.');return;}
  if(phase||flights.length){
    magnetQueued=!magnetQueued;
    if(magnetQueued)hint={text:'Choose a spool after this pull',end:Infinity};
    else hint=null;
    return;
  }
  mode='magnet';hint=null;
}
function attract(slot){
  if(!state.rack[slot])return;
  mode='';
  state.magnetSlot=slot;
  tone(9,.22);
  burst(sx(slot),rackY,yarn[state.rack[slot].c],12);
  persist();advance();
}
function cancelMagnet(){
  mode='';
  advance();
}
function magnetPicker(){
  targets=[];
  // Confine the picker to the tray and supply. Leave the picture and all
  // four wooden rails visible and untouched.
  state.rack.forEach((sp,slot)=>{
    if(!sp)return;
    const x=sx(slot);
    rect(x-21,rackY-22,42,46,13,'#ffdf79','#fff9da',2.3);
    numbered(sp,x,rackY-3,.69,true);
    local(x,rackY-23,1,()=>path('M-6 -5 H6 L0 2Z','#ffd45c','#664122',1.5));
    register(x,rackY,49,59,()=>attract(slot));
  });
  const y=rowY+rowStep*.55;
  rect(12,rowY-rowStep/2-6,366,rowStep*4+13,21,'#2f271195');
  button(center,y,336,78,cream,'#75492b',19);
  icon('magnet',57,y,1.04);
  label('Tap a spool in the tray',center,y-12,21,'#355638');
  label('Fill it from anywhere in the picture.',center,y+14,14,ink,null,0,'Fredoka');
  button(339,y-9,31,31);icon('close',339,y-9,.8);
  register(339,y-9,44,48,cancelMagnet);
  button(285,toolY,157,46,'#ffe083','#634224',21);
  label('Cancel',285,toolY+1,21,'#34472c');
  register(285,toolY,157,55,cancelMagnet);
}
function dialog(){
  targets=[];
  if(mode==='magnet'){magnetPicker();return;}
  const knitting=phase?.kind==='celebrate';
  const reveal=knitting?phase.t/phase.d:1;
  const album=mode==='album',settings=mode==='settings',win=knitting||mode==='won',lost=mode==='stuck';
  const height=album?514:settings?500:win?436:336,y=H/2-height/2;
  if(knitting){
    ctx.save();
    const enter=smooth(min(1,reveal*4));
    ctx.globalAlpha=enter;
    ctx.translate(0,(1-enter)*32);
  }
  rect(0,0,W,H,0,'#201b11a8');
  button(center,H/2,342,height,'#fff2cf','#744624',28);
  function choice(text,dy,fn,green=false){
    const Y=y+dy;
    button(center,Y,260,47,green?'#387053':'#dc793d',green?'#233e24':'#954421',20);
    label(text,center,Y+1,22,cream,green?'#264b34':'#934220',2.5);
    register(center,Y,266,53,fn);
  }
  function sub(text,dy,font=17){label(text,center,y+dy,font,ink,null,0,'Fredoka');}
  function title(text){label(text,center,y+41,30,'#36593c',cream,4);}
  if(!lost&&!win){
    button(321,y+40,36,36);icon('close',321,y+40);
    register(321,y+40,50,50,closeDialog);
  }
  if(lost){
    title('In a tangle!');
    sub('All seven slots are full.',83);
    sub('No spool matches the bottom.',107);
    sub('Revive keeps your progress.',134);
    choice('Revive',184,()=>remix(true),true);
    choice('Restart level',252,()=>start(level));
  }else if(win){
    title('All unraveled!');
    wood(95,y+69,200,200,11);
    if(knitting){
      const d=184/SIDE;
      // Diagonal rows of loops settle into the keepsake from the bottom.
      phase.chart.forEach((c,k)=>{
        const u=column(k),v=row(k);
        const f=min(1,max(0,(reveal*1.52-.16-(SIDE-1-v+.28*u)/SIDE)*12));
        if(!f)return;
        const scale=smooth(f)+.17*Math.sin(f*Math.PI);
        stitchAt(c,103+(u+.5-scale/2)*d,y+77+(v+.5-scale/2)*d+7*(1-f),d*scale);
      });
    }else picture(pattern(level),103,y+77,184);
    sub(names[level%names.length],293,20);
    if(knitting)ctx.globalAlpha=smooth(max(0,(reveal-.68)/.32));
    choice('Next level',338,()=>start(level+1),true);
    choice('Play again',396,()=>start(level));
    if(knitting){ctx.restore();targets=[];}
  }else if(settings){
    title('Settings');
    rect(44,y+66,302,120,18,'#f3dfac','#dfbf80',1.5);
    label('Pull speed',120,y+93,22,'#36593c');
    rect(246,y+77,79,32,15,'#356752');
    label(save.speed+'×',285,y+93,19,cream);
    const progress=speeds.indexOf(save.speed)/(speeds.length-1);
    rect(68,y+124,254,12,6,'#a78054');
    rect(69,y+126,252,8,4,'#fff4cc');
    if(progress)rect(69,y+126,252*progress,8,4,'#429268');
    for(let j=0;j<=20;j+=2)dot(69+j*12.6,y+130,1.5,j/20<progress?cream:'#b07b43');
    label('0.1×',76,y+164,15,ink);
    label('1× Normal',center,y+164,16,'#285c44');
    label('5×',314,y+164,15,ink);
    register(center,y+170,110,28,()=>{setSpeed(1);persist();});
    sub('Match yarn along the bottom edge.',207,16);
    sub('Three matching spools merge.',229,16);
    sub('Magnet pulls from anywhere.',251,16);
    choice('Sound '+(save.sound?'on':'off'),296,()=>{save.sound=!save.sound;persist();},true);
    choice('Restart level',358,()=>start(level));
    choice('Keep playing',433,closeDialog);
  }else if(album){
    title('Field journal');
    const pages=Math.ceil(names.length/12);
    sub('Page '+(page+1)+' of '+pages,82);
    for(const dir of [-1,1]){
      const x=center+dir*107;
      button(x,y+80,61,32);
      label(dir<0?'Prev':'Next',x,y+80,16,ink);
      register(x,y+80,73,42,()=>{page=(page+pages+dir)%pages;});
    }
    for(let j=0;j<12;j++){
      const i=page*12+j;
      if(i>=names.length)break;
      const x=93+j%3*102,Y=y+146+Math.floor(j/3)*96;
      const open=save.unlocked>i;
      button(x,Y,82,82,open?'#fffdf2':'#ebd6a6','#a67945',12);
      if(open){
        picture(pattern(i),x-36,Y-36,72);
        register(x,Y,92,83,()=>{pendingLevel=i;mode='confirm';});
      }else {dot(x,Y,20,'#8a975b');label(i+1,x,Y,18,cream);}
    }
    if(save.unlocked>level){
      sub('Go to level '+(save.unlocked+1),482);
      register(center,y+482,230,44,()=>{pendingLevel=save.unlocked;mode='confirm';});
    }
  }else if(mode==='confirm'){
    title('Switch level?');
    sub('This clears your current puzzle.',102);
    choice('Play level '+(pendingLevel+1),177,()=>start(pendingLevel),true);
    choice('Cancel',245,closeDialog);
  }
}
let pendingLevel,page=0;
function closeDialog(){mode='';}
function draw(){
  speedControl.hidden=mode!=='settings';
  targets=[];ctx.drawImage(background,0,0,W,H);
  cloth();board();
  for(const b of bursts){ctx.globalAlpha=.26*(1-b.t/.48);sparkle(b.x,b.y,b.r,b.c);}
  ctx.globalAlpha=1;
  if(mode||phase?.kind==='celebrate')dialog();
}
function frame(time){
  scheduled=false;
  const dt=min(.05,(time-then)/1000);then=time;clock+=dt;
  if(mode==='settings'){draw();return;}
  update(dt);draw();
  if(phase||flights.length||rearrange||departures.length||bursts.length||hint)wake();
}
function wake(){
  if(!scheduled){scheduled=true;requestAnimationFrame(frame);}
}
screenCanvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary)return;
  const bounds=screenCanvas.getBoundingClientRect();
  const x=(e.clientX-bounds.left)*W/bounds.width,y=(e.clientY-bounds.top)*H/bounds.height;
  if(!chimes&&window.AudioContext)chimes=new AudioContext();
  if(chimes?.state==='suspended')chimes.resume();
  const hit=targets.find(a=>Math.abs(a.x-x)<=a.w/2&&Math.abs(a.y-y)<=a.h/2);
  const pausePull=!mode&&phase?.kind==='pull'&&hit?.x===34&&hit.y===34;
  if(!pausePull&&!mode&&(phase||flights.length)&&y<rowY-rowStep/2)return;
  if(phase?.kind==='celebrate'||rearrange)return;
  if(hit){
    hit.fn(x,y);tone(4,.08,.022);
    targets=[];
    // Keep the spool row responsive between animation frames.
    if(!mode)state.lanes.forEach((lane,i)=>{if(lane.length)register(laneX(i),rowY,69,rowStep,()=>pick(i));});
  }else if(!mode&&y>=rowY+rowStep/2&&y<rowPos(3.5)){
    hint={col:-1,text:'Take a spool from the top row.',end:clock+1.5};
  }
  wake();
});
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){persist();if(chimes)chimes.suspend();}
});
start(save.level,true);
resize();
Promise.all([document.fonts.load('24px Lilita'),document.fonts.load('18px Fredoka')]).then(resize);
