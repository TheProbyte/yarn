const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=['patterns','puzzle'].map(f=>fs.readFileSync('game/'+f+'.js','utf8')).join('\n');
function tests(){
  function spool(c,left=100){return {c,size:left,left};}
  const last=SIDE*SIDE-1;
  const grid=Array(SIDE*SIDE).fill('r');
  for(const k of [last,last-1,last-SIDE,last-SIDE-2,last-3*SIDE,last-3*SIDE+1])grid[k]='b';
  const state={grid,rack:Array.from('booggwwiiy',c=>spool(c))};
  assert(!stuck(state),'A full tray can still pull');
  const plans=ripPlan(state);
  assert.equal(plans.length,1);
  assert.equal(plans[0].cells.slice().sort().join(),[last,last-1,last-SIDE].sort().join(),
    'Reject diagonal, wrapped and isolated blue stitches');
  applyRip(state,plans);
  assert.equal(state.rack[0].left,97);
  assert.equal(state.grid[last-SIDE],'b','Gravity brings the upper blue down two rows');
  assert.equal(state.grid[last],'r');
  assert(stuck(state),'Only red is exposed and all slots are full');
  state.rack[9]=null;
  assert(!stuck(state),'One empty well means play continues');
  assert.equal(ripPlan(state).length,0);
  state.rack[9]=spool('r',2);
  const limited=ripPlan(state);
  assert.equal(limited[0].cells.length,2);
  applyRip(state,limited);
  assert.equal(state.rack[9],null);
  // A large green patch could use the whole spool on its own. A narrow
  // patch across the red and yellow gap must still move on the first beat.
  const pond=Array(VISIBLE).fill('r');
  const edge=[0,1,2,3,4,5,6,7,77,78].map(x=>VISIBLE-SIDE+x);
  for(const k of edge){
    for(let y=0;y<4;y++)pond[k-y*SIDE]='g';
  }
  pond[last-20]='y';
  pond[last-20-SIDE]='g';
  const greens=left=>({grid:pond.slice(),rack:[spool('g',left)]});
  const split=greens(12),wave=ripPlan(split)[0];
  assert.deepEqual(wave.ends,[10,12]);
  assert.deepEqual(wave.cells.slice(0,10),edge);
  assert(wave.cells[10]%SIDE<8&&wave.cells[11]%SIDE>=77,
    'both patches share the two remaining stitches');
  checkLive(split,[wave]);
  const small=ripPlan(greens(2))[0];
  assert.deepEqual(small.roots,edge);
  assert.equal(small.cells.length,2);
  assert(small.cells[0]%SIDE<8&&small.cells[1]%SIDE>=77);
  const all=ripPlan(greens(100))[0];
  assert.deepEqual(all.ends,[10,20,30,40]);
  assert(!all.cells.includes(last-20-SIDE),'floating green must wait');
  // A blue arch is connected sideways above red. Only its two exposed
  // legs can wind until the red stitch between them is removed.
  const arch={grid:Array(VISIBLE).fill(null),rack:[spool('b',5),null]};
  for(const k of [last,last-2,last-SIDE,last-SIDE-1,last-SIDE-2])arch.grid[k]='b';
  arch.grid[last-1]='r';
  const legs=ripPlan(arch);
  assert.deepEqual(legs[0].ends,[2,4]);
  assert(!legs[0].cells.includes(last-SIDE-1));
  checkLive(arch,legs);
  assert.equal(arch.grid[last-SIDE-1],'b');
  assert.equal(arch.grid[last-1],'r');
  assert.equal(arch.rack[0].left,1);
  assert.equal(ripPlan(arch).length,0);
  arch.rack[1]=spool('r',1);
  settle(arch);
  assert(arch.rack.every(s=>!s)&&arch.grid.every(c=>!c));

  const simple={grid:Array(SIDE*SIDE).fill(null),rack:[spool('b',2),spool('r',1),spool('b',1)]};
  simple.grid[last]='b';simple.grid[last-SIDE]='r';simple.grid[last-2*SIDE]='b';simple.grid[last-3*SIDE]='b';
  settle(simple);
  assert(!simple.grid.some(Boolean),'Parked red, then blue again, then the duplicate spool');
  assert(simple.rack.every(s=>!s));
  const trio=[spool('b',177),null,spool('b',400),spool('o')];
  assert.equal(triple(trio),null);
  trio.push({...spool('b',122),left:51});
  merge(trio,triple(trio));
  assert.equal(trio[0].left,628);
  assert.equal(trio[0].size,699);
  assert.equal(trio.filter(Boolean).length,2);
  const full={grid:['r'],rack:Array.from('oooggbbiiy',c=>spool(c))};
  assert(!stuck(full),'A merge is resolved before a loss');
  const hidden={grid:Array(VISIBLE+SIDE).fill('b'),rack:[spool('b',VISIBLE+SIDE)]};
  const first=ripPlan(hidden);
  assert.equal(first[0].cells.length,VISIBLE,'No invisible stitches can be pulled');
  applyRip(hidden,first);
  assert.equal(hidden.grid.slice(-SIDE).join(''),'b'.repeat(SIDE));
  settle(hidden);
  assert(hidden.grid.every(c=>!c));
  // Magnet targets one specific, partly filled tray spool. Red doesn't
  // touch the bottom. The last two red stitches come from above the frame.
  const magnet={grid:Array(VISIBLE+SIDE).fill('g'),rack:[spool('r',2),spool('r',9)]};
  magnet.rack[1].left=4;
  for(const k of [0,3,6,2*SIDE,4*SIDE])magnet.grid[k]='r';
  assert.equal(magnetPlan(magnet,2),null);
  const plan=magnetPlan(magnet,1);
  assert.equal(plan.cells.length,4);
  assert(plan.cells.slice(0,2).every(k=>k>=SIDE));
  assert(plan.cells.every(k=>magnet.grid[k]==='r'));
  applyRip(magnet,[plan]);
  assert.equal(magnet.rack[1],null);
  assert.equal(magnet.rack[0].left,2);
  assert.equal(magnet.grid.filter(c=>c==='r').length,1);

  // Compare a live pull at each checkpoint with a simultaneous collapse
  // of exactly those stitches. Include two colors in a shared column.
  function checkLive(s,plans){
    s.remaining=s.grid.filter(Boolean).length;
    const expected=JSON.stringify(s),shifts=new Uint16Array(s.grid.length);
    for(const p of plans)p.wound=0;
    for(let step=1;step<=5;step++){
      for(const p of plans)windThrough(s,shifts,p,Math.floor(p.cells.length*step/5));
      const ref=JSON.parse(expected);
      applyRip(ref,plans.map(p=>({...p,cells:p.cells.slice(0,p.wound)})));
      assert.equal(JSON.stringify(s.grid),JSON.stringify(ref.grid));
      assert.equal(s.remaining,ref.grid.filter(Boolean).length);
      assert.equal(JSON.stringify(s.rack),JSON.stringify(ref.rack));
    }
  }
  const shared={grid:Array(VISIBLE).fill('g'),rack:[spool('r',4),spool('b',4)]};
  const sharedPlans=['r','b'].map((c,slot)=>{
    const cells=[3,0,1,2].map(y=>last-(y*2+slot)*SIDE);
    for(const k of cells)shared.grid[k]=c;
    return {slot,c,cells};
  });
  checkLive(shared,sharedPlans);
  function balance(s){
    const all=[...s.rack,...s.lanes.flat(),...s.reserve].filter(Boolean);
    const totals={};
    for(const c of s.grid)if(c)totals[c]=(totals[c]||0)+1;
    for(const sp of all){
      assert(sp.left>0&&sp.left<=sp.size);
      totals[sp.c]-=sp.left;
    }
    assert(Object.values(totals).every(n=>n===0),'Every stitch has a matching spool');
  }
  assert.equal(names.length,112);
  assert.equal(new Set(names.map((_,i)=>pattern(i).join(''))).size,112);
  const samples=240;
  let rescues=0,merges=0,magnets=0;
  for(let level=0;level<samples;level++){
    const initial=puzzle(level);
    assert.equal(initial.rack.length,7);
    assert(initial.lanes.length===5&&initial.lanes.every(l=>l.length===4));
    assert(initial.reserve.length>=30);
    assert.equal(initial.grid.length,14080);
    assert.equal(initial.grid.slice(-VISIBLE).join(''),pattern(level).join(''));
    assert(initial.grid.every(c=>yarn[c]));
    assert([...initial.lanes.flat(),...initial.reserve].every(sp=>sp.size*UNITS<=800));
    balance(initial);
    const clean=JSON.parse(JSON.stringify(initial)),order=route(level);
    for(let i=0;i<20+initial.reserve.length;i++){
      assert(take(clean,order[i%5])>=0,'No-assist route at level '+level);
      if(i<30)assert(clean.lanes.every(l=>l.length===4));
      settle(clean);
    }
    assert(!clean.grid.some(Boolean));
    assert(!clean.rack.some(Boolean));
    // An adversarial game parks unhelpful dyes, then uses both assists.
    const s=initial,random=randomSource(level+240);
    for(let attempt=0;s.grid.some(Boolean);attempt++){
      assert(attempt<150);
      const edge=bottom(s.grid);
      if(attempt%7===6){
        const before=JSON.stringify([s.rack,s.reserve]);
        mix(s,false,random);
        assert.equal(before,JSON.stringify([s.rack,s.reserve]));
      }
      if(attempt>=25&&s.rack.some(Boolean)){
        const p=magnetPlan(s,s.rack.findIndex(Boolean));
        if(level<12&&magnets%4===0)checkLive(s,[p]);
        else applyRip(s,[p]);
        magnets++;
      }else{
        let col=s.lanes.findIndex(l=>l.length&&!edge.has(l[0].c));
        if(col<0||attempt>=25)col=s.lanes.findIndex(l=>l.length);
        assert(take(s,col)>=0);
        if(triple(s.rack))merges++;
      }
      settle(s);
      if(stuck(s)){
        const before=s.grid.join(',');
        assert.equal(take(s,0),-1);
        mix(s,true,random);rescues++;
        assert.equal(before,s.grid.join(','));
        assert(s.rack.every(item=>!item));
        assert(s.lanes.every(l=>l.length<=4));
        assert(s.lanes.some(l=>l.length&&bottom(s.grid).has(l[0].c)));
      }
      if(attempt%10===0)balance(s);
    }
    balance(s);
    assert(!s.lanes.flat().length&&!s.rack.some(Boolean)&&!s.reserve.length);
  }
  assert(rescues>0&&merges>0&&magnets>0);
  console.log(samples+' deals passed, 2 strategies each, '+merges+' merges, '+magnets+' magnets, '+rescues+' free revives');
}
vm.runInNewContext(code+'\n('+tests.toString()+')()',{console,assert});
