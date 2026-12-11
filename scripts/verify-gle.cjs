const {chromium}=require('playwright');
const {performance}=require('node:perf_hooks');
const assert=require('node:assert/strict');
const URL_GLE='https://avtonds.ru/gle-oem';
const root='#oem-mercedes-gle-2026';
async function run(width,index) {
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const ctx=await browser.newContext({viewport:{width,height:width<800?844:900},isMobile:width<800,hasTouch:width<800,deviceScaleFactor:width<800?2:1,serviceWorkers:'block'});
    const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
    const net=new Map();
    const base=page.locator(root);
    const hero=base.locator('.hero img').first();
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750,connectionType:'cellular4g'});
    const start=performance.now();const t=()=>Math.round(performance.now()-start);
    cdp.on('Network.requestWillBeSent', e=>{if(e.request.url.startsWith('http'))net.set(e.requestId,{url:new URL(e.request.url).pathname.split('/').pop(),type:e.type,start:t(),bytes:0})});
    cdp.on('Network.responseReceived',e=>{const r=net.get(e.requestId);if(r){r.status=e.response.status;r.type=e.type;r.size=e.response.headers['content-length']||e.response.headers['Content-Length'];}});
    cdp.on('Network.dataReceived',e=>{const r=net.get(e.requestId);if(r) r.bytes+=e.encodedDataLength});
    cdp.on('Network.loadingFinished',e=>{const r=net.get(e.requestId);if(r){r.bytes=e.encodedDataLength;r.end=t()}});
    page.on('requestfailed',r=>{if(['stylesheet','document','script'].includes(r.resourceType())) console.log('PROBLEM',r.resourceType(),new URL(r.url()).pathname.slice(-55),r.failure()?.errorText)});
    page.on('response',r=>{if(r.status()>=400&&r.request().resourceType()!=='image')console.log('STATUS',r.status(),new URL(r.url()).pathname.slice(-70))});
    const doc=await page.goto(URL_GLE,{waitUntil:'commit',timeout:45000});
    console.log('DOC',width,index,doc.status(),t());
    try{await base.locator('.hero .cta a').first().waitFor({state:'visible',timeout:17000})}catch(e){
      console.log('STALL',await page.title(), new URL(page.url()).pathname,await base.count(),[...net.values()].filter(x=>!x.end).map(x=>x.url.slice(-45)));throw e;
    }
    const btn=t();
    const size=await hero.evaluate(async i=>{await i.decode();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return [i.naturalWidth,i.naturalHeight,i.currentSrc.slice(0,27)]});
    const photo=t();
    await page.waitForTimeout(1800);
    const rows=[...net.values()].filter(x=>x.type==='Image'||x.type==='Font'||x.type==='Document');
    console.log('SPEED',JSON.stringify({width,index,btn,photo,size,rows,bytes:rows.reduce((s,r)=>s+r.bytes,0)}));
    if(index===1||width>800){
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
      assert.equal(size[0],1060);
      assert.ok(size[2].startsWith('data:image/avif'));
      assert.equal(await base.locator('img[data-gle-src]').count(),29);
      const actions=base.locator('.hero .cta a');
      await actions.first().click();
      await page.waitForFunction(()=>!!document.querySelector('dialog[open] form')||location.hash==='#contact'||(document.querySelector('#contact')?.getBoundingClientRect().top<innerHeight),null,{timeout:10000});
      const modal=page.locator('dialog[open]');
      const form=await modal.count()?'dialog':'contacts';
      if(await modal.count()) await page.keyboard.press('Escape');
      const deferred=['.fin > img','.reach > img','.usp-img img','#hl-rail .card img'];
      for (const sel of deferred) {
        const im=base.locator(sel).first();await im.scrollIntoViewIfNeeded();
        await page.waitForFunction(sel=>document.querySelector(sel).naturalWidth>0,sel,{timeout:10000});
      }
      const gallery=[];
      for(const id of ['g-ext','g-int']){
        const main=base.locator('#'+id+' > img');const tabs=base.locator('#'+id+' .thumbs button');
        for(let i=0;i<await tabs.count();i++){await tabs.nth(i).click();await main.evaluate(im=>im.decode());assert.equal(await tabs.nth(i).getAttribute('aria-current'),'true');}
        gallery.push(await tabs.count());
      }
      const tabs=base.locator('#eq-tabs button');let cards=0;
      for(let i=0;i<await tabs.count();i++){await tabs.nth(i).click();cards+=await base.locator('#eq-grid button').count();}
      await base.locator('#eq-grid button').first().click();
      await base.locator('#dlg[open] img').evaluate(im=>im.decode());await base.locator('.dlg-x').click();
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.equal(overflow,0);assert.deepEqual(gallery,[5,4]);assert.equal(cards,56);
      console.log('TEST', JSON.stringify({width,form,gallery,cards,overflow}));
    }
  } finally {await browser.close()}
}
(async()=>{for(const [i,width] of [390,390,390,1365].entries()){try{await run(width,i+1)}catch(e){console.log('FAILURE',width,String(e).slice(0,480));process.exitCode=1}}})();