// The original 40-square charts are refined to 80-square knitting patterns.
const SIDE=80;
const yarn={
  i:'#372924', f:'#137158', g:'#94c83f', a:'#58d4c3', b:'#307eca',
  y:'#ffca34', o:'#f39033', r:'#e94430', w:'#fff0c7', v:'#9557bd'
};
const names=['Lily Pad Café','Porcini Peak','Slow Morning','Happy Trails',
  'Fern the Fairy','Moonlit Swim','Little Red Cabin','Field Notes',
  'Golden Hour','Fungi Friends','Campfire Club','Midnight Bloom'];

function chart40(level) {
  const SIDE=40;
  const id=level%names.length;
  const grid=Array(SIDE*SIDE).fill('a');
  function put(c,x,y) {
    if(x>=0&&x<SIDE&&y>=0&&y<SIDE)grid[y*SIDE+x]=c;
  }
  function box(c,x,y,w,h) {
    for(let j=y;j<y+h;j++)for(let k=x;k<x+w;k++)put(c,k,j);
  }
  function oval(c,x,y,rx,ry=rx) {
    for(let j=Math.floor(y-ry);j<=y+ry;j++)for(let k=Math.floor(x-rx);k<=x+rx;k++)
      if(((k-x)/rx)**2+((j-y)/ry)**2<=1.035)put(c,k,j);
  }
  function line(c,x,y,u,v) {
    const n=Math.max(Math.abs(x-u),Math.abs(y-v),1);
    for(let t=0;t<=n;t++)put(c,Math.round(x+(u-x)*t/n),Math.round(y+(v-y)*t/n));
  }
  function star(x,y,c='y'){
    box(c,x-2,y,5,1);box(c,x,y-2,1,5);
  }
  function cloud(x,y) {
    oval('w',x,y,5,1.5);oval('w',x-1,y-1,2.5);box('w',x-5,y,12,2);
  }
  function sun(x,y,r=5) {
    oval('y',x,y,r);box('o',x-r+1,y+2,r*2-1,1);
    for(let i=-1;i<=1;i++)line('y',x+i*(r+1),y-r-1,x+i*(r+3),y-r-3);
  }
  function peaks(x,y,c='b') {
    for(let j=0;j<24;j++){
      box(c,x-j,y+j,2*j+1,1);
      if(j<5)box('w',x-j,y+j,2*j+1,1);
    }
    box('w',x-4,y+5,2,1);box('w',x+1,y+5,3,1);
  }
  function pine(x,y,h,c='f'){
    box('i',x-1,y-4,3,5);
    for(let k=0;k<3;k++)for(let j=0;j<h*.49;j++){
      const t=Math.floor(j*.58+k*.6);
      box(c,x-t,y-h+Math.floor(h*.22*k)+j,t*2+1,1);
    }
  }
  function meadow(){
    box('g',0,26,40,14);oval('f',34,34,16,6);oval('g',3,35,20,5);
    for(let x=0;x<40;x+=4)line('f',x,38,x+1,36);
  }
  function pond(){
    box('b',0,30,40,10);box('a',0,31,15,1);box('a',32,33,8,1);
    box('a',12,36,6,1);box('w',25,37,4,1);box('a',20,38,5,1);
    for(const x of [0,2,37,39]){
      line('f',x,39,x,34);line('g',x,38,x-2,35);
    }
  }
  function smile(x,y,d){
    for(const k of [x-d,x+d]){
      oval('i',k,y,1.5,2);put('w',k,y-1);
      box('o',k-1,y+3,3,1);
    }
    line('i',x-2,y+1,x-1,y+2);line('i',x+1,y+2,x+2,y+1);put('i',x,y+2);
  }
  function daisy(x,y,c='w'){
    for(const i of [-1,1]){oval(c,x+i*2,y,1.3);oval(c,x,y+i*2,1.3);}
    oval('y',x,y,1.4);
  }
  function cap(x,y,r,c='r'){
    oval('i',x,y,r,r*.36);oval(c,x,y-1,r,r*.39);
    oval(c,x,y-2,r*.78,r*.62);
    for(const i of [-1,1])oval('w',x+i*Math.round(r*.56),y-2,r*.15);
    oval('w',x-1,y-Math.round(r*.49),r*.18);
  }
  function shroom(x,y,r,c='r'){
    oval('i',x,y+4,Math.ceil(r*.51)+1,Math.ceil(r*.67)+1);
    oval('w',x,y+4,Math.ceil(r*.51),Math.ceil(r*.67));
    cap(x,y-2,r,c);
    if(r>=7)smile(x,y+4,3);
  }
  function frog(x,y){
    oval('i',x,y+7,11,7);oval('g',x,y+7,10,6);oval('w',x,y+8,6,5);
    for(const f of [-1,1]){
      oval('i',x+f*9,y+10,4,3);oval('g',x+f*9,y+10,3,2);
      oval('i',x+f*6,y-4,5,5);oval('g',x+f*6,y-4,4,4);
    }
    oval('i',x,y+1,12,7);oval('g',x,y+1,11,6);
    for(const f of [-1,1]){
      oval('g',x+f*6,y-3,4,4);oval('i',x+f*6,y-4,2,2.6);put('w',x+f*6-1,y-5);
      box('o',x+f*8-1,y+1,3,2);
      box('i',x+f*4-2,y+10,5,4);box('g',x+f*4-1,y+10,3,3);
    }
    line('i',x-4,y,x-2,y+2);line('i',x+2,y+2,x+4,y);box('i',x-2,y+2,5,1);
  }
  function night(){
    box('b',0,0,40,40);oval('y',28,9,7);oval('b',31,7,6);
    for(const [x,y] of [[5,5],[16,11],[34,18],[3,19]])star(x,y,'w');
    box('v',0,21,40,14);
  }
  switch(id){
    case 0:
      sun(32,7);cloud(7,6);cloud(28,12);
      peaks(3,13);peaks(34,16);pine(3,29,13);pine(37,28,9);
      meadow();pond();oval('f',19,32,16,3);oval('g',19,31,15,2);
      frog(19,18);daisy(19,11);shroom(33,23,5);
      daisy(3,28);break;
    case 1:
      sun(10,8);cloud(29,6);peaks(21,9);peaks(36,14);
      pine(3,29,16);pine(37,28,18);meadow();
      shroom(17,20,12);shroom(31,26,6,'o');daisy(4,31);daisy(22,35);break;
    case 2:
      box('o',0,0,40,23);sun(31,7);cloud(6,6);peaks(31,12);pine(3,26,14);
      box('f',0,26,40,14);box('y',0,36,40,4);
      oval('i',19,32,16,3);oval('a',19,31,16,2);
      oval('w',30,22,6);oval('f',30,22,3);oval('i',17,22,12,10);
      oval('w',17,22,11,9);box('w',6,16,23,7);
      oval('w',17,16,11,3);oval('i',17,16,10,2);oval('o',16,16,4,1.2);
      smile(17,23,6);
      for(const x of [13,18,23])for(let j=0;j<8;j++)box('w',x+Math.round(Math.sin(j*.9)),4+j,2,1);
      daisy(34,33);break;
    case 3:
      sun(23,10,8);cloud(5,8);cloud(34,5);peaks(29,14);peaks(12,10);
      meadow();for(let j=0;j<14;j++)box('y',20+Math.round(5*Math.sin(j*.44))-Math.floor(j*.4),26+j,3+j,1);
      pine(4,32,15);pine(35,30,20);pine(28,28,10);daisy(5,36);daisy(34,34,'r');break;
    case 4:
      night();meadow();
      for(const k of [9,29]){
        oval('w',k,17,6,7);oval('a',k,17,5,6);oval('w',k,26,5,4);oval('a',k,26,4,3);
      }
      oval('o',19,14,9,10);oval('w',19,16,7,6);smile(19,15,4);daisy(14,8,'r');
      for(let j=0;j<9;j++)box('r',16-Math.floor(j/2),22+j,7+2*Math.floor(j/2),1);
      box('i',15,31,2,4);box('i',22,31,2,4);star(35,11);line('y',27,24,35,12);daisy(6,34);break;
    case 5:
      night();pine(3,31,16);pine(36,30,12);pond();oval('f',17,32,15,3);
      frog(17,19);star(16,7);daisy(33,31,'r');break;
    case 6:
      sun(8,8);cloud(31,7);peaks(15,11);peaks(27,8);meadow();pine(4,31,18);pine(36,29,15);
      box('o',11,22,19,10);box('i',24,13,4,6);
      for(let i=0;i<10;i++)box('r',19-i,13+i,3+2*i,1);
      box('i',9,23,23,1);box('i',18,25,5,7);
      for(const x of [12,25])box('y',x,25,4,4);
      oval('w',24,10,2);oval('w',21,6,3);daisy(7,35);daisy(31,36);break;
    case 7:
      cloud(7,6);sun(32,6);meadow();pine(37,28,12);
      for(const [x,y,c] of [[6,22,'r'],[18,16,'w'],[30,25,'o']]){
        box('f',x,y,2,40-y);oval('f',x+3,y+9,3,1.6);
        for(let i=0;i<8;i++)oval(c,x+Math.round(5*Math.cos(i*Math.PI/4)),y+Math.round(5*Math.sin(i*Math.PI/4)),3);
        oval('y',x,y,4);box('i',x-2,y-1,1,2);box('i',x+2,y-1,1,2);box('i',x-1,y+1,3,1);
      }break;
    case 8:
      box('o',0,0,40,40);box('r',0,18,40,10);oval('y',20,16,12);
      cloud(5,9);cloud(33,6);peaks(3,15,'v');peaks(37,14,'v');
      box('b',0,24,40,16);pond();pine(4,34,19);pine(37,39,18);
      for(let y=24;y<40;y+=3)box(y%2?'o':'y',14+(y%4),y,10,1);break;
    case 9:
      cloud(16,6);sun(33,7);peaks(4,10);meadow();
      shroom(11,20,9);shroom(28,23,8,'v');
      daisy(4,34);daisy(20,32);daisy(32,35,'o');break;
    case 10:
      night();meadow();pine(5,25,16);pine(34,25,12);
      for(let i=0;i<16;i++)box('o',14-Math.floor(i*.72),11+i,2+Math.floor(i*.72)*2,1);
      for(let i=0;i<10;i++)box('i',14-Math.floor(i*.54),17+i,2+Math.floor(i*.54)*2,1);
      oval('i',25,34,10,2);oval('r',25,28,6,5);oval('o',25,24,3,7);oval('y',26,29,3,4);star(29,17);break;
    case 11:
      night();pond();
      for(const x of [6,19,32]){
        oval('f',x,32,7,2);oval('g',x,31,6,1);
        const y=x===19?22:26;
        oval('r',x,y,6,4);oval('v',x,y-2,3,6);oval('w',x,y+1,4,3);oval('y',x,y,2);
      }break;
  }
  return grid;
}

