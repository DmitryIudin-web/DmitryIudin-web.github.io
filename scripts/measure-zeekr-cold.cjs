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
   const seen = new Map(); const requests=new Map();
   page.on('request',req=>{ if(req.url().includes('/zeekr-9x/')) requests.set(req.url(),req.resourceType()); });
   cdp.on('Network.loadingFinished', ev => { seen.set(ev.requestId, ev.encodedDataLength) });
   await page.goto('https://avtonds.ru/zeekr-9x',{waitUntil:'domcontentloaded',timeout:45000});
   const frame=page.frameLocator('#zeekr-9x-review');
   await frame.locator('.hero-photo').evaluate(el=>el.decode()); seen.clear();requests.clear();
   const start=performance.now();
   await frame.getByRole('link',{name:'Полный обзор',exact:true}).click();
   await frame.locator('.banner h1').waitFor({state:'visible', timeout:45000});
   const heading=Math.round(performance.now()-start);
   await frame.locator('.banner [data-action=quote][role=button]').waitFor({state:'visible',timeout:45000});
   const ready=Math.round(performance.now()-start);
   await new Promise(resolve=>setTimeout(resolve,3000));
   console.log('SAMPLE',JSON.stringify({run:n+1,heading,ready,requests:requests.size,videos:[...requests.values()].filter(v=>v==='media').length,css:[...requests.values()].filter(v=>v==='stylesheet').length,kb:Math.round([...seen.values()].reduce((a,b)=>a+b,0)/1024)}));
  } catch(e) {console.log('SAMPLE_ERROR',String(e))} finally {await b.close()}
 }
})().catch(err=>{console.error(err);process.exit(1)});
