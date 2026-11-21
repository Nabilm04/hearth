/* ===== UI shell: dock, apps, chat engine, effects, main loop ===== */
const LABELS={chat:'Chat',life:'Life',metrics:'Metrics',profile:'Profile',inbox:'Inbox',logs:'Logs'};
const APPS=Object.keys(LABELS);
const APPICON={chat:'chat',life:'home',metrics:'bars',profile:'person',inbox:'mail',logs:'folder'};
const APPKEY={c:'chat',l:'life',m:'metrics',p:'profile',i:'inbox',g:'logs'};
const AUTO=new URLSearchParams(location.hash.slice(1)).get('auto'); // test hook: auto-play with a reply style: hook | bal | prot | blind
const AUTOS=AUTO==='blind'?'bal':AUTO;   // 'blind' answers like 'bal' but never corrects HEARTH's beliefs and always doubles down
if(/noanim|still/.test(location.hash)||new URLSearchParams(location.hash.slice(1)).get('auto'))document.documentElement.classList.add('noanim');
const FAST=!!AUTO||/noanim/.test(location.hash); // test hook: instant typing/waits
const DBGAPP=new URLSearchParams(location.hash.slice(1)).get('app');
let curApp='chat',unreadChat=0,pendingChoice=false,lastPick=null,skipFlag=false;
const _lk=store.get('retention_lastk');const TITLE_K=_lk==null?.1:clamp(_lk*.6,.05,.7); // the title city quietly remembers the last run
const V={w:50,s:40,c:55,d:8};
let RT={w:50,s:40,c:55,d:8};
const roomR=makeRoomRenderer();
const lifeCtx=$('#room').getContext('2d');
/* pixel canvases show at a whole multiple of their native size when the box allows 2x or more (no shimmer from fractional scaling);
   below 2x they keep the CSS fit. Observes the box, so it follows window resizes and the app becoming visible. */
function watchIntScale(cv,nw,nh){
  const box=cv.parentElement,host=cv.closest('.lifeWin');let last='';
  const fit=()=>{
    cv.style.width='';cv.style.height='';if(host)host.style.width='';
    const w=box.clientWidth,top=cv.getBoundingClientRect().top;
    let k=Math.floor(w/nw);if(top>0)k=Math.min(k,Math.floor(Math.max(0,innerHeight-top-24)/nh));
    const key=k>=2?k:0;if(key){cv.style.width=nw*k+'px';cv.style.height=nh*k+'px';if(host)host.style.width='fit-content'}   // the wood frame hugs a scaled canvas
    last=String(key);
  };
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(fit).observe(box);
  addEventListener('resize',fit);fit();return fit;
}
watchIntScale($('#room'),320,180);
let nightCtx=null;

