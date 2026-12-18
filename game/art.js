const screenCanvas=document.querySelector('canvas');
let ctx=screenCanvas.getContext('2d'), H=844, scale=1;
const W=390, tau=Math.PI*2, ink='#74374b', cream='#fff9e7';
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
function shadow(blur,y,c='#a53e523e') {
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
function heart(x,y,s,c){
  local(x,y,s,()=>{
    path('M0 9 C-21 -4 -6 -15 0 -7 C6 -15 21 -4 0 9',c);
    oval(-5,-5,2,1,'#ffffffa8',null,0,-.6);
  });
}
function daisy(x,y,s) {
  local(x,y,s,()=>{
    shadow(1,2);for(let i=0;i<6;i++){
      ctx.rotate(tau/6);oval(0,-10,6.6,10,'#fffdf1','#ffe3bd',1);
    }
    dot(0,0,8,'#ffac2c');shadow(0,0);dot(0,-1,7,'#ffd03c');dot(-2,-4,2,'#fff59a');
  });
}
function bow(x,y,s){
  local(x,y,s,()=>{
    shadow(4,4,'#76202e65');
    for(let i=0;i<2;i++){
      ctx.scale(-1,1);
      path('M-4 -2 Q-12 11 -29 16 L-18 20 L-18 29 Q-4 22 1 7Z',
        grad(-20,14,0,20,'#ff7193','#ca2858'),'#be3e57',1.4);
      path('M1 0 Q-30 -32 -33 -13 Q-41 21 -7 8 Z',grad(-18,-16,-18,12,'#ffb7c7','#ff527d','#ec3067'),'#c6355c',1.7);
      path('M-5 3 Q-29 -4 -28 3 Q-28 11 -5 3','#cd2b56');
      path('M-29 -9 Q-29 -20 -15 -10',null,'#ffced3',3);
    }
    shadow(0,0);rect(-8,-8,16,19,7,grad(-8,0,8,0,'#ff7190','#ffafbf','#ff4b75'),'#c6355c',1.5);
  },.56);
}
function hoop(r){
  // The brass tensioner, bent wood and woven linen are cached together.
  rect(-13,-r-10,26,11,3,'#b76b32','#a5592c',1);
  rect(-18,-r-14,36,6,3,grad(0,-r-14,0,-r-8,'#ffdf76','#fff4a8','#bb772a'),'#a86b39');
  for(const x of [-14,6])rect(x,-r-16,8,22,2,grad(x,0,x+8,0,'#dc832e','#fff8aa','#eda537'),'#9e5626',1);
  shadow(9,7);dot(0,3,r,'#bb6330','#a94f2f',1.8);shadow(0,0);
  dot(0,0,r,grad(0,-r,0,r,'#fff0ae','#ffa753','#f5a049','#ffd079'),'#bd6234',1.5);
  for(let k=3;k<=12;k+=2)dot(0,0,r-k,null,k%4===1?'#ffefb453':'#db771e3a',1);
  dot(0,0,r-12,'#ba652d','#ffebb0',1.4);
  const cloth=ctx.createRadialGradient(0,0,r*.48,0,-2,r-13);
  cloth.addColorStop(0,'#fff9e7');cloth.addColorStop(.87,'#fff3da');cloth.addColorStop(1,'#e8c599');
  dot(0,2,r-14,cloth);
  ctx.save();ctx.clip();
  for(let j=-r;j<r;j+=3){
    rect(j,-r,.65,2*r,0,'#c6925e20');rect(-r,j,2*r,.65,0,'#cf9e6124');
  }
  for(let j=-r;j<r;j+=6)for(let i=-r;i<r;i+=6)dot(i,j,.7,'#c3936045');
  ctx.restore();ctx.setLineDash([4,4]);dot(0,1,r-20,null,'#d3976470',1.3);ctx.setLineDash([]);
  bow(r*.73,-r*.68,r/148);
  daisy(-r*.78,r*.59,.94);daisy(-r*.61,r*.76,.62);
}
const woolCache=new Map();
function stitch(color,done) {
  const key=color+done;
  if(!woolCache.has(key))woolCache.set(key,offscreen(12,13,2,()=>{
    let c=yarn[color];
    if(!done) {
      rect(.3,.4,11.4,11.3,3,shade(c,.63),shade(c,.38),.75);
      path('M3 3 L9 9 M9 3 L3 9',null,shade(c,.44),1.6);
    }else{
      rect(0,0,12,13,3,shade(c,-.35));
      for(let i=0;i<2;i++){
        local(i?8.6:3.4,5.5,1,()=>{
          oval(0,.3,3.15,6.5,grad(-3,0,3,0,shade(c,-.12),shade(c,.24),c,shade(c,-.25)));
          path('M-1.5 1 Q-2 -2 0 -4',null,'#ffffff4d',.9);
        },i?.36:-.36);
      }
    }
  }));
  return woolCache.get(key);
}
function drawCell(cell,pitch,done,grow=1){
  const d=pitch*grow,x=(cell.x-19)*pitch,y=(cell.y-19)*pitch;
  ctx.drawImage(stitch(cell.c,done),x-d*.51,y-d*.51,d*1.03,d*1.11);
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
function button(x,y,w,h,base='#fff9e6',edge='#da7c72',r=h/2) {
  shadow(3,3);rect(x-w/2,y-h/2+3,w,h,r,shade(edge,.19),edge,1.7);shadow(0,0);
  rect(x-w/2,y-h/2,w,h,r,grad(0,y-h/2,0,y+h/2,shade(base,.44),base,shade(base,-.045)),edge,1.7);
  rect(x-w/2+3,y-h/2+2,w-6,h-5,r-2,null,'#ffffff9e',1.8);
}
function icon(type,x,y,s=1) {
  local(x,y,s,()=>{
    switch(type) {
      case 'settings':
        for(let i=0;i<8;i++){ctx.rotate(tau/8);rect(-3,-14,6,7,1.4,'#bf6476');}
        dot(0,0,11,'#bf6476');dot(0,0,5,cream);break;
      case 'album':
        rect(-12,-11,23,24,4,'#fff6e1','#994761',2);
        rect(-12,-14,23,24,4,'#ff86a6','#994761',2);
        rect(-8,-13,2,22,1,'#d94577');heart(2,-1,.65,'#fff4ce');break;
      case 'undo':
        path('M-3 -13 L-16 -3 L-3 7 L-3 1 Q10 0 9 12 Q24 -6 -3 -7Z','#a28afb','#6c4599',1.8);
        path('M-10 -4 L-6 -7',null,'#ece5ff',2);break;
      case 'mix':
        for(let i=0;i<2;i++) {
          ctx.scale(1,-1);
          path('M-14 -8 C-2 -8 -3 8 10 8',null,'#1a8699',6);
          path('M-14 -8 C-2 -8 -3 8 10 8',null,'#4cdbdc',3);
          path('M8 2 L15 8 L8 14Z','#4cdbdc','#1a8699',1.6);
        }break;
      case 'hint':
        rect(-5,5,10,10,4,'#b794d9','#975a66',1.5);
        path('M-5 8 C-5 2 -11 2 -11 -5 A11 11 0 1 1 11 -5 C11 2 5 2 5 8Z','#ffdb38','#da7626',1.7);
        path('M-6 -6 Q-6 -10 -2 -10',null,'#fff',3);
        path('M-3 0 L0 3 L3 0 M0 3 L0 7',null,'#f08e21',1.8);break;
      case 'close':path('M-6 -6 L6 6 M-6 6 L6 -6',null,ink,4);break;
      case 'back':path('M4 -7 L-4 0 L4 7',null,ink,4);break;
    }
  });
}
function cursor(x,y){
  local(x,y,.95,()=>{
    shadow(3,3);
    path('M-5 16 L-5 0 A4.7 4.7 0 0 1 4.4 0 L4.4 12 Q9 8 13 14 Q18 11 21 17 Q28 15 28 24 L25 37 Q22 45 4 41 L-11 25 Q-20 15 -12 13 Q-9 12 -5 16Z','#fff','#8e4454',2.6);
    shadow(0,0);path('M-12 18 L4 36 Q15 40 23 34',null,'#ffddd6',3);
    rect(1,37,23,10,4,'#fb6384','#8e4454',2);
  },-.32);
}
