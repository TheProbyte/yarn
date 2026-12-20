// The two textures hold the roll before and after a pull. During winding,
// sample strips from the first texture and compress each departing loop
// in place. Everything above the loop follows it immediately.
let roll,buffer,tile;
const smooth=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
const column=k=>k%SIDE;
const row=k=>Math.floor(k/SIDE);
const layers=()=>state.grid.length/SIDE-SIDE;
const launchTime=.32,releaseTime=.68;
function makeRoll(){
  tile=2*max(4,Math.round(pitch*scale/2));
  const w=SIDE*tile,h=state.grid.length/SIDE*tile;
  const source=phase?.source||state.grid;
  roll=offscreen(w,h,1,()=>{
    source.forEach((c,k)=>{
      if(c)ctx.drawImage(stitch(c),column(k)*tile,row(k)*tile,tile,tile);
    });
  });
  buffer=offscreen(w,h,1,()=>{});
}
function addCut(k,p,wave,from=wave){
  const cuts=phase.cuts[column(k)],y=row(k);
  let i=cuts.length;
  while(i&&cuts[i-1].y<y)i--;
  cuts.splice(i,0,{y,p,wave,from,x:column(k)});
}
function compression(cut,time){
  return min(1,max(0,(cut.p.depth-cut.from)/(cut.wave+1-cut.from)));
}
function liveRow(k){
  const y=row(k);
  let pos=y;
  for(const cut of phase.cuts[column(k)]){
    if(cut.y<=y)break;
    pos+=compression(cut,phase.t);
  }
  return pos;
}
function paintStrips(pull,commit=false){
  const g=commit?buffer.getContext('2d'):ctx;
  const unit=commit?tile:pitch;
  const start=commit?0:layers();
  if(commit)g.clearRect(0,0,buffer.width,buffer.height);
  else{
    g.save();
    g.beginPath();g.rect(clothX,clothY,size,size);g.clip();
  }
  for(let x=0;x<SIDE;x++){
    const left=(commit?0:clothX)+x*unit;
    let base=state.grid.length/SIDE,offset=0;
    // Rows below a cut stay in place. Draw an intact strip, the shrinking
    // stitch at its top, and pass its displacement to the next strip.
    function strip(y,count,height=count){
      if(!count||height<=0||y+offset+height<=start)return;
      g.drawImage(roll,x*tile,y*tile,tile,count*tile,
        left,(commit?0:clothY)+(y+offset-start)*unit,
        unit+(commit?0:.14),height*unit+(commit?0:.1));
    }
    for(const cut of pull.cuts[x]){
      strip(cut.y+1,base-cut.y-1);
      const amount=commit?Number(cut.p.depth>=cut.wave+1):compression(cut,pull.t);
      offset+=amount;
      strip(cut.y,1,1-amount);
      base=cut.y;
    }
    strip(0,base);
  }
  if(commit)[roll,buffer]=[buffer,roll];
  else g.restore();
}
// A Magnet can start anywhere. Pull each selected vertical run from its
// own foot, then use the hidden part of the roll for any shortfall.
function magnetWaves(p){
  const visible=[],hidden=[],top=state.grid.length-VISIBLE;
  const heights=new Uint16Array(state.grid.length);
  for(const k of p.cells){
    const waves=k<top?hidden:visible;
    const depth=k<top&&k+SIDE>=top?0:(heights[k+SIDE]||0);
    heights[k]=depth+1;
    (waves[depth]??=[]).push(k);
  }
  p.cells=[];p.ends=[];
  for(const wave of visible.concat(hidden)){
    p.cells.push(...wave);
    p.ends.push(p.cells.length);
  }
}

function preparePull(p){
  if(p.magnet)magnetWaves(p);
  p.wound=0;
  p.progress=0;
  p.nextWave=0;
  p.flow=0;
  p.angle=0;
  p.omega=0;
  p.catchTime=releaseTime;
  p.distance=0;
  p.depth=0;
  buildStreams(p);
  p.duration=windDuration(p);
}
function buildStreams(p){
  p.streams=[];
  const byColumn=Array(SIDE);
  let i=0;
  for(let wave=0;wave<p.ends.length;wave++){
    for(;i<p.ends[wave];i++){
      const k=p.cells[i],x=column(k);
      let stream=byColumn[x];
      if(!stream||stream.end!==wave||stream.last-SIDE!==k){
        stream={x,first:k,start:wave,end:wave};
        p.streams.push(stream);
        byColumn[x]=stream;
      }
      stream.last=k;
      stream.end++;
    }
  }
}
function windDuration(p){
  return 2/.75/save.speed*min(2.6,.16+Math.sqrt(p.cells.length)*.043+p.ends.length*.019);
}
// A shared row clock keeps concurrent colors in step. A new reel can
// join partway through a row without changing the existing reel's depth.
function rowRate(p){
  const f=p.depth/p.ends.length;
  return (.68+1.92*f*(1-f))*p.ends.length/p.duration;
}