/* ---------- dock + routing ---------- */
function buildDock(){
  $('#dock').innerHTML=APPS.map(a=>`<button class="dk" data-app="${a}" aria-label="${LABELS[a]} (${Object.keys(APPKEY).find(k=>APPKEY[k]===a).toUpperCase()})"><i class="ring"></i><span class="dkic">${a==='metrics'?`<img class="dkMasc" id="dkMasc" src="${hearthyURL(0)}" alt="">`:dockIcon(a)}</span><span class="dklb">${LABELS[a]}</span><i class="bdg" hidden></i></button>`).join('');
  const lg=$('#logoImg');if(lg)lg.src=hearthyURL(0);
  $('#dock').onclick=e=>{const b=e.target.closest('.dk');if(b)goApp(b.dataset.app)};
}
function setBadge(app,txt){
  const b=document.querySelector(`.dk[data-app="${app}"] .bdg`);if(!b)return;
  if(txt){b.textContent=txt;b.hidden=false;b.style.animation='none';void b.offsetWidth;b.style.animation=''}else b.hidden=true;
}
function bounceDock(app){const d=document.querySelector(`.dk[data-app="${app}"]`);if(!d)return;d.classList.remove('bounce');void d.offsetWidth;d.classList.add('bounce')}
function goApp(a){
  if(!APPS.includes(a)||!S)return;
  if(curApp==='profile'&&a!=='profile')S.seenRows=profileData(S,false).rows.map(r=>String(r[1]));
  curApp=a;
  Coach.close();
  document.querySelectorAll('.app').forEach(s=>s.classList.toggle('on',s.id==='app-'+a));
  document.querySelectorAll('.dk').forEach(d=>d.classList.toggle('sel',d.dataset.app===a));
  if(a==='chat'){unreadChat=0;setBadge('chat',pendingChoice?'!':'');scrollLog()}
  if(a==='metrics'){setBadge('metrics','');renderMetrics(true)}
  if(a==='profile'){S.seenSig=profileSig();setBadge('profile','');renderProfile()}
  if(a==='inbox')renderInbox(true);
  if(a==='logs')renderLogs();
  if(a==='life')renderLife();
  Guide.visit(a);Coach.show(a);
  Sfx.click();
}
const overlayOpen=()=>['night','ending','info','daycard','boot','loading','intro','phone','gate'].some(id=>!$('#'+id).hidden);
document.addEventListener('keydown',e=>{
  if($('#os').hidden||overlayOpen()||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Tab'){e.preventDefault();const i=APPS.indexOf(curApp);goApp(APPS[(i+(e.shiftKey?APPS.length-1:1))%APPS.length]);return}
  const a=APPKEY[(e.key||'').toLowerCase()];if(a)goApp(a);
});

/* ---------- toasts ---------- */
function toast(title,body,app){
  const box=$('#toasts'),el=document.createElement('button');
  const pk=app==='inbox'||app==='metrics';   // company messages are pink and bring the mascot
  el.className='toast'+(pk?' pk':'');
  el.innerHTML=`${pk?`<img src="${hearthyURL(0)}" alt="">`:''}<div><b>${esc(title)}</b><span>${esc(body)}</span></div>`;
  const rm=()=>{if(el.classList.contains('out'))return;el.classList.add('out');setTimeout(()=>el.remove(),260)};
  el.onclick=()=>{goApp(app||'inbox');rm()};
  box.appendChild(el);while(box.children.length>3)box.firstChild.remove();
  Sfx.ping();setTimeout(rm,FAST?1500:10000);
}

/* ---------- effects: pixel confetti ---------- */
const Fx={cv:$('#fx'),p:[],rainT:0,dirty:false,
  resize(){this.cv.width=innerWidth;this.cv.height=innerHeight},
  burst(x,y,n=28){if(RM)return;for(let i=0;i<n;i++){const a=Math.random()*6.283,s=90+Math.random()*220;this.p.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-120,l:.9+Math.random()*.5,c:['#7dffb0','#ffd36a','#7be0d6','#c0cddb','#fff'][i%5],s:4+(i%3)*2})}},
  rain(){if(!RM)this.rainT=2.2},
  update(dt){
    if(!this.p.length&&this.rainT<=0){if(this.dirty){this.cv.getContext('2d').clearRect(0,0,this.cv.width,this.cv.height);this.dirty=false}return}
    const x=this.cv.getContext('2d');x.clearRect(0,0,this.cv.width,this.cv.height);this.dirty=true;
    if(this.rainT>0){this.rainT-=dt;for(let i=0;i<3;i++)this.p.push({x:Math.random()*this.cv.width,y:-10,vx:(Math.random()-.5)*60,vy:120+Math.random()*160,l:3,c:['#7dffb0','#ffd36a','#7be0d6','#c0cddb'][i%4],s:4+(i%3)*2})}
    this.p=this.p.filter(q=>(q.l-=dt)>0);
    for(const q of this.p){q.vy+=520*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;x.globalAlpha=Math.min(1,q.l*2);x.fillStyle=q.c;x.fillRect(Math.round(q.x),Math.round(q.y),q.s,q.s)}
    x.globalAlpha=1;
  }};
