// Run touch interactions against the exact HTML inside the signed APK.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const html=execFileSync('unzip',['-p','build/LoopyLoom.apk','assets/index.html']);
const errors=[];
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
  try {
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',route=>{
      if(route.request().url()==='https://loopy.invalid/')
        return route.fulfill({contentType:'text/html',body:html});
      errors.push('Unexpected network request: '+route.request().url());
      return route.abort();
    });
    const get=expr=>p.evaluate(expr);
    const wait=expr=>p.waitForFunction(expr,null,{timeout:30000});
    const shot=async name=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+name+'.png'});};
    const idle=()=>wait('!phase&&!flights.length&&targets.length');
    const tap=async(x,y)=>{
      await p.touchscreen.tap(x,y);
      await idle();
    };
    const top=i=>tap(55+70*i,530);
    await p.goto('https://loopy.invalid/');
    await wait('document.fonts.status==="loaded" && targets.length>=10');
    await shot('start');
    assert.equal(await get("document.fonts.check('24px Lilita')"),true);
    await tap(55,598);
    assert.equal(await get('state.lanes.flat().length'),20);
    await top(0);
    assert.equal(await get('state.rack[0].c'),'r');
    assert.equal(await get('state.grid.filter(Boolean).length'),1600);
    await p.touchscreen.tap(195,530);
    await wait('phase?.kind==="pull" && pulled(phase.plans[0])>16');
    await shot('pull');
    await idle();
    assert.equal(await get('state.grid.filter(Boolean).length'),1510);
    assert.equal(await get('state.rack.filter(Boolean).length'),1);
    await p.reload();
    await idle();
    assert.equal(await get('state.grid.filter(Boolean).length'),1510);
    await tap(75,805);
    assert.equal(await get('state.grid.filter(Boolean).length'),1600);
    assert.equal(await get('state.rack[0].c'),'r');
    await tap(34,34);
    await shot('settings');
    await tap(195,530);
    assert.equal(await get('state.rack.filter(Boolean).length'),0);
    // Ten quick nonmatching taps, including repeated taps in one lane.
    for(const col of [0,0,0,0,1,1,1,1,3,3])await p.touchscreen.tap(55+col*70,530);
    await wait("mode==='stuck'");
    assert.equal(await get('state.rack.filter(Boolean).length'),10);
    await shot('stuck');
    await tap(195,438);
    assert.equal(await get('state.grid.filter(Boolean).length'),1600);
    assert.equal(await get('state.rack.filter(Boolean).length'),0);
    await tap(195,805);
    await tap(315,805);
    assert.equal(await get('hint.col'),await get('hintLane(state)'));
    await tap(34,34);
    await tap(195,530);
    for(let i=0;i<20;i++){
      await top(await get('hintLane(state)'));
      if(i===9)await shot('half');
    }
    assert.equal(await get('state.grid.filter(Boolean).length'),0);
    assert.equal(await get('mode'),'won');
    await shot('win');
    await tap(195,542);
    assert.equal(await get('level'),1);
    await tap(356,34);
    assert.equal(await get('mode'),'album');
    await shot('book');
    await tap(321,205);
    assert.equal(await get('mode'),'');
    for (const [width,height] of [[360,640],[412,915],[320,568],[768,1024]]) {
      await p.setViewportSize({width,height});
      await p.waitForTimeout(200);
      await shot('size'+width);
      assert(await get('rowStep>45 && rowPos(3)+rowStep/2<toolY-25'));
    }
    assert.deepEqual(errors,[]);
    console.log('APK touch, queue, undo, reload, settings, restart, revive, mix, hint, win, album and sizes passed');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
