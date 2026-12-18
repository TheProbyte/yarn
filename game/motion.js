// The two textures hold the roll before and after a pull. During winding,
// sample strips from the first texture and compress each departing loop
// in place. Everything above the loop follows it immediately.
let roll,buffer,tile;
const smooth=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
const column=k=>k%SIDE;
const row=k=>Math.floor(k/SIDE);
const layers=()=>state.grid.length/SIDE-SIDE;
const launchTime=.32,releaseTime=.13;
function makeRoll(){
  tile=2*max(4,Math.round(pitch*scale/2));
  const w=SIDE*tile,h=state.grid.length/SIDE*tile;
  const source=phase?.source||state.grid;
  roll=offscreen(w,h,1,()=>{
    source.forEach((c,k)=>{
      if(!c)return;
      // Four fine loops per game cell. Round diagonal joins without
      // blending the dyes or changing the capacity of a saved puzzle.
      const x=column(k),y=row(k),d=tile/2;
      const l=x&&source[k-1]||c,r=x<SIDE-1&&source[k+1]||c;
      const u=source[k-SIDE]||c,b=source[k+SIDE]||c;
      const turn=l!==r&&u!==b;
      for(let j=0;j<2;j++)for(let i=0;i<2;i++){
        const side=i?r:l;
        ctx.drawImage(stitch(turn&&side===(j?b:u)?side:c),x*tile+i*d,y*tile+j*d,d,d);
      }
    });
  });
  buffer=offscreen(w,h,1,()=>{});
}
function addCut(k,p,wave){
  const cuts=phase.cuts[column(k)],y=row(k);
  let i=cuts.length;
  while(i&&cuts[i-1].y<y)i--;
  cuts.splice(i,0,{y,p,wave,x:column(k)});
}
function compression(cut,time){
  return min(1,max(0,cut.p.depth-cut.wave));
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
  else{
    // Connectivity selects the yarn. Wind it in horizontal layers,
    // independent of the path used to find the connected component.
    p.cells.sort((a,b)=>b-a);
    p.ends=[];
    for(let i=0;i<p.cells.length;i++){
      if(row(p.cells[i])!==row(p.cells[i+1]))p.ends.push(i+1);
    }
  }
  p.wound=0;
  p.progress=0;
  p.nextWave=0;
  p.flow=0;
  p.depth=0;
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
  // A nearly full spool can have fewer stitches left than exposed columns.
  // Show tension along the whole edge even when only part can come away.
  if(p.roots&&p.roots.length>p.cells.length){
    for(const k of p.roots){
      if(!byColumn[column(k)])p.streams.push({x:column(k),first:k,start:0,end:1});
    }
  }
  p.duration=2/.75*min(2.6,.16+Math.sqrt(p.cells.length)*.043+p.ends.length*.019);
}
function pullTick(p,t,dt){
  // All the loops of a wave contract together. Commit whole waves to the
  // grid, but interpolate the counter and the cloth between them.
  const u=min(1,t/p.duration);
  p.depth=(.68*u+.32*smooth(u))*p.ends.length;
  const complete=Math.floor(p.depth);
  const end=complete?p.ends[complete-1]:0;
  const next=p.ends[complete]??end;
  while(p.nextWave<=complete&&p.nextWave<p.ends.length){
    const wave=p.nextWave++;
    const start=wave?p.ends[wave-1]:0;
    for(let i=start;i<p.ends[wave];i++)addCut(p.cells[i],p,wave);
  }
  windThrough(state,phase.shifts,p,end);
  const value=lerp(end,next,p.depth-complete);
  const speed=(value-p.progress)/max(.001,dt);
  p.flow=lerp(p.flow,speed,1-Math.exp(-dt*14));
  p.progress=value;
}

