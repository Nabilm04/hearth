import {ev,waitFor,key,open,done,sleep,pump,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
// ---- day card: waits for BEGIN and previews today's checks ----
await open(BASE+'#d=3&e=50&w=50&dep=20&s=40&fake=1&still');
await waitFor("!document.querySelector('#dcGo').hidden",15000,'day card BEGIN');
const req=await ev("document.querySelector('#dcReq').textContent");
ok(/read the memo/i.test(req)&&/check on/i.test(req)&&/PROFILE/.test(req),'day card lists the day\'s required checks',req);
await sleep(5000);
ok(await ev("!document.querySelector('#daycard').hidden"),'day card is still there 5s later (waits for the player)');
await ev("document.querySelector('#dcGo').click()");await sleep(700);
ok(await ev("document.querySelector('#daycard').hidden"),'BEGIN starts the day');
// ---- toasts last ----
await ev("toast('TEST','a toast that should stay','inbox')");await sleep(8000);
ok(await ev("[...document.querySelectorAll('#toasts .toast')].some(t=>t.textContent.includes('should stay'))"),'a toast is still on screen after 8s');
// ---- click mode: one bubble, then it waits ----
await open('about:blank');await open(BASE+'#d=1&still');
await pump("!!document.querySelector('#log .row:not(.me) .cont')",60000,'first bubble waiting');
const n1=await ev("document.querySelectorAll('#log .row:not(.me)').length");
ok(n1===1,'exactly one {name} bubble is on screen',String(n1));
await sleep(20000);
ok(await ev("document.querySelectorAll('#log .row:not(.me)').length")===1&&await ev("!!document.querySelector('#log .row:not(.me) .cont')"),'with no input for 20s the next line has NOT started; the ▼ is showing');
await key(' ');
await waitFor("document.querySelectorAll('#log .row:not(.me)').length>=2",15000,'next bubble');
ok(true,'one press continues to the next line');
// AUTO text mode advances by itself
await ev("settings.advance='auto'");
const before=await ev("document.querySelectorAll('#log .row:not(.me)').length");
let moved=true;try{await waitFor("document.querySelectorAll('#log .row:not(.me)').length>"+before+"||document.querySelectorAll('#choices .ready, #choices .choice').length>0",40000,'auto progress')}catch(e){moved=false}
ok(moved,'AUTO mode keeps going with no input at all');
ok(await ev("settings.advance==='auto'"),'setting is the documented "advance" key');
// ---- phone: stays until NEXT, Space only fast-forwards ----
await open('about:blank');await open(BASE+'#phone=thread&live');
await waitFor("!document.querySelector('#phone').hidden",15000,'phone');
await sleep(2500);await key(' ');                      // fast-forward the typing
await waitFor("document.querySelector('#phNote').textContent.length>10",8000,'narration');
const note=await ev("document.querySelector('#phNote').textContent");
ok(/deleted it/.test(note),'narration says what happened',note);
ok(await ev("!document.querySelector('#phone').hidden"),'Space fast-forwarded the beat but did not close the phone');
ok(await ev("document.querySelector('#phNext').classList.contains('pulse')"),'NEXT pulses');
await sleep(8000);
ok(await ev("!document.querySelector('#phone').hidden"),'phone is still up 8s later');
await ev("document.querySelector('#phNext').click()");await sleep(900);
ok(await ev("document.querySelector('#phone').hidden"),'NEXT closes the phone');
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
