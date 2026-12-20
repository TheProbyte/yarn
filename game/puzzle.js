const CAPACITY=7, TOTAL=50, UNITS=2, VISIBLE=SIDE*SIDE;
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
function bottom(grid){return new Set(grid.slice(-SIDE).filter(Boolean));}
function triple(rack){
  const slots={};
  for(let i=0;i<rack.length;i++){
    const s=rack[i];
    if(!s)continue;
    const group=slots[s.c]||(slots[s.c]=[]);
    group.push(i);
    if(group.length===3)return group;
  }
  return null;
}
function merge(rack,slots){
  const [a,b,c]=slots;
  for(const i of [b,c]){
    rack[a].size+=rack[i].size;
    rack[a].left+=rack[i].left;
    rack[i]=null;
  }
}
function stuck(state){
  const edge=bottom(state.grid);
  return edge.size>0 && state.rack.every(s=>s&&!edge.has(s.c)) && !triple(state.rack);
}
// A single reserve refills whichever column the player taps.
function take(state,col){
  const slot=state.rack.indexOf(null);
  const supply=state.lanes[col];
  if(slot<0||!supply?.length)return -1;
  state.rack[slot]=supply.shift();
  if(state.reserve.length)supply.push(state.reserve.shift());
  return slot;
}

// Magnet is tied to a specific tray slot, even when two spools share a dye.
// Sweep the visible picture first, then reach up the roll if necessary.
function magnetPlan({grid,rack},slot){
  const sp=rack[slot];
  if(!sp)return null;
  const cells=[];
  for(let base=grid.length-SIDE;base>=0&&cells.length<sp.left;base-=SIDE){
    const reverse=(base/SIDE)%2===0;
    for(let i=0;i<SIDE&&cells.length<sp.left;i++){
      const k=base+(reverse?SIDE-1-i:i);
      if(grid[k]===sp.c)cells.push(k);
    }
  }
  return {slot,c:sp.c,cells,magnet:true};
}
function spread(spools){
  const lanes=[[],[],[],[],[]];
  spools.forEach((s,i)=>lanes[i%5].push(s));
  return lanes;
}
function mix(state,rescue=false,random=Math.random){
  const deck=state.lanes.flat(), first=state.lanes[0][0];
  if(rescue){
    deck.push(...state.reserve,...state.rack.filter(Boolean));
    state.rack.fill(null);
  }
  shuffle(deck,random);
  if(rescue){
    const edge=bottom(state.grid),i=deck.findIndex(s=>edge.has(s.c));
    if(i>=0)[deck[0],deck[i]]=[deck[i],deck[0]];
    state.reserve=deck.splice(20);
  }else if(deck.length>1&&deck[0]===first){
    deck.push(deck.shift());
  }
  state.lanes=spread(deck);
}

// If only part of a wave fits on the spool, distribute that last pull
// across the runs. Give each separate run a turn before filling wider ones.
function fitWave(front,room){
  if(front.length<=room)return front;
  const runs=[];
  for(const k of front){
    const last=runs[runs.length-1];
    if(last&&last.start+last.length===k&&k%SIDE!==0)last.length++;
    else runs.push({start:k,length:1,count:0});
  }
  if(room<runs.length){
    return Array.from({length:room},(_,i)=>{
      const r=runs[Math.floor((i+.5)*runs.length/room)];
      return r.start+Math.floor(r.length/2);
    });
  }
  for(const r of runs)r.count=1;
  for(let n=runs.length;n<room;n++){
    const widest=runs.reduce((a,b)=>a.length/a.count>=b.length/b.count?a:b);
    widest.count++;
  }
  return runs.flatMap(r=>Array.from({length:r.count},(_,i)=>
    r.start+Math.floor((i+.5)*r.length/r.count)));
}

// The same bottom-up rule applies to a fresh spool and the unfinished
// part of a live pull. Never reach sideways around another color.
function columnWaves(grid,c,front,capacity){
  const cells=[],ends=[],top=grid.length-VISIBLE;
  while(front.length&&cells.length<capacity){
    const wave=fitWave(front,capacity-cells.length);
    cells.push(...wave);
    ends.push(cells.length);
    front=wave.map(k=>k-SIDE).filter(k=>k>=top&&grid[k]===c);
  }
  return {cells,ends};
}

// Each pass expands one stitch from ALL exposed edges. The wave boundaries
// stay with the plan so the renderer can pull the whole front in unison.
function ripPlan({grid,rack}){
  const plans=[],used=new Set();
  rack.forEach((spool,slot)=>{
    if(!spool||used.has(spool.c))return;
    const c=spool.c,roots=[];
    used.add(c);
    for(let k=grid.length-SIDE;k<grid.length;k++){
      if(grid[k]===c)roots.push(k);
    }
    if(!roots.length)return;
    const {cells,ends}=columnWaves(grid,c,roots,spool.left);
    plans.push({slot,c,cells,ends,roots});
  });
  return plans;
}
// A plan lists stitch identities in the original roll. As each stitch comes
// out, every original stitch above it in the same column moves down one row.
// Keeping that translation lets multiple strands share a moving column.
function windThrough(state,shifts,plan,end,onStitch){
  const {grid,rack}=state;
  while(plan.wound<end){
    const k=plan.cells[plan.wound++];
    let dest=k+shifts[k]*SIDE;
    while(dest>=SIDE&&grid[dest-SIDE]){
      grid[dest]=grid[dest-SIDE];
      dest-=SIDE;
    }
    grid[dest]=null;
    for(let above=k-SIDE;above>=0;above-=SIDE)shifts[above]++;
    if(--rack[plan.slot].left===0)rack[plan.slot]=null;
    state.remaining--;
    if(onStitch)onStitch(k);
  }
}