// Keep the partly wound row and all finished stitches. Newly uncovered
// columns join this very row, sharing whatever capacity is still free.
function widenPull(p,extra,removed){
  const wave=Math.floor(p.depth);
  const current=p.cells.slice(p.wound,p.ends[wave]);
  const room=state.rack[p.slot].left-(p.depth>wave?current.length:0);
  if(room<=0)return;
  const base=state.grid.length-SIDE;
  const added=p.depth>wave?fitWave(extra,room):extra;
  const roots=current.map(k=>base+column(k)).concat(added).sort((a,b)=>a-b);
  const next=columnWaves(state.grid,p.c,roots,state.rack[p.slot].left);
  const original=k=>k-removed[column(k)]*SIDE;
  const old=new Map(p.streams.map(s=>[s.first,s]));
  p.cells.length=p.wound;
  p.cells.push(...next.cells.map(original));
  p.ends.length=wave;
  p.ends.push(...next.ends.map(n=>n+p.wound));
  buildStreams(p);
  for(const s of p.streams){
    const prev=old.get(s.first);
    if(prev){
      s.off=prev.off;
      s.flight=prev.flight;
      s.joined=prev.joined;
    }else s.joined=phase.t;
  }
  // A short final row can reassign the last available stitches.
  // Release any strand that no longer has another loop to wind.
  releaseFinishedStreams(p);
  if(p.nextWave>wave){
    for(const k of added)addCut(original(k),p,wave,p.depth);
    p.partial={wave,depth:p.depth,value:p.progress};
  }
  p.duration=windDuration(p);
}
function releaseFinishedStreams(p){
  for(const s of p.streams){
    if(s.end>p.depth||s.off!==undefined)continue;
    s.off=phase.t;
    const dx=clothX+(s.x+.5)*pitch-sx(p.slot);
    const dy=p.magnet?max(0,SIDE+layers()-liveRow(s.last))*pitch:0;
    const span=Math.hypot(dx,dy);
    s.flight=min(releaseTime,.27+.00122*span+.023*Math.sin(.32*s.x));
  }
}
function pullTick(p,rows,dt){
  const previous=p.depth;
  // Snap simultaneous crossings before inspecting newly exposed colors.
  const boundary=Math.floor(previous)+1;
  p.depth=previous+rows>=boundary-1e-9?boundary:previous+rows;
  const complete=Math.floor(p.depth);
  if(complete>Math.floor(previous)){
    releaseFinishedStreams(p);
    if(complete===p.ends.length){
      p.finished=phase.t;
      p.catchTime=max(...p.streams.map(s=>s.off+s.flight))-p.finished;
    }
  }
  const end=complete?p.ends[complete-1]:0;
  const next=p.ends[complete]??end;
  while(p.nextWave<p.depth){
    const wave=p.nextWave++;
    const start=wave?p.ends[wave-1]:0;
    for(let i=start;i<p.ends[wave];i++)addCut(p.cells[i],p,wave);
  }
  windThrough(state,phase.shifts,p,end);
  const split=p.partial;
  const value=split?.wave===complete?
    lerp(split.value,next,(p.depth-split.depth)/(complete+1-split.depth)):
    lerp(end,next,p.depth-complete);
  const speed=(value-p.progress)/max(.001,dt);
  p.flow=lerp(p.flow,speed,1-Math.exp(-dt*14));
  p.progress=value;
  const speedFactor=1-Math.exp(-p.flow/85);
  const rate=min(1.5,Math.sqrt(save.speed));
  p.omega=rate*(6.5+10*speedFactor);
  p.angle+=dt*p.omega;
  p.distance+=dt*rate*(68+95*speedFactor);
}

// The shaft keeps travelling after the last stitch leaves the cloth.
// Integrate a decaying velocity so the rim, the highlights and the curl
// keep moving together, even on the last few frames of a slow pull.
function coast(p,age){
  if(age<=0)return 0;
  return p.omega*.26*(1-Math.exp(-age/.26))+4.2*smooth(min(1,age/p.catchTime));
}
function pullEnd(p){
  return p.finished===undefined?Infinity:p.finished+p.catchTime;
}

