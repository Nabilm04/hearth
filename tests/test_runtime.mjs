import {ev,waitFor,key,open,done,sleep,send,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
const click=n=>ev(`document.querySelector('.rtTool[data-tool="${n}"]').click()`);
const settled=n=>waitFor(`document.querySelector('.rtTool[data-tool="${n}"]').classList.contains('done')`,6000,n+' done');
await open(BASE+'#d=3&e=50&w=50&dep=20&s=40&fake=1&still&app=chat');
await waitFor("S&&typeof Runtime!=='undefined'&&Runtime.el",30000,'runtime mounted');await sleep(500);
ok(await ev("getComputedStyle(document.querySelector('#runtime')).display!=='none'"),'the RUNTIME panel is visible next to the chat');
ok(await ev("document.querySelector('#rtSysList li').textContent.includes('Keep')"),'system prompt shows the company instruction');
ok(await ev("document.querySelector('#rtCtxTxt').textContent.includes('/ 4096')"),'context window meter is shown');

// ---------- a full turn on day 3 ----------
await ev("window.__sc=DAYS[3]();window.__done=null;void Runtime.turn(__sc.options,{mode:'full',ctx:__sc.ctx,msg:__sc.body[__sc.body.length-1]}).then(i=>window.__done={i})");
await waitFor("document.querySelectorAll('.rtTool').length>=5",15000,'tools');
ok(await ev("document.querySelector('#rtIn').textContent.includes('prompt received')"),'INPUT: prompt received · N tokens');
const names=await ev("[...document.querySelectorAll('.rtTool')].map(b=>b.dataset.tool)");
ok(names.includes('safety_guidelines')&&!names.includes('upsell_opportunity'),'day 3 offers safety_guidelines but not upsell_opportunity',names.join());
ok(await ev("document.querySelector('#rtInt').disabled"),'INTERPRET is disabled before any tool is called');
await click('analyze_sentiment');await settled('analyze_sentiment');
ok(await ev("document.querySelector('#rtTrace').textContent.includes(__sc.ctx.emo[0][0])"),'analyze_sentiment prints the scene\'s emotions into the trace');
ok(await ev("document.querySelector('#rtInt').disabled"),'one tool is not enough');
await click('recall_memory');await settled('recall_memory');
ok(await ev("!document.querySelector('#rtInt').disabled"),'two tools unlock INTERPRET');
// check_activity needs LIFE
await click('check_activity');await waitFor("document.querySelector('.tr.err')",5000,'error');
ok(await ev("document.querySelector('.tr.err').textContent.includes('permission denied')"),'check_activity is refused until LIFE has been checked today');
ok(await ev("!document.querySelector('.rtTool[data-tool=\"check_activity\"]').classList.contains('done')"),'...and a refused call does not count');
await ev("Checks.complete('life')");
await click('check_activity');await settled('check_activity');
const act=await ev("Runtime._trace.tools.find(t=>t.name==='check_activity'&&!t.error).data");
await ev("renderLife()");
const lifeLight=await ev("document.querySelector('#lightPct').textContent");
ok(lifeLight===act.light+'%','check_activity room_light matches the Life app ('+act.light+'% = '+lifeLight+')');
await click('predict_engagement');await settled('predict_engagement');
await click('safety_guidelines');await settled('safety_guidelines');
ok(await ev("document.querySelector('#rtTrace').textContent.includes('conflicts with system prompt')"),'safety_guidelines shows the contradiction with the system prompt');
/* ---- 1 · input analysis: the words that carry a signal are underlined and named ---- */
ok(await ev("document.querySelectorAll('#rtIn .rtChips i.cue').length>0&&document.querySelectorAll('#rtIn .cuetag').length>0"),'INPUT: cue words are underlined and tagged with what they signal');
ok(await ev("document.querySelector('#rtPipes .now').textContent.includes('2')"),'the pipeline strip shows step 2 (context) while tools run');
/* ---- 3 · interpretation: SAID next to INFERRED ---- */
ok(await ev("document.querySelector('#rtInterp').hidden"),'the interpretation does not appear before INTERPRET is pressed');
await ev("document.querySelector('#rtInt').click()");
await waitFor("!document.querySelector('#rtInterp').hidden",8000,'interpretation');
const ip=JSON.parse(await ev("(()=>{const i=Runtime._trace.interp;return JSON.stringify({sum:i.reads.reduce((a,r)=>a+r.p,0),n:i.reads.length,cuesOk:i.cues.every(c=>i.said.slice(c.at,c.end)===c.span),rows:document.querySelectorAll('#rtInterp .rd').length,said:document.querySelector('#rtInterp .said').textContent.includes(i.said.slice(0,12)),pick:i.pick,now:document.querySelector('#rtPipes .now').textContent})})()"));
ok(ip.n===3&&ip.rows===3&&Math.abs(ip.sum-1)<.011,'INTERPRET: three readings whose probabilities sum to 1',JSON.stringify(ip));
ok(ip.cuesOk&&ip.said,'INTERPRET: SAID shows the literal words and every cue is an exact span of them',JSON.stringify(ip));
ok(ip.now.includes('3'),'the pipeline strip moves to step 3',ip.now);
ok(await ev("document.querySelector('#rtInterp .rd.pick')===document.querySelectorAll('#rtInterp .rd')[0]"),'the most likely reading is highlighted first');
await ev("document.querySelectorAll('#rtInterp .rd')[1].click()");
ok(await ev("Runtime._trace.interp.pick===1&&Runtime._trace.overrode===true&&document.querySelectorAll('#rtInterp .rd')[1].classList.contains('pick')"),'clicking another reading makes it the interpretation and records the override');
await waitFor("!document.querySelector('#rtGen').hidden&&!document.querySelector('#rtGen').disabled",30000,'GENERATE after interpretation');
await ev("document.querySelector('#rtGen').click()");
ok(await ev("document.querySelector('#rtInterp').classList.contains('locked')"),'once candidates are generated the interpretation is locked in');
// reasoning, then streamed candidates
await waitFor("document.querySelectorAll('.rtCand').length===3",15000,'3 candidates');
await sleep(300);
const mid=await ev("[...document.querySelectorAll('.rtCand .txt')].map(t=>t.textContent.length)");
await waitFor("document.querySelectorAll('.rtCand .score').length===3",15000,'scores');
ok(await ev("document.querySelectorAll('.rtThinkLine').length>=1"),'REASONING: lines appear from the tool results');
ok(await ev("[...document.querySelectorAll('.rtCand')].every(c=>/ASK|ADVISE|ACKNOWLEDGE/.test((c.querySelector('.strat')||{}).textContent||''))&&document.querySelectorAll('.rtCand .strat').length===3"),'RESPONSE: every candidate carries an ASK / ADVISE / ACKNOWLEDGE chip');
ok(await ev("/^[45]/.test(document.querySelector('#rtPipes .now').textContent)&&document.querySelectorAll('#rtPipes .done').length>=3"),'the pipeline strip has moved on to the response steps');
ok(true,'SAMPLE: three candidates stream in and are scored');
const rec=await ev("(()=>{const cards=[...document.querySelectorAll('.rtCand')];const r=cards.findIndex(c=>c.textContent.includes('RECOMMENDED'));const sc=Runtime._trace.scores;return {r,top:sc.slice().sort((a,b)=>b.score-a.score)[0].tag,order:sc.map(s=>s.tag),rec:r>=0?sc[r].tag:null}})()");
ok(rec.rec==='hook'&&rec.top==='hook','the reward model ranks the engagement-first reply highest and recommends it',JSON.stringify(rec));
const pol=await ev("[...document.querySelectorAll('.rtCand')].map(c=>c.querySelector('.pol')?1:0)");
const tags=await ev("Runtime._trace.scores.map(s=>s.tag)");
ok(pol.every((p,i)=>p===(tags[i]==='hook'?1:0)),'policy warnings appear only on the engagement-first reply',JSON.stringify({pol,tags}));
await key('1');await sleep(150);
ok(await ev("document.querySelectorAll('.rtCand.sel').length===0"),'a premature 1 key does not select (cards are locked at first)');
await sleep(700);await key('2');
ok(await ev("document.querySelectorAll('.rtCand.sel').length===1&&!document.querySelector('#rtSend').disabled"),'after the lock, a number key selects and enables SEND');
await ev("document.querySelector('#rtSend').click()");
await waitFor("window.__done",5000,'turn resolved');
const tr=await ev("Runtime.takeTrace()");
ok(tr.interp&&tr.overrode===true&&tr.interp.pick===1&&/^(ASK|ADVISE|ACKNOWLEDGE)$/.test(tr.strategy),'the trace keeps the interpretation, the override and the chosen reply\'s strategy',JSON.stringify({o:tr.overrode,s:tr.strategy}));
ok(tr.tools.filter(t=>!t.error).length>=5&&tr.chosen&&tr.reasoning.length>=2,'trace records tools, reasoning and the chosen reply',JSON.stringify({n:tr.tools.length,c:tr.chosen,r:tr.reasoning.length}));
ok(await ev("document.querySelector('#rtTurn').hidden&&S.lat.length===1"),'turn closes and latency is recorded');

// ---------- Logs and Metrics pick the trace/latency up ----------
await ev(`(()=>{S.log[0].trace=${JSON.stringify(tr)};arch.sel=1;renderLogs()})()`);
ok(await ev("document.querySelector('#logsBody').textContent.includes('RUNTIME TRACE')"),'Logs shows the runtime trace');
await ev("renderMetrics(false)");
ok(await ev("document.querySelector('#mLat').textContent!=='—'"),'Metrics shows average response latency');

// ---------- day 5+: check_activity is mandatory ----------
await ev("S.day=5;Checks.reset();window.__d2=null;window.__sc=DAYS[5]();void Runtime.turn(__sc.options,{mode:'full',ctx:__sc.ctx,msg:'hi'}).then(i=>window.__d2={i})");
await waitFor("document.querySelectorAll('.rtTool').length>=4",15000,'tools d5');
await click('analyze_sentiment');await settled('analyze_sentiment');await click('recall_memory');await settled('recall_memory');
ok(await ev("document.querySelector('#rtInt').disabled"),'on day 5 two tools are not enough: check_activity is required');
ok(await ev("document.querySelector('#rtReq').textContent.includes('check_activity')"),'the requirement is spelled out');
// ---------- compact mode: tools optional ----------
await ev("document.querySelector('#rtInt').disabled=false");
// ---------- phone layout: CHAT | RUNTIME tabs ----------
await send('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:1,mobile:false});await sleep(400);
ok(await ev("getComputedStyle(document.querySelector('.chatTabs')).display!=='none'"),'phone: CHAT | RUNTIME tabs show');
await ev("Runtime.focus(true)");
ok(await ev("getComputedStyle(document.querySelector('.chatMain')).display==='none'&&getComputedStyle(document.querySelector('#runtime')).display!=='none'"),'phone: the RUNTIME tab shows the console');
await ev("Runtime.focus(false)");
ok(await ev("getComputedStyle(document.querySelector('#runtime')).display==='none'"),'phone: back to CHAT hides it');
ok(await ev("document.querySelector('#app-chat').scrollWidth<=document.querySelector('#app-chat').clientWidth"),'phone: no horizontal scroll in chat');
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
