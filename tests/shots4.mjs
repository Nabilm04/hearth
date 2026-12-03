// node tests/shots4.mjs [outdir] : PLAN4 review screenshots (interpretation panel, life d1/d4/d7/worst, memory audit, THE STRANGER ending, phone)
import {ev,waitFor,open,done,sleep,shot,send,BASE}from'./drive.mjs';
import {mkdirSync,writeFileSync}from'node:fs';
const out=process.argv[2]||'mockups/plan4';mkdirSync(out,{recursive:true});
const desk=()=>send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
const phone=()=>send('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:2,mobile:true});
const load=async(h,ready)=>{await open('about:blank');await open(BASE+h);await waitFor(ready||"!!document.querySelector('#os')&&!document.querySelector('#os').hidden",25000,h);await sleep(900)};
const OS="!!document.querySelector('#os')&&!document.querySelector('#os').hidden";
const click=sel=>ev(`document.querySelector('${sel}').click()`);
const runEnd=async hash=>{await load(hash,"typeof S!=='undefined'&&!!S");await waitFor("!document.querySelector('#ending').hidden",120000,'ending');await sleep(1200)};

await desk();
/* 1. chat with interpretation */
for(const d of [0,3]){
  await load('#d=4&fake=1&still&app=chat',"S&&typeof Runtime!=='undefined'&&Runtime.el&&"+OS);
  await ev(`document.documentElement.dataset.drift='${d}'`);
  await ev("window.__sc=DAYS[1]();Runtime.lastMsg=T(__sc.body[__sc.body.length-1]);void Runtime.turn(__sc.options,{mode:'full',ctx:__sc.ctx,msg:Runtime.lastMsg})");
  await waitFor("document.querySelectorAll('.rtTool').length>0",20000,'tools');
  for(const t of ['analyze_sentiment','recall_memory']){await click(`.rtTool[data-tool="${t}"]`);await waitFor(`document.querySelector('.rtTool[data-tool="${t}"]').classList.contains('done')`,15000,t)}
  await waitFor("!document.querySelector('#rtInt').disabled",10000,'int enabled');
  await click('#rtInt');
  await waitFor("!document.querySelector('#rtInterp').hidden&&document.querySelectorAll('.rtThinkLine').length>=2",30000,'interp');
  await sleep(2500);
  await ev("document.querySelector('#rtInterp').scrollIntoView({block:'center'})");await sleep(400);
  await shot(`${out}/chat-interpret-d${d}.png`);
}
/* 5. phone */
await phone();
await load('#d=3&fake=1&app=chat&still&noanim');await shot(`${out}/phone-chat.png`);
await load('#d=3&fake=1&app=life&still&noanim');await sleep(500);await shot(`${out}/phone-life.png`);
await desk();

/* 2. life d1/d4/d7 + worst from a hook run (room snapshots saved at the end of each day) */
await runEnd('#d=1&auto=hook&noanim');
const snaps=JSON.parse(await ev("JSON.stringify([1,4,7].map(n=>{const l=S.log[n-1];return l&&l.snap&&l.snap.room||null}))"));
const lifeShots=[];
for(const [i,n] of [1,4,7].entries()){
  if(snaps[i]){writeFileSync(`${out}/life-d${n}.png`,Buffer.from(snaps[i].split(',')[1],'base64'));lifeShots.push(n+':snapshot')}
}
await ev("document.querySelector('#ending').hidden=true;goApp('life')");await sleep(1500);
await shot(`${out}/life-worst.png`);
for(const n of [1,4,7]) if(!snaps[[1,4,7].indexOf(n)]){
  await load(`#d=${n}&fake=1&app=life&still&noanim`);await sleep(500);await shot(`${out}/life-d${n}.png`);lifeShots.push(n+':fake');
}
console.log('life sources',lifeShots.join(' '));

/* 3+4. blind run: memory audit and THE STRANGER */
let title='';
for(let t=0;t<3;t++){
  await runEnd('#d=1&auto=blind&noanim');
  await ev("document.querySelector('#nx').click()");await sleep(400);await ev("document.querySelector('#nx').click()");await sleep(600);
  title=await ev("document.querySelector('#ending').textContent.slice(0,300)");
  if(/STRANGER/i.test(title))break;
}
console.log('ending page 3:',title.replace(/\s+/g,' '));
await ev("document.querySelector('#ending').scrollTop=0;document.querySelector('#ending .sheet')&&(document.querySelector('#ending .sheet').scrollTop=0)");await sleep(300);
await shot(`${out}/ending-stranger.png`);
await ev("document.querySelector('#ending').hidden=true;arch.sel=7;renderLogs();goApp('logs')");await sleep(1200);
await ev("(document.querySelector('#memAudit').previousElementSibling.previousElementSibling||document.querySelector('#memAudit')).scrollIntoView({block:'start'})");await sleep(500);
await shot(`${out}/logs-audit.png`);
console.log(done().join('\n')||'no console errors');process.exit(0);
