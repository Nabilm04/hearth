import {ev,waitFor,open,done,sleep,shot,BASE}from'./drive.mjs';
const out=process.argv[2]||'mockups/plan3';
const go=async(h,name,ready,ms=900)=>{await open('about:blank');await open(BASE+h);if(ready)await waitFor(ready,20000,name);await sleep(ms);await shot(`${out}/${name}.png`)};
await go('#loadtest','loading',null,3500);
await go('#phone=lock','phone-lock',"!!document.querySelector('.n.pk')");
await go('#phone=checkout','phone-checkout',"!!document.querySelector('.co.pk .dcb')");
await go('#boot&still','boot',"!document.querySelector('#bootGo').hidden");
console.log(done().join('\n')||'ok');process.exit(0);
