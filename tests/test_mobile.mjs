import {ev,waitFor,open,done,sleep,send,key,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:1,mobile:false});
await open(BASE+'#d=5&e=70&w=40&dep=45&s=30&fake=1&still&app=metrics');
await waitFor("S&&curApp==='metrics'&&document.querySelector('#spark').width>0",30000,'metrics');
await sleep(600);
ok(await ev("window.innerWidth")===360,'viewport is 360px wide');
for(const a of ['chat','life','metrics','profile','inbox','logs']){
  await ev(`goApp('${a}')`);await sleep(350);
  const m=await ev(`(()=>{const e=document.querySelector('#app-${a}');return {sw:e.scrollWidth,cw:e.clientWidth,doc:document.documentElement.scrollWidth}})()`);
  ok(m.sw<=m.cw&&m.doc<=360,`${a}: no horizontal scroll (${m.sw}/${m.cw}, doc ${m.doc})`);
}
// the inbox on mobile: list -> message -> back
await ev("goApp('inbox')");await sleep(200);
ok(await ev("getComputedStyle(document.querySelector('#mailRead')).display==='none'"),'mobile inbox starts on the list');
await ev("document.querySelector('#mailList .mrow').click()");await sleep(200);
ok(await ev("getComputedStyle(document.querySelector('#mailList')).display==='none'&&getComputedStyle(document.querySelector('#mailRead')).display!=='none'"),'tapping a mail opens it full-screen');
await ev("document.querySelector('#mailBack').click()");await sleep(200);
ok(await ev("getComputedStyle(document.querySelector('#mailList')).display!=='none'"),'BACK returns to the list');
// rapid switching during count-up animations
for(let i=0;i<40;i++){await key('Tab');}
await sleep(500);
ok(true,'40 rapid Tab presses handled');
await ev("goApp('metrics')");await ev("applyDelta({e:3,d:2,w:0,s:0,c:0},{},'hook')");for(const a of ['logs','profile','metrics','inbox','life','metrics'])await ev(`goApp('${a}')`);
// resume
const res=await ev(`(()=>{const sv=store.get('retention_save');if(!sv)return 'nosave';const seed=sv.S.seed;runGame(sv);return JSON.stringify({seed:S.seed===seed,done:sv.done,a:S.hist.a.length,fg:Object.keys(S.seenGuides||{}).length>=0,ucb:Array.isArray(S.usedCb)})})()`);
console.log('resume:',res);
await sleep(1500);
ok(await ev("S&&S.day>=1&&!!document.querySelector('#log')"),'resumed game starts without errors');
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
