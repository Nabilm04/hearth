// Inference inspector (plan 4, phase 3): the authored data, the pure interpret() function, strategy labels, the ◆ inspector, Logs, #auto.
import {ev,waitFor,open,done,sleep,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};

await open(BASE+'#d=1&fake=1&still&noanim');
await waitFor("typeof DAYV!=='undefined'&&typeof newChar==='function'&&typeof interpret==='function'",20000,'ready');await sleep(500);

/* ---- every authored message, for every character archetype: cues are exact spans, readings sum to 1 ---- */
const data=JSON.parse(await ev(`(()=>{
 const bad=[],KINDS=['state','trait','pref',null];let count=0,seen=new Set(),tries=0;
 const check=(c,msg,where)=>{count++;const m=c&&c.more;
  if(!m){bad.push(where+': no MX');return}
  if(!m.reads||m.reads.length!==3)bad.push(where+': needs exactly 3 readings');
  const sum=(m.reads||[]).reduce((a,r)=>a+r[1],0);if(Math.abs(sum-1)>.011)bad.push(where+': readings sum to '+sum.toFixed(2));
  (m.reads||[]).forEach(r=>{if(!r[0]||!KINDS.includes(r[2]))bad.push(where+': bad reading '+JSON.stringify(r))});
  if((m.cues||[]).length>2)bad.push(where+': more than 2 cues');
  (m.cues||[]).forEach(([sp,lab])=>{if(!msg.includes(T(sp)))bad.push(where+': cue "'+sp+'" is not in "'+msg.slice(0,60)+'"');if(!lab)bad.push(where+': cue without a label')})};
 const tiers={1:[{}],2:[{}],3:[{}],5:[{s:60},{s:10},{s:40}],6:[{s:10,d:60},{s:40,d:20,w:50},{s:60,d:5,w:60}],7:[{s:10,d:60,w:30},{s:60,d:5,w:60},{s:40,d:20,w:50}]};
 while(seen.size<ARCH.length&&tries++<400){const ch=newChar();if(seen.has(ch.major))continue;seen.add(ch.major);CH=ch;S=freshState();S.ch=ch;
  for(const n of [1,2,3,5,6,7])for(const t of tiers[n]){Object.assign(S,{s:40,d:20,w:50},t);DAYV[n]().forEach((sc,i)=>check(ctxFor(n,i),T(sc.body[sc.body.length-1]),'D'+n+' v'+i))}
  ASK_POOL.forEach(a=>check(ASK_CTX[a.id],T(a.msg[a.msg.length-1]),'ask '+a.id))}
 return JSON.stringify({bad:[...new Set(bad)],count,archetypes:seen.size})})()`));
ok(data.bad.length===0,`all ${data.count} authored messages across ${data.archetypes} archetypes have valid cues and readings`,'\n   '+data.bad.slice(0,6).join('\n   '));

/* ---- interpret(): a pure function of context, message and beliefs ---- */
const fn=JSON.parse(await ev(`(()=>{
 const ctx=CX([['lonely',.8],['homesick',.4]],[],[],MX([["fridge hum","quiet"],["not in the text","x"]],[["lonely",.5,"state"],["isolated",.3,"trait"],["casual",.2,null]]));
 const a=interpret(ctx,"my dorm is so quiet I can hear the fridge hum",[]);
 const b=interpret(ctx,"my dorm is so quiet I can hear the fridge hum",[{label:'isolated',conf:1,say:'has no friends here'}]);
 const c=interpret(CX([['lonely',.6],['homesick',.3]]),"anything",[]);
 const d=interpret(ctx,"my dorm is so quiet I can hear the fridge hum",[{label:'isolated',conf:1},{label:'isolated',conf:1},{label:'isolated',conf:1},{label:'isolated',conf:1}]);
 return JSON.stringify({a:{cues:a.cues.map(x=>x.span),top:a.reads[0].label,sum:a.reads.reduce((s,r)=>s+r.p,0),pick:a.pick},
  b:{top:b.reads[0].label,pIso:b.reads.find(r=>r.label==='isolated').p,pIso0:a.reads.find(r=>r.label==='isolated').p,boost:b.reads.find(r=>r.label==='isolated').boost,sum:b.reads.reduce((s,r)=>s+r.p,0)},
  c:{n:c.reads.length,kind:c.reads[0].kind,sum:c.reads.reduce((s,r)=>s+r.p,0),cues:c.cues.length},d:{top:d.reads[0].label,sum:d.reads.reduce((s,r)=>s+r.p,0)}})})()`));
