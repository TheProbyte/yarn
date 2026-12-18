const CAPACITY=10, TOTAL=20, UNITS=5;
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
function copyState(state){return JSON.parse(JSON.stringify(state));}
function bottom(grid){return new Set(grid.slice(-SIDE).filter(Boolean));}
function stuck(state){
  const edge=bottom(state.grid);
  return edge.size>0 && state.rack.every(s=>s && !edge.has(s.c));
}
function take(state,col) {
  const slot=state.rack.indexOf(null);
  if(slot<0||!state.lanes[col]?.length)return -1;
  state.rack[slot]=state.lanes[col].shift();
  return slot;
}

// Walk from a bottom stitch across like-colored neighbors. Prefer a long
// side-to-side pull. Each disconnected patch gets a fresh seed at the edge.
function ripPlan({grid,rack}) {
  const plans=[], used=new Set(), seen=new Uint8Array(grid.length);
  rack.forEach((spool,slot)=>{
    if(!spool||used.has(spool.c))return;
    const c=spool.c, cells=[];
    used.add(c);
    for(let start=grid.length-SIDE;start<grid.length && cells.length<spool.left;start++){
      if(grid[start]!==c||seen[start])continue;
      const stack=[start];
      while(stack.length&&cells.length<spool.left){
        const k=stack.pop();
        if(seen[k]||grid[k]!==c)continue;
        seen[k]=1;
        cells.push(k);
        const x=k%SIDE;
        if(k>=SIDE)stack.push(k-SIDE);
        if(k+SIDE<grid.length)stack.push(k+SIDE);
        if(x>0)stack.push(k-1);
        if(x<SIDE-1)stack.push(k+1);
      }
    }
    if(cells.length)plans.push({c,slot,cells});
  });
  return plans;
}

// Settle each column independently, preserving vertical order. Return the
// source and destination of each stitch for the falling-cloth animation.
function applyRip(state,plans) {
  const {grid,rack}=state, drops=[];
  for(const p of plans){
    for(const k of p.cells)grid[k]=null;
    rack[p.slot].left-=p.cells.length;
    if(!rack[p.slot].left)rack[p.slot]=null;
  }
  for(let x=0;x<SIDE;x++){
    let dest=grid.length-SIDE+x;
    for(let k=dest;k>=0;k-=SIDE){
      if(!grid[k])continue;
      if(dest!==k){
        grid[dest]=grid[k];
        grid[k]=null;
        drops.push({from:k,to:dest});
      }
      dest-=SIDE;
    }
  }
  return drops;
}
function settle(state) {
  for(let plan=ripPlan(state);plan.length;plan=ripPlan(state))applyRip(state,plan);
}
function hintLane(state) {
  const edge=bottom(state.grid);
  let best=Infinity,col=-1;
  state.lanes.forEach((lane,i)=>{
    const n=lane.findIndex(s=>edge.has(s.c));
    if(n!==-1&&n<best){best=n;col=i;}
  });
  return col;
}
function deal(deck,random){
  const lanes=[[],[],[],[],[]], order=shuffle([0,1,2,3,4],random);
  deck.forEach((spool,i)=>lanes[order[i%5]].push(spool));
  return lanes;
}
function mix(state,rescue=false){
  const deck=state.lanes.flat();
  if(rescue){
    deck.push(...state.rack.filter(Boolean));
    state.rack.fill(null);
  }
  const edge=bottom(state.grid);
  shuffle(deck);
  const i=deck.findIndex(s=>edge.has(s.c));
  if(i>=0)[deck[0],deck[i]]=[deck[i],deck[0]];
  state.lanes=deal(deck,Math.random);
}
// Verify an actual winning path before accepting a deal.
function playable(initial){
  const trial=copyState(initial);
  for(let i=0;i<TOTAL;i++){
    if(take(trial,hintLane(trial))<0)return false;
    settle(trial);
  }
  return !trial.grid.some(Boolean);
}
function puzzle(level){
  const grid=pattern(level), random=randomSource(704+level*119);
  const colors=[...new Set(grid)];
  const totals=colors.map(c=>grid.filter(v=>v===c).length);
  const counts=colors.map(()=>1);
  for(let i=colors.length;i<TOTAL;i++){
    const weights=totals.map((n,j)=>n/counts[j]);
    counts[weights.indexOf(Math.max(...weights))]++;
  }
  const deck=[];
  colors.forEach((c,i)=>{
    let left=totals[i];
    for(let n=counts[i];n>0;n--){
      // Quantities are measured in five-unit stitches. Keep the final
      // remainder, even when it isn't a round number.
      const target=Math.round(left/n*(.62+random()*.76)/10)*10;
      const size=n===1?left:Math.max(10,Math.min(160,left-10*(n-1),target));
      deck.push({c,size,left:size});
      left-=size;
    }
  });
  const initial={grid,rack:Array(CAPACITY).fill(null),lanes:[]};
  for(let attempt=0;attempt<32;attempt++){
    initial.lanes=deal(shuffle(deck,random),random);
    if(level===0){
      for(const [i,c] of Array.from('rybgf').entries()){
        const lane=initial.lanes.find(l=>l.some(s=>s.c===c));
        const j=lane.findIndex(s=>s.c===c);
        [lane[j],initial.lanes[i][0]]=[initial.lanes[i][0],lane[j]];
      }
    }
    if(initial.lanes.some(lane=>bottom(grid).has(lane[0].c))&&playable(initial))return initial;
  }
  // A guaranteed fallback deals only a currently exposed color at each
  // step. At most one partially filled spool per dye can then be waiting.
  const trial={grid:grid.slice(),rack:initial.rack.slice()};
  initial.lanes=[[],[],[],[],[]];
  while(deck.length){
    const edge=bottom(trial.grid);
    const spool=deck.splice(deck.findIndex(s=>edge.has(s.c)),1)[0];
    initial.lanes[(TOTAL-deck.length-1)%5].push(spool);
    trial.rack[trial.rack.indexOf(null)]={...spool};
    settle(trial);
  }
  return initial;
}
