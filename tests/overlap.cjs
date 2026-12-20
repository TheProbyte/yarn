const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{
    const page=await browser.newPage();
    await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:execFileSync('unzip',['-p','build/LoopyLoom.apk','assets/index.html'])}));
    await page.goto('https://loom.invalid/');
    const result=await page.evaluate(()=>{
      function step(n){for(let i=0;i<n;i++)update(.025);draw();}
      pick(2);step(40);
      const blue=phase.plans[0],a=blue.progress;
      pick(4);step(12);
      const green=phase.plans[1];
      const b=blue.progress;
      step(18);
      const overlap=a>0&&b>a&&blue.progress>b&&green.progress>0;
      step(500);
      return [overlap,phase===null,state.remaining,state.grid.filter(Boolean).length];
    });
    assert.deepEqual(result,[true,true,13839,13839]);
    assert(await page.evaluate(()=>{
      const last=state.grid.length-1;
      state.grid.fill(null);
      state.grid[last]='b';
      state.grid[last-SIDE]='r';
      for(let i=0;i<30;i++)state.grid[last-1-i*SIDE]='b';
      state.remaining=32;
      state.rack.fill(null);
      state.rack[0]={c:'b',size:31,left:31};
      state.rack[1]={c:'r',size:1,left:1};
      makeRoll();advance();
      for(let i=0;i<40;i++)update(.025);
      const joined=phase.plans.some(p=>p.c==='r'&&p.progress>0)&&state.rack[0].left>0;
      let released=false,knitting=false;
      for(let i=0;i<400;i++){
        update(.025);
        if(departures.some(e=>e.p.c==='r'&&e.age<e.p.catchTime)&&!state.rack[1]){
          draw();
          released=state.rack[0]?.left>0;
        }
        if(phase?.kind==='celebrate'&&phase.t>.5&&!knitting){
          draw();
          knitting=targets.length===0&&phase.chart.length===VISIBLE;
        }
      }
      return joined&&released&&knitting&&!departures.length&&mode==='won'&&!state.grid.some(Boolean);
    }));
    assert(await page.evaluate(()=>{
      start(0);
      state.grid.fill(null);
      const last=state.grid.length-1;
      state.grid[last]='r';
      for(let i=0;i<40;i++)state.grid[last-1-i*SIDE]='b';
      state.remaining=41;
      state.rack[0]={c:'b',size:40,left:40};
      state.rack[1]={c:'r',size:1,left:1};
      makeRoll();advance();
      for(let i=0;i<42;i++)update(.025);
      draw();
      const active=phase.plans[0];
      return state.rack[1]===null&&state.rack[0].left>0&&active.angle>0&&active.distance>0;
    }));
    // Exactly two exposed loops, with very different distances to the
    // same reel. Their release order must hold even on a slow screen.
    for(const hz of [20,60,120]){
      const result=await page.evaluate(hz=>{
        start(0);
        const last=state.grid.length-1;
        state.grid.fill(null);
        state.grid[last]=state.grid[last-SIDE+1]='b';
        state.remaining=2;
        state.rack[0]={c:'b',size:2,left:2};
        makeRoll();advance();
        const plan=phase.plans[0];
        for(let i=0;i<5*hz&&!departures.length;i++)update(1/hz);
        const [near,far]=plan.streams;
        const ordered=near.off===far.off&&near.flight<far.flight;
        const exact=Math.abs(far.off+far.flight-pullEnd(plan))<1e-6;
        let visible=false,turn=0;
        for(let i=0;i<hz*2&&phase?.kind==='pull';i++){
          if(phase.t>near.off+near.flight){
            visible=departures.length===1;
            turn=coast(plan,phase.t-plan.start-plan.duration);
            draw();
          }
          update(1/hz);
        }
        const caught=departures.length===1;
        for(let i=0;i<hz;i++)update(1/hz);
        return ordered&&exact&&visible&&turn>0&&caught&&!departures.length;
      },hz);
      assert(result,'Long tail must keep winding until caught at '+hz+' fps');
    }
    assert(await page.evaluate(()=>{
      start(0);
      pick(2);
      for(let i=0;i<300&&!departures.length;i++)update(1/60);
      const old=departures[0].p;
      pick(0);
      for(let i=0;i<14;i++){update(1/60);draw();}
      return !departures.length&&state.rack[0]?.c==='r'&&old.fastForward>0;
    }),'Reusing the slot must clear the old curl before landing');
    console.log('Concurrent reels, staggered tails, slot reuse and reward passed');
  }finally{await browser.close();}
})();