// Used for fast, non-animated simulation of complete pulls during dealing.
function applyRip({grid,rack},plans){
  for(const p of plans){
    for(const k of p.cells)grid[k]=null;
    rack[p.slot].left-=p.cells.length;
    if(!rack[p.slot].left)rack[p.slot]=null;
  }
  for(let x=0;x<SIDE;x++){
    let dest=grid.length-SIDE+x;
    for(let k=dest;k>=0;k-=SIDE){
      if(!grid[k])continue;
      if(dest!==k){grid[dest]=grid[k];grid[k]=null;}
      dest-=SIDE;
    }
  }
}
function settle(state){
  for(let group=triple(state.rack);group;group=triple(state.rack))merge(state.rack,group);
  // Advance one horizontal layer at a time, like the live game. Track
  // column feet instead of copying the entire picture for each layer.
  const {grid,rack}=state,feet=Array.from({length:SIDE},(_,x)=>grid.length-SIDE+x);
  const moved=new Uint16Array(SIDE);
  for(;;){
    const edges=new Map();
    for(let x=0;x<SIDE;x++){
      const c=grid[feet[x]];
      if(!c)continue;
      if(!edges.has(c))edges.set(c,[]);
      edges.get(c).push(x);
    }
    let any=false;
    rack.forEach((sp,i)=>{
      if(!sp||!edges.has(sp.c))return;
      const wave=fitWave(edges.get(sp.c),sp.left);
      edges.delete(sp.c);
      for(const x of wave){feet[x]-=SIDE;moved[x]++;}
      sp.left-=wave.length;
      if(!sp.left)rack[i]=null;
      any=true;
    });
    if(!any)break;
  }
  for(let x=0;x<SIDE;x++){
    if(!moved[x])continue;
    for(let k=grid.length-SIDE+x;k>=0;k-=SIDE)grid[k]=grid[k-moved[x]*SIDE]||null;
  }
}

// Deal a route that can finish without an assist. Repeating the same five
// columns draws the planned order from both the visible rows and reserve.
function route(level){
  return level===0?[2,0,3,1,4]:shuffle([0,1,2,3,4],randomSource(level*293));
}
function puzzle(level){
  const image=pattern(level),random=randomSource(704+level*119);
  const colors=[...new Set(image)];
  const grid=patchwork(random,colors).concat(image);
  const totals=colors.map(c=>grid.filter(v=>v===c).length);
  const counts=totals.map(n=>Math.ceil(n/400));
  for(let n=counts.reduce((a,b)=>a+b);n<TOTAL;n++){
    const weights=totals.map((v,i)=>v/counts[i]);
    counts[weights.indexOf(Math.max(...weights))]++;
  }
  const deck=[];
  colors.forEach((c,i)=>{
    let left=totals[i];
    for(let n=counts[i];n>0;n--){
      const target=Math.round(left/n*(.68+random()*.64)/25)*25;
      const size=n===1?left:Math.max(50,left-400*(n-1),Math.min(400,left-50*(n-1),target));
      deck.push({c,size,left:size});
      left-=size;
    }
  });
  shuffle(deck,random);
  const trial={grid:grid.slice(),rack:Array(CAPACITY).fill(null)};
  const order=route(level),lanes=spread([]),reserve=[];
  for(let i=0;deck.length;i++){
    const edge=bottom(trial.grid);
    const occupied=trial.rack.filter(Boolean);
    const desired=level===0?'brgyf'[i]:null;
    let j=deck.findIndex(s=>s.c===desired);
    if(j<0){
      const preferMatch=i===0||occupied.length>=5||random()<.52;
      j=deck.findIndex(s=>edge.has(s.c)===preferMatch&&!occupied.some(t=>s.c===t.c));
    }
    if(j<0)j=deck.findIndex(s=>edge.has(s.c));
    if(j<0)throw Error('No available yarn');
    const sp=deck.splice(j,1)[0];
    if(i<20)lanes[order[i%5]].push(sp);
    else reserve.push(sp);
    const slot=trial.rack.indexOf(null);
    trial.rack[slot]={...sp};
    settle(trial);
    // The last free slot always draws an exposed color. If it would
    // stay parked, size it to this pull and deal its surplus later.
    if(trial.rack.every(Boolean)){
      let extra=trial.rack[slot].left;
      sp.left=sp.size-=extra;
      trial.rack[slot]=null;
      for(const future of deck){
        if(future.c!==sp.c)continue;
        const add=Math.min(extra,400-future.size);
        future.left=future.size+=add;
        extra-=add;
      }
      if(extra)deck.push({c:sp.c,size:extra,left:extra});
    }
  }
  return {grid,lanes,reserve,rack:Array(CAPACITY).fill(null)};
}
