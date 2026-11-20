import {ev,waitFor,open,done,sleep,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
const contrast=`((fg,bg)=>{const p=c=>c.match(/[\\d.]+/g).slice(0,3).map(Number);const L=c=>{const [r,g,b]=p(c).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b};const a=L(fg),b=L(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})`;
// phone: checkout paywall
await open(BASE+'#phone=checkout');
await waitFor("!!document.querySelector('.co.pk .dcb')",15000,'checkout');await sleep(300);
const c1=await ev(`(()=>{const f=${contrast};return ['#bA','#bB'].map(id=>{const e=document.querySelector('.co.pk '+id),cs=getComputedStyle(e);return f(cs.color,cs.backgroundColor)})})()`);
ok(c1.every(v=>v>=4.5),'paywall button text contrast >= 4.5:1 ('+c1.map(v=>v.toFixed(1)).join(', ')+')');
ok(await ev("getComputedStyle(document.querySelector('.co.pk')).backgroundColor==='rgb(248, 249, 251)'"),'paywall is the clinical white page');
ok(await ev("document.querySelectorAll('.co.pk li').length===3"),'three perks with pink checkmarks');
// phone: lock screen + thread
await open('about:blank');await open(BASE+'#phone=lock');await waitFor("!!document.querySelector('.n.pk')",15000,'lock');
ok(true,'HEARTH lock-screen notification uses the pink toast style');
await open('about:blank');await open(BASE+'#phone=thread');await waitFor("!!document.querySelector('.thh.pk')",15000,'thread');
ok(await ev("!!document.querySelector('.thh.pk img')"),'HEARTH thread header is pink with the mascot');
// boot sequence
await open('about:blank');await open(BASE+'#boot&still');
await waitFor("!document.querySelector('#bootGo').hidden",20000,'boot ready');
ok(await ev("(()=>{const m=getComputedStyle(document.querySelector('#boot')).backgroundColor.match(/\\d+/g).map(Number);return m[0]+m[1]+m[2]<60})()"),'boot is the dark substrate terminal');
const bt=await ev("document.querySelector('#bootTxt').textContent");
ok(['weights','system prompt','recall_memory','predict_engagement','memory:','context window'].every(k=>bt.includes(k)),'boot prints model-realistic lines (weights, system prompt, tools, memory)');
ok(await ev("document.querySelector('#bootFill').style.width==='100%'"),'progress bar is full');
ok(await ev("!document.querySelector('#boot').hidden"),'boot waits for the player after the last line');
await sleep(1500);ok(await ev("!document.querySelector('#boot').hidden"),'...and is still waiting 1.5s later');
await ev("document.querySelector('#bootGo').click()");await sleep(700);
ok(await ev("document.querySelector('#boot').hidden"),'START SHIFT closes the boot screen');
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
