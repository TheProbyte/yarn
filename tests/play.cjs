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
    const idle=()=>wait('!phase&&!flights.length&&!rearrange&&targets.length');
    const tap=async(x,y)=>{
      await p.touchscreen.tap(x,y);
      await idle();
    };
    const top=i=>tap(55+70*i,530);
    const restart=async()=>{
      await tap(34,34);
      await tap(195,530);
      assert.equal(await get('state.remaining'),14080);
      assert.equal(await get('state.rack.filter(Boolean).length'),0);
    };
    const fast=async list=>{
      for(const col of list)await p.touchscreen.tap(55+col*70,530);
    };
    await p.goto('https://loopy.invalid/');
    await wait('document.fonts.status==="loaded" && targets.length===9');
    await shot('start');
    assert.equal(await get("document.fonts.check('24px Lilita')"),true);
    await tap(55,598);
    assert.equal(await get('state.lanes.flat().length'),20);
    const reserveSize=await get('state.reserve.length');
    assert(reserveSize>=30);
    const refill=await get('state.reserve[0]');
    await top(0);
    assert.equal(await get('state.rack[0].c'),'r');
    assert.deepEqual(await get('state.lanes[0][3]'),refill);
    assert.equal(await get('state.reserve.length'),reserveSize-1);
    await p.touchscreen.tap(195,530);
    await wait('phase?.kind==="pull" && phase.t<0');
    assert(await get('state.remaining===14080 && phase.plans[0].progress===0 && state.rack.length===7'));
    await wait('phase?.kind==="pull" && phase.plans[0].depth>.1');
    assert(await get(`phase.plans[0].roots.length===72 &&
      phase.plans[0].roots.every(k=>phase.cuts[column(k)].some(c=>
        c.y===row(k)&&c.wave===0&&compression(c,phase.t)>0))`),
      'all exposed blue columns start contracting in the same wave');
    await wait('phase?.kind==="pull" && phase.plans[0].wound>=72');
    assert(await get('state.remaining<14080 && state.remaining>14080-225'));
    assert(await get('phase.cuts.some(l=>l.some(c=>compression(c,phase.t)>0))'),
      'the fabric moves while the spool is still winding');
    await shot('pull');
    await idle();
    assert.equal(await get('state.remaining'),14080-225);
    assert.equal(await get('state.rack.filter(Boolean).length'),1);
    await p.reload();
    await idle();
    assert.equal(await get('state.remaining'),14080-225);
    await tap(34,34);
    await shot('settings');
    await tap(195,530);
    // Two green spools stay separate. Only the third triggers a merge.
    for(const col of [3,4,4,1,3,3])await top(col);
    assert.equal(await get('state.rack.filter(Boolean).length'),5);
    const sum=await get("state.rack.filter(s=>s?.c==='g').reduce((n,s)=>n+s.left,0)+state.lanes[4][0].left");
    await fast([4]);
    await wait('phase?.kind==="merge" && phase.t>.08');
    await shot('merge');
    await idle();
    assert.equal(await get('state.rack.filter(Boolean).length'),4);
    assert.equal(await get("state.rack.find(s=>s?.c==='g').left"),sum);
    await restart();
    for(const col of [4,1,4,1,4,3,4])await top(col);
    await wait("mode==='stuck'");
    assert.equal(await get('state.rack.filter(Boolean).length'),7);
    await shot('stuck');
    const remaining=await get('state.remaining');
    await tap(195,438);
    assert.equal(await get('state.remaining'),remaining);
    assert.equal(await get('state.rack.filter(Boolean).length'),0);
    const supply=await get('state.lanes'),reserve=await get('state.reserve');
    await tap(105,805);
    assert.notDeepEqual(await get('state.lanes'),supply);
    assert.deepEqual(await get('state.reserve'),reserve);
    await restart();
    await tap(285,805);
    assert.equal(await get('mode'),'','Magnet needs a tray spool');
    await top(0);
    await top(1);
    assert.equal(await get("bottom(state.grid).has('r')"),false);
    const before=await get('[state.lanes,state.reserve,state.rack[1]]');
    const frame=()=>get("Array.from(ctx.getImageData(30,394,330,13).data).join(',')");
    const border=await frame();
    await tap(285,805);
    assert.equal(await get('mode'),'magnet');
    assert.equal(await frame(),border,'Picker must not paint on the wooden rail');
    await shot('magnet');
    await tap(285,805);
    assert.equal(await get("mode"),'');
    await tap(285,805);
    await p.touchscreen.tap(42,448);
    await wait("phase?.magnet && state.remaining<14040");
    await shot('magnet-pull');
    await idle();
    assert.equal(await get("state.rack[0]"),null);
    assert.equal(await get('state.remaining'),14080-225);
    assert.deepEqual(await get('[state.lanes,state.reserve,state.rack[1]]'),before);
    assert.equal(await frame(),border);
    assert.equal(await get('mode'),'');
    await restart();
    for(let i=0;i<20+reserveSize;i++){
      await fast([[2,0,3,1,4][i%5]]);
      // Step through long cascades without waiting several minutes in real time.
      await p.evaluate(()=>{
        for(let j=0;j<5000&&(phase||flights.length);j++)update(.05);
        draw();
      });
      await idle();
      if(i===19)await shot('half');
      if(i===34)await shot('patches');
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
    console.log('APK touch, refill, merge, reload, restart, revive, shuffle, magnet, win, album and sizes passed');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
