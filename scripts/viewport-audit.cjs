const { chromium } = require('playwright');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const origin = 'https://avtonds.ru';
const xml = execFileSync('curl',['-fsSL','--retry','2',origin+'/sitemap.xml'],{encoding:'utf8'});
const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
for (const path of ['/audi-q5l-china','/mercedes-benz-g-class-amg','/privacy','/stoimost-avto-pod-klyuch','/voyah-taishan','/xiaomi-yu7']) {
  if (!urls.includes(origin+path)) urls.push(origin+path);
}
const sizes=[390,1365];
const browserArgs={channel:'chrome',headless:true};
const records=[];
const samples=new Set(['/','/catalog','/contacts','/evolution-wings','/zeekr-8x','/zeekr-9x','/range-rover-oem','/toyota-bz3x','/news/bmw-ix3-neue-klasse-rf-2026','/mitsubishi-asx']);
async function inspect(page,width) {
  await page.setViewportSize({width,height:width<500?844:900});
  return page.evaluate(async () => {
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const width=document.documentElement.clientWidth, height=innerHeight;
    const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&e.getBoundingClientRect().width>0;
    const text=e=>(e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,90);
    const headings=[...document.querySelectorAll('h1')].filter(e=>visible(e)&&e.getBoundingClientRect().width>5).map(text);
    const anchors=[...document.querySelectorAll('a[href],button')].filter(visible);
    const first=anchors.filter(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.top+r.height/2<height&&r.width>8});
    const ctas=first.filter(e=>/заявк|рассчит|цену|подобрать|консультаци|позвонить|связаться|узнать стоим/i.test(text(e)));
    const small=first.filter(e=>{const r=e.getBoundingClientRect();return r.width<24&&r.height<24&&text(e)}).map(text).slice(0,4);
    const broken=[...document.images].filter(e=>visible(e)&&e.complete&&e.currentSrc&&e.naturalWidth===0&&e.getBoundingClientRect().top<height&&e.getBoundingClientRect().bottom>0).map(e=>e.alt||'Изображение без подписи').slice(0,4);
    const w=document.documentElement.scrollWidth;
    const edges=w>width+3?[...document.querySelectorAll('main *,section *,h1,h2,nav a')].filter(e=>{const r=e.getBoundingClientRect();return visible(e)&&r.left<width&&r.right>width+3&&text(e)}).slice(0,3).map(e=>[e.tagName,text(e)]):[];
    return {width,scroll:w,h1:headings,aboveFoldCta:ctas.slice(0,3).map(text),tiny:small,broken,edges,dynForm:document.querySelectorAll('form').length,frames:document.querySelectorAll('iframe').length};
  });
}
(async()=>{
  fs.mkdirSync('audit-artifacts',{recursive:true});
  const browser=await chromium.launch(browserArgs);
  let progress=0,index=0; const context=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'});
  await context.route('**/*',route=>{
    const req=route.request(),u=req.url();
    if(!['GET','HEAD'].includes(req.method())||req.resourceType()==='media'||/mc\.yandex\.|google-analytics\.|googletagmanager\./.test(u)) return route.abort();
    return route.continue();
  });
  async function worker() {
    const page=await context.newPage(); page.setDefaultTimeout(5000);
    for (;;) {
      const i=index++; if(i>=urls.length)break;
      const url=urls[i],path=new URL(url).pathname, row={url,views:{}};
      try {
        await page.setViewportSize({width:390,height:844});
        let response;
        for(let attempt=0;attempt<2;attempt++) {
          try {response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});break;}
          catch(e){if(attempt===1)throw e;}
        }
        row.status=response?.status();row.final=page.url();
        for(const width of sizes){
          row.views[width]=await inspect(page,width);
          if(samples.has(path)) {
            await page.screenshot({path:'audit-artifacts/'+(path.replace(/[^\w-]/g,'_')||'home')+'-'+width+'.png',timeout:6000,animations:'disabled'}).catch(()=>{});
          }
        }
      } catch(e) {row.error=String(e).slice(0,180);}
      records.push(row); if(++progress%40===0) console.log('Checked',progress,'of',urls.length);
    }
    await page.close();
  }
  await Promise.all(Array.from({length:6},worker));
  await browser.close();
  fs.writeFileSync('audit-artifacts/layout.json',JSON.stringify(records));
  const summary={pages:records.length,complete:records.filter(r=>r.views[390]&&r.views[1365]).length,
    overflow:sizes.map(w=>[w,records.filter(r=>r.views[w]&&r.views[w].scroll>r.views[w].width+3).length])};
  console.log('Viewport totals',summary);
})().catch(err=>{console.error(err);process.exitCode=1;});
