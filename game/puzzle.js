const CAPACITY=10, TOTAL=50, UNITS=2, VISIBLE=SIDE*SIDE;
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
function take(state,col,row=0){
  const slot=state.rack.indexOf(null);
  const supply=col===-1?state.reserve:state.lanes[col];
  if(slot<0||!supply?.[row])return -1;
  state.rack[slot]=supply.splice(row,1)[0];
  if(col>=0&&state.reserve.length)supply.push(state.reserve.shift());
  return slot;
}
function locate(state,c){
  if(!bottom(state.grid).has(c))return null;
  for(let row=0;row<4;row++){
    const col=state.lanes.findIndex(l=>l[row]?.c===c);
    if(col>=0)return {col,row};
  }
  const row=state.reserve.findIndex(s=>s.c===c);
  return row<0?null:{col:-1,row};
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

// Only the visible bottom-connected region can be pulled. Hidden stitches
// enter the frame when their column drops, even if they share a dye.
function ripPlan({grid,rack}){
  const plans=[],used=new Set(),seen=new Uint8Array(grid.length);
  const top=grid.length-VISIBLE;
  rack.forEach((spool,slot)=>{
    if(!spool||used.has(spool.c))return;
    const c=spool.c,cells=[];
    used.add(c);
    for(let start=grid.length-SIDE;start<grid.length&&cells.length<spool.left;start++){
      if(grid[start]!==c||seen[start])continue;
      const stack=[start];
      while(stack.length&&cells.length<spool.left){
        const k=stack.pop();
        if(seen[k]||grid[k]!==c)continue;
        seen[k]=1;cells.push(k);
        const x=k%SIDE;
        if(k>=top+SIDE)stack.push(k-SIDE);
        if(k+SIDE<grid.length)stack.push(k+SIDE);
        if(x>0)stack.push(k-1);
        if(x<SIDE-1)stack.push(k+1);
      }
    }
    if(cells.length)plans.push({c,slot,cells});
  });
  return plans;
}

// Collapse each column. Group consecutive stitches that move together so
// the renderer can slide a strip of fabric with a single draw call.
function applyRip({grid,rack},plans,animate=false){
  const strips=[];
  for(const p of plans){
    for(const k of p.cells)grid[k]=null;
    rack[p.slot].left-=p.cells.length;
    if(!rack[p.slot].left)rack[p.slot]=null;
  }
  for(let x=0;x<SIDE;x++){
    let dest=grid.length-SIDE+x,strip=null;
    for(let k=dest;k>=0;k-=SIDE){
      if(!grid[k])continue;
      const shift=(dest-k)/SIDE;
      if(animate){
        if(strip&&strip.shift===shift)strip.count++;
        else{
          strip={x,base:Math.floor(k/SIDE)+1,shift,count:1};
          strips.push(strip);
        }
      }
      if(dest!==k){grid[dest]=grid[k];grid[k]=null;}
      dest-=SIDE;
    }
  }
  return strips;
}
function settle(state){
  for(let group=triple(state.rack);group;group=triple(state.rack))merge(state.rack,group);
  for(let plans=ripPlan(state);plans.length;plans=ripPlan(state))applyRip(state,plans);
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
  for(let i=0;i<TOTAL;i++){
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
    trial.rack[trial.rack.indexOf(null)]={...sp};
    settle(trial);
  }
  return {grid,lanes,reserve,rack:Array(CAPACITY).fill(null)};
}
