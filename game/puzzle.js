const CAPACITY=10, TOTAL=20;
function randomSource(seed){
  return ()=> ((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function shuffle(items,random=Math.random){
  for(let i=items.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
}

function puzzle(level) {
  const cells=pattern(level), colors={}, random=randomSource(548+level*1291);
  for(const cell of cells) {
    if('iwh'.includes(cell.c))continue;
    (colors[cell.c]??=[]).push(cell);
  }
  const keys=Object.keys(colors);
  // Remixes after the first album change the dyes as well as the puzzle.
  const dyes=level<names.length ? keys : shuffle(Array.from('poyavbgr'),random);
  const count=keys.map(()=>1);
  while(count.reduce((a,b)=>a+b)<TOTAL){
    const weights=keys.map((c,i)=>Math.sqrt(colors[c].length)/count[i]);
    count[weights.indexOf(Math.max(...weights))]++;
  }
  const runs=[];
  keys.forEach((c,i)=>{
    const group=colors[c];
    group.sort((a,b)=>b.y-a.y || (a.y%2 ? b.x-a.x : a.x-b.x));
    group.forEach(cell=>cell.c=dyes[i]);
    for(let t=0;t<count[i];t++)runs.push(dyes[i]);
  });
  shuffle(runs,random);
  if(level===0) {
    for(const [n,c] of Array.from('apoyv').entries()){
      const j=runs.indexOf(c,n);
      [runs[n],runs[j]]=[runs[j],runs[n]];
    }
  }
  for(let i=1;i<runs.length;i++) {
    if(runs[i]===runs[i-1]){
      const j=runs.findIndex((c,k)=>k>i&&c!==runs[i]);
      if(j>=0)[runs[i],runs[j]]=[runs[j],runs[i]];
    }
  }
  keys.forEach((c,i)=>{
    const indices=runs.flatMap((a,j)=>a===dyes[i]?[j]:[]);
    colors[c].forEach((cell,k)=>cell.run=indices[Math.floor(k*count[i]/colors[c].length)]);
  });
  // Deal in short shuffled groups. Clearing one group at a time needs
  // at most groupSize - 1 parked spools, so a winning route always exists.
  const deck=[];
  const size=Math.min(10,5+level);
  for(let n=0;n<runs.length;n+=size) deck.push(...shuffle(runs.slice(n,n+size),random));
  const lanes=Array.from({length:5},()=>[]);
  if(level===0) deck.splice(0,5,...'pyaov');
  for(let i=0;i<TOTAL;i+=5){
    const cols=(i===0 && !level)?[0,1,2,3,4]:shuffle([0,1,2,3,4],random);
    cols.forEach((col,j)=>lanes[col].push(deck[i+j]));
  }
  return {cells,runs,initial:{lanes,rack:Array(CAPACITY).fill(null),step:0}};
}
function copyState(state) {return JSON.parse(JSON.stringify(state));}
function wantedSlot(state,runs) {return state.rack.indexOf(runs[state.step]);}
function stuck(state,runs) {return !state.rack.includes(null)&&wantedSlot(state,runs)<0;}
function take(state,col){
  const slot=state.rack.indexOf(null);
  if(slot<0 || !state.lanes[col]?.length)return -1;
  state.rack[slot]=state.lanes[col].shift();
  return slot;
}
function sew(state,runs) {
  const slot=wantedSlot(state,runs);
  if(slot<0)return false;
  state.rack[slot]=null;
  state.step++;
  return true;
}
function hintLane(state,runs) {
  let best=Infinity, col=-1;
  state.lanes.forEach((lane,i)=>{
    const n=lane.indexOf(runs[state.step]);
    if(n>=0 && n<best) {best=n;col=i;}
  });
  return col;
}
// A rescue returns parked spools to the board. Both tools guarantee a
// playable next color without discarding any yarn or completed stitches.
function mix(state,runs,rescue=false) {
  const deck=state.lanes.flat();
  if(rescue){
    deck.push(...state.rack.filter(Boolean));
    state.rack.fill(null);
  }
  const next=deck.splice(deck.indexOf(runs[state.step]),1)[0];
  shuffle(deck);
  deck.unshift(next);
  state.lanes=[[],[],[],[],[]];
  const order=shuffle([0,1,2,3,4]);
  deck.forEach((c,i)=>state.lanes[order[i%5]].push(c));
}
