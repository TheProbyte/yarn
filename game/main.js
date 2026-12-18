const storeKey='loopy-loom-2';
let save={level:0,unlocked:0,sound:true};
try {
  const data=JSON.parse(localStorage.getItem(storeKey));
  if(data)Object.assign(save,data);
  else {
    const old=JSON.parse(localStorage.getItem('loopy-loom-1'));
    if(old){save.sound=old.sound;save.unlocked=old.unlocked;}
  }
}catch{}
let level,state,historyList=[],mode='',targets=[],hint=null,bursts=[],chimes;
let phase=null,flights=[],clothX,clothY,size,rackY,rowY,rowStep,toolY,background,pitch;
let then=0,clock=0,scheduled=false;
const center=195,sx=i=>33+i*36,laneX=i=>55+70*i;
const rowPos=i=>rowY+i*rowStep;
const cellX=k=>clothX+k%SIDE*pitch;
const cellY=k=>clothY+Math.floor(k/SIDE)*pitch;
const ease=t=>1-(1-t)**3;
function persist(){
  save.level=level;save.state=state;save.undo=historyList.slice(-20);
  try{localStorage.setItem(storeKey,JSON.stringify(save));}catch{}
}
function start(n,resume=false){
  level=n;state=resume&&save.state?save.state:puzzle(n);
  historyList=resume&&save.undo?save.undo:[];
  flights=[];phase=null;hint=null;bursts=[];mode='';
  if(!state.grid.some(Boolean))mode='won';
  else advance();
  persist();wake();
}
function resize(){
  H=max(690,min(930,Math.round(innerHeight*W/innerWidth)));
  const ratio=min(innerWidth/W,innerHeight/H);
  scale=min(4,ratio*devicePixelRatio);
  screenCanvas.width=W*scale;screenCanvas.height=H*scale;
  screenCanvas.style.width=W*ratio+'px';screenCanvas.style.height=H*ratio+'px';
  ctx.setTransform(scale,0,0,scale,0,0);ctx.lineJoin=ctx.lineCap='round';
  size=min(322,Math.round(238+(H-690)*.46));
  clothX=(W-size)/2;clothY=84;pitch=size/SIDE;
  rackY=clothY+size+55;toolY=H-39;
  rowStep=(toolY-43-rackY-47)/4;rowY=rackY+47+rowStep/2;
  background=offscreen(W,H,scale,landscape);wake();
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
function pick(col){
  if(mode||!state.lanes[col]?.length||!state.rack.includes(null))return;
  historyList.push(copyState(state));
  if(historyList.length>20)historyList.shift();
  const slot=take(state,col);
  flights.push({slot,col,t:0});
  hint=null;tone(-10,.18);persist();
}
function advance(){
  if(phase||flights.length||mode)return;
  const plans=ripPlan(state);
  if(plans.length){
    const largest=max(...plans.map(p=>p.cells.length));
    phase={kind:'pull',plans,t:0,d:.09+Math.sqrt(largest)*.098,beat:-1};
    return;
  }
  if(!state.grid.some(Boolean)){
    save.unlocked=max(level+1,save.unlocked);
    for(let i=0;i<8;i++)burst(center+Math.cos(i)*size*.4,clothY+size/2+Math.sin(i)*size*.4,yarn['yagrobwy'[i]],19);
    [0,4,7,12,16].forEach((n,i)=>tone(n,.65,.09,i*.09));
    phase={kind:'celebrate',t:0,d:.72};
  }else if(stuck(state))mode='stuck';
  persist();
}
function pulled(p){
  const t=min(1,phase.t/phase.d);
  return Math.min(p.cells.length,Math.floor(p.cells.length*t));
}
function update(dt){
  const landing=flights.length;
  for(const f of flights){
    f.t+=dt/.21;
    if(f.t>=1)tone(-5,.13);
  }
  flights=flights.filter(f=>f.t<1);
  if(landing&&!flights.length)advance();
  if(phase){
    phase.t+=dt;
    if(phase.kind==='pull'){
      const beat=Math.floor(phase.t/.066);
      if(beat!==phase.beat){
        phase.beat=beat;
        tone([-8,-5,-1,2,4,7,9,11][beat%8],.072,.028);
        for(const p of phase.plans){
          const k=p.cells[min(p.cells.length-1,pulled(p))];
          burst(cellX(k)+pitch/2,cellY(k)+pitch/2,yarn[p.c],2);
        }
      }
    }
    if(phase.t>=phase.d){
      const done=phase;phase=null;
      if(done.kind==='pull'){
        const drops=applyRip(state,done.plans);
        for(const p of done.plans){
          if(!state.rack[p.slot]){
            burst(sx(p.slot),rackY,yarn[p.c],14);tone(12,.26);
          }
        }
        if(drops.length){
          const shifts=new Int16Array(SIDE*SIDE);
          for(const f of drops)shifts[f.to]=(f.to-f.from)/SIDE;
          phase={kind:'drop',shifts,t:0,d:.20};
        }
        persist();
      }
      if(done.kind==='celebrate')mode='won';
      else advance();
    }
  }
  for(const b of bursts){b.t+=dt;b.x+=b.dx*dt;b.y+=b.dy*dt;b.dy+=220*dt;}
  bursts=bursts.filter(b=>b.t<.65);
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
function thread(p){
  const k=p.cells[min(p.cells.length-1,pulled(p))];
  const x=cellX(k)+pitch/2,y=cellY(k)+pitch/2,a=sx(p.slot);
  const wave=Math.sin(clock*28+p.slot);
  const b=rackY-6;
  ctx.beginPath();ctx.moveTo(a+wave*7,b);
  ctx.bezierCurveTo(a+wave*15,b-52,x+wave*18,y+(b-y)*.56,x,y);
  finish(null,shade(yarn[p.c],-.46),5.4);finish(null,yarn[p.c],3.8);
  finish(null,'#fff9',1);
  dot(x,y,5,'#fff9');sparkle(x,y,10,'white');
}
function cloth(){
  const hidden=new Uint8Array(state.grid.length);
  const pulls=phase?.kind==='pull'?phase.plans:[];
  for(const p of pulls){
    const n=pulled(p);
    for(let i=0;i<n;i++)hidden[p.cells[i]]=1;
  }
  const fall=phase?.kind==='drop'?phase:null;
  const t=fall?fall.t/fall.d:0;
  const offset=t<.78?1-(t/.78)**2:Math.sin((t-.78)/.22*Math.PI)*.036;
  let remaining=0;
  for(let k=0;k<state.grid.length;k++){
    const c=state.grid[k];
    if(c&&!hidden[k]){
      const shift=fall?fall.shifts[k]*offset*pitch:0;
      stitchAt(c,cellX(k),cellY(k)-shift,pitch);
      remaining++;
    }
  }
  header(1-remaining/state.grid.length);
  for(const p of pulls)thread(p);
}
function board(){
  const plans=phase?.kind==='pull'?phase.plans:[];
  state.rack.forEach((sp,slot)=>{
    if(!sp||flights.some(f=>f.slot===slot))return;
    const p=plans.find(p=>p.slot===slot);
    const x=sx(slot);
    if(p)rect(x-16,rackY-21,32,43,13,'#ffdf79','#fff4be',2);
    numbered(p?{...sp,left:sp.left-pulled(p)}:sp,x,rackY-3,.53,true,!!p);
  });
  const zoom=min(1.02,rowStep/65);
  const first=level===0&&!historyList.length&&!state.rack.some(Boolean)&&state.grid.every(Boolean);
  const point=hint?.col??(first?2:-1);
  state.lanes.forEach((lane,col)=>{
    const x=laneX(col);
    for(let i=lane.length-1;i>=0;i--){
      const offset=flights.filter(f=>f.col===col).reduce((sum,f)=>sum+1-ease(f.t),0);
      const y=rowPos(i+offset),selected=i===0&&point===col;
      const s=zoom*(i?.92:1);
      if(!i){
        rect(x-32,y-rowStep/2+1,64,rowStep-2,16,selected?'#ffdf77':'#f6e4b6',selected?'#fff9cd':'#fff1ca',selected?3:1.5);
        register(x,rowY,69,rowStep,()=>pick(col));
      }
      oval(x,y+25*s,26*s,8*s,'#50271172');
      numbered(lane[i],x,y,s);
      if(i)rect(x-31,y-rowStep/2+1,62,rowStep-1,14,'#44261142');
    }
  });
  if(point>=0&&!mode){
    local(laneX(point),rowY-rowStep*.52,1,()=>path('M-11 -9 H11 L0 3Z','#ffbc22','#694022',2));
  }
  for(const {slot,col,t} of flights){
    const x=laneX(col);
    numbered(state.rack[slot],x+(sx(slot)-x)*ease(t),rowY+(rackY-rowY)*t-54*Math.sin(t*Math.PI),zoom+(.55-zoom)*t);
  }
  if(hint&&!mode){
    button(center,rowPos(2),330,39);
    label(hint.text,center,rowPos(2)+1,16,ink,null,0,'Fredoka');
  }
  register(75,toolY,112,52,undo);
  register(195,toolY,112,52,()=>remix(false));
  register(315,toolY,112,52,showHint);
}
function showHint(){
  const col=hintLane(state),edge=bottom(state.grid);
  if(col<0)return;
  const depth=state.lanes[col].findIndex(s=>edge.has(s.c));
  if(depth>=state.rack.filter(s=>!s).length){
    hint={col:-1,text:'Mix to reach a bottom color.',end:clock+2.5};return;
  }
  hint={col,text:depth?'Clear this column to reach a match.':'Pull matching yarn from the bottom!',end:clock+2.5};
}
function undo(){
  if(!historyList.length){hint={col:-1,text:'No moves to undo yet',end:clock+1.4};return;}
  state=historyList.pop();hint=null;mode='';advance();persist();
}
function remix(rescue){
  if(rescue)historyList=[];
  else historyList.push(copyState(state));
  mix(state,rescue);hint=null;mode='';
  for(let i=0;i<5;i++)burst(laneX(i),rowY,yarn[state.lanes[i][0]?.c]||cream,6);
  persist();
}
function dialog(){
  targets=[];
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
    if(historyList.length)choice('Undo move',244,undo);
    sub('Restart level',301);register(center,y+301,180,39,()=>start(level));
  }else if(win){
    title('All unraveled!');
    wood(95,y+69,200,200,11);
    picture(pattern(level),103,y+77,184);
    sub(names[level%names.length],293,20);
    choice('Next level',338,()=>start(level+1),true);
    choice('Play again',396,()=>start(level));
  }else if(settings){
    title('Loopy Loom');
    sub('Tap spools in the top row.',85);
    sub('Match yarn at the bottom edge',111);
    sub('to pull out a connected patch.',134);
    sub('Each number counts down as',164);
    sub('the spool fills. Zero frees a slot!',187);
    sub('Waiting spools pull automatically.',214);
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
  if(phase||flights.length||bursts.length||hint)wake();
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
  if((phase||flights.length)&&Math.abs(y-rowY)>rowStep/2)return;
  if(hit){
    hit.fn();tone(4,.08,.022);
    targets=[];
    // Keep the spool row responsive between animation frames.
    if(!mode)state.lanes.forEach((lane,i)=>{if(lane.length)register(laneX(i),rowY,69,rowStep,()=>pick(i));});
  }else if(!mode&&y>=rowY+rowStep/2&&y<rowPos(3.5)){
    hint={col:-1,text:'Take a spool from the top row.',end:clock+1.5};
  }
  wake();
});
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&chimes)chimes.suspend();});
start(save.level,true);
resize();
Promise.all([document.fonts.load('24px Lilita'),document.fonts.load('18px Fredoka')]).then(resize);
