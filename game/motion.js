// The two textures hold the roll before and after a pull. During winding,
// sample strips from the first texture and compress each departing loop
// in place. Everything above the loop follows it immediately.
let roll,buffer,tile;
const smooth=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
const column=k=>k%SIDE;
const row=k=>Math.floor(k/SIDE);
const layers=()=>state.grid.length/SIDE-SIDE;
const launchTime=.32,releaseTime=.23;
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
  p.wound=0;
  p.progress=0;
  p.nextWave=0;
  p.flow=0;
  p.angle=0;
  p.distance=0;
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
  p.duration=2/.75/save.speed*min(2.6,.16+Math.sqrt(p.cells.length)*.043+p.ends.length*.019);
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
  const speedFactor=1-Math.exp(-p.flow/85);
  const motion=dt*min(1.5,Math.sqrt(save.speed));
  p.angle+=motion*(6.5+10*speedFactor);
  p.distance+=motion*(68+95*speedFactor);
}

// Trace the same curve during launch, winding and release. Only the two
// endpoints travel along it, so the tail follows the curls into the reel.
function waterfalls(p){
  const t=phase.t-p.start;
  if(t>=p.duration+releaseTime||t<=-launchTime)return;
  const travel=smooth(min(1,1+t/launchTime));
  const c=yarn[p.c],power=1-Math.exp(-p.flow/85);
  const targetX=sx(p.slot)+Math.sin(p.angle)*3,targetY=rackY-8;
  const seconds=p.duration/p.ends.length, strands=[];
  const wave=p.distance*.061+min(0,t)*7+p.slot;
  const dark=shade(c,-.42),light=shade(c,.52);
  for(const stream of p.streams){
    if(p.depth<stream.start)continue;
    const tail=(p.depth-stream.end)*seconds+max(0,t-p.duration);
    if(tail>=releaseTime)continue;
    const release=smooth(max(0,tail/releaseTime));
    const x=stream.x,offset=p.depth-stream.start;
    const head=stream.first-SIDE*min(stream.end-stream.start-1,Math.floor(offset));
    const y=p.magnet?liveRow(head)+.72-layers():SIDE-.28;
    const a=clothX+(x+.5)*pitch,b=clothY+max(.6,min(SIDE-.15,y))*pitch;
    const dx=targetX-a,dy=targetY-b;
    const length=Math.hypot(dx,dy);
    const drop=min(31,dy*.49);
    const bend=min(.45,drop/(length+1)*1.6);
    const curl=x*.34+length*.014-wave;
    const swing=(3+power*2)*Math.sin(curl)+1.7*Math.sin(curl*.7-wave*.41);
    const steps=9+Math.ceil(length/13);
    const path=new Path2D();
    let px,py,tipX,tipY;
    for(let j=0;j<=steps;j++){
      const u=lerp(release,travel,j/steps);
      let X,Y;
      if(u<bend){
        const f=u/bend;
        X=a+swing*Math.sin(f*Math.PI*1.5)*smooth(f);
        Y=b+drop*f;
      }else{
        const f=(u-bend)/(1-bend),v=1-f;
        const r=length*v*.055+wave;
        const envelope=Math.sin(f*Math.PI)*min(1,length/85);
        // The travelling wave becomes shared as fibers twist together.
        const ripple=Math.sin(r)+.32*Math.sin(1.85*r+x*.18*v);
        X=a+dx*f-swing*v*v+envelope*ripple*min(9,dy*.075);
        Y=b+drop+(dy-drop)*f+envelope*((4.4+power*2)*ripple+v*4*Math.sin(curl));
      }
      if(!j){path.moveTo(X,Y);tipX=X;tipY=Y;}
      else path.quadraticCurveTo(px,py,(px+X)/2,(py+Y)/2);
      px=X;py=Y;
    }
    path.lineTo(px,py);
    strands.push({path,x,a,b,tipX,tipY,px,py,release});
  }
  const n=strands.length;
  if(!n)return;
  const volume=strands.reduce((v,s)=>v+1-s.release,0);
  const w=max(2.35,(3.4+7.2*power)/Math.pow(max(1,volume),.28));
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
    ctx.lineDashOffset=-p.distance+s.x*.85;
    ctx.stroke(s.path);
  }
  ctx.setLineDash([]);ctx.globalAlpha=1;
  ctx.translate(0,w*.18);
  for(const s of strands){
    if(travel<1||s.release){
      const X=s.release?s.tipX:s.px,Y=s.release?s.tipY:s.py;
      dot(X,Y,w*.61,c,dark,.7);dot(X-w*.12,Y-w*.16,w*.22,light);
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
