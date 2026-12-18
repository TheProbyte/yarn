// The original 40-square charts are refined to 80-square knitting patterns.
const SIDE=80;
const yarn={
  i:'#372924', f:'#137158', g:'#94c83f', a:'#58d4c3', b:'#307eca',
  y:'#ffca34', o:'#f39033', r:'#e94430', w:'#fff0c7', v:'#9557bd'
};
const names=['Lily Pad Café','Porcini Peak','Slow Morning','Happy Trails',
  'Fern the Fairy','Moonlit Swim','Little Red Cabin','Field Notes',
  'Golden Hour','Fungi Friends','Campfire Club','Midnight Bloom'];

const visitors='Bunny Tabby Butterfly Cocoa Bear UFO Bee Apple Owl Cactus Penguin Balloon Pumpkin Snail Blossom Duck Pixie Sailboat Puppy Fireflies'.split(' ');
for(const place of ['Alpine','Moonlit','Autumn','Seaside','Snowy']){
  for(const visitor of visitors)names.push(place+' '+visitor);
}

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
  // Each collection pairs a different landscape with the twenty visitors.
  if(id>=12){
    const scene=Math.floor((id-12)/20),who=(id-12)%20;
    const x=16+(who*3+scene*5)%9,y=22+(who+scene)%3;
    const dye='rovyb'[(scene+who)%5],side=x<20?34:5;
    switch(scene){
      case 0:
        sun(32,7);cloud(8,8);peaks(15,10);meadow();
        pine(side,30,18);daisy(8,34);daisy(30,36,'r');break;
      case 1:
        grid.fill('b');oval('w',8,7,5);oval('b',10,5,4);
        for(const i of [2,14,21,29,37])star(i,3+(i*7+who)%11);
        for(let i=0;i<45;i+=7)pine(i,32,12+i%10,'i');
        pond();oval('g',x,32,14,3);daisy(side,35,'v');break;
      case 2:
        grid.fill('y');sun(7,6);cloud(29,7);
        for(const i of [2,37]){
          box('i',i-1,5,3,28);
          for(const j of [4,11,17])oval(j===11?'o':'r',i,j,7,5);
        }
        box('o',0,30,40,10);oval('y',x,32,14,3);
        shroom(side,29,5);line('i',3,37,9,36);break;
      case 3:
        grid.fill('v');oval('o',20,14,12);oval('y',20,15,9);
        cloud(4,10);cloud(36,7);box('b',0,20,40,20);
        for(let i=0;i<16;i++)box(i%2?'w':'a',(i*13+who)%39,21+i,5,1);
        oval('w',x,34,21,5);star(side,36,'r');break;
      case 4:
        grid.fill('b');cloud(13,5);peaks(33,5,'a');peaks(7,11,'v');
        pine(side,32,23);oval('w',20,38,36,11);
        for(let i=1;i<40;i+=5)oval('w',i,(i*11+who)%24,1);
        box('a',x-10,33,21,1);break;
    }
    function disk(c,u,v,w,h=w){oval('i',u,v,w+1,h+1);oval(c,u,v,w,h);}
    function face(c){disk(c,x,y,10,8);smile(x,y,4);}
    function ears(c,tall){
      for(const d of [-1,1]){
        disk(c,x+d*6,y-7,3,tall);
        oval('o',x+d*6,y-8,1,tall-2);
      }
    }
    function stripes(c){for(let i=-1;i<=1;i++)box(c,x+i*3,y-7,1,4);}
    function wings(c){
      for(const d of [-1,1]){
        disk(c,x+d*7,y-5,6,7);disk(dye,x+d*6,y+5,5);
        oval('w',x+d*9,y-6,2);oval('y',x+d*6,y+5,2);
      }
    }
    switch(who){
      case 0: ears('w',8);face('w');daisy(x+7,y-8,dye);break;
      case 1: ears('o',4);face('o');stripes('i');
        for(const d of [-1,1])for(const j of [1,3])line('i',x+7*d,y+j,x+13*d,y+j*2-3);break;
      case 2: wings('v');disk('i',x,y,1,8);
        for(const d of [-1,1])line('i',x,y-6,x+d*3,y-13);break;
      case 3: disk('w',x,y+8,12,2);disk(dye,x+9,y,5);disk('w',x+9,y,3);
        box('i',x-10,y-6,20,14);box('w',x-9,y-5,18,12);
        disk('o',x,y-6,9,2);smile(x,y+1,4);
        for(let j=0;j<7;j++)box('w',x+Math.round(Math.sin(j)),y-15+j,2,1);break;
      case 4: ears('o',3);face('o');oval('w',x,y+4,4,3);oval('i',x,y+2,2,1);break;
      case 5: disk('w',x,y+7,4,3);disk('w',x,y+1,9,6);
        disk(dye,x,y-4,12,6);box('y',x-11,y-3,23,2);smile(x,y+2,4);break;
      case 6: for(const d of [-1,1])disk('w',x+d*4,y-7,4,6);
        face('y');stripes('i');box('i',x-6,y+5,13,1);break;
      case 7: disk('r',x-4,y,7,9);disk('r',x+4,y,7,9);oval('r',x,y,7);
        line('i',x,y-6,x+2,y-13);disk('g',x+6,y-11,4,2);smile(x,y,4);break;
      case 8: disk('o',x,y,9,10);
        for(const d of [-1,1]){disk('w',x+4*d,y-2,4);oval('i',x+4*d,y-2,2);}
        oval('y',x,y+2,2);box('w',x-3,y+6,7,1);break;
      case 9: disk('g',x,y,5,11);
        for(const d of [-1,1]){disk('g',x+d*8,y-2,2,5);box('g',x+d*6-2,y,5,2);}
        box('i',x-7,y+3,15,8);box('o',x-6,y+4,13,6);daisy(x,y-11,dye);smile(x,y-3,2);break;
      case 10: disk('w',x,y,11,10);disk('w',x,y-9,2);
        for(const d of [-1,1])disk('i',x+5*d,y-2,3,4);
        oval('o',x,y+2,2,1);box(dye,x-9,y+6,19,2);break;
      case 11: disk(dye,x,y-5,10,10);oval('w',x,y-5,4,10);
        for(const d of [-1,1])line('i',x+d*6,y+3,x+d*3,y+8);
        box('i',x-4,y+7,9,5);box('o',x-3,y+8,7,3);break;
      case 12: disk('o',x,y,12,8);disk('y',x,y,8,9);disk('o',x,y,4,9);
        box('f',x-1,y-13,3,5);oval('g',x+4,y-11,4,2);smile(x,y,5);break;
      case 13: disk('y',x,y+6,12,4);disk('y',x+9,y,4,7);
        disk(dye,x-3,y-1,8);disk('w',x-3,y-1,5);disk(dye,x-3,y-1,2);
        for(const d of [7,11]){box('i',x+d,y-10,1,8);disk('w',x+d,y-10,1);}break;
      case 14: for(let i=0;i<8;i++)disk(dye,x+Math.round(9*Math.cos(i*Math.PI/4)),y+Math.round(9*Math.sin(i*Math.PI/4)),4);
        disk('y',x,y,7);smile(x,y,3);break;
      case 15: disk('w',x,y+5,11,5);disk('w',x-3,y-4,7);
        disk('o',x-10,y-3,4,2);oval('i',x-4,y-5,1,2);disk(dye,x+4,y+4,5,3);break;
      case 16: wings('a');disk('w',x,y+6,5);disk('w',x,y-3,7);
        cap(x,y-8,7,dye);smile(x,y-3,3);break;
      case 17: for(let i=0;i<7;i++)box('i',x-12+i,y+3+i,25-2*i,1);
        box('o',x-8,y+4,17,3);box('i',x,y-13,1,17);
        for(let i=0;i<12;i++){box('w',x-i,y-10+i,i,1);box(dye,x+1,y-10+i,i,1);}break;
      case 18: ears('w',4);face('w');oval('i',x-4,y,3,4);put('w',x-4,y-1);
        disk('r',x,y+5,2,3);oval('i',x,y+2,2,1);break;
      case 19: disk('a',x,y+1,8,9);box('i',x-6,y-10,13,4);
        box('o',x-5,y-9,11,2);star(x,y,'y');star(x+3,y+5,'w');
        box('w',x-6,y-3,1,5);star(x-10,y-10);break;
    }
    return grid;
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
