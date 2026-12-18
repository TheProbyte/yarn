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
  const reserveTest={lanes:[[spool('a')],[],[],[],[]],rack:Array(10).fill(null),
    reserve:[spool('g'),spool('b')],grid:['b']};
  assert.equal(locate(reserveTest,'a'),null);
  const source=locate(reserveTest,'b');
  assert.equal(source.col,-1);
  take(reserveTest,source.col,source.row);
  assert.equal(reserveTest.rack[0].c,'b','Magnet can fetch a hidden spool');
  assert.equal(reserveTest.reserve[0].c,'g');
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
  const samples=240;
  let rescues=0,merges=0;
  for(let level=0;level<samples;level++){
    const initial=puzzle(level);
    assert.equal(initial.rack.length,10);
    assert(initial.lanes.length===5&&initial.lanes.every(l=>l.length===4));
    assert.equal(initial.reserve.length,30);
    assert.equal(initial.grid.length,14080);
    assert.equal(initial.grid.slice(-VISIBLE).join(''),pattern(level).join(''));
    assert(initial.grid.every(c=>yarn[c]));
    assert([...initial.lanes.flat(),...initial.reserve].every(sp=>sp.size*UNITS<=800));
    balance(initial);
    const clean=JSON.parse(JSON.stringify(initial)),order=route(level);
    for(let i=0;i<TOTAL;i++){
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
      let col=s.lanes.findIndex(l=>l.length&&!edge.has(l[0].c)),row=0;
      if(col<0||attempt>=25){
        const c=[...edge][Math.floor(random()*edge.size)];
        const source=locate(s,c);
        assert(source);
        col=source.col;row=source.row;
      }
      assert(take(s,col,row)>=0);
      if(triple(s.rack))merges++;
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
  assert(rescues>0&&merges>0);
  console.log(samples+' deals passed, 2 strategies each, '+merges+' merges, '+rescues+' free revives');
}
vm.runInNewContext(code+'\n('+tests.toString()+')()',{console,assert});