// Round corners on the original charts without blurring the dye boundaries.
// Each of the four new stitches can be unwound independently.
function pattern(level){
  const src=chart40(level), out=[];
  for(let y=0;y<SIDE;y++)for(let x=0;x<SIDE;x++){
    const i=(y>>1)*40+(x>>1), center=src[i];
    const a=x%2 ? (x===79?center:src[i+1]) : (x===0?center:src[i-1]);
    const b=src[i+(y%2?40:-40)]||center;
    const oppositeX=src[i+(x%2?-1:1)]||center;
    const oppositeY=src[i+(y%2?-40:40)]||center;
    out.push(a===b && a!==oppositeX && a!==oppositeY ? a : center);
  }
  return out;
}

// Irregular patches above the frame. A seeded deal stays identical on restart.
function patchwork(random,colors){
  const grid=[], seeds=[];
  for(let y=0;y<96;y+=16){
    const dyes=shuffle(colors.slice(),random);
    for(let x=0;x<SIDE;x+=16){
      seeds.push({x:x+2+random()*12,y:y+2+random()*12,c:dyes[x/16]});
    }
  }
  for(let y=0;y<96;y++)for(let x=0;x<SIDE;x++){
    let distance=Infinity,color;
    const u=x+2*Math.sin(y*.29),v=y+2*Math.sin(x*.22);
    for(const seed of seeds){
      const d=(seed.x-u)**2+(seed.y-v)**2;
      if(d<distance){distance=d;color=seed.c;}
    }
    grid.push(color);
  }
  return grid;
}
