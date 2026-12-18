// A pattern is a 39-by-39 chart. Ink, vanilla and shine are the backing stitches.
// The other symbols are individual yarns, split into runs by the puzzle generator.
const yarn = {
  p:'#fa4985', o:'#ff8932', y:'#ffc530', a:'#14cbb3', v:'#a271f7',
  b:'#409aff', g:'#88d13c', r:'#ff5153', i:'#633643', w:'#fff6de', h:'#ffffff'
};
const names = ['Kit-tea','Berry Ribbit','Bubble Taxi','Hop Sundae','Peachy Dreams',
  'Sunny Side Up','Honey Bun','Spore Sweet Home','Captain Waddles','Pupcake','Drama Llama','Bat Nap'];

function pattern(level) {
  const grid = Array.from({length:39},()=>Array(39).fill(''));
  function paint(color,x,y) {
    if (grid[y] && x>=0 && x<39) grid[y][x]=color;
  }
  function oval(c,x,y,rx,ry=rx) {
    for(let j=0;j<39;j++) for(let k=0;k<39;k++)
      if(((k-x)/rx)**2+((j-y)/ry)**2 <= 1.02) paint(c,k,j);
  }
  function box(c,x,y,w,h) {
    for(let j=y;j<y+h;j++) for(let k=x;k<x+w;k++) paint(c,k,j);
  }
  function line(c,x,y,u,v,r=0.48) {
    let n=Math.max(Math.abs(x-u),Math.abs(y-v),1);
    for(let t=0;t<=n;t++) oval(c,Math.round(x+(u-x)*t/n),Math.round(y+(v-y)*t/n),r);
  }
  function poly(c,...p) {
    for(let y=0;y<39;y++) for(let x=0;x<39;x++){
      let inside=false;
      for(let j=0,k=p.length-2;j<p.length;k=j,j+=2) {
        const a=p[j], b=p[j+1], u=p[k], v=p[k+1];
        if ((b>y)!=(v>y) && x<(u-a)*(y-b)/(v-b)+a) inside=!inside;
      }
      if(inside) paint(c,x,y);
    }
  }
  function heart(c,x,y,s=1){
    oval(c,x-1.6*s,y-s,1.9*s); oval(c,x+1.6*s,y-s,1.9*s);
    poly(c,x-3.5*s,y-s,x+3.6*s,y-s,x,y+4.1*s);
    paint('h',Math.round(x-2*s),Math.round(y-s));
  }
  function star(c,x,y,r=2) {
    line(c,x-r,y,x+r,y);line(c,x,y-r,x,y+r);oval(c,x,y,r*0.72);
  }
  function face(x,y,d=5,sleep=false) {
    for(const f of [-1,1]){
      const k=x+f*d;
      oval('p',k+f,y+2,2,1);
      if(sleep){box('i',k-1,y+1,3,1);paint('i',k-2,y);paint('i',k+2,y);}
      else {oval('i',k,y,1.65,1.98);paint('h',k,y-1);}
    }
    box('i',x-1,y+1,3,2);paint('p',x,y+2);
  }
  function bow(x,y,c='p') {
    oval(c,x-2,y,2,2.5);oval(c,x+2,y,2,2.5);oval('y',x,y,1.3);
  }
  function cup(c,trim) {
    oval(trim,19,31,10,2);oval(c,29,24,5,5);oval('',29,24,3,2.5);
    oval(c,18,21,12,10);box(c,6,20,25,4);
    box(trim,6,21,25,2);box('w',8,23,2,2);heart('w',18,26,.82);
  }
  const id = level % names.length;
  switch(id) {
    case 0:
      cup('a','v');
      for(const x of [8,28]){
        poly('o',x,6,18,13,x,16);poly('p',x,9,16,14,x,15);
      }
      oval('o',18,16,11,7.4);
      oval('w',18,19,7,4);oval('w',18,16,2.1,4);
      box('y',17,9,3,3);box('y',13,10,2,2);box('y',21,10,2,2);
      face(18,16);
      for(const k of [11,25]) {oval('i',k,21,3.1,2.6);oval('w',k,21,2.3,2);}
      heart('p',25,5,.88);star('y',5,17);star('y',32,12);break;
    case 1:
      oval('a',19,30,12,3);oval('g',19,24,10,8);oval('w',19,24,7,6);
      for(const x of [12,26])oval('g',x,12,5.1);
      oval('g',19,17,14,8);face(19,14,7);heart('r',19,25,2.2);
      for(const x of [16,22]) {oval('y',x,25,1);oval('g',x+(x<19?-4:4),24,2);}
      star('g',19,21,3);bow(18,8);star('y',5,11);star('y',31,8);break;
    case 2:
      for(const [x,y,r] of [[10,9,3],[24,5,2],[30,10,3],[7,27,2]]){
        oval('a',x,y,r);paint('h',x-1,y-1);
      }
      oval('b',17,21,13,10);oval('w',17,25,11,6);
      poly('b',23,21,36,21,32,27,19,31);oval('b',31,19,3,4);oval('b',35,17,2,3);
      oval('v',22,26,4,2);face(15,21,6);star('y',17,11,3);break;
    case 3:
      poly('o',8,21,30,21,20,36,17,36);line('y',11,24,22,31,1);line('y',26,24,17,31,1);
      for(const x of [13,25]) {oval('w',x,10,3,7);oval('p',x,10,1.4,5);}
      oval('w',19,18,12,8);face(19,18);
      for(const x of [9,14,19,24,29])oval(x%2?'v':'a',x,24,3);
      oval('r',19,9,3);line('g',20,6,22,4,1);star('y',5,15);star('y',33,16);break;
    case 4:
      oval('v',19,29,12,4);oval('o',20,24,13,7);oval('w',28,22,4,6);
      poly('o',6,20,7,7,16,13,24,7,26,19);oval('o',16,18,11,8);
      oval('w',11,21,6,4);oval('w',21,21,6,4);face(16,18,5,true);
      oval('g',25,11,4,2);oval('p',28,15,4);star('y',17,6);star('y',33,10);break;
    case 5:
      for(const [c,r] of [['p',14],['o',12],['y',10],['g',8],['a',6],['v',4],['',2]])
        oval(c,19,21,r);
      box('',2,22,35,14);
      for(const x of [10,27]) {oval('w',x,24,7,4);oval('w',x-1,21,4);face(x,23,3);}
      heart('r',19,30,.92);star('y',8,9);star('y',29,7);break;
    case 6:
      oval('a',10,23,6,7);oval('a',29,23,6,7);oval('y',19,25,9,8);
      box('i',11,26,17,2);box('i',13,30,13,2);
      for(const x of [12,26]){oval('o',x,10,4);oval('p',x,10,2);}
      oval('o',19,17,11,9);oval('w',19,20,6,4);face(19,17);
      bow(20,25,'v');star('y',5,14);star('y',33,13);break;
    case 7:
      oval('g',19,30,12,3);box('w',10,16,19,14);oval('a',19,26,4,5);box('a',15,26,9,5);
      oval('y',21,26,1);oval('r',19,16,15,7);oval('r',19,13,11,8);
      for(const [x,y] of [[10,15],[19,9],[28,15]])oval('w',x,y,3);
      face(19,16);star('y',6,10);star('y',30,8);bow(11,24,'v');break;
    case 8:
      for(const x of [13,25])oval('o',x,31,4,2);
      oval('b',19,20,12,11);oval('w',19,22,10,9);face(19,20);
      oval('y',19,22,3,1.4);box('r',7,12,25,3);oval('v',19,10,10,5);
      star('y',19,9);line('i',29,15,20,22);oval('i',24,20,3);bow(19,27,'a');break;
    case 9:
      poly('a',6,20,32,20,27,32,11,32);
      for(const x of [13,19,25])box('b',x,23,2,8);
      oval('o',19,16,11,8);oval('w',19,19,6,4);
      for(const x of [8,30])oval('i',x,15,3,6);
      face(19,16);
      for(const x of [9,14,19,24,29]) oval('p',x,23,3);
      oval('p',19,9,6,3);oval('r',19,5,3);star('y',6,9);star('y',32,9);break;
    case 10:
      for(const x of [12,26]){oval('w',x,10,3,7);oval('p',x,10,1,5);}
      oval('w',19,24,9,9);oval('w',19,17,12,8);
      for(const x of [12,17,22,26])oval('w',x,12,4);
      oval('o',19,19,5,4);face(19,17,6);
      for(const x of [12,17,22,26])oval(x%2?'v':'a',x,26,3);
      heart('r',19,29);bow(24,10);star('y',5,15);star('y',32,20);break;
    case 11:
      oval('y',18,19,14);oval('',21,15,12);
      poly('v',8,14,19,19,34,12,33,23,28,21,24,27,19,24,13,26);
      poly('b',12,11,19,16,26,11,25,19,12,19);
      oval('b',19,20,8,6);face(19,19,4,true);bow(19,25,'r');
      star('a',20,8,3);star('p',29,10);star('a',30,27);break;
  }
  // Give each embroidered silhouette a single row of cocoa outline.
  const cells=[];
  for(let y=0;y<39;y++) for(let x=0;x<39;x++) {
    let c=grid[y][x];
    if(!c && [grid[y-1]?.[x],grid[y+1]?.[x],grid[y][x-1],grid[y][x+1]].some(Boolean))c='i';
    if(c) cells.push({x,y,c});
  }
  return cells;
}
