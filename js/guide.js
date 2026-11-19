/* ===== Guidance: nudges the player to look at the other apps and at {name}.
   Goals (a one-line checklist), Guide (a prompt that waits for you to open an app), Coach (first-visit tips),
   continueGate (an explicit "end the night" button) and glance (their room, inline in chat).
   Everything resolves instantly under #auto / #noanim. ===== */

const Goals={
  st:{memo:false,life:false,reply:false},
  map:{inbox:'memo',life:'life',reply:'reply'},
  reset(){this.st={memo:false,life:false,reply:false};this.render()},
  tick(k){const m=this.map[k];if(m&&!this.st[m]){this.st[m]=true;this.render()}},
  render(){
    const el=$('#goals');if(!el)return;
    el.innerHTML='<span class="gl">TODAY</span>'+[['memo','Read the memo'],['life','Check on {name}'],['reply','Reply']].map(([k,t])=>`<span class="gi${this.st[k]?' on':''}"><i></i>${esc(t)}</span>`).join('');
  }
};

/* what each day requires the player to check before the night can end (enforced in plan 2, section 5; shown on the day card) */
const DAY_REQS={1:['life'],2:['memo','metrics'],3:['memo','life','profile'],4:['memo','life'],5:['memo','metrics'],6:['memo','logs','life'],7:['memo','life','profile']};
const REQ_LABEL={memo:'read the memo',life:'check on {name}',metrics:'open METRICS',profile:'open PROFILE',logs:'open LOGS'};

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
  /* called from goApp: visiting the target app, then returning to Chat, unlocks CONTINUE */
  visit(a){const g=this.cur;if(!g)return;if(a===g.app)g.visited=true;else if(a==='chat'&&g.visited)g.enable()}
};
function guide(app,text){
  if(FAST||AUTO||!S)return Promise.resolve();
  return new Promise(res=>{
    const key=Object.keys(APPKEY).find(k=>APPKEY[k]===app).toUpperCase();
    const msg=document.createElement('div');msg.className='msg guide';
    msg.innerHTML=`<img src="${hearthyURL(0)}" alt=""><span>${esc(text)}</span>`;
    $('#log').appendChild(msg);scrollLog();Sfx.ping();
    const dk=document.querySelector(`.dk[data-app="${app}"]`),box=$('#choices');
    if(dk)dk.classList.add('guide');
    box.innerHTML=`<button class="choice guidebtn" id="gdGo" disabled><span class="t">CONTINUE &#9654;</span><span class="gh">open ${esc(LABELS[app].toUpperCase())} (${key}) first</span></button><button class="linkbtn" id="gdSkip">skip</button>`;
    pendingChoice=true;if(curApp!=='chat'){setBadge('chat','!')}
    const go=$('#gdGo');
    const g=Guide.cur={app,visited:curApp===app,enable(){go.disabled=false;go.querySelector('.gh').textContent='ready'}};
    const iv=setInterval(()=>bounceDock(app),3000);bounceDock(app);
    const kd=e=>{if(e.key==='Enter'&&!go.disabled&&curApp==='chat'&&!overlayOpen())fin()};
    const fin=()=>{
      clearInterval(iv);document.removeEventListener('keydown',kd);if(dk)dk.classList.remove('guide');
      box.innerHTML='';pendingChoice=false;setBadge('chat','');Guide.cur=null;res();
    };
    if(g.visited&&curApp==='chat')g.enable();
    go.onclick=fin;$('#gdSkip').onclick=fin;document.addEventListener('keydown',kd);
  });
}

/* an explicit button instead of jumping straight to the night screen */
function continueGate(label){
  if(FAST||AUTO)return Promise.resolve();
  return new Promise(res=>{
    const box=$('#choices');box.innerHTML=`<button class="choice gate" disabled><span class="t">${esc(label)}</span></button>`;
    pendingChoice=true;if(curApp!=='chat')setBadge('chat','!');
    const b=box.firstChild;let kd;
    const fin=()=>{document.removeEventListener('keydown',kd);box.innerHTML='';pendingChoice=false;setBadge('chat','');res()};
    kd=e=>{if(e.key==='Enter'&&!b.disabled&&curApp==='chat'&&!overlayOpen())fin()};
    b.onclick=fin;document.addEventListener('keydown',kd);
    setTimeout(()=>{b.disabled=false},500);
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
