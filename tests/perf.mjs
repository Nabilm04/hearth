// Frame cadence of the animated pre-game screens. Median <= 17.5ms and p95 <= 25ms (headless, --disable-gpu).
import {ev,waitFor,open,done,sleep,send,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
await send('Page.enable');await send('HeapProfiler.enable');
async function cadence(label,hash,ready,ms=3000){
  await open('about:blank');await sleep(200);await open(BASE+hash);
  await waitFor(ready,20000,label);await sleep(700);
  await send('HeapProfiler.collectGarbage');
  const h0=await ev('performance.memory.usedJSHeapSize');
  const r=JSON.parse(await ev(`new Promise(res=>{const d=[];let last=0;const t0=performance.now();const f=ts=>{if(last)d.push(ts-last);last=ts;if(performance.now()-t0<${ms})requestAnimationFrame(f);else{d.sort((a,b)=>a-b);res(JSON.stringify({n:d.length,median:d[d.length>>1],p95:d[Math.floor(d.length*.95)]}))}};requestAnimationFrame(f)})`));
  const h1=await ev('performance.memory.usedJSHeapSize');
  ok(r.median<=17.5&&r.p95<=25,`${label}: median ${r.median.toFixed(1)}ms, p95 ${r.p95.toFixed(1)}ms over ${r.n} frames, heap +${((h1-h0)/1048576).toFixed(2)}MB`);
  return {r,growth:(h1-h0)/1048576};
}
await cadence('title','#music=off',"!document.querySelector('#title').hidden&&!!document.querySelector('#menu button')");
const ld=await cadence('loading','#loadtest',"!document.querySelector('#loading').hidden",5000);
ok(ld.growth<2,'loading screen allocates < 2MB over 5s',ld.growth.toFixed(2)+'MB');
await cadence('intro shot 1 (city pan)','#intro=1',"!document.querySelector('#intro').hidden");
await cadence('intro shot 2 (window zoom)','#intro=2',"!document.querySelector('#intro').hidden");
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
