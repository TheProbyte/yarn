// The two textures hold the roll before and after a pull. During winding,
// sample strips from the first texture and compress each departing loop
// in place. Everything above the loop follows it immediately.
let roll,buffer,tile;
const smooth=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
const column=k=>k%SIDE;
const row=k=>Math.floor(k/SIDE);
const layers=()=>state.grid.length/SIDE-SIDE;
const pinchTime=.082;
function makeRoll(){
  tile=max(6,Math.round(pitch*scale));
  const w=SIDE*tile,h=state.grid.length/SIDE*tile;
  const source=phase?.source||state.grid;
  roll=offscreen(w,h,1,()=>{
    source.forEach((c,k)=>{
      if(c)ctx.drawImage(stitch(c),column(k)*tile,row(k)*tile,tile,tile);
    });
  });
  buffer=offscreen(w,h,1,()=>{});
}
function addCut(k,at){
  const cuts=phase.cuts[column(k)],y=row(k);
  let i=cuts.length;
  while(i&&cuts[i-1].y<y)i--;
  cuts.splice(i,0,{y,at});
}
function compression(cut,time){
  return smooth(min(1,max(0,(time-cut.at)/pinchTime)));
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
      const amount=commit?1:compression(cut,pull.t);
      offset+=amount;
      strip(cut.y,1,1-amount);
      base=cut.y;
    }
    strip(0,base);
  }
  if(commit)[roll,buffer]=[buffer,roll];
  else g.restore();
}
function preparePull(p){
  // Give long jumps between disconnected runs time to retract the thread.
  const times=[0];
  for(let i=1;i<p.cells.length;i++){
    const a=p.cells[i-1],b=p.cells[i];
    const distance=Math.hypot(column(b)-column(a),row(b)-row(a));
    times.push(times[i-1]+min(18,distance));
  }
  times.push(times[times.length-1]+1);
  p.times=times;p.wound=0;p.progress=0;p.flow=0;
  p.duration=min(2.6,.055+Math.sqrt(times[times.length-1])*.064);
}
function pulled(p){return Math.floor(p.progress);}
function pullTick(p,t,dt){
  const u=min(1,t/p.duration);
  const target=(.7*u+.3*smooth(u))*p.times[p.cells.length];
  let i=pulled(p);
  while(i<p.cells.length&&p.times[i+1]<=target)i++;
  p.progress=i===p.cells.length?i:i+(target-p.times[i])/(p.times[i+1]-p.times[i]);
  // Spread newly removed stitches over this frame, even on slower displays.
  const first=p.wound,n=i-first;
  windThrough(state,phase.shifts,p,i,k=>{
    addCut(k,t-dt*(1-(p.wound-first-.5)/n));
  });
  const speed=n/max(.001,dt);
  p.flow=lerp(p.flow,speed,1-Math.exp(-dt*14));
}
function strandWidth(p){
  // More loops flowing into this reel make a visibly fuller bundle.
  return 3.2+6.8*(1-Math.exp(-p.flow/240));
}
function thread(p){
  const retract=smooth(min(1,max(0,(phase.t-p.duration)/.095)));
  const index=min(pulled(p),p.cells.length-1);
  const f=p.progress-index, k=p.cells[index],next=p.cells[index+1]??k;
  const jump=p.times[index+1]-p.times[index]>2;
  const tween=jump?smooth(f):f;
  const a=sx(p.slot)+Math.sin(clock*26)*5,b=rackY-4;
  const x=lerp(clothX+(lerp(column(k),column(next),tween)+.5)*pitch,a,retract);
  const tip=max(.5,lerp(liveRow(k),liveRow(next),tween)+.5-layers());
  const y=lerp(clothY+tip*pitch,b,retract);
  const reach=Math.hypot(a-x,b-y);
  const slack=min(23,reach*.14);
  const wave=Math.sin(clock*13+p.slot)*slack;
  // Draw a twisted strand. A small loop straightens at the departing stitch,
  // while a travelling highlight follows the yarn all the way to the reel.
  const c=yarn[p.c], lift=jump?Math.sin(f*Math.PI):0;
  const bend=lerp(1,.4,lift),w=strandWidth(p)*bend;
  const dx=Math.sign(column(next)-column(k))||1;
  ctx.save();
  ctx.globalAlpha=(1-lift*.84)*(1-retract);
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.bezierCurveTo(x+dx*(3+4*f),y-4,x-dx*7,y+4,x,y+9);
  ctx.bezierCurveTo(lerp(x,a,.28)+wave,y+slack+12,lerp(a,x,.18)-wave,b-slack*1.2,a,b);
  finish(null,shade(c,-.55),w+1.4);
  finish(null,c,w);
  ctx.setLineDash([1,2+w*.55]);
  ctx.lineDashOffset=-clock*87;
  finish(null,shade(c,.43),w*.69);
  ctx.setLineDash([]);
  ctx.translate(-.5,-w*.21);finish(null,'#ffffff6f',w*.2);
  ctx.restore();
  if(!jump&&!retract){
    local(x,y,pitch,()=>{
      ctx.beginPath();ctx.moveTo(-.42,-.35);
      ctx.quadraticCurveTo(0,1.3+f,.4,-.45);
      finish(null,shade(c,.23),.51);
    },dx*f*.65);
    sparkle(x,y,4+2*Math.sin(f*Math.PI),cream);
  }
}
function cloth(){
  const plans=phase?.kind==='pull'?phase.plans:[];
  if(plans.length)paintStrips(phase);
  else ctx.drawImage(roll,0,layers()*tile,roll.width,roll.width,clothX,clothY,size,size);
  header(1-state.remaining/state.grid.length);
  for(const p of plans)thread(p);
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
      numbered(s,a,b,.53+arc*.14,true);
    }
  }else{
    dot(x,rackY,17+pop*5,'#ffdb6599',cream,1);
    numbered({...sp,left:group.reduce((n,i)=>n+state.rack[i].left,0)},x,rackY-3,.55+pop*.18,true);
    label('×3',x,rackY-30-pop*7,16,cream,'#975222',3);
  }
}
