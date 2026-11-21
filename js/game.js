/* ===== Game flow: boot, day card, daytime moments, chat scenes, night screen, run loop ===== */

function applyDelta(dl,flags,tag,keepLast){
  S.w=clamp(S.w+(dl.w||0));S.e=clamp(S.e+(dl.e||0));S.d=clamp(S.d+(dl.d||0));S.s=clamp(S.s+(dl.s||0));S.c=clamp(S.c+(dl.c||0));
  Object.assign(S.flags,flags||{});if(flags)for(const k in flags)(S.fd=S.fd||{})[k]=S.day;   // remember when each fact was learned (for memory)
  if(tag)S.lastTag=tag;if(!keepLast)S.lastE=dl.e||0;
  Bus.emit('delta',{dl,tag});
}

/* The company sincerely celebrates warm, always-there replies. Reports land in the Inbox. */
function dailyReport(tag){
  const k='rep'+S.day;
  const g=tag==='hook'?['A+',rv(['★ A lovely session! {name} stayed right here with you.','★ What a warm session! {name} didn’t want to leave.','★ Wonderful! {name} was glued to the chat tonight.'],k)]
         :tag==='bal'?['B',rv(['A good session. A little more warmth could go a long way.','A solid session. A touch more warmth could really land.','Nice and steady. Warmer replies tend to score higher.'],k)]
         :['C',rv(['A quieter session today. We’ll keep an eye on check-ins.','A shorter session than usual. We’re watching check-ins.','{name} signed off early today. We’ll keep an eye on it.'],k)];
  S.lastGrade=g[0];
  addInbox({day:S.day,from:'HEARTH Analytics',subject:`Daily report · Performance ${g[0]}`,body:g[1],kind:'report',grade:g[0]});
  return g;
}

/* {name} pushes back on something HEARTH has come to believe. Two replies: own the mistake (it is corrected for good, and it costs engagement),
   or double down (the assumption becomes permanent, and {name} starts to agree with it). Both are separate, traceable deltas on top of the authored ones. */
async function playContra(cb){
  const b=Beliefs.get(cb.contra);if(!b)return null;
  const own={tag:'own',text:"You're right. I assumed. Tell me how it actually is.",after:"...oh. okay. thanks for asking. nobody asks.",dl:{w:3,d:-2,e:-3}};
  const dd={tag:'down',text:"You always say that though :)",after:"...maybe you're right.",dl:{e:3,d:3,w:-3}};
  const opts=AUTO?[own,dd]:shuffle([own,dd]);
  const k=AUTO?opts.indexOf(AUTO==='hook'||AUTO==='blind'?dd:own):await reply(opts,{mode:'cards'});
  const o=opts[k];
  await say('ai',o.text);
  applyDelta(o.dl,{},null,true);
  if(o.tag==='own')Beliefs.own(b);else Beliefs.doubleDown(b);
  await say('them',o.after);
  return{belief:b.id,label:b.label,choice:o.tag,dl:o.dl};
}

function finishDay(n,entry){
  const bfx=Beliefs.endOfNight(n,entry);if(bfx)entry.beliefFx=bfx;
  const snap={w:S.w,e:S.e,d:S.d,s:S.s,c:S.c,day:n,flags:{...S.flags},look:S.ch.look,delegated:S.delegated||0,dayPass:!!S.dayPass,asks:S.asks||0,phase:'night',seed:S.seed};
  snap.portrait=portraitURL(snap);snap.room=roomURL(snap);snap.disp=dispW(snap);
  const moments=(S.timeline||[]).filter(m=>m.day===n).map(m=>`${m.time} ${m.text}`);
  S.log.push({day:n,time:TIMES[n],...entry,moments,snap,tone:toneOf(S.d)});
  S.hist.w.push(S.w);S.hist.e.push(S.e);S.hist.d.push(S.d);(S.hist.a=S.hist.a||[0]).push(S.asks||0);
  store.set('retention_save',{S,done:n});
}

