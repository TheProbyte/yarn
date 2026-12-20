// Replay every painting through the APK's live scheduler. The dealer and
// animation must agree even when many colors expose one another in a frame.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{
    const page=await browser.newPage();
    const html=execFileSync('unzip',['-p','build/LoopyLoom.apk','assets/index.html']);
    await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:html}));
    await page.goto('https://loom.invalid/');
    const count=await page.evaluate(()=>{
      // Skip only canvas work and disk writes during the fast replay.
      makeRoll=()=>{};paintStrips=()=>{};persist=()=>{};
      for(let n=0;n<names.length;n++){
        start(n);
        setSpeed([1,2.5,5][n%3]);
        const order=route(n),total=state.lanes.flat().length+state.reserve.length;
        for(let i=0;i<total;i++){
          pick(order[i%5]);
          for(let k=0;k<3000&&(phase||flights.length);k++)update(.05);
          if(phase||flights.length||mode==='stuck')throw Error('Blocked level '+(n+1)+' move '+(i+1));
        }
        if(mode!=='won'||state.remaining||state.grid.some(Boolean)||state.rack.some(Boolean))
          throw Error('Incomplete level '+(n+1));
      }
      return names.length;
    });
    assert.equal(count,112);
    console.log(count+' live level routes completed without assists');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