// Build the curve in cloth coordinates, then measure the actual distance
// along the curls. Feed in from one end and draw back from the other.
// The canvas is drawn one filament at a time. Reuse its sample buffer
// instead of allocating hundreds of short-lived points on each frame.
const samples=Array.from({length:80},()=>({x:0,y:0,d:0}));
function filament(a,b,tx,ty,x,wave,power,travel,release){
  const dx=tx-a,dy=ty-b,L=Math.hypot(dx,dy);
  const dir=dx/L,rise=dy/L,reach=min(1,L/100);
  const drop=min(33,dy*.52),side=x*.29+L*.013;
  const count=min(samples.length-1,14+Math.ceil(L/9));
  const points=samples;
  let distance=0;
  for(let j=0;j<=count;j++){
    const u=j/count,v=1-u;
    // The first bend points out of the fabric. Further along the thread,
    // adjacent strands share a rolling wave travelling toward the reel.
    const bend=min(.56,46/L);
    const f=u<bend?u*u/(bend*(2-bend)):(2*u-bend)/(2-bend);
    const lift=1-(1-min(1,u/bend))**2;
    const r=(1-f)*L*.049+wave;
    const sway=Math.sin(side-wave*.87+u*5);
    const envelope=Math.sin(Math.PI*u);
    const ripple=(Math.sin(r)+.28*Math.sin(1.78*r+side*v))*(4+power*2.4);
    const curl=5.6*Math.sin(Math.PI*min(1,u/bend))**2*sway;
    let X=a+dx*f+curl+envelope*(rise*ripple+v*3*sway);
    let Y=b+drop*lift+(dy-drop)*f+envelope*reach*(dir*ripple+v*2.4*sway);
    if(j){
      const prev=points[j-1];
      distance+=Math.hypot(X-prev.x,Y-prev.y);
    }
    points[j].x=X;points[j].y=Y;points[j].d=distance;
  }
  const start=release*distance,end=travel*distance;
  const path=new Path2D();
  let px,py,first=true;
  function point(A,B,d){
    const span=max(.0001,B.d-A.d);
    const f=(d-A.d)/span;
    let X=lerp(A.x,B.x,f),Y=lerp(A.y,B.y,f);
    // The loose end swings out and folds back as tension transfers
    // to the reel. Keep the rest of the strand on its original path.
    const behind=d-start;
    if(release>0&&behind<78){
      const flex=Math.sin(Math.PI*release)*(1-behind/78)**2;
      const phase=release*5.7+side*.082-behind*.068;
      const drift=flex*(8+4*reach)*Math.sin(phase);
      X+=rise*drift+flex*dir*5*Math.cos(phase);
      Y-=dir*drift-flex*rise*5*Math.cos(phase);
    }
    if(first){
      path.moveTo(X,Y);first=false;
    }else path.quadraticCurveTo(px,py,(px+X)*.5,(py+Y)*.5);
    px=X;py=Y;
  }
  for(let i=1;i<=count;i++){
    const A=points[i-1],B=points[i];
    if(B.d<start)continue;
    if(first)point(A,B,start);
    point(A,B,min(B.d,end));
    if(B.d>=end)break;
  }
  path.lineTo(px,py);
  return {path,x,a,b,px,py,release,run:start};
}
function waterfalls(p){
  const now=phase.t+(p.fastForward||0);
  const t=now-p.start;
  if(now>=pullEnd(p)||t<=-launchTime)return;
  const travel=smooth(min(1,1+t/launchTime));
  const age=now-(p.finished??now),turn=coast(p,age);
  const distance=p.distance+turn*10;
  const c=yarn[p.c],power=1-Math.exp(-p.flow/85);
  const targetX=sx(p.slot)+Math.sin(p.angle+turn)*4,targetY=rackY-7;
  const strands=[],wave=distance*.061+min(0,t)*7+p.slot;
  const dark=shade(c,-.42),light=shade(c,.52);
  for(const stream of p.streams){
    if(p.depth<stream.start)continue;
    const u=stream.off===undefined?0:max(0,(now-stream.off)/stream.flight);
    if(u>=1)continue;
    // Move immediately, accelerate through the free span, then slip
    // around the bobbin. Long ends keep following the shorter ones.
    const release=u*(.32+u*(1.96-1.28*u));
    const x=stream.x,offset=p.depth-stream.start;
    const head=stream.first-SIDE*min(stream.end-stream.start-1,Math.floor(offset));
    const y=p.magnet?liveRow(head)+.72-layers():SIDE-.28;
    const a=clothX+(x+.5)*pitch,b=clothY+max(.6,min(SIDE-.15,y))*pitch;
    const reach=stream.joined===undefined?travel:
      min(travel,smooth(min(1,(phase.t-stream.joined)/.14)));
    if(reach>release)strands.push(filament(a,b,targetX,targetY,x,wave,power,reach,release));
  }
  const n=strands.length;
  if(!n)return;
  const volume=strands.reduce((v,s)=>v+1-s.release,0);
  const w=max(2.35,(3.4+6.4*power)/Math.pow(max(1,volume),.28))*
    (1-.58*smooth(age/p.catchTime));
  const dyes=[shade(c,.15),c,shade(c,-.09),shade(c,.065)];
  ctx.save();
  // A tiny loop opens from the last V of each column under tension.
  if(!p.magnet){
    const open=Math.sin(Math.PI*(p.depth%1))*travel;
    for(const s of strands){
      if(s.release)continue;
      const X=s.a,Y=s.b,d=pitch*.43;
      ctx.beginPath();ctx.moveTo(X-d,Y-d);
      ctx.quadraticCurveTo(X,Y+3+open*6,X+d,Y-d);
      finish(null,dark,2.3);finish(null,light,1.1);
    }
  }
  // Batch the strokes shared by every filament in the bundle.
  const bundle=new Path2D();
  for(const s of strands)bundle.addPath(s.path);
  ctx.translate(0,1.6);
  ctx.strokeStyle='#38201339';ctx.lineWidth=w+2.2;
  ctx.stroke(bundle);
  ctx.translate(0,-1.6);
  ctx.strokeStyle=dark;ctx.lineWidth=w+1.25;
  ctx.stroke(bundle);
  ctx.lineWidth=w;
  for(const s of strands){
    ctx.strokeStyle=dyes[s.x%4];ctx.stroke(s.path);
  }
  ctx.translate(0,-w*.18);
  ctx.globalAlpha=n>18?.38:.57;
  ctx.strokeStyle=light;ctx.lineWidth=max(.78,w*.27);
  ctx.setLineDash([3.3,5.8]);
  for(const s of strands){
    ctx.lineDashOffset=s.run-distance+s.x*.85;
    ctx.stroke(s.path);
  }
  ctx.setLineDash([]);ctx.globalAlpha=1;
  ctx.translate(0,w*.18);
  for(const s of strands){
    if(travel<1){
      const X=s.px,Y=s.py;
      const r=w*.56;
      dot(X,Y,r,c,dark,.5);dot(X-r*.23,Y-r*.28,r*.36,light);
    }
  }
  ctx.restore();
}
// A continuous color key on the rail shows the exact exposed row,
// including single stitches and empty columns near the end of a level.
function edgeGuide(){
  const y=clothY+size+2,base=state.grid.length-SIDE;
  rect(clothX-1,y-1,size+2,9,2,'#482e20','#ffe5a6',.9);
  for(let i=0;i<SIDE;){
    const c=state.grid[base+i];
    let j=i+1;
    while(j<SIDE&&state.grid[base+j]===c)j++;
    if(c){
      const x=clothX+i*pitch,w=(j-i)*pitch;
      rect(x+.35,y,w-.7,7,1,yarn[c]);
      rect(x+.6,y,w-1.2,1.4,.6,'#ffffff75');
    }
    i=j;
  }
}
function cloth(){
  const plans=phase?.kind==='pull'?phase.plans:[];
  if(plans.length)paintStrips(phase);
  else ctx.drawImage(roll,0,layers()*tile,roll.width,roll.width,clothX,clothY,size,size);
  edgeGuide();
  const inFlight=plans.reduce((sum,p)=>sum+p.progress-p.wound,0);
  header(1-(state.remaining-inFlight)/state.grid.length);
  for(const p of plans)waterfalls(p);
}
function merging(group,t){
  const sp=state.rack[group[0]],x=sx(group[0]);
  const u=smooth(min(1,t/.72)),pop=Math.sin(max(0,t-.72)/.28*Math.PI);
  if(t<.72){
    for(let j=2;j>=0;j--){
      const slot=group[j],s=state.rack[slot];
      const arc=Math.sin(u*Math.PI);
      const a=lerp(sx(slot),x,u),b=rackY-3-arc*(j*15+6);
      if(j){
        ctx.beginPath();ctx.moveTo(x,rackY);ctx.quadraticCurveTo((a+x)*.5,b-15,a,b);
        finish(null,yarn[sp.c],3);
      }
      numbered(s,a,b,.67+arc*.14,true);
    }
  }else{
    oval(x,rackY,18+pop*7,17+pop*5,'#ffdb6599',cream,1.3);
    numbered({...sp,left:group.reduce((n,i)=>n+state.rack[i].left,0)},x,rackY-3,.67+pop*.18,true);
    label('×3',x,rackY-30-pop*7,16,cream,'#975222',3);
  }
}
