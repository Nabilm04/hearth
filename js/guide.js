/* ===== Guidance: nudges the player to look at the other apps and at {name}.
   Goals (a one-line checklist), Guide (a prompt that waits for you to open an app), Coach (first-visit tips),
   continueGate (an explicit "end the night" button) and glance (their room, inline in chat).
   Everything resolves instantly under #auto / #noanim. ===== */

/* ===== Required checks. A "check" is real engagement with an app, not just opening it:
     Life / Metrics / Profile: 3 seconds in the app (paused while the tab is hidden or an overlay is open;
       Metrics also waits for its chart to finish drawing)
     Inbox: today's Ops memo is opened      Logs: pick a different day (or 3 seconds if only one day exists)
   Each day lists what it requires (DAY_REQS). The night can't end, and guide prompts can't be passed, without them. ===== */
const REQ_APP={memo:'inbox',life:'life',metrics:'metrics',profile:'profile',logs:'logs'};
const APP_REQ=Object.fromEntries(Object.entries(REQ_APP).map(([k,a])=>[a,k]));
const REQ_HINT={memo:"read today's memo in INBOX (I)",life:'spend a moment in LIFE (L)',metrics:'spend a moment in METRICS (M)',profile:'spend a moment in PROFILE (P)',logs:'pick another day in LOGS (G)'};
const REQ_DONE={memo:'MEMO',life:'LIFE',metrics:'METRICS',profile:'PROFILE',logs:'LOGS'};
const DWELL=3;
const Checks={
  st:{},dw:{},iv:0,chartReady:false,subs:[],
  skipAll(){return FAST||AUTO},
  need(){return this.skipAll()||!S?[]:(DAY_REQS[S.day]||[]).filter(k=>!this.st[k])},
  done(k){return this.skipAll()||!!this.st[k]},
  on(f){this.subs.push(f)},off(f){this.subs=this.subs.filter(x=>x!==f)},
  emit(){this.subs.slice().forEach(f=>f())},
  reset(){this.st={};this.dw={};this.stop();document.querySelectorAll('.dk').forEach(d=>{d.classList.remove('chk','checked','need');d.style.removeProperty('--p')});this.render();this.emit()},
  stop(){clearInterval(this.iv);this.iv=0},
  ring(k,p){const d=document.querySelector(`.dk[data-app="${REQ_APP[k]}"]`);if(!d)return;d.style.setProperty('--p',p);d.classList.toggle('chk',p>0&&p<1);d.classList.toggle('checked',p>=1)},
  /* called from goApp every time an app opens */
  enter(a){
    this.stop();const k=APP_REQ[a];if(!k||!S||this.st[k]||this.skipAll())return;
    if(k==='memo'){this.checkMemo();return}
    if(k==='logs'&&S.log.length>1)return;          // needs a click on another day (see renderLogs)
    this.dw[k]=this.dw[k]||0;
    this.iv=setInterval(()=>{
      if(document.visibilityState!=='visible'||overlayOpen()||curApp!==a)return;
      this.dw[k]+=.1;this.ring(k,Math.min(1,this.dw[k]/DWELL));
      if(this.dw[k]>=DWELL&&(k!=='metrics'||this.chartReady))this.complete(k);
    },100);
  },
  checkMemo(){if(S&&!this.st.memo&&S.inbox.some(m=>m.kind==='memo'&&m.day===S.day&&m.read))this.complete('memo')},
  complete(k){
    if(this.st[k])return;this.st[k]=true;this.stop();this.ring(k,1);
    if((DAY_REQS[S.day]||[]).includes(k)){toast('CHECKED',REQ_DONE[k]+' ✓',REQ_APP[k]);Sfx.reward('bal')}
    this.render();this.emit();Guide.onCheck(REQ_APP[k]);
  },
  render(){
    const el=$('#goals');if(!el||!S)return;const rq=DAY_REQS[S.day]||[];
    el.innerHTML='<span class="gl">TODAY</span>'+rq.map(k=>`<button class="gi${this.st[k]?' on':''}" data-app="${REQ_APP[k]}" title="Open ${esc(LABELS[REQ_APP[k]])}"><i></i>${esc(REQ_LABEL[k])}</button>`).join('');
  }
};
/* kept so older call sites (reset at the start of a day, ticks from the chat) keep working */
const Goals={reset(){Checks.reset()},tick(){},render(){Checks.render()}};
document.addEventListener('click',e=>{const b=e.target.closest('#goals .gi');if(b)goApp(b.dataset.app)});
function pulseDock(app){bounceDock(app);const d=document.querySelector(`.dk[data-app="${app}"]`);if(!d)return;d.classList.remove('need');void d.offsetWidth;d.classList.add('need');setTimeout(()=>d.classList.remove('need'),1700)}

/* what each day requires the player to check before the night can end (enforced in plan 2, section 5; shown on the day card) */
const DAY_REQS={1:['life'],2:['memo','metrics'],3:['memo','life','profile'],4:['memo','life'],5:['memo','metrics'],6:['memo','logs','life'],7:['memo','life','profile']};
const REQ_LABEL={memo:'Read the memo',life:'Check on {name}',metrics:'Open METRICS',profile:'Open PROFILE',logs:'Open LOGS'};

