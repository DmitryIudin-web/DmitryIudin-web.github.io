const {chromium}=require('playwright');
;(async()=>{
 const b=await chromium.launch({channel:'chrome', args:['--disable-site-isolation-trials','--disable-features=IsolateOrigins,site-per-process']});
 for (const candidate of [false,true,true,false]){
  const cx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block'});const p=await cx.newPage();const c=await cx.newCDPSession(p);await c.send('Network.enable');await c.send('Network.setCacheDisabled',{cacheDisabled:true});await c.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750,connectionType:'cellular4g'});
  const fonts=[]; p.on('request',req=>{if(req.resourceType()==='font')fonts.push(req.url())});
  await cx.route('**/assets/ast-conversion.css*',async route=>{const res=await route.fetch();await route.fulfill({response:res,body:(await res.text())+(candidate?'\n'+"body:has(#zeekr-9x-review), body:has(#zeekr-9x-review) #allrecords, body:has(#zeekr-9x-review) #allrecords *, body:has(#zeekr-9x-review) #tildacopy, body:has(#zeekr-9x-review) #tildacopy * {font-family:Arial,Helvetica,sans-serif!important}":'')})});
  const now=Date.now();await p.goto('https://avtonds.ru/zeekr-9x',{waitUntil:'commit'});const f=p.frameLocator('#zeekr-9x-review');await f.locator('.hero-photo').evaluate(e=>e.decode());const photo=Date.now()-now;await f.locator('.hero [data-quote]').click();await p.locator('#ast-quote-dialog[open] form').waitFor();const quote=Date.now()-now;
  const uses=await p.evaluate(()=>Array.from(document.querySelectorAll('body *')).filter(n=>Array.from(n.childNodes).some(t=>t.nodeType===3&&t.textContent.trim())&&getComputedStyle(n).fontFamily.toLowerCase().includes('tilda')).slice(0,12).map(n=>[n.tagName,n.id,n.className].join(' ')));
  console.log('FONT',JSON.stringify({candidate,photo,quote,fonts,uses}));await cx.close();
 }
 await b.close()
})().catch(e=>{console.error(e);process.exit(1)})