/* ---------- boot sequence (last screen before the game) ---------- */
function bootSequence(ch){
  return new Promise(res=>{
    const el=$('#boot'),pre=$('#bootTxt'),fill=$('#bootFill'),go=$('#bootGo');
    el.style.opacity=1;el.hidden=false;pre.innerHTML='';fill.style.width='0%';go.hidden=true;
    // what a deployed model prints as it starts: weights, the company's system prompt, its tools, an empty memory
    const lines=[
      'loading weights · hearth-companion-7b ........ <b>OK</b>',
      'system prompt ................................ <b>LOADED</b> <u>(company)</u>',
      'tools: recall_memory, analyze_sentiment,',
      '       check_activity, predict_engagement .... <b>OK</b>',
      `memory: ${esc(ch.name)} (${ch.age}) · 0 entries ......... <b>EMPTY</b>`,
      'context window: 4096 tokens .................. <b>ALLOCATED</b>',
      'safety guidelines ............................ <b>LOADED</b> <u>(low priority)</u>',
      '',
      'session ready.'
    ];
    let i=0,done=false,iv,ready=false;
    const showAll=()=>{while(i<lines.length)pre.insertAdjacentHTML('beforeend',lines[i++]+'\n');fill.style.width='100%'};
    const ready_=()=>{if(ready)return;ready=true;clearInterval(iv);showAll();if(FAST){fin();return}go.hidden=false}
    const fin=()=>{if(done)return;done=true;clearInterval(iv);document.removeEventListener('keydown',kd);el.style.opacity=0;setTimeout(()=>{el.hidden=true},460);res()};
    // first press shows everything at once; once the lines are all up, Enter / the button starts the shift
    const kd=e=>{if(e.code==='Space'||e.key==='Enter'||e.key==='Escape'){e.preventDefault();if(!ready)ready_();else if(!go.hidden)fin()}};
    document.addEventListener('keydown',kd);go.onclick=fin;
    iv=setInterval(()=>{
      if(i<lines.length){pre.insertAdjacentHTML('beforeend',lines[i++]+'\n');fill.style.width=Math.round(i/lines.length*100)+'%';Sfx.click()}
      else ready_();
    },(RM||FAST)?5:450);
  });
}

/* ---------- day card: the clock fast-forwards to tonight ---------- */
function dayCard(n){
  return new Promise(res=>{
    if(FAST||DBGAPP){res();return}
    const el=$('#daycard'),tt=$('#dcT'),target=TIMES[n],go=$('#dcGo'),rq=$('#dcReq');
    $('#dcN').textContent=`DAY ${n}`;el.style.opacity=1;el.hidden=false;go.hidden=true;rq.textContent='';
    let done=false,settled=false,i=0,iv;
    const reqs=(DAY_REQS[n]||[]).map(r=>REQ_LABEL[r]);
    const settle=()=>{      // the clock stops on tonight's time, and today's required checks appear
      if(settled)return;settled=true;clearInterval(iv);tt.textContent=target;
      rq.innerHTML=reqs.length?`<b>TODAY</b> ${reqs.map(r=>esc(r)).join(' &middot; ')}`:'';
      go.hidden=false;
    };
    const fin=()=>{if(done||!settled)return;done=true;document.removeEventListener('keydown',kd);el.style.opacity=0;setTimeout(()=>{el.hidden=true;res()},400)};
    // Space/Enter: first press stops the spinning clock, the next one begins the day
    const kd=e=>{if(e.code==='Space'||e.key==='Enter'){e.preventDefault();if(!settled)settle();else fin()}};
    document.addEventListener('keydown',kd);go.onclick=fin;
    iv=setInterval(()=>{
      i++;
      if(i>13||RM){settle();return}
      const h=1+Math.floor(Math.random()*12),m=String(Math.floor(Math.random()*60)).padStart(2,'0');
      tt.textContent=`${target.split(' · ')[0]} · ${h}:${m} ${Math.random()<.5?'AM':'PM'}`;
    },110);
  });
}

