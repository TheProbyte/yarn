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
      for(let i=0;i<400;i++)update(.025);
      return joined&&mode==='won'&&!state.grid.some(Boolean);
    }));
    console.log('Both reels advanced together and settled with exact stitch counts');
  }finally{await browser.close();}
})();
