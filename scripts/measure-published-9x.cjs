async function waitForRelease() {
 const site='https://dmitryiudin-web.github.io';const end=Date.now()+360000;
 while (Date.now()<end){try {const results=await Promise.all(['/zeekr-9x/oem/index.html','/assets/ast-conversion.css'].map(p=>fetch(site+p+'?verify='+Date.now()).then(r=>r.text())));if(results[0].includes('9x-media-2')&&results[1].includes('body:has(#zeekr-9x-review)')) return;} catch {} await new Promise(r=>setTimeout(r,8000));}
 throw new Error('Public deployment did not appear before timeout');
}
const {chromium}=require('playwright');
const {performance}=require('node:perf_hooks');
(async()=>{ await waitForRelease();
for(const width of [390,390,390,1365]){
 const browser=await chromium.launch({channel:'chrome', args:['--disable-site-isolation-trials','--disable-features=IsolateOrigins,site-per-process']});
 try{
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390,deviceScaleFactor:width===390?2:1,serviceWorkers:'block'});
 const page=await ctx.newPage(), cdp=await ctx.newCDPSession(page);const reqs=new Map();let start=performance.now(),stage='overview';
 cdp.on('Network.requestWillBeSent',e=>{if(e.request.url.startsWith('http'))reqs.set(e.requestId,{url:e.request.url,stage,type:e.type,start:Math.round(performance.now()-start),kb:0})});
 cdp.on('Network.responseReceived',e=>{const r=reqs.get(e.requestId);if(r){r.code=e.response.status;r.type=e.type;r.ttfb=Math.round(performance.now()-start)}});
 cdp.on('Network.dataReceived',e=>{const r=reqs.get(e.requestId);if(r)r.kb+=e.encodedDataLength/1024});
 cdp.on('Network.loadingFinished',e=>{const r=reqs.get(e.requestId);if(r){r.kb=Math.round(e.encodedDataLength/1024);r.end=Math.round(performance.now()-start)}});
 await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750,connectionType:'cellular4g'});
 const t=()=>Math.round(performance.now()-start);
 const snapshot=()=>{const rows=[...reqs.values()].filter(r=>r.stage===stage);const veh=rows.filter(r=>/\/(zeekr-9x)\//.test(r.url));return {hosts:[...new Set(rows.filter(r=>['Image','Media'].includes(r.type)).map(r=>new URL(r.url).hostname))],total:rows.length,carRequests:veh.length,carKB:Math.round(veh.reduce((s,r)=>s+r.kb,0)),top:rows.sort((a,b)=>b.kb-a.kb).slice(0,14).map(r=>[new URL(r.url).hostname+new URL(r.url).pathname,Math.round(r.kb),r.start,r.end||0]),carDetails:veh.filter(r=>['Image','Font','Media','Stylesheet'].includes(r.type)).map(r=>[new URL(r.url).pathname,Math.round(r.kb),r.start,r.end||0])}};
 await page.goto('https://avtonds.ru/zeekr-9x',{waitUntil:'commit',timeout:45000});const route=page.frameLocator('#zeekr-9x-review');
 await route.locator('.hero-photo').waitFor({state:'visible'});await route.locator('.hero-photo').evaluate(async i=>{await i.decode();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
 const photo=t();await route.locator('.hero [data-quote]').click();await page.locator('#ast-quote-dialog[open] form').waitFor();const quote=t();
 await page.locator('#ast-quote-dialog').getByRole('button',{name:'Закрыть',exact:true}).click();
 await page.waitForTimeout(1200);console.log('METRIC',JSON.stringify({width,stage,photo,quote,...snapshot()}));
 stage='full';start=performance.now();await route.getByRole('link',{name:'Полный обзор',exact:true}).click();await route.locator('.banner h1').waitFor({state:'visible'});const heading=t();await route.locator('.banner [data-action=quote][role=button]').waitFor({state:'visible'});const ready=t();await page.waitForTimeout(3000);console.log('METRIC',JSON.stringify({width,stage,heading,ready,...snapshot()}));
 } finally{await browser.close()}
}
})().catch(err=>{console.error(err);process.exit(1)});