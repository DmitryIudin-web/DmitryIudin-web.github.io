const { chromium } = require('playwright');
const {performance} = require('node:perf_hooks');
(async () => {
 for (let n = 0; n < 3; n++) {
  const b = await chromium.launch({channel:'chrome', args:['--disable-site-isolation-trials','--disable-features=IsolateOrigins,site-per-process']});
  try {
   const ctx = await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block'});
   const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
   await cdp.send('Network.enable');
   await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
   await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750,connectionType:'cellular4g'});
   const start=performance.now();
   await page.goto('https://avtonds.ru/zeekr-9x',{waitUntil:'commit',timeout:45000});
   const frame=page.frameLocator('#zeekr-9x-review');
   await frame.locator('.hero-photo').waitFor({state:'visible', timeout:45000});
   const heading=Math.round(performance.now()-start);
   const img=await frame.locator('.hero-photo').evaluate(async el => {await el.decode();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return {src:el.currentSrc.slice(0,40),w:el.naturalWidth}});
   const photo=Math.round(performance.now()-start);
   await frame.locator('.hero [data-quote]').click({timeout:15000});
   const clicked=Math.round(performance.now()-start);
   await page.locator('#ast-quote-dialog[open] form').waitFor({timeout:20000});
   console.log('SAMPLE',JSON.stringify({run:n+1,heading,photo,form:Math.round(performance.now()-start),clicked,img}));
  } catch(e) {console.log('SAMPLE_ERROR',String(e))} finally {await b.close()}
 }
})().catch(err=>{console.error(err);process.exit(1)});
