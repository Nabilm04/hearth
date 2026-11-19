import {ev,waitFor,key,open,done,sleep,pump,BASE}from'./drive.mjs';
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
await open(BASE+'#d=3&e=50&w=50&dep=20&s=40&fake=1&still');
// ---- guide ----
await pump("!!document.querySelector('#gdGo')",60000,'guide button');
ok(await ev("document.querySelector('#gdGo').disabled"),'guide CONTINUE starts locked');
ok(await ev("document.querySelector('.msg.guide')!==null"),'guide message posted in chat');
await key('Enter');await sleep(200);
ok(await ev("!!document.querySelector('#gdGo')"),'Enter does not bypass a locked guide');
await ev("goApp('inbox')");await sleep(150);await ev("goApp('chat')");
ok(await ev("document.querySelector('#gdGo').disabled"),'visiting another app does not unlock it');
await ev("goApp('life')");await sleep(300);
ok(await ev("!!document.querySelector('.coach')"),'coach card appears on first visit to Life');
await sleep(3300);                                       // a real check takes time in the app
await ev("goApp('chat')");await sleep(150);
ok(await ev("!document.querySelector('#gdGo').disabled"),'returning from Life unlocks CONTINUE');
ok(await ev("[...document.querySelectorAll('#goals .gi.on')].some(g=>g.textContent.includes('Check on'))"),'goals strip ticks "Check on {name}"');
await ev("document.querySelector('#gdGo').click()");
// ---- daytime ask: ready beat, locked choices ----
await pump("!!document.querySelector('#choices .ready')",90000,'ready beat');
ok(true,'"waiting for your reply" beat shown before choices');
await waitFor("document.querySelectorAll('#choices .choice').length===3",5000,'3 choices');
ok(await ev("document.querySelector('#choices').classList.contains('locked')"),'choices are locked right after appearing');
await key('1');await sleep(150);
ok(await ev("document.querySelectorAll('#choices .choice').length===3"),'a premature 1 key does not pick');
await sleep(800);
ok(await ev("!document.querySelector('#choices').classList.contains('locked')"),'choices unlock after ~0.6s');
// ---- skip semantics: pick, then look at the typing of the reply ----
await key('2');
await pump("document.querySelectorAll('#log .row.me').length>=1",20000,'ai reply bubble');
ok(true,'picking with a number key works once unlocked');
const t0=Date.now();
await pump("document.querySelectorAll('#log .row').length>=4",30000,'them reply');
// ---- let it run to the end-of-night gate (skipping with Space) ----
for(let i=0;i<200;i++){
  const st=await ev("({gate:!!document.querySelector('#choices .choice.gate'),g:!!document.querySelector('#gdGo'),ch:document.querySelectorAll('#choices .choice').length,ready:!!document.querySelector('#choices .ready')})");
  if(st.gate)break;
  if(st.g){await ev("goApp('profile')");await sleep(3400);await ev("goApp('chat')");await sleep(200);await ev("document.querySelector('#gdGo').click()")}
  else if(st.ch===3||st.ch===2){await sleep(900);await key('1')}
  else await key(' ');
  await sleep(250);
}
ok(await ev("!!document.querySelector('#choices .choice.gate')"),'END THE NIGHT gate shown after the scene');
await ev("goApp('inbox')");await sleep(300);await ev("goApp('chat')");await sleep(300);   // the memo is still required
ok(await ev("document.querySelector('#night').hidden"),'night screen did NOT start automatically');
await sleep(700);await key('Enter');
await waitFor("!document.querySelector('#night').hidden",8000,'night screen');
ok(true,'Enter on the gate continues to the night screen');
ok(await ev("document.querySelector('#sleepBtn').hidden"),'SLEEP button is delayed');
await sleep(4300);
ok(await ev("!document.querySelector('#sleepBtn').hidden"),'SLEEP button appears after ~4s');
const out=done();console.log(out.length?out.join('\n'):'no console errors');
process.exit(process.exitCode||0);
