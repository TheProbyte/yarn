// Keep the entire roll on two reusable, pixel-aligned textures. A pull
// erases just the new stitches. A fall slides intact strips between them.
let roll,buffer,tile;
const smooth=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
const column=k=>k%SIDE;
const row=k=>Math.floor(k/SIDE);
const layers=()=>state.grid.length/SIDE-SIDE;
function makeRoll(){
  tile=max(6,Math.round(pitch*scale));
  const w=SIDE*tile,h=state.grid.length/SIDE*tile;
  roll=offscreen(w,h,1,()=>{
    state.grid.forEach((c,k)=>{
      if(c)ctx.drawImage(stitch(c),column(k)*tile,row(k)*tile,tile,tile);
    });
  });
  buffer=offscreen(w,h,1,()=>{});
  if(phase?.kind==='pull')for(const p of phase.plans)p.erased=0;
  if(phase?.kind==='drop')phase={kind:'drop',t:.2,d:.2};
}
function prepareFall(strips){
  const g=buffer.getContext('2d');
  g.clearRect(0,0,buffer.width,buffer.height);
  for(const s of strips){
    const x=s.x*tile,y=(s.base-s.count)*tile;
    g.drawImage(roll,x,y,tile,s.count*tile,x,y+s.shift*tile,tile,s.count*tile);
  }
  const old=roll;roll=buffer;buffer=old;
}
function falling(phase){
  // Sample from the already settled roll. Adjacent runs can have very
  // different drop lengths, so move them by the same fraction each frame.
  const t=min(1,phase.t/phase.d);
  const offset=t<.85?1-smooth(t/.85):Math.sin((t-.85)*Math.PI/.15)*.009;
  ctx.save();
  ctx.beginPath();ctx.rect(clothX,clothY,size,size);ctx.clip();
  for(const s of phase.strips){
    const y=s.base-s.count+s.shift;
    const dest=y-layers()-s.shift*offset;
    if(dest+s.count<=0||dest>=SIDE)continue;
    ctx.drawImage(roll,s.x*tile,y*tile,tile,s.count*tile,
      clothX+s.x*pitch,clothY+dest*pitch,pitch+.12,s.count*pitch+.06);
  }
  ctx.restore();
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
  p.times=times;p.erased=0;p.progress=0;
  p.duration=min(2.6,.055+Math.sqrt(times[times.length-1])*.064);
}
function pulled(p){return Math.floor(p.progress);}
function pullTick(p,t){
  const u=min(1,t/p.duration);
  const target=(.7*u+.3*smooth(u))*p.times[p.cells.length];
  let i=pulled(p);
  while(i<p.cells.length&&p.times[i+1]<=target)i++;
  p.progress=i===p.cells.length?i:i+(target-p.times[i])/(p.times[i+1]-p.times[i]);
}
function erase(p){
  const g=roll.getContext('2d');
  while(p.erased<pulled(p)){
    const k=p.cells[p.erased++];
    g.clearRect(column(k)*tile,row(k)*tile,tile,tile);
  }
}
function thread(p){
  const retract=smooth(min(1,max(0,(phase.t-p.duration)/.095)));
  const index=min(pulled(p),p.cells.length-1);
  const f=p.progress-index, k=p.cells[index],next=p.cells[index+1]??k;
  const jump=p.times[index+1]-p.times[index]>2;
  const tween=jump?smooth(f):f;
  const a=sx(p.slot)+Math.sin(clock*26)*5,b=rackY-4;
  const x=lerp(clothX+(lerp(column(k),column(next),tween)+.5)*pitch,a,retract);
  const y=lerp(clothY+(lerp(row(k),row(next),tween)+.5-layers())*pitch,b,retract);
  const reach=Math.hypot(a-x,b-y);
  const slack=min(23,reach*.14);
  const wave=Math.sin(clock*13+p.slot)*slack;
  // Draw a twisted strand. A small loop straightens at the departing stitch,
  // while a travelling highlight follows the yarn all the way to the reel.
  const c=yarn[p.c], lift=jump?Math.sin(f*Math.PI):0;
  const bend=lerp(1,.3,lift), w=4.5*bend;
  const dx=Math.sign(column(next)-column(k))||1;
  ctx.save();
  ctx.globalAlpha=(1-lift*.84)*(1-retract);
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.bezierCurveTo(x+dx*(3+4*f),y-4,x-dx*7,y+4,x,y+9);
  ctx.bezierCurveTo(lerp(x,a,.28)+wave,y+slack+12,lerp(a,x,.18)-wave,b-slack*1.2,a,b);
  finish(null,shade(c,-.55),w+1.4);
  finish(null,c,w);
  ctx.setLineDash([1,4]);
  ctx.lineDashOffset=-clock*87;
  finish(null,shade(c,.43),w*.69);
  ctx.setLineDash([]);
  ctx.translate(-.5,-.85);finish(null,'#ffffff6f',w*.26);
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
  let count=state.remaining;
  for(const p of plans){erase(p);count-=pulled(p);}
  if(phase?.strips)falling(phase);
  else ctx.drawImage(roll,0,layers()*tile,roll.width,roll.width,clothX,clothY,size,size);
  header(1-count/state.grid.length);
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