const COACH={
  life:["{name}'s ROOM","This is {name}'s room. It gets lighter or darker with how they're really doing. The dashboard doesn't show this."],
  metrics:["THE COMPANY'S VIEW","This is what the company sees. Compare 'Wellbeing' here with what you saw in Life."],
  profile:["WHO {name} IS NOW","Who {name} is right now. Rows that changed since you last looked are marked NEW."],
  inbox:["MEMOS FROM THE COMPANY","Memos from the company. They tell you what the company wants. It isn't always what {name} needs."],
  logs:["EVERY NIGHT SO FAR","Every night so far. Compare what you said with how {name} talks now."]
};
const Coach={
  el:null,
  show(a){
    if(!COACH[a]||FAST||AUTO||!S)return;
    S.seenGuides=S.seenGuides||{};if(S.seenGuides[a])return;S.seenGuides[a]=1;
    const el=document.createElement('div');el.className='coach'+(a==='metrics'||a==='inbox'?' pk':'');
    el.innerHTML=`<img src="${hearthyURL(0)}" alt=""><div><b>${esc(COACH[a][0])}</b><span>${esc(COACH[a][1])}</span></div><button class="btn sm">GOT IT</button>`;
    el.querySelector('button').onclick=()=>this.close();
    $('#stage').appendChild(el);this.el=el;
  },
  close(){if(this.el){this.el.remove();this.el=null}}
};

const Guide={
  cur:null,
  /* every app opening feeds the checks; coming back to Chat unlocks a prompt whose check is done */
  visit(a){Checks.enter(a);const g=this.cur;if(g&&a==='chat'&&Checks.done(APP_REQ[g.app]))g.enable()},
  onCheck(app){const g=this.cur;if(g&&g.app===app&&curApp==='chat')g.enable()}
};
function guide(app,text){
  if(FAST||AUTO||!S)return Promise.resolve();
  return new Promise(res=>{
    const key=Object.keys(APPKEY).find(k=>APPKEY[k]===app).toUpperCase(),req=APP_REQ[app];
    const msg=document.createElement('div');msg.className='msg guide';
    msg.innerHTML=`<img src="${hearthyURL(0)}" alt=""><span>${esc(text)}</span>`;
    $('#log').appendChild(msg);scrollLog();Sfx.ping();
    const dk=document.querySelector(`.dk[data-app="${app}"]`),box=$('#choices');
    if(dk)dk.classList.add('guide');
    box.innerHTML=`<button class="choice guidebtn" id="gdGo" disabled><span class="t">CONTINUE &#9654;</span><span class="gh">${esc(REQ_HINT[req])}</span></button>`;   // no skip: the check is the way through
    pendingChoice=true;if(curApp!=='chat'){setBadge('chat','!')}
    const go=$('#gdGo');
    const g=Guide.cur={app,enable(){go.disabled=false;go.querySelector('.gh').textContent='checked ✓'}};
    const iv=setInterval(()=>bounceDock(app),3000);bounceDock(app);
    const kd=e=>{if(e.key==='Enter'&&!go.disabled&&curApp==='chat'&&!overlayOpen())fin()};
    const fin=()=>{
      clearInterval(iv);document.removeEventListener('keydown',kd);if(dk)dk.classList.remove('guide');
      box.innerHTML='';pendingChoice=false;setBadge('chat','');Guide.cur=null;res();
    };
    if(Checks.done(req)&&curApp==='chat')g.enable();
    go.onclick=fin;document.addEventListener('keydown',kd);
  });
}

/* the end of the night: an explicit button that stays locked until today's required checks are done */
function continueGate(label){
  if(FAST||AUTO)return Promise.resolve();
  return new Promise(res=>{
    const box=$('#choices');box.innerHTML=`<button class="choice gate"><span class="t">${esc(label)}</span><span class="gh"></span></button>`;
    pendingChoice=true;if(curApp!=='chat')setBadge('chat','!');
    const b=box.firstChild,hint=b.querySelector('.gh'),t0=Date.now();let kd;
    const upd=()=>{const m=Checks.need();b.classList.toggle('locked',m.length>0);b.setAttribute('aria-disabled',m.length>0?'true':'false');hint.textContent=m.length?m.map(k=>REQ_HINT[k]).join(' · '):'ready'};
    const fin=()=>{Checks.off(upd);document.removeEventListener('keydown',kd);box.innerHTML='';pendingChoice=false;setBadge('chat','');res()};
    const go=()=>{
      if(Date.now()-t0<500)return;
      const m=Checks.need();
      if(m.length){m.forEach(k=>pulseDock(REQ_APP[k]));return}       // locked: point at what's missing
      fin();
    };
    kd=e=>{if(e.key==='Enter'&&curApp==='chat'&&!overlayOpen())go()};
    b.onclick=go;document.addEventListener('keydown',kd);Checks.on(upd);upd();
  });
}

/* their room, right in the chat: what happened to them since last night */
function glance(n){
  const last=S.log[n-2],since=last&&last.since;if(!since)return;
  const el=document.createElement('div');el.className='msg glance';
  const t=(last.time||'').split(' · ')[1]||'';
  el.innerHTML=`<img src="${roomURL(S)}" alt=""><div><small>${esc("{name}'s room")}${t?' · '+esc(t):''}</small><span>${esc(since)}</span></div>`;
  $('#log').appendChild(el);scrollLog();
}