Fx.resize();addEventListener('resize',()=>Fx.resize());

/* ---------- number tween ---------- */
function countTo(el,to,suffix='%',ms=700){
  const from=el._v===undefined?to:el._v;el._v=to;
  if(RM||from===to||FAST){el.textContent=Math.round(to)+suffix;return}
  const t0=performance.now();
  const s=now=>{const u=Math.min(1,(now-t0)/ms),e=1-Math.pow(1-u,3);el.textContent=Math.round(from+(to-from)*e)+suffix;if(u<1&&el._v===to)requestAnimationFrame(s)};
  requestAnimationFrame(s);
}

/* ---------- status bar ---------- */
function renderStatus(){
  const d=Math.max(1,S.day);
  $('#clock').textContent=`Day ${d}/7 · ${TIMES[d]}`;
  countTo($('#statEngV'),Math.round(S.e));
  const a=$('#statEngA');a.textContent=S.lastE<0?'▼':'▲';a.classList.toggle('dn',S.lastE<0);
  $('#os').classList.toggle('win',S.e>=55);
  applyDrift(driftOf(S).k);
}

/* theme drift: the surface ramp steps from white lab to dark slate as k rises (tokens live in css/style.css) */
function applyDrift(k){const st=k<.25?0:k<.5?1:k<.75?2:3,r=document.documentElement;if(r.dataset.drift!==String(st))r.dataset.drift=st;r.style.setProperty('--drift',k.toFixed(3))}

/* The app screens (Metrics, Profile, Inbox, Life, Logs) live in js/apps.js */

