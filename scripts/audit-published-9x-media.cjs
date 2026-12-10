async function waitForRelease() {
 const site='https://dmitryiudin-web.github.io';const end=Date.now()+360000;
 while (Date.now()<end){try {const results=await Promise.all(['/zeekr-9x/oem/index.html','/assets/ast-conversion.css'].map(p=>fetch(site+p+'?verify='+Date.now()).then(r=>r.text())));if(results[0].includes('9x-media-2')&&results[1].includes('body:has(#zeekr-9x-review)')) return;} catch {} await new Promise(r=>setTimeout(r,8000));}
 throw new Error('Public deployment did not appear before timeout');
}
const fs=require('node:fs');const path=require('node:path');
(async()=>{ await waitForRelease();
 const root=path.resolve('zeekr-9x'), host='https://dmitryiudin-web.github.io/zeekr-9x/';
 const files=[];function visit(dir){for(const item of fs.readdirSync(dir,{withFileTypes:true})){const full=path.join(dir,item.name);if(item.isDirectory())visit(full);else if(/\.(webp|png|mp4)$/i.test(item.name))files.push(path.relative(root,full));}}
 for (const dir of ['photos','oem/media','oem/posters','oem/mobile'])visit(path.join(root,dir));
 let index=0, failed=[];let counts={};const sum={};
 async function check(f){const base=path.join(root,f);const expected=fs.statSync(base).size;let last;for(let i=0;i<3;i++){try{const u=await fetch(host+f,{headers:{Range:'bytes=0-31'},signal:AbortSignal.timeout(13000)});const type=(u.headers.get('content-type')||'').split(';')[0];const length=Number((u.headers.get('content-range')||'').split('/')[1]);const ext=path.extname(f).slice(1).toLowerCase();const c=(ext==='mp4'?'video/':'image/')+ext;if(u.status!==206||length!==expected||type!==c){await u.body?.cancel();throw Error(u.status+' '+type+' '+length+' expected '+expected)}const actual=Buffer.from(await u.arrayBuffer());let fh=fs.openSync(base,'r');const local=Buffer.alloc(32);try{fs.readSync(fh,local,0,32,0)}finally{fs.closeSync(fh)}if(!actual.equals(local))throw Error('signature mismatch');const key=(f.includes('/mobile/')?'mobile ':'original ')+ext;counts[key]=(counts[key]||0)+1;sum[key]=(sum[key]||0)+expected;return;}catch(e){last=String(e);await new Promise(r=>setTimeout(r,300*(i+1)))}}failed.push([f,last]);}
 await Promise.all(Array.from({length:10},async()=>{while(index<files.length){const f=files[index++];await check(f)}}));console.log('MEDIA_AUDIT', JSON.stringify({total:files.length,counts,sum,failed}));if(failed.length)process.exitCode=1;
})().catch(err=>{console.error(err);process.exit(1)});