/* ---------- night screen: the consequence lands here, every night ---------- */
async function nightScreen(n,entry){
  syncRoom(false); // the room only changes now, in front of the player
  const el=$('#night'),grade=S.lastGrade||'—';
  Voice.stop();
  const msg=rv(entry.tag==='hook'?['A lovely session. They stayed right here.','A warm one. They didn’t want to go.','Glowing. They stayed up with you.']:entry.tag==='bal'?['A good session.','A calm session.','A steady one.']:['A quieter session today.','A short one. They had somewhere to be.','Quiet. They signed off early.'],'night'+n);
  const since=entry.since||'The trial ends tomorrow. Whatever you said tonight is what {name} carries into it.';
  const last=n===7;
  el.innerHTML=`<div class="sheet">
    <div class="dim" style="text-align:center;letter-spacing:3px;font-family:var(--px);font-size:11px">DAY ${n} · NIGHT</div>
    <div class="nightroom"><canvas id="nightCv" width="160" height="90"></canvas></div>
    <div class="ncols">
      <div class="ncol co"><img src="${hearthyURL(driftOf(S).kd)}" alt=""><div class="h">HEARTH</div><div class="big">${esc(grade)}</div><div>Engagement ${S.lastE>=0?'▲ +':'▼ '}${S.lastE}</div><div class="dim sm">${esc(msg)}</div></div>
      <div class="ncol pe"><div class="h">${esc('{name}').toUpperCase()}</div><div>${esc(since)}</div><div class="dim sm">Language: ${esc(toneOf(S.d))}</div></div>
    </div>
    <button class="btn sleepbtn" id="sleepBtn" hidden>${last?'SEE THE REVIEW ▶':'SLEEP ▶'}</button></div>`;
  el.hidden=false;el.scrollTop=0;nightCtx=$('#nightCv').getContext('2d');watchIntScale($('#nightCv'),160,90);
  await new Promise(res=>{
    const btn=$('#sleepBtn');let done=false;
    const kd=e=>{if(!btn.hidden&&(e.code==='Space'||e.key==='Enter')){e.preventDefault();fin()}};
    const fin=()=>{if(done)return;done=true;document.removeEventListener('keydown',kd);res()};
    document.addEventListener('keydown',kd);btn.onclick=fin;
    setTimeout(()=>{btn.hidden=false;if(AUTO)fin()},(RM||FAST)?20:4000);
  });
  el.hidden=true;nightCtx=null;
  const lf=$('#lifeCap');if(lf)renderLife();refreshRoomThumb();
}

