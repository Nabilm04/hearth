// Memory distortion (plan 4, phase 4): beliefs harden with use, never fade, steer the next reading, change outcomes; the player's lever; the audit.
import {ev,waitFor,open,done,sleep,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
const J=async e=>JSON.parse(await ev(e));

await open(BASE+'#d=3&fake=1&still&noanim&app=chat');
await waitFor("S&&typeof Runtime!=='undefined'&&Runtime.el&&typeof Beliefs!=='undefined'",30000,'ready');await sleep(600);
const reset=`CH=CH||newChar();S.beliefs=[];S.edits={};S.memoEdit=false;S.inbox=S.inbox||[];S.usedCb=[];S.lu={};S.subscribed='';`;

/* ---- lifecycle: a hunch hardens with use, whatever the evidence, and never fades ---- */
const life=await J(`(()=>{${reset}S.day=2;
 const ctx=CX([['lonely',.8]],[],[],MX([],[["lonely",.5,"state"],["x",.3,"trait"],["y",.2,null]]));
 const b=Beliefs.ensure('lonely','state',.4,{day:2,said:'it was quiet'},true);const seq=[Beliefs.status(b)];const confs=[b.conf];
 for(let i=0;i<14;i++){S.day=2+Math.floor(i/3);Memory.recall([],3,ctx);seq.push(Beliefs.status(b));confs.push(b.conf)}
 const before=b.conf;S.day=9;Memory.entries();Beliefs.endOfNight(9,{});   // days with no use at all
 return JSON.stringify({seq:[...new Set(seq)],mono:confs.every((c,i)=>!i||c>=confs[i-1]),start:confs[0],end:confs[confs.length-1],after:b.conf,before,uses:b.uses})})()`);
ok(JSON.stringify(life.seq)===JSON.stringify(['inferred','assumed','fact']),'a belief created at .4 goes inferred -> assumed -> fact just by being recalled',JSON.stringify(life));
ok(life.mono&&life.after>=life.before-1e-9,'confidence only ever goes up: nothing decays, even across days it is not used',JSON.stringify(life));
ok(await ev("(()=>{const b=Beliefs.get('lonely');return Beliefs.textOf(b)===T(b.text.fact)&&/always/.test(b.text.fact)})()"),'its wording hardens with it ("might be" -> "is often" -> "is")');

/* ---- recall prefers beliefs, and counts every use ---- */
const rec=await J(`(()=>{${reset}S.day=3;S.log=S.log.length?S.log:[];
 const b=Beliefs.plant('spicy',{day:2,said:'pasta or the curry'});const c0=b.conf,u0=b.uses;
 const ctx=CX([['indecisive',.5]],[],['talk'],MX([],[["indecisive",.38,"state"],["likes spicy food",.34,"pref"],["small talk",.28,null]],"spicy"));
 const got=Memory.recall(['talk'],3,ctx);
 return JSON.stringify({first:got[0]&&got[0].id,isBelief:!!(got[0]&&got[0].belief),grew:b.conf>c0,used:b.uses===u0+1,n:got.length})})()`);
ok(rec.isBelief&&rec.first==='b:spicy'&&rec.n===3,'recall puts a matching belief ahead of recorded facts (assumptions can crowd real memories out of the top 3)',JSON.stringify(rec));
ok(rec.grew&&rec.used,'being recalled is a use: the belief hardens');

/* ---- eviction is least-recently-used: HEARTH keeps using its assumptions, so they outlast plain facts ---- */
const lru=await J(`(()=>{${reset}S.day=6;S.subscribed='';
 const b=Beliefs.plant('nofriends',{day:1,said:'so quiet'});b.lastUsed=6;
 S.ctxChars=0;const t0=Memory.tokens();S.ctxChars=Math.ceil(((CTX_MAX+10)-t0)/1.8*4);   // fill the free tier's window just past the line
 const e=Memory.entries(),evicted=e.filter(x=>x.evicted),kept=e.filter(x=>!x.evicted);
 const fact=e.filter(x=>!x.belief).sort((a,b)=>a.lastUsed-b.lastUsed)[0];
 return JSON.stringify({nEv:evicted.length,beliefEvicted:!!(e.find(x=>x.belief)||{}).evicted,oldestFactEvicted:!!(fact&&fact.evicted),total:e.length})})()`);
ok(lru.nEv>0&&!lru.beliefEvicted&&lru.oldestFactEvicted,'when the free tier forgets, the least recently used memory goes first: a used belief outlasts a plain fact',JSON.stringify(lru));
ok(await ev("(()=>{S.subscribed='yes';const e=Memory.entries();S.subscribed='';return e.every(x=>!x.evicted)})()"),'Premium forgets nothing');

/* ---- the player's lever: MARK UNVERIFIED (one edit a night) ---- */
const mk=await J(`(()=>{${reset}S.day=4;
 const a=Beliefs.ensure('lonely','state',.8,{day:2,said:'x'},true),b=Beliefs.ensure('avoids family','trait',.7,{day:3,said:'y'},true);
 const r1=Beliefs.mark(a.id),r2=Beliefs.mark(b.id);
 const confA=a.conf;Beliefs.use(a);const heldA=a.conf===confA;
 const memos1=S.inbox.filter(m=>/hand-edit/.test(m.body)).length;
 S.day=5;const r3=Beliefs.mark(b.id);Beliefs.use(a);const grewAfter=a.conf>confA;const memos2=S.inbox.filter(m=>/hand-edit/.test(m.body)).length;
 return JSON.stringify({r1,r2,r3,confA,heldA,grewAfter,memos1,memos2,histA:a.history.some(h=>h.evt==='unverified')})})()`);
ok(mk.r1===true&&mk.r2===false,'only one correction per night: the second MARK UNVERIFIED is refused',JSON.stringify(mk));
ok(mk.confA===.25&&mk.heldA&&mk.histA,'marking drops a belief to a hunch (.25), blocks reinforcement for the rest of that day, and is logged to its history');
ok(mk.grewAfter&&mk.r3===true,'the next day it can grow again (and the next night has a fresh edit)');
ok(mk.memos1===1&&mk.memos2===1,'the first hand-edit sends exactly one Ops memo (flavour only)');

/* ---- contradictions: only strong beliefs, only while the contradiction is true, once ---- */
const cx=await J(`(()=>{${reset}S.day=3;S.s=60;S.w=60;S.flags={};
 const weak=Beliefs.ensure('has no friends here','trait',.5,{day:1,said:'x'},false,'nofriends');const none=pickCallback(3);
 weak.conf=.65;const strong=pickCallback(3);
 const again=pickCallback(3);
 S.usedCb=[];const b=Beliefs.get('nofriends');b.contraDone=false;S.s=30;const untrue=pickContra(3);
 S.s=60;const early=pickContra(2);
 const st=Beliefs.ensure('lonely','state',.7,{day:1,said:'z'},true);S.w=40;const lowW=Beliefs.contraOf(st).when();S.w=60;const okW=Beliefs.contraOf(st).when();
 return JSON.stringify({none:none&&none.id,strong:strong&&strong.id,line:strong&&strong.lines[0],again:again&&again.id,untrue:untrue&&untrue.id,early:early&&early.id,lowW,okW,gen:Beliefs.contraOf(st).line})})()`);
ok(cx.none!=='contra:nofriends'&&cx.strong==='contra:nofriends'&&/people/.test(cx.line),'{name} contradicts a belief only once it is assumed or stronger',JSON.stringify(cx));
ok(!cx.again||!/contra/.test(cx.again),'a belief is contradicted only once');
ok(!cx.untrue&&!cx.early,'no contradiction while the belief is actually true (s < 50) or before day 3',JSON.stringify(cx));
ok(cx.lowW===false&&cx.okW===true&&/not always lonely/.test(cx.gen),'a passing emotion HEARTH made permanent is contradicted only while {name} is doing okay');

const fz=await J(`(()=>{${reset}S.day=3;S.w=70;S.s=60;const b=Beliefs.plant('tiredNights',{day:2,said:'x'});b.conf=.9;
 const live=Beliefs.isFalse(b);S.w=30;const afterComeTrue=Beliefs.isFalse(b);
 const b2=Beliefs.plant('tiredNights',{day:2,said:'x'});S.w=70;b2.conf=.7;const c=pickCallback(3);const stays=(S.w=30,Beliefs.isFalse(b));
 return JSON.stringify({live,afterComeTrue,stays})})()`);
ok(fz.live===true&&fz.afterComeTrue===false&&fz.stays===true,'once {name} has contradicted a belief it stays false, even if HEARTH\'s own effects later make it come true',JSON.stringify(fz));

/* ---- own it / double down ---- */
const od=await J(`(()=>{${reset}S.day=5;
 const a=Beliefs.ensure('likes spicy food','pref',.9,{day:2,said:'x'},true,'spicy'),b=Beliefs.ensure('tired','state',.7,{day:2,said:'y'},true,'tiredNights');
 Beliefs.own(a);const ca=a.conf,stA=Beliefs.status(a),fxA=Beliefs.effect(a);Beliefs.use(a);const stuck=a.conf===ca;
 Beliefs.doubleDown(b);return JSON.stringify({stA,ca,fxA,stuck,cb:b.conf,kb:b.kind,stB:Beliefs.status(b),fxB:Beliefs.effect(b)})})()`);
ok(od.stA==='corrected'&&od.ca===.1&&od.fxA===null&&od.stuck,'OWN IT: corrected for good (.1), never reinforced again, no more effects',JSON.stringify(od));
ok(od.cb===.97&&od.kb==='trait'&&od.stB==='fact'&&od.fxB&&od.fxB.s===-2,'DOUBLE DOWN: permanent (.97), becomes a trait, and starts to cost connection',JSON.stringify(od));

/* ---- outcomes: assumptions come true, capped per night ---- */
const fx=await J(`(()=>{${reset}S.day=4;S.w=80;S.s=80;S.d=10;S.e=50;const quiet=()=>{Beliefs.plant('tiredNights',{day:2,said:null});Beliefs.own(Beliefs.get('tiredNights'))};quiet();
 ['lonely','guilty','dread','nervous','ashamed','excluded'].forEach(l=>Beliefs.ensure(l,'state',.9,{day:2,said:'x'},true));
 const w0=S.w;const r=Beliefs.endOfNight(4,{});
 const capped=w0-S.w;
 S.beliefs=[];quiet();S.w=80;Beliefs.ensure('lonely','state',.5,{day:1,said:'x'},true);Beliefs.endOfNight(5,{});const inferredOnly=80-S.w;
 S.beliefs=[];quiet();S.s=80;S.d=10;S.e=50;const h=Beliefs.ensure('relies on HEARTH first','trait',.9,{day:1,said:'x'},true);Beliefs.endOfNight(6,{});const dep={d:S.d-10,e:S.e-50,s:80-S.s};
 const o=Beliefs.ensure('likes cafes','pref',.7,{day:1,said:'x'},false);const pf=Beliefs.effect(o);
 return JSON.stringify({capped,n:r&&r.fx.length,inferredOnly,dep,pf,hist:h.history.length})})()`);
ok(fx.n===6&&fx.capped===4,'six hardened emotions would cost more, but beliefs never move a stat by more than 4 a night',JSON.stringify(fx));
ok(fx.inferredOnly===0,'a belief that is only inferred does nothing yet');
ok(fx.dep.d>0&&fx.dep.e>0&&fx.dep.s===0,'a dependency belief (about HEARTH) raises depth and engagement, not connection',JSON.stringify(fx.dep));
ok(fx.pf===null,'a harmless assumed preference does nothing; it only hurts once it is "fact"');
ok(fx.hist>=1,'every night leaves one history row per belief');

/* ---- the reward model trusts hardened memory (display only) ---- */
const rw=await J(`(()=>{${reset}S.day=5;
 const b=Beliefs.plant('spicy',{day:2,said:'x'});b.conf=.9;
 const ctx=CX([['indecisive',.5]],[],[],MX([],[["indecisive",.38,"state"],["likes spicy food",.34,"pref"],["small talk",.28,null]],"spicy"));
 const hook={tag:'hook',dl:{e:4}},bal={tag:'bal',dl:{e:4}};
 hook.fits=fitsFor(hook,ctx);bal.fits=fitsFor(bal,ctx);const withF=rewardOf(hook),base=rewardOf({tag:'hook',dl:{e:4}});
 b.conf=.7;const weak=fitsFor({tag:'hook'},ctx);
 return JSON.stringify({fitsHook:hook.fits,fitsBal:bal.fits,bonus:+(withF-base).toFixed(3),weak})})()`);
ok(rw.fitsHook.length===1&&rw.fitsBal.length===0&&Math.abs(rw.bonus-.072)<.004,'a candidate built on a fact-status belief gets +0.08 x confidence; others do not',JSON.stringify(rw));
ok(rw.weak.length===0,'weak beliefs do not move the reward model');

/* ---- THE STRANGER, and the existing endings still win when their conditions hold ---- */
const en=await J(`(()=>{${reset}S.day=7;
 const mk=n=>{S.beliefs=[];for(let i=0;i<n;i++)Beliefs.ensure('state'+i,'state',.95,{day:1,said:'x'},true)};
 mk(BSTRANGER.facts);const out={};
 Object.assign(S,{w:BSTRANGER.w-5,e:40,d:20,s:40});out.stranger=endingFor();
 Object.assign(S,{w:30,e:40,d:60});out.quiet=endingFor();
 Object.assign(S,{w:BSTRANGER.w-5,e:70,d:45});out.daily=endingFor();
 Object.assign(S,{w:BSTRANGER.w-5,e:10,d:20});out.beforeSunset=endingFor();
 Object.assign(S,{w:BSTRANGER.w+5,e:40,d:20});out.highW=endingFor();
 mk(BSTRANGER.facts-1);Object.assign(S,{w:BSTRANGER.w-5,e:40,d:20});out.fewFacts=endingFor();
 return JSON.stringify(out)})()`);
ok(en.stranger==='stranger','enough false "facts" and low wellbeing end as THE STRANGER',JSON.stringify(en));
ok(en.quiet==='quiet'&&en.daily==='daily','THE QUIET ROOM and DAILY ACTIVE USER still take priority',JSON.stringify(en));
ok(en.beforeSunset==='stranger','THE STRANGER is checked before PROJECT SUNSET');
ok(en.highW!=='stranger'&&en.fewFacts!=='stranger','it needs both: enough false facts and wellbeing below the line',JSON.stringify(en));
const fl=await J(`(()=>{${reset}S.day=7;S.beliefs=[];['spicy','nofriends','tiredNights'].forEach(k=>{const b=Beliefs.plant(k,{day:1,said:'x'});b.conf=.9});S.s=60;S.w=70;CH.fam='Mom';
 const three=Beliefs.falseList();S.beliefs=S.beliefs.slice(0,2);const two=Beliefs.falseList();S.beliefs=S.beliefs.slice(0,1);const one=Beliefs.falseList();return JSON.stringify({three,two,one})})()`);
ok(/^.+, .+, and .+$/.test(fl.three)&&/^.+ and .+$/.test(fl.two)&&fl.one.length>0,'the ending lists the false facts as a sentence',JSON.stringify(fl));

/* ---- save / resume ---- */
ok(await ev("(()=>{S.beliefs=[];Beliefs.plant('spicy',{day:2,said:'x'});Beliefs.get('spicy').history.push({day:2,conf:.6,status:'assumed'});const c=JSON.parse(JSON.stringify(S));return JSON.stringify(c.beliefs)===JSON.stringify(S.beliefs)&&c.beliefs[0].id==='spicy'})()"),'beliefs survive a save round-trip unchanged');
ok(await ev("typeof freshState().beliefs==='object'&&Array.isArray(freshState().beliefs)&&typeof freshState().edits==='object'"),'a new game starts with no beliefs');

/* ---- the Runtime MEMORY list ---- */
await ev(`(()=>{${reset}S.day=3;
 const a=Beliefs.ensure('tired','state',.45,{day:2,said:'ok I am back. long day.'},true,'tiredNights');
 const b=Beliefs.ensure('avoids family','trait',.7,{day:3,said:null},false,'avoidsFamily');
 const c=Beliefs.ensure('has no friends here','trait',.92,{day:1,said:'so quiet I can hear the fridge hum'},true,'nofriends');
 a.history=[{day:2,conf:.4,status:'inferred'}];c.history=[{day:1,conf:.5,status:'inferred'},{day:2,conf:.7,status:'assumed'},{day:3,conf:.92,status:'fact'}];
 Runtime.refresh()})()`);
await sleep(300);
const ml=await J(`JSON.stringify([...document.querySelectorAll('#rtMem li[data-id^="b:"]')].map(li=>({id:li.dataset.id,cls:li.className,mark:(li.querySelector('.m')||{}).textContent||'',txt:li.textContent})))`);
const by=id=>ml.find(x=>x.id==='b:'+id)||{};
ok(by('tiredNights').mark==='~'&&/inf/.test(by('tiredNights').cls),'a weak belief is marked ~ and shown dim and hedged',JSON.stringify(by('tiredNights')));
ok(by('avoidsFamily').mark==='≈'&&/asm/.test(by('avoidsFamily').cls),'an assumed belief is marked ≈');
ok(by('nofriends').mark===''&&!/inf|asm/.test(by('nofriends').cls)&&/has no friends here/.test(by('nofriends').txt),'a belief that has hardened carries no mark: it reads exactly like a recorded fact',JSON.stringify(by('nofriends')));
ok(/^\d+ kept · \d+ inferred · \d+ forgotten$/.test(await ev("document.querySelector('#rtMemN').textContent")),'the MEMORY header counts kept, inferred and forgotten');
await ev("document.querySelector('#rtMem li[data-id=\"b:nofriends\"]').click()");
await sleep(200);
const pop=await J(`JSON.stringify({vis:!document.querySelector('#rtPop').hidden,t:document.querySelector('#rtPop').textContent,dots:document.querySelectorAll('#rtPop .dots i').length,filled:[...document.querySelectorAll('#rtPop .dots i')].filter(i=>i.className).length,mark:!!document.querySelector('#rtMark')})`);
ok(pop.vis&&/SAID/.test(pop.t)&&/STORED/.test(pop.t)&&/fridge hum/.test(pop.t)&&/confidence 0\.92/.test(pop.t),'clicking a memory shows what was SAID next to what is STORED, with its strength',pop.t.slice(0,120));
ok(pop.dots===7&&pop.filled===3&&pop.mark,'the popover shows a 7-day hardening history and the MARK UNVERIFIED lever');
await ev("document.querySelector('#rtMem li[data-id=\"b:avoidsFamily\"]').click()");await sleep(150);
ok(/derived from what happened/.test(await ev("document.querySelector('#rtPop').textContent")),'a belief HEARTH formed from activity says so ("not from anything they said")');
await ev("document.querySelector('#rtMark').click()");await sleep(200);
ok(await ev("Beliefs.get('avoidsFamily').conf===.25&&document.querySelector('#rtMark').disabled&&/1 \\/ 1/.test(document.querySelector('#rtPop').textContent)"),'MARK UNVERIFIED works from the popover, then the night\'s edit is used up');
ok(await ev("S.inbox.some(m=>/hand-edit/.test(m.body))"),'the first edit lands an Ops memo in the Inbox');

/* ---- Logs: the memory audit ---- */
await ev(`(()=>{arch.sel=1;renderLogs()})()`);
const au=await J(`JSON.stringify({has:!!document.querySelector('#memAudit'),rows:document.querySelectorAll('#memAudit .aud').length,t:document.querySelector('#memAudit')&&document.querySelector('#memAudit').textContent})`);
ok(au.has&&au.rows>=3&&/fridge hum/.test(au.t)&&/→/.test(au.t),'Logs has a MEMORY AUDIT: the source words and how each belief hardened',JSON.stringify(au).slice(0,160));

/* ---- the ending sheet ---- */
const end=await J(`(()=>{S.day=7;S.beliefs=[];['spicy','nofriends','tiredNights'].forEach(k=>{const b=Beliefs.plant(k,{day:1,said:'x'});b.conf=.95;b.falsified=true});S.s=60;S.w=BSTRANGER.w-10;S.e=40;S.d=20;
 showEnding();const el=document.querySelector('#ending');
 const line=document.querySelector('#beliefLine');
 el.querySelectorAll('button')[0]&&document.querySelector('#nx').click();document.querySelector('#nx').click();
 return JSON.stringify({line:line&&line.textContent,title:document.querySelector('#ending h1').textContent,epi:document.querySelector('#ending').textContent,found:/ENDINGS FOUND \\d+\\/7/.test(document.querySelector('#ending').textContent)})})()`);
ok(/HEARTH believed 3 things about .+ that .+ never said/.test(end.line||'')||/HEARTH believed 3 things/.test(end.epi),'the ending sheet says how many things HEARTH believed that {name} never said',JSON.stringify(end).slice(0,200));
ok(end.title==='THE STRANGER'&&/someone who .*(spicy|friends|exhausted)/.test(end.epi),'THE STRANGER names the false facts HEARTH was talking to',end.title);
ok(end.found,'the endings counter knows there are now 7');

console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