// A falling filament bends toward the reel, with a travelling sideways
// ripple. Adjacent columns share the wave, but each has its own phase.
function waterfalls(p){
  // Send the free ends out of the picture before putting the yarn under tension.
  const travel=smooth(1+min(0,phase.t)/launchTime);
  if(!travel)return;
  const c=yarn[p.c], targetX=sx(p.slot)+Math.sin(clock*21)*4,targetY=rackY-4;
  const seconds=p.duration/p.ends.length;
  const width=3.2+6.8*(1-Math.exp(-p.flow/90));
  const time=clock*12;
  const strands=[];
  for(const stream of p.streams){
    const age=(p.depth-stream.start)*seconds;
    const tail=(p.depth-stream.end)*seconds+max(0,phase.t-p.duration);
    if(age<0||tail>=releaseTime)continue;
    const x=stream.x;
    const head=stream.first-SIDE*min(stream.end-stream.start-1,Math.floor(p.depth-stream.start));
    const y=p.magnet?liveRow(head)+.72-layers():SIDE-.28;
    const release=smooth(max(0,tail/releaseTime));
    const sourceX=clothX+(x+.5)*pitch;
    const sourceY=clothY+max(.6,min(SIDE-.15,y))*pitch;
    const a=lerp(sourceX,targetX,release);
    const b=lerp(sourceY,targetY,release);
    const reelX=lerp(a,targetX,travel);
    const reelY=lerp(b,targetY,travel)+Math.sin(travel*Math.PI)*14;
    const strength=1-release;
    const angle=x*.32+p.slot*.8;
    const length=Math.hypot(a-reelX,b-reelY);
    const drop=min(31,(reelY-b)*.46);
    const wobble=travel*(6*Math.sin(angle-time)+3*Math.sin(.65*angle-time*1.45));
    const path=new Path2D();
    path.moveTo(a,b);
    // A loose vertical curl turns into the bundle. The wave is measured
    // from the reel, so ripples line up as the different strands gather.
    const neckX=lerp(a,reelX,.065)-wobble*.6;
    const neckY=b+drop+Math.sin(angle*.6-time)*drop*.14;
    path.bezierCurveTo(a+wobble,b+drop*.53,a-wobble,b+drop*.8,neckX,neckY);
    const steps=5+Math.ceil(length/18);
    let px=neckX,py=neckY;
    for(let j=1;j<steps;j++){
      const t=j/steps,dist=length*(1-t);
      const envelope=Math.sin(t*Math.PI)*min(1,length/78);
      const ripple=Math.sin(.046*dist+time*.78+p.slot);
      const dx=envelope*(wobble*.52+ripple*min(8,(reelY-b)*.06));
      const dy=envelope*(ripple*5.4+2.2*Math.sin(angle*.53+time+dist*.025));
      const tx=lerp(neckX,reelX,t)+dx;
      const ty=lerp(neckY,reelY,t*.58+t*t*t*.42)+dy;
      path.quadraticCurveTo(px,py,(px+tx)*.5,(py+ty)*.5);
      px=tx;py=ty;
    }
    path.quadraticCurveTo(px,py,reelX,reelY);
    strands.push({path,strength,a,b,x,angle,release});
  }
  const n=strands.length;
  if(!n)return;
  // Outline the whole bundle first, then run highlights along its fibers.
  const w=max(2.1,width/Math.pow(n,.29));
  ctx.save();
  ctx.strokeStyle=shade(c,-.42);
  for(const s of strands){
    ctx.globalAlpha=s.strength;
    ctx.lineWidth=(w+1.3)*s.strength;
    ctx.stroke(s.path);
  }
  const dyes=[shade(c,.18),c,shade(c,-.08),shade(c,.09)];
  for(const s of strands){
    ctx.globalAlpha=s.strength;
    ctx.strokeStyle=dyes[s.x%4];ctx.lineWidth=w*s.strength;
    ctx.stroke(s.path);
  }
  ctx.strokeStyle=shade(c,.66);
  ctx.setLineDash([2.4,7]);
  for(const s of strands){
    ctx.globalAlpha=s.strength*(n>14?.22:.36);
    ctx.lineDashOffset=-clock*116+s.x*1.7;
    ctx.lineWidth=max(.8,w*.33);
    ctx.stroke(s.path);
  }
  ctx.setLineDash([]);
  ctx.restore();
}
function cloth(){
  const plans=phase?.kind==='pull'?phase.plans:[];
  if(plans.length)paintStrips(phase);
  else ctx.drawImage(roll,0,layers()*tile,roll.width,roll.width,clothX,clothY,size,size);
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
    dot(x,rackY,17+pop*5,'#ffdb6599',cream,1);
    numbered({...sp,left:group.reduce((n,i)=>n+state.rack[i].left,0)},x,rackY-3,.67+pop*.18,true);
    label('×3',x,rackY-30-pop*7,16,cream,'#975222',3);
  }
}