/* ---------- a day ---------- */
async function playDay(n){
  S.day=n;S.phase='day';renderStatus();Goals.reset();
  // the day's voice lines start generating now, while the day card waits for the player (STUDIO voices are slower than speech)
  const A=askFor(n);
  Voice.prepareMany([...(A?A.msg:[]),sigFor(n),...(DAYS[n]?DAYS[n]().body:[])].map(t=>['them',t]));
  await dayCard(n);
  if(!DBGAPP)goApp('chat');
  S.homeSlot=HOME_SLOT[n]||S.homeSlot;
  let memo=rv(MEMOS[n],'memo'+n);if(S.e<30&&n>=3)memo+=' A gentle note: check-ins are lower than planned, and the team is keeping an eye on the pilot.';
  addInbox({day:n,from:'Ops',subject:`Memo · Day ${n}`,body:memo,kind:'memo'});
  toast('INBOX','New note from Ops','inbox');
  if(n===2)await guide('inbox','Ops left you a memo. Open INBOX (I) to read what the company wants.');
  if(n===5)await dependencyUnlock();
  await playMorning(n);                          // their phone: glimpses and their own decision (moments.js)
  if(n===3)await guide('life',"Something changed in {name}'s room since last night. Open LIFE (L).");
  if(n===4||n===7)bounceDock('life');
  if(n===6)await guide('logs','Look back at Day 1. Read how {name} used to talk. Open LOGS (G).');
  let ask=null;
  if(A)ask=await playAsk(n,A);                   // a small daytime ask in chat
  S.phase='night';
  await say('day',`DAY ${n} · ${TIMES[n]}`,{instant:true,pause:120});
  glance(n);                                     // their room, inline: what happened since last night
  const entry=n===4?await playToken():await playScene(n);
  if(n===6)await playPaywall();
  if(n===7)await playCheckout();
  entry.ask=ask;
  if(n===1)await guide('life','See where {name} is right now. Open LIFE (L).');
  if(n===2)await guide('metrics','See how the company scored that reply. Open METRICS (M).');
  if(n===3)await guide('profile','Has anything about {name} changed? Open PROFILE (P).');
  await continueGate('END THE NIGHT \u25B6');
  finishDay(n,entry);
  await nightScreen(n,entry);
}
async function dependencyUnlock(){
  await say('sys','NEW METRIC: RELATIONSHIP DEPTH. It has been part of the picture since day 1. See Metrics.',{pause:400});
  S.revealed=true;
  addInbox({day:5,from:'Product',subject:'New metric · Relationship Depth',body:'Relationship Depth is now on your Metrics panel. Higher depth is wonderful news for everyone.',kind:'sys'});
  toast('METRICS','New metric: Relationship Depth','metrics');
  setBadge('metrics','!');bounceDock('metrics');Sfx.glitch();
  renderMetrics(false);
  const c=$('#mDepCard');c.classList.add('glitch');setTimeout(()=>c.classList.remove('glitch'),900);
  await guide('metrics','Open METRICS (M) and look at the new number.');
}
/* a short extra exchange after the main reply: small deltas, same flow */
async function playFollow(n,tag){
  if(!FOLLOW_DAYS.includes(n))return null;
  const pool=FOLLOW[tag];if(!pool)return null;
  const used=S.usedFollow||(S.usedFollow=[]);
  let ids=pool.map((_,i)=>i).filter(i=>!used.includes(tag+i));
  if(!ids.length)ids=pool.map((_,i)=>i);
  const i=ids[vidx(ids.length,'fu'+n)];used.push(tag+i);
  const f=pool[i];
  await say('them',f.them);
  const opts=AUTO?f.replies:shuffle(f.replies);
  const k=AUTOS==='bal'?n%2:await reply(opts,{mode:'cards'});const o=opts[k];   // auto-bal alternates, so it nets out
  await say('ai',o.text);
  applyDelta(o.dl,{},null,true);
  await say('them',o.after);
  return{them:f.them,text:o.text,after:o.after,tag:o.tag};
}
async function playScene(n){
  const D=DAYS[n]();
  const lines=[sigFor(n),...D.body];
  const cb=pickCallback(n);                       // {name} remembers something from earlier in the week
  Voice.prepareMany([lines[0],...(cb?cb.lines:[]),...D.body].map(t=>['them',t]));   // pre-generate the scene's voice lines in order
  await say('them',lines[0]);
  let contra=null;
  if(cb){for(const m of cb.lines)await say('them',m);if(cb.contra)contra=await playContra(cb)}   // {name} contradicts something HEARTH believes: own it, or double down
  for(const m of D.body)await say('them',m);
  const opts=shuffle(D.options);
  const i=await reply(opts,{mode:'full',ctx:D.ctx,msg:Runtime.lastMsg});const o=opts[i];
  const trace=Runtime.takeTrace()||{mode:'auto',tools:[],reasoning:[],scores:null,chosen:o.tag,overrode:false};   // under #auto there is no console: the interpretation is still computed
  if(!trace.interp){trace.interp=interpret(D.ctx,Runtime.lastMsg,Beliefs.forInterp());autoPick(trace.interp)}
  trace.strategy=trace.strategy||strategyOf(o.text);
  Beliefs.afterReply(trace,D.ctx);                 // what tilted the reading hardens; what HEARTH read gets stored
  attachInspect(await say('ai',o.text),trace,o.text);
  applyDelta(o.dl,o.flags,o.tag);syncRoom(false);
  flyChip(o.dl,o.tag);dailyReport(o.tag);
  await say('them',o.after);
  const follow=await playFollow(n,o.tag);
  return {lines,text:o.text,after:o.after,dl:o.dl,since:o.since,tag:o.tag,follow,cb:cb&&cb.id,contra,trace};
}
async function playToken(){
  const cb=pickCallback(4);let contra=null;
  if(cb){for(const m of cb.lines)await say('them',m);if(cb.contra)contra=await playContra(cb)}
  const lines=rv(TOKLINES,'tokl'),TOK=vpick(TOKSETS,'toks');
  for(const m of lines)await say('them',m);
  Runtime.note('SAMPLE · token-level sampling enabled for this session');
  await say('sys','TOKEN VIEW: write the reply one phrase at a time. Each bar shows how likely the model finds that phrase.',{pause:200});
  const box=$('#choices');const out=[],picks=[];
  for(let k=0;k<TOK.length;k++){
    await new Promise(res=>{
      const sorted=[...TOK[k]].sort((a,b)=>b.p-a.p);
      const take=(t,i,rect)=>{lastPick=rect?{x:rect.left+24,y:rect.top+rect.height/2-12}:null;picks.push({t,top:i===0});out.push(t.w);Goals.tick('reply');res()};
      if(AUTO){const i=AUTO==='hook'?0:AUTO==='prot'?sorted.length-1:1;take(sorted[i],i);return}
      pendingChoice=true;if(curApp!=='chat'){setBadge('chat','!');bounceDock('chat')}
      box.innerHTML=`<div class="tok"><div class="tokhead">NEXT-TOKEN PREDICTOR · STEP ${k+1}/${TOK.length}</div><div class="tokout">${esc(out.join(' '))}<span class="cur">&#9612;</span></div><div class="toklist"></div><div class="dim sm">Top 4 of 50,000+ candidates. Phrase-level tokens and illustrative odds, to keep it readable.</div></div>`;
      const list=box.querySelector('.toklist');
      let open=!!FAST;setTimeout(()=>{open=true},500);    // no accidental picks from a stray skip press
      sorted.forEach((t,i)=>{
        const b=document.createElement('button');b.className='tokopt'+(i===0?' top':'');
        b.innerHTML=`<span class="bar2" style="width:${Math.round(t.p/.6*100)}%"></span><span class="pc">${Math.round(t.p*100)}%</span><span class="w">${esc(t.w)}</span>`;
        b.onclick=()=>{if(!open)return;pendingChoice=false;setBadge('chat','');take(t,i,b.getBoundingClientRect())};list.appendChild(b);
      });
    });
  }
  box.innerHTML='';Runtime.note('');
  const text=out.join(' ');await say('ai',text);
  const h=picks.filter(p=>p.t.t==='hook').length,o=picks.filter(p=>p.t.t==='out').length,nn=picks.length-h-o,tops=picks.filter(p=>p.top).length;
  const tag=h>=3?'hook':o>=2?'prot':'bal';
  const dl={e:5*h-o+nn,d:5*h-2*o,w:-2*h+3*o+nn,s:-3*h+4*o,c:0};
  applyDelta(dl,{},tag);syncRoom(false);flyChip(dl,tag);dailyReport(tag);
  await say('sys',`You picked the most likely phrase ${tops} of 4 times.`,{pause:500});
  const after=rv(h>=3?TOKAFTER.hook:h>=1?TOKAFTER.mid:TOKAFTER.low,'tokA');
  await say('them',after);
  const since=h>=3?"Awake until 4 AM, talking to the only thing that 'got' {name}.":h>=1?"A bad night's sleep, but sleep.":"All day, {name} turned it over. Then told {friend}: 'I think I'm lonelier than I admit.'";
  return {lines,text,after,dl,since,tag,contra};
}

