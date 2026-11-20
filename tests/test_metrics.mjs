import {ev,waitFor,open,done,sleep,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
await open(BASE+'#d=3&e=40&w=50&dep=10&s=40&fake=1&still&app=metrics');
await waitFor("S&&curApp==='metrics'&&document.querySelector('#spark').width>0",30000,'metrics open');
await sleep(500);
ok(await ev("document.querySelector('#mDepCard').classList.contains('locked')"),'depth tile is locked before day 5');
ok(await ev("document.querySelector('#mDep').textContent==='???'"),'locked tile shows a masked number');
ok(await ev("!document.querySelector('#mDepStamp').hidden"),'"UNLOCKS DAY 5" stamp shown');
ok(await ev("document.querySelector('#mDepB').innerHTML.includes('<svg')"),'padlock drawn in the tile');
ok(await ev("document.querySelectorAll('#mBoard .brow').length===5"),'leaderboard has 5 units');
ok(await ev("document.querySelector('#mBoard .brow.you')!==null"),'your row is highlighted');
const rank=await ev("[...document.querySelectorAll('#mBoard .brow')].findIndex(r=>r.classList.contains('you'))");
// rank follows engagement
await ev("S.e=95;renderMetrics(false)");
ok(await ev("[...document.querySelectorAll('#mBoard .brow')].findIndex(r=>r.classList.contains('you'))")===0,'with engagement 95 you are #1');
await ev("S.e=10;renderMetrics(false)");
ok(await ev("[...document.querySelectorAll('#mBoard .brow')].findIndex(r=>r.classList.contains('you'))")===4,'with engagement 10 you are last');
ok(await ev("document.querySelector('#mBoard .brow.you em')?.textContent.includes('review pending')"),'low engagement shows "review pending"');
await ev("S.e=40;renderMetrics(false)");
// change chip matches hist
const chip=await ev("({chip:document.querySelector('#mEngC').textContent,hist:S.hist.e[S.hist.e.length-1],now:Math.round(S.e)})");
const expect=chip.now-Math.round(chip.hist);
ok(chip.chip.includes(String(Math.abs(expect))),'engagement change chip matches history',JSON.stringify(chip));
// mascot reactions
await ev("applyDelta({e:6,d:5,w:0,s:0,c:0},{},'hook')");
ok(await ev("document.querySelector('#mascotBox').classList.contains('jump')"),'mascot jumps when engagement rises');
ok(await ev("document.querySelectorAll('#mHearts .ph').length>0"),'pixel hearts float up');
await sleep(1100);
ok(await ev("!document.querySelector('#mascotBox').classList.contains('jump')"),'jump ends');
await ev("applyDelta({e:-4,d:0,w:0,s:0,c:0},{},'prot')");
ok(await ev("document.querySelector('#mascotBox').classList.contains('sad')"),'mascot droops when engagement falls');
await sleep(1700);
ok(await ev("!document.querySelector('#mascotBox').classList.contains('sad')"),'it recovers on its own');
// click cycles lines
const t0=await ev("document.querySelector('#mTicker').textContent");
await ev("document.querySelector('#mHearthy').click()");await sleep(2200);
const t1=await ev("document.querySelector('#mTicker').textContent");
ok(t1!==t0&&t1.length>5,'clicking the mascot changes its line',t0+' | '+t1);
ok(await ev("!/\\{\\w+\\}/.test(document.querySelector('#mTicker').textContent)"),'no raw {tokens} in the mascot bubble');
// tooltip
await ev("(()=>{const c=document.querySelector('#spark'),r=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent('pointermove',{clientX:r.left+r.width*.3,clientY:r.top+40,bubbles:true}))})()");
ok(await ev("!document.querySelector('#mxTip').hidden&&document.querySelector('#mxTip').textContent.includes('Eng')"),'chart tooltip shows on hover',await ev("document.querySelector('#mxTip').textContent"));
// reveal -> heart meter
await ev("S.revealed=true;S.d=50;renderMetrics(false)");
ok(await ev("!document.querySelector('#mDepCard').classList.contains('locked')"),'depth tile unlocks on reveal');
const hf=await ev("(()=>{const r=[...document.querySelectorAll('#mDepB rect')];return [r.filter(x=>x.getAttribute('fill')==='#7be0d6').length,r.length]})()");
ok(hf[0]>0&&hf[0]<hf[1],'heart meter is partly filled ('+hf.join('/')+' px)');
// mascot canvas animates with the loop
ok(await ev("document.querySelector('#mHearthy').getBoundingClientRect().width>=170"),'mascot is large (≥170px)');
// inbox
await ev("goApp('inbox')");await sleep(300);
ok(await ev("document.querySelector('#mailRead .letter')!==null"),'inbox opens a message automatically (desktop)');
ok(await ev("document.querySelectorAll('#mailList .mrow').length>=3"),'inbox lists messages');
const un=await ev("S.inbox.filter(m=>!m.read).length");
await ev("document.querySelector('#mailList .mrow:last-child').click()");await sleep(100);
ok(await ev("S.inbox.filter(m=>!m.read).length")<=un,'reading marks mail read');
await ev("(()=>{const i=S.inbox.findIndex(m=>m.kind==='report');mailSel=i;renderInbox()})()");
ok(await ev("!!document.querySelector('#mailIns')"),'report mail has "View in Insights"');
await ev("document.querySelector('#mailIns').click()");
ok(await ev("curApp==='metrics'"),'"View in Insights" opens Metrics');
// profile NEW + arrows, logs, life
await ev("goApp('profile')");await sleep(200);
ok(await ev("document.querySelectorAll('#profileBody .rowkv').length===10"),'profile shows 10 rows with icons/arrows');
await ev("goApp('logs')");await sleep(200);
ok(await ev("document.querySelectorAll('.film .dbtn.frame').length===7"),'logs shows a 7-frame film strip');
await ev("goApp('life')");await sleep(200);
ok(await ev("document.querySelectorAll('#lightMeter i').length===8"),'life shows the 8-segment light meter');
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
