import {ev,waitFor,key,open,done,sleep,pump,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
const dayUrl=(d,extra='')=>BASE+`#d=${d}&e=50&w=50&dep=20&s=40&fake=1&still${extra}`;

// ---------- Life: a real dwell, not a glance ----------
await open(dayUrl(3));
await pump("!!document.querySelector('#gdGo')",90000,'day 3 guide (life)');
ok(await ev("!document.querySelector('#gdSkip')"),'there is no skip link on the guide prompt');
ok(await ev("document.querySelector('#gdGo .gh').textContent.includes('LIFE')"),'prompt says what to do (spend a moment in LIFE)');
await ev("goApp('life')");await sleep(700);await ev("goApp('chat')");await sleep(200);
ok(await ev("document.querySelector('#gdGo').disabled&&!Checks.done('life')"),'a quick visit (0.7s) does not count');
// the tab being hidden pauses the timer
await ev("goApp('life')");await sleep(500);
const w0=await ev("Checks.dw.life");
await ev("Object.defineProperty(document,'visibilityState',{get:()=>'hidden',configurable:true})");await sleep(1200);
const w1=await ev("Checks.dw.life");
await ev("delete document.visibilityState");
ok(Math.abs(w1-w0)<.15,'dwell timer pauses while the tab is hidden ('+w0.toFixed(1)+' → '+w1.toFixed(1)+')');
const ring=await ev("document.querySelector('.dk[data-app=\"life\"]').classList.contains('chk')");
ok(ring,'the dock icon shows a progress ring while checking');
await sleep(3000);
ok(await ev("Checks.done('life')"),'3 seconds in Life completes the check');
ok(await ev("document.querySelector('.dk[data-app=\"life\"]').classList.contains('checked')"),'dock icon shows ✓');
ok(await ev("[...document.querySelectorAll('#toasts .toast')].some(t=>t.textContent.includes('CHECKED'))"),'a CHECKED toast appears');
await ev("goApp('chat')");await sleep(200);
ok(await ev("!document.querySelector('#gdGo').disabled"),'returning to Chat unlocks CONTINUE');
await ev("document.querySelector('#gdGo').click()");

// ---------- the night can't end until today's checks are done ----------
for(let i=0;i<300;i++){
  const st=await ev("({gate:!!document.querySelector('#choices .choice.gate'),g:!!document.querySelector('#gdGo'),ch:document.querySelectorAll('#choices .choice').length})");
  if(st.gate)break;
  if(st.g){await ev("goApp('profile')");await sleep(3400);await ev("goApp('chat')");await sleep(200);await ev("document.querySelector('#gdGo').click()")}
  else if(st.ch===3||st.ch===2){await sleep(900);await key('1')}
  else{try{await ev("(()=>{const g=document.querySelector('#dcGo'),d=document.querySelector('#daycard');if(g&&!g.hidden&&!d.hidden)g.click()})()")}catch(e){}await key(' ')}
  await sleep(250);
}
await sleep(700);
ok(await ev("document.querySelector('#choices .choice.gate').classList.contains('locked')"),'END THE NIGHT is locked (memo not read)');
const hint=await ev("document.querySelector('#choices .gate .gh').textContent");
ok(/memo/.test(hint),'the gate lists what is missing',hint);
await key('Enter');await sleep(300);
ok(await ev("document.querySelector('#night').hidden&&!!document.querySelector('#choices .choice.gate')"),'Enter on a locked gate does nothing');
await ev("document.querySelector('#choices .choice.gate').click()");await sleep(300);
ok(await ev("document.querySelector('.dk[data-app=\"inbox\"]').classList.contains('need')"),'clicking the locked gate pulses the missing app');
await ev("goApp('inbox')");await sleep(300);
ok(await ev("Checks.done('memo')"),"opening today's memo completes the memo check");
await ev("goApp('chat')");await sleep(300);
ok(await ev("!document.querySelector('#choices .choice.gate').classList.contains('locked')"),'the gate unlocks once everything is checked');
await key('Enter');
await waitFor("!document.querySelector('#night').hidden",8000,'night');
ok(true,'...and the night can then end');

// ---------- Inbox (day 2): the memo itself ----------
await open('about:blank');await open(dayUrl(2));
await pump("!!document.querySelector('#gdGo')",90000,'day 2 guide (inbox)');
ok(await ev("document.querySelector('#gdGo .gh').textContent.includes('memo')"),'day 2 guide asks for the memo');
await ev("goApp('inbox')");await sleep(500);
ok(await ev("Checks.done('memo')&&S.inbox.some(m=>m.kind==='memo'&&m.day===2&&m.read)"),"today's memo was actually opened");
// ---------- Logs (day 6): pick another day ----------
await open('about:blank');await open(dayUrl(6));
await pump("!!document.querySelector('#gdGo')",90000,'day 6 guide (logs)');
await ev("goApp('logs')");await sleep(3500);
ok(await ev("!Checks.done('logs')"),'staying in Logs does not count when there is more than one day');
await ev("document.querySelector('.film .dbtn.frame[data-d=\"2\"]').click()");await sleep(300);
ok(await ev("Checks.done('logs')"),'picking another day completes the Logs check');
// ---------- Metrics (day 2): dwell AND the chart has finished drawing ----------
await open('about:blank');await open(BASE+'#d=2&e=50&w=50&dep=20&s=40&fake=1&still&app=metrics');
await waitFor("S&&curApp==='metrics'&&document.querySelector('#spark').width>0",30000,'metrics');
await ev("goApp('chat')");await sleep(300);await ev("goApp('metrics')");
await sleep(1500);
ok(await ev("!Checks.done('metrics')"),'1.5s in Metrics is not enough');
await sleep(2400);
ok(await ev("Checks.done('metrics')&&Checks.chartReady===true"),'3s in Metrics with the chart drawn completes the check');
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