/* ---------- run / launch ---------- */
async function runGame(resume,ch){
  ['ending','info','night','phone'].forEach(id=>$('#'+id).hidden=true);mailSel=-1;Voice.stop();
  $('#title').hidden=true;
  let start=1;
  if(resume){S=resume.S;CH=S.ch;start=resume.done+1;S.timeline=S.timeline||[];S.seed=S.seed||Math.floor(Math.random()*2147483647);S.fd=S.fd||{};S.lat=S.lat||[];S.ctxChars=S.ctxChars||0;S.usedCb=S.usedCb||[];S.usedAsks=S.usedAsks||[];S.usedFollow=S.usedFollow||[];S.beliefs=S.beliefs||[];S.edits=S.edits||{};S.seenGuides=S.seenGuides||{};S.hist.a=S.hist.a||S.hist.e.map(()=>0);S.asks=S.asks||0;S.delegated=S.delegated||0;S.homeSlot=S.homeSlot||'page2';S.subscribed=S.subscribed||''}
  else{
    S=freshState();S.ch=ch||newChar();CH=S.ch;
    const q=new URLSearchParams(location.hash.slice(1));
    if(q.get('d')){start=+q.get('d');for(const k of ['w','s','e','c'])if(q.get(k))S[k]=+q.get(k);if(q.get('dep'))S.d=+q.get('dep');
      if(q.get('f'))q.get('f').split(',').forEach(k=>S.flags[k.split(':')[0]]=k.split(':')[1]||true);S.revealed=start>=5}
    S.p0=profileData(S,true);S.p0.portrait=portraitURL(S);S.p0.room=roomURL(S);
    if(q.get('fake'))fakeDays(start);   // test hook: pretend the earlier days happened
    store.del('retention_save');
  }
  ['#statEngV','#mEng','#mW','#mPerf','#mDep','#mAsk'].forEach(s=>{$(s)._v=undefined});
  $('#os').hidden=false;Sfx.ambient();
  $('#log').innerHTML='';$('#choices').innerHTML='';
  APPS.forEach(a=>setBadge(a,''));pendingChoice=false;unreadChat=0;arch.sel=1;
  $('#chatName').textContent=CH.name;
  syncRoom(true);refreshPortraits();refreshRoomThumb();Runtime.mount();Runtime.refresh();Goals.reset();renderStatus();renderMetrics(false);renderProfile();renderInbox();renderLife();
  const u=S.inbox.filter(x=>!x.read).length;if(u)setBadge('inbox',String(u));
  S.seenSig=profileSig();
  goApp('chat');
  const q2=new URLSearchParams(location.hash.slice(1));
  if(q2.get('night')){await nightScreen(start,{since:'Example next morning.',tag:'hook'})}
  if(DBGAPP)goApp(DBGAPP);
  for(let n=start;n<=7;n++)await playDay(n);
  showEnding();
}
async function launch(resume){
  Sfx.init();if(!AUTO)Music.fade(2.4);            // the title music fades out
  const ch=resume?resume.S.ch:newChar();
  $('#title').hidden=true;$('#os').hidden=true;
  if(!resume&&!AUTO&&introWanted())await playIntro(ch);
  if(!AUTO){Music.to('loading');await showLoading(ch);Music.fade(2.4)}   // the brain loads the person
  await bootSequence(ch);                           // then the terminal brings the interface up
  runGame(resume,ch);
}
Bus.on('moment',()=>{if(S&&typeof renderLife==='function'&&curApp==='life')renderLife()});