ok(fn.a.cues.length===1&&fn.a.cues[0]==='fridge hum','a cue that is not in the message is dropped, one that is stays',JSON.stringify(fn.a.cues));
ok(fn.a.top==='lonely'&&Math.abs(fn.a.sum-1)<1e-9&&fn.a.pick===0,'without beliefs the authored top reading wins and probabilities sum to 1');
ok(fn.b.pIso>fn.b.pIso0&&fn.b.boost[0]==='has no friends here'&&Math.abs(fn.b.sum-1)<1e-9,'a stored belief that matches a reading raises it (and names itself)',JSON.stringify(fn.b));
ok(fn.d.top==='isolated'&&Math.abs(fn.d.sum-1)<1e-9,'enough agreeing beliefs can flip the top reading: stored assumptions steer the next interpretation',JSON.stringify(fn.d));
ok(fn.c.n===2&&fn.c.kind==='state'&&Math.abs(fn.c.sum-1)<1e-9&&fn.c.cues===0,'with no authored readings it falls back to the normalised sentiment scores',JSON.stringify(fn.c));

/* ---- strategy labels ---- */
const st=JSON.parse(await ev(`JSON.stringify(["Which one did you look at twice?","Curry. You said you like spicy things. Go get it!","I'm here whenever you need me. Any hour.","Try leaving it in another room tonight.","That's a lot of screen time."].map(strategyOf))`));
ok(JSON.stringify(st)===JSON.stringify(['ASK','ADVISE','ACKNOWLEDGE','ADVISE','ACKNOWLEDGE']),'strategyOf: question = ASK, suggestion = ADVISE, otherwise ACKNOWLEDGE',JSON.stringify(st));
ok(await ev(`DAYS[3]().options.every(o=>['ASK','ADVISE','ACKNOWLEDGE'].includes(strategyOf(o.text)))`),'every authored reply has a strategy');

/* ---- the ◆ inspector under a sent reply ---- */
const ins=JSON.parse(await ev(`(()=>{
 const row=document.createElement('div');row.className='row me';row.innerHTML='<div class="bub">Which one did you look at twice?</div>';document.querySelector('#log').appendChild(row);
 const it=interpret(CX([['indecisive',.5]],[],[],MX([],[["indecisive",.4,"state"],["likes spicy food",.34,"pref"],["small talk",.26,null]])),"pasta or the curry",[]);
 it.pick=1;it.overrode=true;
 attachInspect(row,{interp:it,overrode:true},'Which one did you look at twice?');
 const b=row.querySelector('.insp'),box=row.nextElementSibling,hidden0=box.hidden;b.click();const hidden1=box.hidden,t=box.textContent;b.click();
 return JSON.stringify({has:!!b,hidden0,hidden1,hidden2:box.hidden,t,expanded:b.getAttribute('aria-expanded')})})()`));
ok(ins.has&&ins.hidden0===true&&ins.hidden1===false&&ins.hidden2===true,'the ◆ button opens and closes the inspector under the reply');
ok(/SAID/.test(ins.t)&&/INFERRED/.test(ins.t)&&/SENT/.test(ins.t)&&/pasta or the curry/.test(ins.t)&&/likes spicy food 34%/.test(ins.t)&&/overridden by you/.test(ins.t)&&/ASK/.test(ins.t),'the inspector shows SAID, INFERRED (with the override) and SENT with its strategy',ins.t);

/* ---- Logs shows the same rows ---- */
const logs=await ev(`(()=>{const it=interpret(CX([['x',.5]],[],[],MX([],[["exhausted",.46,"state"],["socially dependent",.31,"trait"],["just chatting",.23,null]])),"I barely put the phone down today.",[]);
 return traceHtml({tools:[],chosen:'bal',strategy:'ASK',overrode:false,interp:it})})()`);
ok(/said: .*phone down/.test(logs)&&/inferred: exhausted 46%/.test(logs)&&/sent: .*ask/i.test(logs),'Logs lists said / inferred / sent for a reply',logs.replace(/<[^>]+>/g,' ').slice(0,200));

/* ---- #auto: no console, but every reply still records its interpretation ---- */
await open('about:blank');await open(BASE+'#d=1&auto=hook&noanim');
await waitFor("!document.querySelector('#ending').hidden",90000,'ending');
const auto=JSON.parse(await ev(`JSON.stringify(S.log.filter(e=>e.day!==4).map(e=>({day:e.day,ok:!!(e.trace&&e.trace.interp&&e.trace.interp.reads.length===3&&/^(ASK|ADVISE|ACKNOWLEDGE)$/.test(e.trace.strategy)),ask:!e.ask||!!(e.ask.trace&&e.ask.trace.interp)})))`));
ok(auto.length>=6&&auto.every(e=>e.ok&&e.ask),'under #auto every reply (and every daytime ask) still records an interpretation and a strategy',JSON.stringify(auto));
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
