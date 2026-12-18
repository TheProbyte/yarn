const storeKey='loopy-loom-1';
let save={level:0,unlocked:0,sound:true};
try {Object.assign(save,JSON.parse(localStorage.getItem(storeKey)));}catch{}
let level,chart,state,historyList=[],pending=[],moves=[],mode='',targets=[],hint=null,bursts=[],chimes;
let R,Y,rackY,rowY,rowStep,toolY,background,pitch,then=0,clock=0,scheduled=false;
const center=195, sx=i=>33+i*36, laneX=i=>55+70*i;
const rowPos=i=>rowY+i*rowStep;
function persist(){
  save.level=level;save.state=state;save.undo=historyList.slice(-20);
  try{localStorage.setItem(storeKey,JSON.stringify(save));}catch{}
}
function start(n,resume=false) {
  level=n;chart=puzzle(n);state=resume&&save.state ? save.state : copyState(chart.initial);
  historyList=resume&&save.undo?save.undo:[];pending=[];moves=[];hint=null;bursts=[];
  mode=state.step===TOTAL?'won':stuck(state,chart.runs)?'stuck':'';
  persist();wake();
}
function resize(){
  H=max(690,min(930,Math.round(innerHeight*W/innerWidth)));
  const ratio=min(innerWidth/W,innerHeight/H);
  scale=min(4,ratio*devicePixelRatio);
  screenCanvas.width=W*scale;screenCanvas.height=H*scale;
  screenCanvas.style.width=W*ratio+'px';screenCanvas.style.height=H*ratio+'px';
  ctx.setTransform(scale,0,0,scale,0,0);ctx.lineJoin=ctx.lineCap='round';
  R=min(163,109+(H-690)*.26);Y=87+R;
  pitch=(R-19)/19.4;
  rackY=Y+R+60;
  toolY=H-41;
  rowStep=(toolY-42-rackY-47)/4;
  rowY=rackY+46+rowStep/2;
  background=offscreen(W,H,scale,backdrop);wake();
}
function backdrop(){
  const seed=randomSource(901);
  rect(0,0,W,H,0,grad(0,0,0,H,'#ffdae4','#ffeddd','#fff0dc','#ffd0db','#ffbfd4'));
  for(let j=0;j<H;j+=23) for(let i=0;i<W;i+=23)dot(i+j%2*11,j,1.55,'#fff9');
  for(let i=0;i<48;i++){
    const x=seed()*W,y=seed()*rackY;
    if(y>76) sparkle(x,y,seed()*5+3,i%2?'#fff':'#ffb889');
  }
  for (const flip of [-1,1]){
    ctx.save();ctx.translate(center,Y);ctx.scale(flip,1);
    const d='M214 -89 Q164 -68 174 -31 C187 12 207 -58 169 -27 Q144 -3 138 64 T221 114';
    path(d,null,'#f7a4ad',5);path(d,null,'#ffc0bf',2);ctx.restore();
  }
  local(center,Y,1,()=>hoop(R));
  button(36,37,44,44);icon('settings',36,37);
  button(354,37,44,44);icon('album',354,37);
  // The ten oval wells are fixed. A moving bobbin lands in one of these.
  rect(6,rackY-27,W-12,59,21,'#d27564','#b15a52',2);
  rect(6,rackY-29,W-12,56,20,grad(0,rackY-30,0,rackY+26,'#ffefbc','#ffc080','#ffac6c'),'#c97651',1.7);
  rect(9,rackY-26,W-18,49,17,null,'#ffefb4',1.8);
  for(let j=0;j<CAPACITY;j++){
    const x=sx(j);
    oval(x,rackY+2,15.6,18.5,'#ffedaa');
    oval(x,rackY,15.5,18.4,grad(0,rackY-18,0,rackY+20,'#994e43','#c0795b','#d79270'),'#bd6745',1);
    oval(x,rackY+4,11,9,'#a45c4a66');
  }
  const y=rackY+40,h=4*rowStep+12;
  rect(12,y+4,366,h,28,'#d77382','#bd6073',2);
  rect(12,y,366,h,28,grad(0,y,0,y+h,'#ffb6bf','#ff96aa'),'#ce657b',2);
  rect(16,y+3,358,h-8,25,null,'#ffdbcc',2);
  for(let i=0;i<5;i++){
    let x=laneX(i);
    rect(x-32,y+7,64,h-15,22,grad(0,y,0,y+h,'#fff1d9','#ffd1be','#d98087'),'#da727c',1.3);
    ctx.setLineDash([3,5]);path('M'+x+' '+(y+24)+' v'+(h-45),null,'#bd5d6955',2);ctx.setLineDash([]);
  }
  ['Undo','Mix','Hint'].forEach((t,i)=>{
    const x=72+i*123;
    button(x,toolY,108,47,cream,'#cf6277',18);
    label(t,x+16,toolY+1,19);icon(t.toLowerCase(),x-28,toolY,.87);
  });
}
function register(x,y,w,h,fn) {targets.push({x,y,w,h,fn});}
function tone(note=0,duration=.12,volume=.05,delay=0) {
  if(!save.sound || !chimes)return;
  const o=chimes.createOscillator(),g=chimes.createGain(), start=chimes.currentTime+delay;
  o.type='sine';o.frequency.value=392*2**(note/12);
  g.gain.setValueAtTime(.001,start);g.gain.exponentialRampToValueAtTime(volume,start+.012);
  g.gain.exponentialRampToValueAtTime(.0001,start+duration);
  o.connect(g);g.connect(chimes.destination);o.start(start);o.stop(start+duration);
}
function burst(x,y,color,n=10){
  for(let i=0;i<n;i++)bursts.push({x,y,c:i%2?color:'#fff',dx:(Math.random()-.5)*136,dy:-20-Math.random()*92,t:0,r:2+Math.random()*5});
}
const ease=t=>1-(1-t)**3;
// Buffer distinct taps during winding. A queued spool stays visible with a
// number until its turn. Only the current top of each lane can be reserved.
function reserve(col) {
  if(!state.lanes[col]?.length || pending.includes(col) || moves[0].kind==='celebrate')return;
  if(moves[0].kind==='fly'&&moves[0].col===col)return;
  pending.push(col);
  tone(2+pending.length,.09);
}
function pick(col) {
  if(moves.length||mode||!state.lanes[col].length)return;
  hint=null;historyList.push(copyState(state));
  const slot=take(state,col), c=state.rack[slot];
  moves.push({kind:'fly',col,slot,c,d:.265,t:0});tone(-8);
}
function advance() {
  const slot=wantedSlot(state,chart.runs);
  if(slot!==-1){
    const cells=chart.cells.filter(c=>c.run===state.step);
    moves.push({kind:'sew',c:state.rack[slot],slot,cells,t:0,d:.42+min(cells.length,44)*.009});
    tone(0,.24);return;
  }
  if(state.step===TOTAL){
    save.unlocked=max(level+1,save.unlocked);
    for(let i=0;i<6;i++) burst(center+Math.cos(i)*R*.78,Y+Math.sin(i)*R*.78,yarn['payobv'[i]],25);
    [0,4,7,12,16].forEach((n,i)=>tone(n,.65,.09,i*.09));
    moves.push({kind:'celebrate',t:0,d:1.05});
  }else if(stuck(state,chart.runs))mode='stuck';
  persist();
  if(mode||state.step===TOTAL) pending=[];
  else if(pending.length)pick(pending.shift());
}
function update(dt){
  const move=moves[0];
  if(move){
    move.t+=dt*(pending.length ? 1.65 : 1);
    if(move.kind==='sew'){
      const index=min(move.cells.length-1,Math.floor(move.t/move.d*move.cells.length));
      if(index!==move.index) {
        if(index%4===0) tone([0,4,7,9,12,16][Math.floor(index/4)%6],.11,.025);
        move.index=index;
      }
    }
    if(move.t>=move.d){
      moves.shift();
      if(move.kind==='fly'){tone(-4);advance();}
      if(move.kind==='sew'){
        sew(state,chart.runs);
        const last=move.cells[move.cells.length-1];
        burst(center+(last.x-19)*pitch,Y+(last.y-19)*pitch,yarn[move.c]);
        tone(12,.24);advance();
      }
      if(move.kind==='celebrate')mode='won';
    }
  }
  for(const b of bursts){b.t+=dt;b.x+=b.dx*dt;b.y+=b.dy*dt;b.dy+=220*dt;}
  bursts=bursts.filter(b=>b.t<.72);
  if(hint && clock>hint.end)hint=null;
}
function header(){
  const title='Level '+(level+1);
  label(title,center,32,31,'#a84464','#a84464',6);
  label(title,center,29,31,'#fffdf0','#b24464',5);
  const done=state.step/TOTAL;
  rect(118,52,154,15,8,'#fff8ed','#fff8ed',3);
  rect(118,52,154,14,7,'#d89191','#bc6575',1.4);
  if(done)rect(120,54,150*done,10,5,grad(0,54,0,64,'#fff488','#ffba23','#ffaa21'));
  heart(116,60,1.28,'#fff');heart(116,60,1.04,'#f54875');
  label(state.step+' / 20',center,59,12,'#fff','#a45963',2.4,'Fredoka');
  register(36,37,55,55,()=>mode='settings');
  register(354,37,55,55,()=>mode='album');
}
function embroidery(move,t){
  const focus=move?.kind==='sew'?move:null;
  local(center,Y,1,()=>{
    for(const cell of chart.cells) {
      if(cell.run===state.step&&focus) continue;
      drawCell(cell,pitch,cell.run===undefined || cell.run<state.step);
    }
    if(focus){
      const n=focus.index??0;
      focus.cells.forEach((cell,i)=>drawCell(cell,pitch,i<=n,i===n?1.44:1));
    }
  });
  const y=rackY-69;
  button(center,y,224,48,'#fff9e8','#ca785c',24);
  label(state.step<TOTAL?'Next':'Done!',130,y+1,22);
  for(let j=0;j<3;j++){
    const x=184+j*48,c=chart.runs[state.step+j];
    if(j>0) local(x-24,y,1,()=>path('M-2 -4 L2 0 L-2 4',null,'#de9c88',3));
    if(c){
      if(!j)dot(x,y,21,'#ffeab2','#ffa933',1.8);
      spool(x,y,c,j?.49:.64);
    }else sparkle(x,y,10,'#ffbb38');
  }
  if(focus){
    const cell=focus.cells[focus.index??0];
    const x=center+(cell.x-19)*pitch, y=Y+(cell.y-19)*pitch;
    const a=sx(focus.slot),b=rackY-8, wave=15*Math.sin(t*20);
    ctx.beginPath();ctx.moveTo(a,b);ctx.bezierCurveTo(a+wave,b-120,x+wave,y+70,x,y);
    finish(null,shade(yarn[focus.c],-.34),5.2);finish(null,yarn[focus.c],3.6);
    finish(null,'#fff9',1.1);dot(x,y,5,'#fff9');sparkle(x,y,11,'white');
  }
}
function board(move,t) {
  state.rack.forEach((c,j)=>{
    if(!c || (move?.slot===j&&move.kind==='fly'))return;
    const active=move?.slot===j;
    spool(sx(j),rackY,c,.56,active?1-t:1,active?.13*Math.sin(t*40):0);
  });
  const point=hint?.col??(level===0&&!historyList.length&&!state.step?hintLane(state,chart.runs):-1);
  const zoom=min(1.03,rowStep/65);
  state.lanes.forEach((lane,col)=>{
    const arr=lane.slice(0,4),x=laneX(col);
    for(let i=arr.length-1;i>=0;i--){
      const falling=move?.kind==='fly' && move.col===col;
      const y=rowPos(i)+(falling?rowStep*(1-ease(t)):0);
      const selected=i===0&&point===col&&!move;
      const s=zoom*(i?.91:1);
      if(!i){
        rect(x-32,y-rowStep/2+1,64,rowStep-2,19,selected?'#fff6a9':'#ffefdb',selected?'#ffb622':'#fff9ed',selected?3:2);
        register(x,y,69,rowStep,()=>pick(col));
      }
      oval(x,y+25*s,27*s,8*s,i?'#8d455349':'#9c3e4766');
      if(i) ctx.globalAlpha=.82;
      spool(x,y,arr[i],s);
      ctx.globalAlpha=1;
      if(!i&&pending.includes(col)){
        dot(x,y,11,'#bb4164',cream,2);label(pending.indexOf(col)+1,x,y,15,cream);
      }
      if(i)rect(x-31,y-rowStep/2+1,62,rowStep-1,17,'#7730441c');
    }
  });
  if(point>=0 && !move&&!mode)cursor(laneX(point)+4,rowY+13+5*Math.sin(clock*5));
  if(move?.kind==='fly') {
    const x=laneX(move.col);
    spool(x+(sx(move.slot)-x)*ease(t),rowY+(rackY-rowY)*t-60*Math.sin(t*Math.PI),move.c,zoom+(.56-zoom)*t,.999,Math.sin(t*Math.PI)*.36);
  }
  if(hint && !mode) {
    button(center,rowPos(2),320,39);
    label(hint.text,center,rowPos(2)+1,16,ink,null,0,'Fredoka');
  }
  register(72,toolY,112,52,undo);
  register(195,toolY,112,52,()=>remix(false));
  register(318,toolY,112,52,()=>{
    const col=hintLane(state,chart.runs);
    if(state.lanes[col][0]!==chart.runs[state.step] && state.rack.filter(c=>!c).length<=state.lanes[col].indexOf(chart.runs[state.step])){
      hint={col:-1,text:'Tap Mix to bring the yarn up!',end:clock+3};
      return;
    }
    hint={col,text:state.lanes[col][0]===chart.runs[state.step]?'Tap this spool to start stitching!':'Clear this column to reach the yarn!',end:clock+3};
  });
}
function undo() {
  if(historyList.length){state=historyList.pop();hint=null;mode='';persist();}
  else hint={col:-1,text:'No moves to undo yet',end:clock+1.4};
}
function remix(rescue) {
  if(!rescue)historyList.push(copyState(state));
  else historyList=[];
  mix(state,chart.runs,rescue);hint=null;mode='';
  for(let i=0;i<5;i++)burst(laneX(i),rowY,yarn[state.lanes[i][0]]||cream,6);
  persist();
}
function dialog(){
  targets=[];
  const album=mode==='album', settings=mode==='settings', win=mode==='won', stuckNow=mode==='stuck';
  const height=album?514:settings?400:win?424:326,y=H/2-height/2;
  rect(0,0,W,H,0,'#50213885');
  button(center,H/2,338,height,'#fff2de','#c26265',32);
  function choice(text,dy,onTap,green=false){
    const Y=y+dy;
    button(center,Y,262,49,green?'#60dfb4':'#ff9ab1',green?'#21947d':'#cd5775',22);
    label(text,center,Y+1,23,'#fff',green?'#198772':'#bd4b6a',3.4);
    register(center,Y,270,54,onTap);
  }
  function sub(text,dy,size=17){label(text,center,y+dy,size,ink,null,0,'Fredoka');}
  function title(text){label(text,center,y+43,31,'#fff','#c45874',5);}
  if(!stuckNow&&!win){
    button(321,y+40,36,36);icon('close',321,y+40);
    register(321,y+40,50,50,closeDialog);
  }
  if(stuckNow){
    title('In a tangle!');
    sub('All ten slots are full.',85);
    sub('Revive to keep your stitches',110);
    sub('and put the yarn back.',132);
    choice('Revive',181,()=>remix(true),true);
    if(historyList.length)choice('Undo move',241,undo);
    sub('Restart level',295);register(center,y+295,180,39,()=>start(level));
  }else if(win){
    title('Sew cute!');
    const cells=chart.cells;
    local(center,y+155,1,()=>cells.forEach(c=>drawCell(c,5.1,true)));
    sub(names[level%12]+'  •  Level '+(level+1),261,19);
    choice('Next level',312,()=>start(level+1),true);
    choice('Play again',375,()=>start(level));
  }else if(settings){
    title('Loopy Loom');
    sub('Tap a spool in the top row.',91);
    sub('Match the first color in Next to sew.',116);
    sub('Other colors wait in the ten slots',141);
    sub('and unwind when it’s their turn.',166);
    choice('Sound '+(save.sound?'on':'off'),217,()=>{save.sound=!save.sound;persist();},true);
    choice('Restart level',280,()=>start(level));
    choice('Keep playing',343,closeDialog);
  }else if(album){
    title('My album');
    sub('Replay a finished embroidery',84);
    for(let i=0;i<12;i++){
      const x=93+i%3*102,Y=y+146+Math.floor(i/3)*96;
      const open=save.unlocked>i;
      button(x,Y,90,80,open?'#fffdf2':'#ffe0ce','#de9585',16);
      if(open){
        local(x,Y,1,()=>pattern(i).forEach(c=>drawCell(c,2.05,true)));
        register(x,Y,92,83,()=>{pendingLevel=i;mode='confirm';});
      }else {heart(x,Y,2.1,'#efa99b');label(i+1,x,Y,18,'#fff6e9');}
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
  targets=[];
  ctx.drawImage(background,0,0,W,H);
  const move=moves[0],t=move?move.t/move.d:0;
  header();embroidery(move,t);board(move,t);
  for(const b of bursts){ctx.globalAlpha=1-b.t/.72;sparkle(b.x,b.y,b.r,b.c);}
  ctx.globalAlpha=1;
  if(mode)dialog();
}
function frame(time){
  scheduled=false;
  const dt=min(.05,(time-then)/1000);then=time;clock+=dt;
  update(dt);draw();
  if(moves.length||bursts.length||hint||(!mode&&!level&&!state.step&&!historyList.length))wake();
}
function wake(){
  if(!scheduled){scheduled=true;requestAnimationFrame(frame);}
}
screenCanvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary)return;
  const bounds=screenCanvas.getBoundingClientRect();
  const x=(e.clientX-bounds.left)*W/bounds.width,y=(e.clientY-bounds.top)*H/bounds.height;
  if(moves.length) {
    if(Math.abs(y-rowY)<=rowStep/2 && x>=20 && x<370)reserve(Math.floor((x-20)/70));
    return;
  }
  if(!chimes&&window.AudioContext)chimes=new AudioContext();
  if(chimes?.state==='suspended')chimes.resume();
  const hit=targets.find(a=>Math.abs(a.x-x)<=a.w/2&&Math.abs(a.y-y)<=a.h/2);
  if(hit){
    hit.fn();tone(4,.08,.022);
  }else if(!mode&&y>=rowY+rowStep/2&&y<rowPos(3.5)){
    hint={col:-1,text:'Only the top row is loose!',end:clock+1.5};
  }
  wake();
});
window.addEventListener('resize',resize);
window.addEventListener('pagehide',()=>{if(chimes)chimes.suspend();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&chimes)chimes.suspend();});
start(save.level,true);
resize();
Promise.all([document.fonts.load('24px Lilita'),document.fonts.load('18px Fredoka')]).then(resize);