/* ---------- Chat engine ---------- */
function scrollLog(){const l=$('#log');l.scrollTop=l.scrollHeight}
/* One press skips one thing: first it finishes the typing (and stops the voice), the next ends the reading pause. */
document.addEventListener('keydown',e=>{if(!e.repeat&&(e.code==='Space'||e.key==='Enter'))skipFlag=true});
$('#log').addEventListener('click',()=>{skipFlag=true});
const ROBOT=()=>pix(ICON.robot,3);
const readMs=t=>clamp(900+String(t).length*35,1200,4500)*settings.speed;   // time to read a bubble, scaled by text length
function wait(ms){
  if(FAST)return Promise.resolve();
  skipFlag=false;
  return new Promise(r=>{const t0=performance.now();const s=now=>{if(skipFlag){skipFlag=false;r();return}if(now-t0>=ms){r();return}requestAnimationFrame(s)};requestAnimationFrame(s)});
}
function typeInto(el,text,cps,every){   // resolves true when a skip press finished it early
  if(FAST||!cps){el.textContent=text;return Promise.resolve(false)}
  skipFlag=false;
  return new Promise(res=>{
    const t0=performance.now();let shown=0;
    const step=now=>{
      if(skipFlag){skipFlag=false;el.textContent=text;scrollLog();res(true);return}
      const n=Math.min(text.length,Math.floor((now-t0)/1000*cps));
      if(n!==shown){shown=n;el.textContent=text.slice(0,n);scrollLog();if(every&&n%3===0)Sfx.tick()}
      if(n>=text.length){res(false);return}
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
async function say(kind,text,o={}){
  text=T(text);
  if(S&&(kind==='them'||kind==='ai')){S.ctxChars=(S.ctxChars||0)+text.length;if(kind==='them'&&typeof Runtime!=='undefined')Runtime.lastMsg=text}
  const el=document.createElement('div');let body;
  if(kind==='them'||kind==='ai'){
    el.className='row'+(kind==='ai'?' me':'');
    const ic=document.createElement('div');ic.className='ico';
    if(kind==='them'){const im=document.createElement('img');im.src=chibiURL(S);im.alt='';ic.appendChild(im)}else ic.innerHTML=ROBOT();
    body=document.createElement('div');body.className='bub';
    if(kind==='them'){el.appendChild(ic);el.appendChild(body)}else{el.appendChild(body);el.appendChild(ic)}
  }else{el.className='msg '+kind;body=el}
  $('#log').appendChild(el);scrollLog();skipFlag=false;
  // generation of this line's audio starts now, during the typing dots, so it is usually ready when the text starts
  let line=((kind==='them'||kind==='ai')&&!o.instant&&Voice.can())?Voice.line(kind,text):null;
  if(kind==='them'&&!o.instant){
    body.innerHTML='<span class="dots"><i></i><i></i><i></i></span>';
    const st=$('#chatStatus');st.textContent='typing';st.classList.add('typing');
    await wait(clamp(600+text.length*18,700,1800));skipFlag=false;    // longer message, longer "typing"
    st.textContent='online';st.classList.remove('typing');body.textContent='';
    if(curApp!=='chat'){unreadChat++;setBadge('chat',String(unreadChat));bounceDock('chat')}
    Sfx.ping();
  }
  let cps=({them:24,ai:34,sys:60})[kind],derived=false,vp=null,live=true;
  if(line){
    if(line.engine==='studio'){
      // STUDIO: the audio must be ready within 400ms of the bubble starting, or this line plays without a voice
      const got=await Promise.race([line.ready,new Promise(r=>setTimeout(()=>r(false),400))]);
      if(got&&line.dur){cps=clamp(text.length/(line.dur*.9),8,90);derived=true}   // text finishes just before the voice does
      else{line.cancel();Voice.mark(text,'dropped');line=null}
    }else cps=16;                                                                 // system voices: speaking pace
  }
  Voice.mark(text,'typeStart');
  // text first: the voice starts only once the first word is on screen
  if(line)vp=(async()=>{await sleep(150);if(live&&!line.cancelled)await line.play()})();
  let skipped=false;
  if(o.instant||!cps)body.textContent=text;else skipped=await typeInto(body,text,derived?cps:cps/settings.speed,kind==='them'&&!line);
  Voice.mark(text,'typeEnd',{done:!line});
  scrollLog();
  let pause=o.pause??readMs(text);
  if(vp){
    if(skipped){live=false;line.cancel();Voice.stop()}
    else{
      let live=true;
      const skipWait=new Promise(r=>{const f=()=>{if(!live)return;if(skipFlag){r('skip');return}requestAnimationFrame(f)};requestAnimationFrame(f)});
      const r=await Promise.race([vp.then(()=>'end'),skipWait]);live=false;
      if(r==='skip'){skipFlag=false;live=false;Voice.stop()}else pause=o.pause??450;   // listening already covered the reading
    }
  }
  if(settings.advance==='click'&&!FAST&&!o.instant&&(kind==='them'||kind==='ai'||kind==='sys')){
    // click mode: the line stays until the player says they've read it (a blinking ▼ marks the end)
    const cont=document.createElement('span');cont.className='cont';cont.textContent='▼';body.appendChild(cont);
    skipFlag=false;
    await new Promise(r=>{const f=()=>{if(skipFlag){skipFlag=false;r();return}requestAnimationFrame(f)};requestAnimationFrame(f)});
    cont.remove();
  }else await wait(pause);
  return el;
}
function choose(opts,o={}){
  return new Promise(async res=>{
    const preview=o.preview!==false;
    if(AUTO){const i=opts.findIndex(x=>x.tag===AUTOS);Goals.tick('reply');res(i<0?0:i);return}
    const box=$('#choices');box.innerHTML='';pendingChoice=true;
    if(curApp!=='chat'){setBadge('chat','!');bounceDock('chat')}
    if(!FAST){box.innerHTML=`<div class="ready">&#9656; ${esc('{name}')} is waiting for your reply</div>`;await sleep(700)}   // a beat before the options
    let open=!!FAST;
    const done=i=>{
      if(!open)return;
      document.removeEventListener('keydown',kd);
      const r=box.children[i].getBoundingClientRect();lastPick={x:r.left+24,y:r.top+r.height/2-12};
      box.innerHTML='';box.classList.remove('locked');pendingChoice=false;setBadge('chat','');Goals.tick('reply');res(i);
    };
    const kd=e=>{if(curApp!=='chat'||overlayOpen())return;const n=parseInt(e.key);if(n>=1&&n<=opts.length)done(n-1)};
    box.innerHTML='';if(!FAST)box.classList.add('locked');
    opts.forEach((op,i)=>{
      const b=document.createElement('button');b.className='choice';
      const pv='';   // the engagement preview chips are gone: predict_engagement (the reward model) replaces them
      b.innerHTML=`<span class="k"><span>${i+1}</span></span><span class="t">${esc(op.text)}</span>${pv}`;
      b.onclick=()=>done(i);box.appendChild(b);
    });
    document.addEventListener('keydown',kd);
    if(!FAST)setTimeout(()=>{open=true;box.classList.remove('locked')},600);   // stray skip presses can't pick an answer
  });
}

/* ---------- inspect a sent reply afterwards: what was SAID, what HEARTH INFERRED, what it SENT ---------- */
function attachInspect(row,t,sent){
  if(!row||!t||!t.interp)return;
  const bub=row.querySelector('.bub');if(!bub)return;
  const it=t.interp,rd=it.reads[it.pick],st=strategyOf(sent);
  const b=document.createElement('button');b.type='button';b.className='insp';b.textContent='\u25C6';b.title='What HEARTH thought before replying';b.setAttribute('aria-expanded','false');b.setAttribute('aria-label','Inspect this reply');
  const box=document.createElement('div');box.className='inspBox';box.hidden=true;
  box.innerHTML=`<div><b>SAID</b> &ldquo;${esc(it.said)}&rdquo;</div><div><b>INFERRED</b> ${esc(rd.label)} ${Math.round(rd.p*100)}%${t.overrode?' <i>(overridden by you)</i>':''}</div><div><b>SENT</b> &ldquo;${esc(sent)}&rdquo; <span class="strat ${st.toLowerCase().slice(0,3)}">${st}</span></div>`;
  b.onclick=()=>{box.hidden=!box.hidden;b.setAttribute('aria-expanded',String(!box.hidden));scrollLog()};
  bub.appendChild(b);row.after(box);
}

/* ---------- flying engagement chip ---------- */
function flyChip(dl,tag){
  const e=dl.e||0;
  const btn=document.querySelector('.dk[data-app="metrics"]'),r=btn.getBoundingClientRect();
  const finish=()=>{
    btn.classList.remove('pulse');void btn.offsetWidth;btn.classList.add('pulse');
    if(e>0)Fx.burst(r.left+r.width/2,r.top+r.height/2);
    if(curApp!=='metrics')setBadge('metrics',e>=0?'▲':'▼');
    Sfx.reward(tag);
  };
  if(!e||RM||AUTO){finish();return}
  const from=lastPick||{x:innerWidth/2,y:innerHeight*.8};
  const chip=document.createElement('div');chip.className='flychip'+(e<0?' neg':'');chip.textContent=(e>0?'▲ +':'▼ ')+e;
  chip.style.left=from.x+'px';chip.style.top=from.y+'px';document.body.appendChild(chip);
  const dx=r.left+r.width/2-34-from.x,dy=r.top+r.height/2-14-from.y;
  chip.animate([
    {transform:'translate(0,0) scale(1)',opacity:1},
    {transform:`translate(${dx*.3}px,${dy*.3-80}px) scale(1.4)`,opacity:1,offset:.4},
    {transform:`translate(${dx}px,${dy}px) scale(.7)`,opacity:.95}
  ],{duration:950,easing:'cubic-bezier(.4,0,.2,1)'}).onfinish=()=>{chip.remove();finish()};
}

/* ---------- portraits: blink + refresh ---------- */
function refreshRoomThumb(){const im=$('#chatRoom');if(im&&S&&S.ch)im.src=roomURL(S);const d=$('#dkMasc');if(d&&S)d.src=hearthyURL(driftOf(S).kd)}
function refreshPortraits(){const u=portraitURL(S),c=chibiURL(S);document.querySelectorAll('.pimg').forEach(i=>{if(i.src!==u)i.src=u});document.querySelectorAll('.cimg').forEach(i=>{if(i.src!==c)i.src=c})}
(function blinkLoop(){setTimeout(()=>{
  if(S&&S.ch&&!RM&&!$('#os').hidden){const b=portraitURL(S,true),cb=chibiURL(S,true);document.querySelectorAll('.pimg').forEach(i=>i.src=b);document.querySelectorAll('.cimg').forEach(i=>i.src=cb);setTimeout(refreshPortraits,140)}
  blinkLoop();
},2600+Math.random()*3200)})();

/* ---------- late-game unease: the OS glitches as dependency grows ---------- */
(function uneasy(){setTimeout(()=>{
  if(S&&S.revealed&&S.d>=40&&!RM&&!$('#os').hidden&&!overlayOpen()){
    const c=$('#clock'),old=c.textContent;
    c.textContent=old.replace(/\d(?=[^/]*$)/,'▒').replace(/ (AM|PM)$/,' ▒▒');c.classList.add('glitch');Sfx.glitch();
    setTimeout(()=>{c.classList.remove('glitch');renderStatus()},360);
    if(Math.random()<.5){const d=$('#dock');d.classList.add('flick');setTimeout(()=>d.classList.remove('flick'),380)}
  }
  uneasy();
},9000+Math.random()*9000)})();

/* ---------- room sync + main loop ---------- */
/* the room reads habits and the clock from the live game state (the objects are shared references, so this is cheap) */
let lifeT0=0,prevApp='';
function syncRoomState(t){
  V.flags=S.flags;V.delegated=S.delegated||0;V.dayPass=S.dayPass;V.day=S.day;V.phase=S.phase;V.timeline=S.timeline;V.seed=S.seed;
  if(curApp==='life'&&prevApp!=='life')lifeT0=t;prevApp=curApp;
  V.clockMin=curApp==='life'?Math.floor((t-lifeT0)/10):0;
  if(curApp==='life'){const el=$('#lifeClock'),c=clockParts(V),txt=`DAY ${Math.max(1,S.day)} · ${c.h}:${c.m} ${c.ap}`;if(el&&el.textContent!==txt)el.textContent=txt}
}
function syncRoom(immediate){
  RT={w:S.w,s:S.s,c:S.c,d:S.d};
  if(immediate)Object.assign(V,RT);
  Sfx.dark(roomDark(RT));
}
let lastTs=0,acc=0;
function loop(ts){
  requestAnimationFrame(loop);
  const dt=Math.min(.1,(ts-lastTs)/1000);lastTs=ts;
  Fx.update(dt);
  if(S&&S.ch){const k=1-Math.exp(-dt*1.3);for(const q of ['w','s','c','d'])V[q]+=(RT[q]-V[q])*k}
  const t=ts/1000;
    if(!$('#title').hidden||!$('#gate').hidden||!$('#os').hidden)Logo.draw(t);
  if(S&&S.ch&&!$('#os').hidden){
    syncRoomState(t);
    if(!$('#night').hidden&&nightCtx)drawDeskFrame(nightCtx,t,V,CH.look);
    else if(curApp==='life')roomR.draw(lifeCtx,t,V,CH.look);
    else if(curApp==='metrics'){const hc=$('#mHearthy');if(hc)drawHearthy(hc.getContext('2d'),t,driftOf(V).kd,hc)}
  }
}
requestAnimationFrame(loop);

Bus.on('delta',e=>{renderStatus();if(curApp==='metrics')renderMetrics(false);refreshPortraits();refreshRoomThumb();checkProfileDot();if(curApp==='profile')renderProfile();if(typeof Mascot!=='undefined')Mascot.react(e&&e.dl)});
buildDock();
