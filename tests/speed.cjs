const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const html=execFileSync('unzip',['-p','build/LoopyLoom.apk','assets/index.html']);
    await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:html}));
    const slider=p.getByRole('slider',{name:'Yarn pull speed'});
    const settings=async()=>{
      await p.touchscreen.tap(34,34);
      await slider.waitFor();
    };
    const tap=(x,y)=>p.touchscreen.tap(x,y);
    await p.goto('https://loopy.invalid/');
    await settings();
    assert.equal(await p.evaluate('save.speed'),1);
    await p.mouse.move(195,302);
    await p.mouse.down();
    await p.mouse.move(66,302,{steps:6});
    await p.mouse.up();
    assert.equal(await p.evaluate('save.speed'),.1);
    await p.reload();
    assert.equal(await p.evaluate('save.speed'),.1);
    await tap(195,530);
    await p.waitForFunction('phase?.kind==="pull" && phase.plans[0].progress>0');
    await settings();
    const before=await p.evaluate('phase.plans[0].progress');
    const duration=await p.evaluate('phase.plans[0].duration');
    await tap(322,302);
    await p.waitForFunction('save.speed===5');
    assert.equal(await p.evaluate('phase.plans[0].progress'),before);
    assert(Math.abs(await p.evaluate('phase.plans[0].duration')*50-duration)<1e-6);
    await tap(195,605);
    await p.waitForFunction('!phase && state.remaining===13855',null,{timeout:5000});
    await settings();
    await tap(195,336);
    await p.waitForFunction('save.speed===1');
    await p.reload();
    assert.equal(await p.evaluate('save.speed'),1);
    assert(await p.evaluate(`speeds.every(speed=>{
      setSpeed(speed);
      const test=puzzle(0);
      take(test,2);
      const plan=ripPlan(test)[0];
      preparePull(plan);
      return Math.abs(plan.duration*speed-${duration}*.1)<1e-6;
    })`));
    console.log('Drag, touch, save, mid-pull retiming, normal reset and all 21 speeds passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
