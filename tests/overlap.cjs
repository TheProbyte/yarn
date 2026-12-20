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
    // Red is already winding on the right. On the left, three orange
    // stitches cover another red run, with blue blocking its upper end.
    for(const capacity of [32,48]){
      for(const speed of [.1,1,5]){
        const stats=await page.evaluate(({capacity,speed})=>{
          start(0);setSpeed(speed);
          const grid=state.grid,right=grid.length-1,left=right-60;
          grid.fill(null);
          for(let i=0;i<32;i++)grid[right-i*SIDE]='r';
          for(let i=0;i<3;i++)grid[left-i*SIDE]='o';
          for(let i=3;i<19;i++)grid[left-i*SIDE]='r';
          grid[left-19*SIDE]='b';
          grid[left-20*SIDE]='r';
          state.remaining=53;
          state.rack[0]={c:'r',size:capacity,left:capacity};
          state.rack[1]={c:'o',size:3,left:3};
          makeRoll();advance();
          const plan=phase.plans[0];
          let joined=false,bothMoving=false,monotone=true,early=false;
          for(let i=0;i<5000&&phase;i++){
            const covered=grid[left]==='o',before=plan.progress;
            update(1/60);
            if(before>plan.progress+1e-6)monotone=false;
            const live=plan.streams.some(s=>s.x===column(left));
            if(grid[left]==='o'&&live)early=true;
            if(covered&&grid[left]==='r'){
              joined=live&&plan.wound>0&&plan.wound<32;
              draw();
            }
            if(!bothMoving&&plan.wound<capacity&&grid[left-17*SIDE]===null&&grid[right]==='r'){
              bothMoving=true;
              draw();
            }
          }
          const rest=grid.filter(Boolean);
          return {joined,bothMoving,monotone,early,remaining:state.remaining,
            count:rest.length,blue:rest.filter(c=>c==='b').length,
            distinct:new Set(plan.cells).size,done:!phase&&!state.rack.some(Boolean)};
        },{capacity,speed});
        assert.deepEqual(stats,{joined:true,bothMoving:true,monotone:true,early:false,
          remaining:50-capacity,count:50-capacity,blue:1,distinct:capacity,done:true});
      }
    }
    await page.evaluate(()=>{start(0);setSpeed(1);});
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
