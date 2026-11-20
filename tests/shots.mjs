// node tests/shots.mjs <outdir>  : screenshots of key screens for theme review (title, chat, metrics, runtime, life)
import {ev,waitFor,open,done,sleep,shot,BASE,pump}from'./drive.mjs';
import {mkdirSync}from'node:fs';
const out=process.argv[2]||'mockups/plan3';mkdirSync(out,{recursive:true});
const go=async(h,name,ready,extra)=>{await open('about:blank');await open(BASE+h);if(ready)await waitFor(ready,20000,name);await sleep(900);if(extra)await ev(extra);await sleep(300);await shot(`${out}/${name}.png`)};
await go('#still','title',"!!document.querySelector('#menu button')");
await go('#boot&still','boot',"!document.querySelector('#bootGo').hidden");
for(const d of [0,1]){
 const set=`document.documentElement.dataset.drift='${d?3:0}'`;
 await go('#d=3&fake=1&app=metrics&still&noanim','metrics-d'+d,"!!document.querySelector('.mx')",set);
 await go('#d=3&fake=1&app=life&still&noanim','life-d'+d,"!!document.querySelector('#os')&&!document.querySelector('#os').hidden",set);
 await go('#d=3&fake=1&app=chat&still&noanim','chat-d'+d,"!!document.querySelector('#os')&&!document.querySelector('#os').hidden",set);
}
console.log(done().join('\n')||'ok');process.exit(0);
