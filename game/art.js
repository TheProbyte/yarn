const screenCanvas=document.querySelector('canvas');
let ctx=screenCanvas.getContext('2d'), H=844, scale=1;
const W=390, tau=Math.PI*2, ink='#3d3022', cream='#fff5d7';
const min=Math.min,max=Math.max;
function shade(hex,k) {
  const v=parseInt(hex.slice(1),16);
  return 'rgb('+[v>>16,v>>8&255,v&255].map(n=>Math.round(k<0?n*(1+k):n+(255-n)*k)).join(',')+')';
}
function grad(x,y,X,Y,...colors){
  let g=ctx.createLinearGradient(x,y,X,Y);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
}
function finish(fill,stroke,width) {
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function rect(x,y,w,h,r,fill,stroke,width=1){
  r=min(w/2,h/2,r);
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();finish(fill,stroke,width);
}
function oval(x,y,a,b,fill,s,w=1,angle=0){
  ctx.beginPath();ctx.ellipse(x,y,a,b,angle,0,tau);finish(fill,s,w);
}
function dot(x,y,r,c,s,w=1){oval(x,y,r,r,c,s,w);}
function path(d,c,s,w=1){
  const p=new Path2D(d);if(c){ctx.fillStyle=c;ctx.fill(p);}
  if(s){ctx.lineWidth=w;ctx.strokeStyle=s;ctx.stroke(p);}
}
function label(t,x,y,size,c=ink,border,weight=4,font='Lilita'){
  ctx.font=size+'px '+font;ctx.textAlign='center';ctx.textBaseline='middle';
  if(border){ctx.lineWidth=weight;ctx.strokeStyle=border;ctx.strokeText(t,x,y);}
  ctx.fillStyle=c;ctx.fillText(t,x,y);
}
function local(x,y,s,fn,a=0) {
  ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(s,s);fn();ctx.restore();
}
function shadow(blur,y,c='#43291649') {
  ctx.shadowColor=c;ctx.shadowBlur=blur*scale;ctx.shadowOffsetY=y*scale;
}
function offscreen(w,h,d,fn) {
  const canvas=document.createElement('canvas'), prev=ctx;
  canvas.width=Math.ceil(w*d);canvas.height=Math.ceil(h*d);
  ctx=canvas.getContext('2d');ctx.scale(d,d);ctx.lineJoin=ctx.lineCap='round';fn();ctx=prev;
  return canvas;
}
function sparkle(x,y,s,c='#fff'){
  local(x,y,s,()=>path('M0 -1 Q.15 -.15 .85 0 Q.15 .15 0 1 Q-.15 .15 -.85 0 Q-.15 -.15 0 -1',c));
}
const woolCache=new Map();
function stitch(color) {
  if(!woolCache.has(color))woolCache.set(color,offscreen(12,13,3,()=>{
    const c=yarn[color];
    rect(0,0,12,13,2,shade(c,-.44));
    for(let i=0;i<2;i++){
      local(i?8.6:3.4,5.5,1,()=>{
        oval(0,.3,3.35,6.55,grad(-3,0,3,0,shade(c,-.2),shade(c,.19),c,shade(c,-.24)));
        path('M-1.5 1 Q-2 -2 0 -4',null,'#ffffff40',.9);
      },i?.39:-.39);
    }
  }));
  return woolCache.get(color);
}
function stitchAt(c,x,y,d){
  ctx.drawImage(stitch(c),x,y,d*1.03,d*1.11);
}
function picture(grid,x,y,size){
  const d=size/SIDE;
  grid.forEach((c,k)=>{if(c)stitchAt(c,x+k%SIDE*d,y+Math.floor(k/SIDE)*d,d);});
}

const spools=new Map();
function spoolArt(c,fullness) {
  // Each layer follows the same curved winding path around a wooden bobbin.
  const col=yarn[c], w=11+16*fullness;
  const wood=grad(-25,0,25,0,'#b9592c','#ffb559','#ffe597','#ffb96a','#c6642b');
  oval(0,22,24,9,wood,'#934629',1.6);
  oval(0,19,24,8.6,'#ffd077','#ad532b',1.2);
  rect(-10,-22,20,44,3,wood,'#994429',1.5);oval(0,20,10,4,wood);
  if(fullness>0){
    ctx.save();
    ctx.beginPath();ctx.moveTo(-w,-17);ctx.bezierCurveTo(-w,-25,w,-25,w,-17);
    ctx.quadraticCurveTo(w+2,0,w,17);ctx.bezierCurveTo(w,28,-w,28,-w,17);
    ctx.quadraticCurveTo(-w-2,0,-w,-17);ctx.closePath();
    finish(grad(-w,2,w,2,shade(col,-.24),col,shade(col,.31),col,shade(col,-.08),shade(col,-.36)),shade(col,-.4),2.4);
    ctx.clip();
    const rand=randomSource(17);
    for(let i=-30;i<24;i+=2.6) {
      let d=rand()*5;
      const curve='M-31 '+(i+d)+' Q2 '+(i+13)+' 31 '+(i-d);
      path(curve,null,'#52102a44',1.55);
      ctx.translate(0,1);path(curve,null,'#ffffff40',.95);ctx.translate(0,-1);
    }
    for(let j=0;j<5;j++){
      const d='M-32 '+(j*3.4-21)+' Q-6 '+(j*3.4+1)+' 33 '+(j*3.4+2);
      path(d,null,shade(col,-.22),4.2);
      path(d,null,grad(-w,0,w,0,shade(col,-.18),shade(col,.25),col,shade(col,-.26)),3.15);
      path(d,null,'#ffffff42',1);
    }
    rect(-32,-24,64,50,0,grad(0,-20,0,25,'#5b142a60','#ffffff00','#ffffff00','#66003147'));
    rect(-32,-24,64,50,0,grad(-20,0,0,0,'#ffffff00','#ffffff35','#ffffff00'));
    ctx.restore();
  }
  oval(0,-19,24,9,wood,'#9d442c',1.6);
  oval(0,-23,24,8.8,grad(0,-32,0,-14,'#ffbd64','#ffe1a1','#fff1bb'),'#b66735',1.2);
  oval(0,-23,17,5.7,null,'#ffb55a',1);
  oval(0,-23,9,4.2,'#ffc170','#fff9c9',1.2);
  oval(0,-24,8,3.3,'#753421');oval(0,-23,6,2,'#a9522e');
}
function spool(x,y,c,s=1,full=1,a=0){
  const k=c+Math.round(full*10);
  if(!spools.has(k))spools.set(k,offscreen(64,68,3,()=>local(32,34,1,()=>spoolArt(c,Math.round(full*10)/10))));
  local(x,y,s,()=>ctx.drawImage(spools.get(k),-32,-34,64,68),a);
}
function button(x,y,w,h,base='#fff1ce',edge='#82532c',r=h/2) {
  shadow(3,3);rect(x-w/2,y-h/2+3,w,h,r,shade(edge,.19),edge,1.7);shadow(0,0);
  rect(x-w/2,y-h/2,w,h,r,grad(0,y-h/2,0,y+h/2,shade(base,.44),base,shade(base,-.045)),edge,1.7);
  rect(x-w/2+3,y-h/2+2,w-6,h-5,r-2,null,'#ffffff9e',1.8);
}
function icon(type,x,y,s=1) {
  local(x,y,s,()=>{
    switch(type) {
      case 'settings':
        for(let i=0;i<8;i++){ctx.rotate(tau/8);rect(-3,-14,6,7,1.4,'#fff2ca');}
        dot(0,0,11,'#fff2ca');dot(0,0,5,cream);break;
      case 'album':
        rect(-12,-11,23,24,4,'#fff6e1','#382c20',2);
        rect(-12,-14,23,24,4,'#ec9d37','#382c20',2);
        rect(-8,-13,2,22,1,'#ad4729');sparkle(2,-2,7,'#fff4ce');break;
      case 'magnet':
        ctx.rotate(.45);
        path('M-10 -11 V2 A10 10 0 0 0 10 2 V-11',null,'#753b26',10);
        path('M-10 -11 V2 A10 10 0 0 0 10 2 V-11',null,'#ec6637',6.8);
        for(const u of [-10,10])rect(u-4.6,-16,9.2,8,1.6,'#fff3c9','#643f27',1.5);
        path('M-11 -2 Q-12 8 -4 11',null,'#ffbe67',1.8);
        break;
      case 'mix':
        for(let i=0;i<2;i++) {
          ctx.scale(1,-1);
          path('M-14 -8 C-2 -8 -3 8 10 8',null,'#285849',6);
          path('M-14 -8 C-2 -8 -3 8 10 8',null,'#92c875',3);
          path('M8 2 L15 8 L8 14Z','#92c875','#285849',1.6);
        }break;
      case 'close':path('M-6 -6 L6 6 M-6 6 L6 -6',null,ink,4);break;
      case 'back':path('M4 -7 L-4 0 L4 7',null,ink,4);break;
    }
  });
}
function numbered(sp,x,y,s=1,small=false,pulling=null){
  const full=1-sp.left/sp.size;
  const tray=Number(small);
  spool(x,y,sp.c,s,lerp(1,.68+.32*full,tray),0);
  const n=String(sp.left*UNITS);
  if(small){
    if(pulling){
      // Turn the rim in perspective around a fixed axle. The counter
      // stays still while the yarn guide traverses the barrel.
      local(x,y,s,()=>{
        const angle=pulling.angle;
        for(let j=0;j<4;j++){
          const a=angle+j*Math.PI/2,u=Math.cos(a),v=Math.sin(a);
          ctx.beginPath();ctx.moveTo(11*u,-23+4.1*v);ctx.lineTo(20*u,-23+7*v);
          finish(null,j===0?'#fffbea':'#ab5932',j===0?3.4:2);
        }
        const w=10+16*(.68+.32*full),h=-3+Math.sin(angle*.43)*6;
        ctx.beginPath();ctx.moveTo(-w,h-4);ctx.quadraticCurveTo(0,h+8,w,h);
        finish(null,shade(yarn[sp.c],-.38),3.5);
        finish(null,shade(yarn[sp.c],.48),1.9);
        for(let j=0;j<3;j++){
          const a=angle+j*Math.PI*2/3;
          if(Math.cos(a)>0)oval(w*Math.sin(a),h+2,2.7*Math.cos(a),1.3,'#fff7d9');
        }
      });
    }
    if(pulling?.wind!==undefined){
      const f=smooth(min(1,max(0,(pulling.wind-.21)*1.65)));
      ctx.save();
      ctx.globalAlpha*=max(0,1-f*2);
      label('0',x,y+18,18,cream,'#33291d',3);
      ctx.restore();
      if(f>.35){
        ctx.save();ctx.globalAlpha*=(f-.35)/.65;
        ctx.beginPath();ctx.moveTo(-7,14);ctx.lineTo(-2,19);ctx.lineTo(8,9);
        finish(null,'#523417',6);finish(null,'#fff5bd',3.5);
        ctx.restore();
      }
      return;
    }
    const countSize=n.length>3?11.5:13.5;
    label(n,x,y+lerp(3*s,13,tray),lerp((n.length>3?17:20)*s,countSize,tray),cream,'#33291d',3);
    if(pulling&&sp.left){
      const frac=1-sp.left/sp.size;
      rect(x-14,y+21,28,2.6,1.3,'#532f20');
      if(frac>0)rect(x-14,y+21,28*frac,2.6,1.3,'#fff1a0');
    }
  }else{
    label(n,x,y+3*s,(n.length>3?17:20)*s,'#fff9de','#35291e',3.6*s);
  }
}
function wood(x,y,w,h,r=15){
  shadow(5,4);
  rect(x,y+3,w,h,r,'#965125','#57391e',2);shadow(0,0);
  rect(x,y,w,h,r,grad(x,y,x+w,y+h,'#e0a355','#ffd58a','#d18a41','#efb360','#c47d3e'),'#6a3b1e',2);
  ctx.save();ctx.clip();
  const rand=randomSource(251);
  for(let j=y;j<y+h;j+=3+rand()*4){
    const dy=rand()*8;
    path('M'+x+' '+j+' q'+(w*.23)+' '+dy+' '+(w*.48)+' 0 t'+(w*.52)+' 0',null,rand()<.5?'#73380f2b':'#fff0bb42',.8);
  }
  ctx.restore();
  rect(x+2,y+2,w-4,h-5,r-2,null,'#ffe6a9ab',1.5);
}
function screw(x,y){
  dot(x,y+1,3.4,'#ffde94');dot(x,y,3.4,'#835020');dot(x,y,2.5,'#f4bf50');
  local(x,y,1,()=>path('M-2 0 H2',null,'#8b5624',1.2),-.7);
}
function fern(x,y,size,angle){
  local(x,y,size,()=>{
    path('M0 0 Q-7 -36 0 -72',null,'#435e3a',1.7);
    for(let j=0;j<6;j++){
      for(const m of [-1,1]){
        const u=-7-j*10,t=15-j;
        local(-2,u,1,()=>{
          ctx.scale(m,1);
          path('M0 0 Q1 -11 '+t+' -14 Q13 -2 0 0',j%2?'#577343':'#7e984d');
          path('M0 0 Q5 -7 10 -10',null,'#314d303f',1.4);
        });
      }
    }
    oval(0,-70,4,9,'#567543',null,1,.22);
  },angle);
}
function blossom(x,y,s=1){
  local(x,y,s,()=>{
    for(let k=0;k<7;k++){ctx.rotate(tau/7);oval(0,-6,3.3,5.5,cream,'#d08839',.65);}
    dot(0,0,4.7,'#ed9324','#ac5c24');dot(-1,-1,2.5,'#ffcc39');
  });
}
function toadstool(x,y,s,angle){
  local(x,y,s,()=>{
    rect(-4,-1,8,16,4,cream,'#75472b',1.3);
    path('M-15 0 Q-9 -16 0 -16 Q9 -16 15 0 Q0 6 -15 0','#df5327','#743521',1.3);
    for(const a of [-8,0,8])dot(a,a?-3:-10,2.5,cream);
  },angle);
}
function landscape(){
  rect(0,0,W,H,0,grad(0,0,0,H,'#fae7be','#edd19a','#d8bc80','#aeac69','#80914f'));
  const rand=randomSource(11);
  for(let n=0;n<7800;n++)dot(W*rand(),H*rand(),.15+rand()*.68,rand()>.5?'#a2713326':'#fff8db52');
  for(const f of [0,1]){
    ctx.save();ctx.translate(f?W:0,0);ctx.scale(f?-1:1,1);
    for(let i=0;i<4;i++){
      const t=clothY+size*(.36+.14*i);
      path('M-1 '+t+' l30 -32 30 32 v'+H+' h-61Z',['#d2aa67','#c88942','#899353','#59754b'][i]);
    }
    fern(9,clothY+size*.18,.73,.3);fern(3,clothY+size*.44,.84,.23);
    fern(20,clothY+size*.92,1,-.2);fern(1,clothY+size*.96,.7,.4);
    blossom(14,clothY+size*.30,.8);
    ctx.restore();
  }
  rect(0,clothY+size,390,H,0,grad(0,clothY+size,0,H,'#59754b','#8f9c59','#577545'));
  for(let i=0;i<1600;i++)dot(rand()*390,clothY+size+rand()*(H-clothY-size),rand(),rand()<.5?'#fff3ba44':'#203c2c55');
  for(const side of [0,1]){
    ctx.save();ctx.translate(side?W:0,0);ctx.scale(side?-1:1,1);
    fern(8,H,1,.21);fern(2,H,1.1,.84);blossom(8,H-76,.76);
    ctx.restore();
  }
  wood(clothX-14,clothY-14,size+28,size+28,13);
  rect(clothX-4,clothY-4,size+8,size+8,3,'#54351e','#ffdb83',1.6);
  rect(clothX,clothY,size,size,0,'#e0c18d');
  for(let j=0;j<SIDE;j++)for(let i=0;i<SIDE;i++){
    const x=clothX+pitch*i,y=clothY+pitch*j;
    rect(x+.35,y+.35,pitch-.7,pitch-.7,1,rand()>.5?'#efd7a8':'#ead1a1');
    dot(x,y,.42,'#a27e4c');
  }
  for(const x of [clothX-8,clothX+size+8])for(const y of [clothY-8,clothY+size+8])screw(x,y);
  toadstool(clothX-7,clothY+size-4,.94,-.48);blossom(clothX+8,clothY+size+7,.76);
  blossom(clothX+size+6,clothY+3,1.02);
  fern(107,36,.56,-1.52);fern(283,36,.56,1.52);
  for(const x of [34,356]){
    button(x,34,44,44,'#37674f','#384327');
    icon(x<195?'settings':'album',x,34);
  }
  wood(6,rackY-27,378,54,17);
  for(let j=0;j<CAPACITY;j++){
    const x=sx(j);
    rect(x-21,rackY-21,42,45,14,'#ffd792');
    rect(x-21,rackY-22,42,44,14,grad(0,rackY-20,0,rackY+20,'#563521','#956237','#b88148'),'#78411d',1.3);
    oval(x,rackY,9,11,'#6c43254d');dot(x-2,rackY-2,2,'#e6ac6355');
  }
  const y=rowY-rowStep/2-6,h=4*rowStep+12;
  shadow(4,3);
  rect(12,y,366,h,22,'#ebcc90','#724726',1.8);
  shadow(0,0);
  rect(15,y+2,360,h-6,19,grad(0,y,0,y+h,'#fff0c9','#e3bf81'),'#fff4cf',1.5);
  for(let i=0;i<5;i++){
    const x=laneX(i);
    rect(x-32,y+6,64,h-12,17,grad(0,y,0,y+h,'#ebcc90','#cf9f60'),'#ab71365c',1);
  }
  ['Shuffle','Magnet'].forEach((t,i)=>{
    const x=105+i*180;
    button(x,toolY,157,46,'#fff1cd','#634224',21);
    label(t,x+17,toolY+1,21,'#34472c');icon(i?'magnet':'mix',x-43,toolY,.93);
  });
}
