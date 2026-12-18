const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const code=['patterns','puzzle'].map(f=>fs.readFileSync('game/'+f+'.js','utf8')).join('\n');
const tests=`
const samples=240;
let rescues=0;
for (let level=0;level<samples;level++){
  const {initial,cells,runs}=puzzle(level);
  assert.equal(initial.rack.length,10);
  assert.equal(initial.lanes.length,5);
  assert(initial.lanes.every(l=>l.length===4));
  assert.equal(runs.length,20);
  assert.equal(new Set(cells.map(c=>c.run).filter(n=>n!==undefined)).size,20);
  assert(cells.every(c=>c.run===undefined ? 'iwh'.includes(c.c) : runs[c.run]===c.c));
  assert(cells.every(c=>Math.hypot(c.x-19,c.y-19)<19.5),'Outside hoop '+level);
  for(const strategy of ['ordered','hint','wrong']){
    const state=copyState(initial);
    let attempts=0;
    const check=()=>{
      const remaining=state.lanes.flat().concat(state.rack.filter(Boolean));
      assert.equal(remaining.sort().join(''),runs.slice(state.step).sort().join(''));
    };
    while(state.step<TOTAL){
      assert(++attempts<100,'Unfinished puzzle '+level);
      let col=hintLane(state,runs);
      assert(col>=0);
      if(strategy==='ordered')col=state.lanes.findIndex(l=>l.length===Math.max(...state.lanes.map(l=>l.length)));
      if(strategy==='wrong'&&attempts<=10){
        const bad=state.lanes.findIndex(l=>l.length&&l[0]!==runs[state.step]);
        if(bad>=0)col=bad;
      }
      assert(take(state,col)>=0);
      while(sew(state,runs))check();
      if(stuck(state,runs)){
        assert.notEqual(strategy,'ordered');
        const progress=state.step;
        assert.equal(take(state,0),-1);
        mix(state,runs,true);rescues++;
        assert.equal(state.step,progress);
        assert(state.rack.every(x=>x===null));
        assert(state.lanes.some(l=>l[0]===runs[state.step]));
      }
      check();
    }
    assert.equal(state.lanes.flat().length,0);
  }
}
assert(rescues>0);
console.log(samples+' deals passed, 3 strategies each, '+rescues+' free revives');
`;
vm.runInNewContext(code+'\n'+tests,{console,assert});
