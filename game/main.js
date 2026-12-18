const storeKey='loopy-loom-3';
let save={level:0,unlocked:0,sound:true};
try {
  const data=JSON.parse(localStorage.getItem(storeKey));
  if(data)Object.assign(save,data);
  else {
    const old=JSON.parse(localStorage.getItem('loopy-loom-2')||localStorage.getItem('loopy-loom-1'));
    if(old){save.level=old.level;save.sound=old.sound;save.unlocked=old.unlocked;}
  }
}catch{}
let level,state,mode='',targets=[],hint=null,bursts=[],chimes;
let phase=null,flights=[],clothX,clothY,size,rackY,rowY,rowStep,toolY,background,pitch;
let then=0,clock=0,scheduled=false;
const center=195,sx=i=>33+i*36,laneX=i=>55+70*i;
const rowPos=i=>rowY+i*rowStep;
const ease=t=>1-(1-t)**3;
function persist(){
  save.level=level;save.state=state;
  try{localStorage.setItem(storeKey,JSON.stringify(save));}catch{}
}
function start(n,resume=false){
  level=n;state=resume&&save.state?save.state:puzzle(n);
  state.remaining=state.grid.filter(Boolean).length;
  rearrange=null;magnetQueued=false;
  flights=[];phase=null;hint=null;bursts=[];mode='';
  if(pitch)makeRoll();
  if(!state.remaining){mode='won';save.unlocked=max(level+1,save.unlocked);}
  else advance();
  persist();wake();
}
function resize(){
  H=max(690,min(930,Math.round(innerHeight*W/innerWidth)));
  const ratio=min(innerWidth/W,innerHeight/H);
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
function burst(x,y,color,n=10){
  for(let i=0;i<n;i++)bursts.push({x,y,c:i%2?color:cream,dx:(Math.random()-.5)*136,dy:-20-Math.random()*92,t:0,r:2+Math.random()*5});
}
let rearrange=null, magnetQueued=false;
function notice(text){hint={text,end:clock+1.6};}
function pick(col,row=0,magnet=false){
  if(mode||rearrange||!state.rack.includes(null))return;
  const slot=take(state,col,row);
  if(slot<0)return;
  // Lock in the visible counters when a third spool joins a moving pair.
  // Only the portion already shown has been wound onto the spool.
  if(phase?.kind==='pull'&&triple(state.rack)){
    const plans=phase.plans;
    for(const p of plans){
      const count=pulled(p);
      p.cells.length=count;
      p.progress=count;
    }
    phase=null;
    finishPull(plans);
  }
  const x=col<0?center:laneX(col);
  const y=col<0?H+20:rowPos(row);
  flights.push({slot,col,row,x,y,t:0,magnet});
  hint=null;magnetQueued=false;tone(-10,.18);persist();
}
function advance(){
  if(phase||flights.length||mode)return;
  const group=triple(state.rack);
  if(group){
    phase={kind:'merge',group,t:0,d:.52};
    [0,5,9].forEach((n,j)=>tone(n,.26,.055,j*.085));
    return;
  }
  const plans=ripPlan(state);
  if(plans.length){
    plans.forEach(preparePull);
    const duration=max(...plans.map(p=>p.duration));
    for(const p of plans)p.duration=duration;
    phase={kind:'pull',plans,t:0,d:duration+.095,beat:-1};
    return;
  }
  if(!state.remaining){
    save.unlocked=max(level+1,save.unlocked);
    for(let i=0;i<8;i++)burst(center+Math.cos(i)*size*.4,clothY+size/2+Math.sin(i)*size*.4,yarn['yagrobwy'[i]],19);
    [0,4,7,12,16].forEach((n,i)=>tone(n,.65,.09,i*.09));
    phase={kind:'celebrate',t:0,d:.72};
  }else if(stuck(state))mode='stuck';
  else if(magnetQueued)mode='magnet';
  magnetQueued=false;hint=null;
  persist();
}
function finishPull(plans){
  for(const p of plans)erase(p);
  const strips=applyRip(state,plans,true);
  prepareFall(strips);
  for(const p of plans){
    state.remaining-=p.cells.length;
    if(!state.rack[p.slot]){
      burst(sx(p.slot),rackY,yarn[p.c],12);tone(12,.21);
    }
  }
  const shift=strips.reduce((a,s)=>max(a,s.shift),0);
  if(shift)phase={kind:'drop',strips,t:0,d:.105+min(.22,Math.sqrt(shift)*.03)};
}
function update(dt){
  if(rearrange){
    rearrange.t+=dt/.42;
    if(rearrange.t>=1)rearrange=null;
  }
  const landing=flights.length;
  for(const f of flights){
    f.t+=dt/(f.magnet?.42:.225);
    if(f.t>=1)tone(-5,.13);
  }
  flights=flights.filter(f=>f.t<1);
  if(landing&&!flights.length)advance();
  if(phase){
    phase.t+=dt;
    if(phase.kind==='pull'){
      for(const p of phase.plans)pullTick(p,phase.t);
      const beat=Math.floor(phase.t/.085);
      if(beat!==phase.beat){
        phase.beat=beat;
        if(phase.t<phase.d-.095)tone([-12,-8,-5,0,-5,-1,2,4][beat%8],.08,.023);
        for(const p of phase.plans){
          const k=p.cells[pulled(p)];
          if(k!==undefined)burst(clothX+(column(k)+.5)*pitch,clothY+(row(k)-layers()+.5)*pitch,yarn[p.c],1);
        }
      }
    }
    if(phase.kind==='merge'&&!phase.popped&&phase.t>=phase.d*.72){
      phase.popped=true;
      const index=phase.group[0];
      burst(sx(index),rackY,yarn[state.rack[index].c],22);
      tone(16,.31,.085);
    }
    if(phase.t>=phase.d){
      const done=phase;phase=null;
      if(done.kind==='pull')finishPull(done.plans);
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
  register(356,34,56,55,()=>mode='album');
}
function board(){
  const plans=phase?.kind==='pull'?phase.plans:[];
  const group=phase?.group;
  state.rack.forEach((sp,slot)=>{
    if(!sp||group?.includes(slot)||flights.some(f=>f.slot===slot))return;
    const p=plans.find(p=>p.slot===slot);
    const x=sx(slot);
    if(p)rect(x-16,rackY-21,32,43,13,'#ffdf79','#fff4be',2);
    numbered(p?{...sp,left:sp.left-pulled(p)}:sp,x,rackY-3,.53,true,!!p);
  });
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
      const offset=flights.filter(f=>f.col===col&&i>=f.row).reduce((sum,f)=>sum+1-ease(f.t),0);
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
  for(const {slot,col,x,y,t,magnet} of flights){
    const u=smooth(t),a=lerp(x,sx(slot),u),b=lerp(y,rackY-3,u)-36*Math.sin(t*Math.PI);
    if(magnet){
      for(let j=1;j<6;j++){
        const v=max(0,t-j*.05);
        dot(lerp(x,sx(slot),smooth(v)),lerp(y,rackY-3,smooth(v))-36*Math.sin(v*Math.PI),7-j,'#fff8b9aa');
      }
    }
    numbered(state.rack[slot],a,b,lerp(zoom,.55,u));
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
const colorNames={a:'Mint',b:'Blue',f:'Pine',g:'Leaf',y:'Gold',o:'Orange',r:'Red',i:'Cocoa',w:'Cream',v:'Violet'};
function openMagnet(){
  if(!state.rack.includes(null)){notice('Wait for a free slot.');return;}
  if(phase||flights.length){
    magnetQueued=!magnetQueued;
    if(magnetQueued)hint={text:'Magnet ready after this pull',end:Infinity};
    else hint=null;
    return;
  }
  if(!state.grid.some(Boolean))return;
  mode='magnet';hint=null;
}
function attract(c){
  const source=locate(state,c);
  if(!source)return;
  mode='';tone(9,.22);
  pick(source.col,source.row,true);
}
function magnetPicker(){
  targets=[];
  const colors=[...bottom(state.grid)];
  const y=rowY-rowStep/2;
  button(center,y+rowStep*2,361,rowStep*4+6,cream,'#75492b',21);
  button(342,y+24,30,30);icon('close',342,y+24,.8);
  register(342,y+24,45,45,closeDialog);
  label('Pick a bottom color',center,y+26,22,'#355638');
  const rows=colors.length>5?2:1,cols=Math.ceil(colors.length/rows);
  const spacing=min(84,330/cols),height=(rowStep*4-48)/rows;
  colors.forEach((c,i)=>{
    const count=min(cols,colors.length-Math.floor(i/cols)*cols);
    const x=center+(i%cols-(count-1)/2)*spacing;
    const middle=y+46+(Math.floor(i/cols)+.5)*height;
    const s=min(1,(height-23)/64);
    spool(x,middle-10,c,s);
    label(colorNames[c],x,middle+32*s+2,15,ink,null,0,'Fredoka');
    register(x,middle,spacing-1,height,()=>attract(c));
  });
  for(let i=0;i<SIDE;i++){
    const c=state.grid[state.grid.length-SIDE+i];
    if(c){
      const x=clothX+(i+.5)*pitch;
      rect(x-pitch/2,clothY+size+3,pitch+.2,5,0,yarn[c]);

    }
  }
  // Convert the tap to a column once. Adjacent floating point hit boxes
  // can both reject the exact pixel where two stitches meet.
  register(center,clothY+size-4,size,38,x=>{
    const col=min(SIDE-1,max(0,Math.floor((x-clothX)/pitch)));
    const c=state.grid[state.grid.length-SIDE+col];
    if(c)attract(c);
  });
  register(285,toolY,157,55,closeDialog);
}
function dialog(){
  targets=[];
  if(mode==='magnet'){magnetPicker();return;}
  const album=mode==='album',settings=mode==='settings',win=mode==='won',lost=mode==='stuck';
  const height=album?514:settings?432:win?436:336,y=H/2-height/2;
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
    sub('All ten slots are full.',83);
    sub('No spool matches the bottom.',107);
    sub('Revive keeps your progress.',134);
    choice('Revive',184,()=>remix(true),true);
    choice('Restart level',252,()=>start(level));
  }else if(win){
    title('All unraveled!');
    wood(95,y+69,200,200,11);
    picture(pattern(level),103,y+77,184);
    sub(names[level%names.length],293,20);
    choice('Next level',338,()=>start(level+1),true);
    choice('Play again',396,()=>start(level));
  }else if(settings){
    title('Loopy Loom');
    sub('Tap a top spool to pull matching',82);
    sub('yarn from the bottom edge.',104);
    sub('Three of one color merge into one.',135);
    sub('Shuffle rearranges the supply.',165);
    sub('Magnet fetches a spool for a',188);
    sub('bottom color you choose.',210);
    choice('Sound '+(save.sound?'on':'off'),261,()=>{save.sound=!save.sound;persist();},true);
    choice('Restart level',324,()=>start(level));
    choice('Keep playing',385,closeDialog);
  }else if(album){
    title('Field journal');
    sub('Replay a finished picture',82);
    for(let i=0;i<names.length;i++){
      const x=93+i%3*102,Y=y+146+Math.floor(i/3)*96;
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
let pendingLevel;
function closeDialog(){mode='';}
function draw(){
  targets=[];ctx.drawImage(background,0,0,W,H);
  cloth();board();
  for(const b of bursts){ctx.globalAlpha=1-b.t/.65;sparkle(b.x,b.y,b.r,b.c);}
  ctx.globalAlpha=1;
  if(mode)dialog();
}
function frame(time){
  scheduled=false;
  const dt=min(.05,(time-then)/1000);then=time;clock+=dt;
  update(dt);draw();
  if(phase||flights.length||rearrange||bursts.length||hint)wake();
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
  if(!mode&&(phase||flights.length)&&y<rowY-rowStep/2)return;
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
