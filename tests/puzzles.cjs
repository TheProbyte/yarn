const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=['patterns','puzzle'].map(f=>fs.readFileSync('game/'+f+'.js','utf8')).join('\n');
function tests(){
  function spool(c,left=100){return {c,size:left,left};}
  const last=SIDE*SIDE-1;
  const grid=Array(SIDE*SIDE).fill('r');
  for(const k of [last,last-1,last-SIDE,last-SIDE-2,last-3*SIDE,last-3*SIDE+1])grid[k]='b';
  const state={grid,rack:[spool('b'),...Array.from({length:9},()=>spool('o'))]};
  assert(!stuck(state),'A full tray can still pull');
  const plans=ripPlan(state);
  assert.equal(plans.length,1);
  assert.equal(plans[0].cells.slice().sort().join(),[last,last-1,last-SIDE].sort().join(),
    'Reject diagonal, wrapped and isolated blue stitches');
  applyRip(state,plans);
  assert.equal(state.rack[0].left,97);
  assert.equal(state.grid[last-SIDE],'b','Gravity brings the upper blue down two rows');
  assert.equal(state.grid[last],'r');
  assert(stuck(state),'Only red is available with ten blue/orange spools');
  state.rack[9]=null;
  assert(!stuck(state),'One empty well means play continues');
  assert.equal(ripPlan(state).length,0);
  state.rack[9]=spool('r',2);
  const limited=ripPlan(state);
  assert.equal(limited[0].cells.length,2);
  applyRip(state,limited);
  assert.equal(state.rack[9],null);
  const simple={grid:Array(SIDE*SIDE).fill(null),rack:[spool('b',2),spool('r',1),spool('b',1)]};
  simple.grid[last]='b';simple.grid[last-SIDE]='r';simple.grid[last-2*SIDE]='b';simple.grid[last-3*SIDE]='b';
  settle(simple);
  assert(!simple.grid.some(Boolean),'Parked red, then blue again, then the duplicate spool');
  assert(simple.rack.every(s=>!s));
  function balance(s){
    const all=[...s.rack,...s.lanes.flat()].filter(Boolean);
    const totals={};
    for(const c of s.grid)if(c)totals[c]=(totals[c]||0)+1;
    for(const sp of all){
      assert(sp.left>0&&sp.left<=sp.size);
      totals[sp.c]-=sp.left;
    }
    assert(Object.values(totals).every(n=>n===0),'Every yard has a matching spool');
  }
  const samples=240;
  let rescues=0;
  for(let level=0;level<samples;level++){
    const initial=puzzle(level);
    assert.equal(initial.rack.length,10);
    assert(initial.lanes.length===5&&initial.lanes.every(l=>l.length===4));
    assert.equal(initial.grid.filter(Boolean).length,1600);
    assert(initial.grid.every(c=>yarn[c]));
    assert(playable(initial));
    balance(initial);
    const s=copyState(initial),random=randomSource(level+240);
    for(let attempt=0;s.grid.some(Boolean);attempt++){
      assert(attempt<120);
      const edge=bottom(s.grid);
      let col=s.lanes.findIndex(l=>l.length&&!edge.has(l[0].c));
      if(col<0||attempt>14)col=hintLane(s);
      if(attempt%5===4){
        mix(s);
        col=hintLane(s);
        assert(edge.has(s.lanes[col][0].c));
      }else if(level%2&&attempt<10){
        const available=s.lanes.map((l,i)=>l.length?i:-1).filter(i=>i>=0);
        col=available[Math.floor(random()*available.length)];
      }
      assert(take(s,col)>=0);
      settle(s);balance(s);
      if(stuck(s)){
        const before=s.grid.join(',');
        assert.equal(take(s,0),-1);
        mix(s,true);rescues++;
        assert.equal(before,s.grid.join(','));
        assert(s.rack.every(item=>!item));
        assert(s.lanes.every(l=>l.length<=4));
        assert(s.lanes.some(l=>l.length&&bottom(s.grid).has(l[0].c)));
        balance(s);
      }
    }
    assert(!s.lanes.flat().length&&s.rack.every(item=>!item));
  }
  assert(rescues>0);
  console.log(samples+' deals passed, 2 strategies each, '+rescues+' free revives');
}
vm.runInNewContext(code+'\n('+tests.toString()+')()',{console,assert});
