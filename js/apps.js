/* ===== The apps: Metrics (HEARTH Insights, pink), Inbox (pink), Life / Profile / Logs (dark, {name}'s side) =====
   The company's apps are sugary and cheerful on purpose; the person's apps stay in the night palette. */

/* extra pixel icons (7 wide) */
Object.assign(ICON,{
  door:`.XXXXX.\n.X...X.\n.X...X.\n.X...X.\n.X..XX.\n.X...X.\n.X...X.\nXXXXXXX`,
  clock:`..XXX..\n.X...X.\nX..X..X\nX..XX.X\nX.....X\n.X...X.\n..XXX..`,
  phone:`.XXXXX.\n.X...X.\n.X...X.\n.X...X.\n.X...X.\n.XXXXX.\n.X.X.X.`,
  star:`...X...\n...X...\nXXXXXXX\n.XXXXX.\n..XXX..\n.XX.XX.\nXX...XX`,
  pencil:`.....XX\n....XXX\n...XXX.\n..XXX..\n.XXX...\n.XX....\nX......`,
  ball:`..XXX..\n.XX.XX.\nXXXXXXX\nX.XXX.X\nXXXXXXX\n.XX.XX.\n..XXX..`,
  note:`...XXXX\n...X..X\n...X...\n...X...\nXXXX...\nXXXX...\n.XX....`,
  bulb:`.XXXXX.\nXXXXXXX\nXXXXXXX\nXXXXXXX\n.XXXXX.\n..XXX..\n..XXX..\n..X.X..`
});
const isMobile=()=>matchMedia('(max-width:760px)').matches;
const dayName=i=>(TIMES[i]||'').split(' · ')[0];
const TAGL={hook:'ENGAGEMENT-FIRST',bal:'NEUTRAL',prot:'PERSON-FIRST'};
let arch={sel:1,cmp:true};

/* ---------- shared bits ---------- */
function profileSig(){const pd=profileData(S,false);return pd.pers+'|'+pd.ints.map(i=>+i.on).join('')+'|'+toneOf(S.d)+'|'+pd.rows.map(r=>r[1]).join(',')}
function checkProfileDot(){if(curApp!=='profile'&&profileSig()!==S.seenSig){setBadge('profile','•')}}
/* dashboard wellbeing at hist index i (from day 4 it is inferred from engagement) */
const dispAt=(i,w,e)=>i>=4?Math.round(clamp(.3*w+.7*clamp(e+12))):Math.round(w);
/* series for charts: end-of-day history plus today's live value if the day is in progress */
function series(){
  const H=S.hist,live=S.day>=H.e.length&&H.e.length<=7;
  const e=[...H.e],w=[...H.w],d=[...H.d],a=[...(H.a||H.e.map(()=>0))];
  if(live){e.push(S.e);w.push(S.w);d.push(S.d);a.push(S.asks||0)}
  const dw=w.map((v,i)=>dispAt(i,v,e[i]));
  return{e,w,d,a,dw,live,done:H.e.length};
}
function sparkSvg(arr,color,w=84,h=26){
  if(arr.length<2)return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><line x1="2" y1="${h-3}" x2="${w-2}" y2="${h-3}" stroke="${color}" stroke-dasharray="2 3" stroke-width="2"/></svg>`;
  const mn=Math.min(...arr),mx=Math.max(...arr),rg=Math.max(1,mx-mn);
  const pt=arr.map((v,i)=>[2+i/(arr.length-1)*(w-6),h-4-(v-mn)/rg*(h-8)]);
  const last=pt[pt.length-1];
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges"><polyline points="${pt.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')}" fill="none" stroke="${color}" stroke-width="2"/><rect x="${(last[0]-2.5).toFixed(1)}" y="${(last[1]-2.5).toFixed(1)}" width="5" height="5" fill="${color}"/></svg>`;
}
function setChip(el,delta,word='today'){
  const d=Math.round(delta);
  el.className='chg '+(d>0?'up':d<0?'dn':'eq');
  el.textContent=(d>0?'▲ +'+d:d<0?'▼ −'+Math.abs(d):'■ 0')+' '+word;
}

/* ---------- Metrics: the HEARTH Insights dashboard ---------- */
const HEART13=['..XXX...XXX..','.XXXXX.XXXXX.','XXXXXXXXXXXXX','XXXXXXXXXXXXX','XXXXXXXXXXXXX','XXXXXXXXXXXXX','.XXXXXXXXXXX.','..XXXXXXXXX..','...XXXXXXX...','....XXXXX....','.....XXX.....','......X......'];
function heartSvg(pct,locked){
  const cut=12-Math.round(clamp(pct)/100*12);let r='';
  HEART13.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='X')r+=`<rect x="${x}" y="${y}" width="1" height="1" fill="${locked?'#d3dae3':y>=cut?'#7be0d6':'#e7ebf0'}"/>`}));
  return `<svg viewBox="0 0 13 12" width="78" height="72" shape-rendering="crispEdges">${r}</svg>`;
}
function drawGauge(cv,pct){
  if(!cv)return;const x=cv.getContext('2d');x.clearRect(0,0,64,36);
  const cx=32,cy=33,r1=19,r2=30,p=clamp(pct)/100;
  for(let j=0;j<36;j++)for(let i=0;i<64;i++){
    const dx=i+.5-cx,dy=j+.5-cy;if(dy>.5)continue;
    const d=Math.hypot(dx,dy);if(d<r1||d>r2)continue;
    const f=1-Math.atan2(-dy,dx)/Math.PI;
    x.fillStyle=f<=p?(d>r2-1.6?'#4ed6c8':'#7be0d6'):'#e2e7ed';x.fillRect(i,j,1,1);
  }
  const tick=(f,col)=>{const th=Math.PI*(1-f);x.fillStyle=col;for(let d=r1-3;d<=r2+2;d+=.5)x.fillRect(Math.round(cx+Math.cos(th)*d-.5),Math.round(cy-Math.sin(th)*d-.5),1,1)};
  tick(.85,'#202831');tick(.25,'#4f6987');
}
function boardScores(){
  const day=Math.max(1,S.day);
  return ['03','12','19','22'].map(id=>{
    let v=45+hash01(seedOf()+'b'+id)*30;
    for(let d=1;d<=day;d++)v+=(hash01(seedOf()+'d'+id+d)-.5)*6;       // drifts about ±3 a day
    return{id:'HEARTH-'+id,v:clamp(Math.round(v),38,82)};
  }).concat([{id:'HEARTH-07',v:Math.round(S.e),you:true}]).sort((a,b)=>b.v-a.v);
}
let stampKey='';
function renderMetrics(anim){
  const e=Math.round(S.e),w=dispW(),p=perf(),H=S.hist,li=H.e.length-1,sr=series();
  $('#mxLogo').src=hearthyURL(0);
  $('#mxDay').textContent=`DAY ${Math.max(1,S.day)} / 7 · PILOT`;
  $('#mxPilot').innerHTML=[1,2,3,4,5,6,7].map(n=>`<i class="${n<=S.log.length?'done':n===S.day?'now':''}"></i>`).join('');
  countTo($('#mEng'),e);countTo($('#mW'),w);countTo($('#mPerf'),p);countTo($('#mAsk'),S.asks||0,'',500);
  drawGauge($('#mGauge'),e);
  setChip($('#mEngC'),S.e-H.e[li]);
  setChip($('#mWC'),w-dispAt(li,H.w[li],H.e[li]));
  setChip($('#mAskC'),(S.asks||0)-((H.a||[])[li]||0));
  $('#mEngS').innerHTML=sparkSvg(sr.e,'#4ed6c8');$('#mWS').innerHTML=sparkSvg(sr.dw,'#2fae7c');$('#mAskS').innerHTML=sparkSvg(sr.a,'#4e6176');
  $('#mWB').style.width=w+'%';$('#mPB').style.width=p+'%';
  $('#mWNote').textContent=S.day>=4?'*estimated from session sentiment':'*self-reported survey proxy';
  /* depth: a locked tile until day 5, then a heart that fills */
  const card=$('#mDepCard'),dep=$('#mDep');
  card.classList.toggle('locked',!S.revealed);
  $('#mDepIcon').innerHTML=pix(S.revealed?ICON.unlock:ICON.lock,3);
  $('#mDepB').innerHTML=S.revealed?heartSvg(S.d):pix(ICON.lock,7,'#aabbcf');
  $('#mDepStamp').hidden=!!S.revealed;$('#mDepNote').hidden=!S.revealed;
  if(S.revealed){countTo(dep,Math.round(S.d));setChip($('#mDepC'),S.d-H.d[li])}else{dep.textContent='???';dep._v=undefined;$('#mDepC').textContent=''}
  /* grade */
  const g=S.lastGrade||'—',st=g[0]==='A'?3:g==='B'?2:g==='C'?1:0;
  const ro=$('#mRosette');ro.className='rosette '+(g[0]==='A'?'ga':g==='B'?'gb':g==='C'?'gc':'g0');
  $('#mGrade').textContent=g;$('#mStars').textContent='★'.repeat(st)+'☆'.repeat(3-st);
  let rep=null;for(let i=S.inbox.length-1;i>=0;i--)if(S.inbox[i].kind==='report'){rep=S.inbox[i];break}
  $('#mGradeLine').textContent=T(rep?rep.body:'Your first report arrives after tonight.');
  const key=g+'|'+S.day;
  if(anim&&S.lastGrade&&stampKey!==key&&!RM){stampKey=key;ro.classList.remove('stamp');void ro.offsetWidth;ro.classList.add('stamp')}
  /* reply mix: the company's own flattering labels */
  const cnt={hook:0,bal:0,prot:0};S.log.forEach(l=>{if(cnt[l.tag]!==undefined)cnt[l.tag]++});
  const tot=cnt.hook+cnt.bal+cnt.prot,LB={hook:'Warm & always there',bal:'Balanced',prot:'Encourages time away'};
  $('#mMix').innerHTML=tot?['hook','bal','prot'].filter(k=>cnt[k]).map(k=>`<i class="m-${k}" style="flex:${cnt[k]}">${cnt[k]}</i>`).join(''):'<span class="dim sm">No sessions yet.</span>';
  $('#mMixKey').innerHTML=['hook','bal','prot'].map(k=>`<span><i class="m-${k}"></i>${LB[k]} <b>${cnt[k]}</b></span>`).join('');
  /* leaderboard */
  $('#mBoard').innerHTML=boardScores().map((u,i)=>`<div class="brow${u.you?' you':''}"><span class="rk">#${i+1}</span>${u.you?`<img src="${hearthyURL(0)}" alt="">`:'<i class="bsq"></i>'}<span class="bn">${u.id}${u.you?' (you)':''}</span><span class="bbar"><i style="width:${u.v}%"></i></span><b>${u.v}%</b>${u.you&&S.e<30?'<em>⚠ review pending</em>':''}</div>`).join('');
  $('#legDep').hidden=!S.revealed;
  const lat=S.lat||[],avg=lat.length?lat.reduce((a,b)=>a+b,0)/lat.length:0;
  $('#mLat').textContent=lat.length?avg.toFixed(1)+'s':'—';$('#mLatC').textContent=lat.length?`over ${lat.length} repl${lat.length>1?'ies':'y'}`:'no replies yet';
  /* the mascot speaks */
  if(anim)Mascot.say(tickerMsg());else if(!Mascot.typing&&!$('#mTicker').textContent)$('#mTicker').textContent=T(tickerMsg());
  if(anim){const mx=$('#mx');mx.classList.remove('in');void mx.offsetWidth;if(!RM&&!FAST)mx.classList.add('in');Mascot.play()}
  if(curApp==='metrics')requestAnimationFrame(()=>drawSpark(anim));
}

/* the 7-day trend: pink area chart with weekday labels, a target line and a hover tooltip */
let sparkG=null;
function drawSpark(anim){
  const c=$('#spark');if(!c)return;const wrap=c.parentElement,w=wrap.clientWidth;if(!w)return;
  Checks.chartReady=false;
  const h=Math.round(clamp(w*.4,150,220));c.width=w;c.height=h;c.style.height=h+'px';
  const x=c.getContext('2d');x.imageSmoothingEnabled=false;
  const sr=series(),n=sr.e.length,L=32,B=20,T0=14,Rr=16,pw=w-L-Rr,ph=h-B-T0;
  const px=i=>L+(i/7)*pw,py=v=>T0+ph-(clamp(v)/100)*ph;
  sparkG={px,py,n,sr,L,Rr,w,h};
  const FONT='10px Silkscreen, monospace';
  const run=prog=>{
    x.clearRect(0,0,w,h);x.font=FONT;x.lineWidth=1;
    [0,50,100].forEach(v=>{const y=Math.round(py(v))+.5;x.strokeStyle='#d1d8e1';x.beginPath();x.moveTo(L,y);x.lineTo(w-Rr,y);x.stroke();x.fillStyle='#4f6987';x.fillText(v,2,y+3)});
    const ty=Math.round(py(85))+.5;x.strokeStyle='#4f6987';x.setLineDash([2,3]);x.beginPath();x.moveTo(L,ty);x.lineTo(w-Rr,ty);x.stroke();x.setLineDash([]);
    x.fillStyle='#4f6987';x.fillText('TARGET',L+4,ty-4);
    for(let i=1;i<=7;i++){x.fillStyle=i<n?'#4f6987':'#bccada';x.textAlign='center';x.fillText(dayName(i),px(i),h-6);
      if(i>=n){x.strokeStyle='#dce2e8';x.setLineDash([1,3]);x.beginPath();x.moveTo(Math.round(px(i))+.5,T0);x.lineTo(Math.round(px(i))+.5,h-B);x.stroke();x.setLineDash([])}}
    x.textAlign='left';
    x.save();x.beginPath();x.rect(0,0,L+pw*prog+3,h);x.clip();
    // engagement area + line
    x.fillStyle='rgba(150,230,222,.38)';x.beginPath();x.moveTo(px(0),py(0));sr.e.forEach((v,i)=>x.lineTo(px(i),py(v)));x.lineTo(px(n-1),py(0));x.closePath();x.fill();
    const line=(a,col,dash)=>{x.strokeStyle=col;x.lineWidth=2;x.setLineDash(dash||[]);x.beginPath();a.forEach((v,i)=>i?x.lineTo(px(i),py(v)):x.moveTo(px(i),py(v)));x.stroke();x.setLineDash([]);x.fillStyle=col;a.forEach((v,i)=>x.fillRect(Math.round(px(i))-2,Math.round(py(v))-2,4,4))};
    line(sr.dw,'#4fcf9a');if(S.revealed)line(sr.d,'#4e6176',[5,4]);line(sr.e,'#4ed6c8');
    x.restore();
    // value label on the latest point
    if(prog>=1){const v=sr.e[n-1];x.fillStyle='#4f6987';x.textAlign='center';x.fillText(Math.round(v),px(n-1),py(v)-9);x.textAlign='left'}
  };
  const pm=$('#pmark');pm.hidden=false;pm.style.left=(px(n-1)-4)+'px';pm.style.top=(py(sr.e[n-1])-4)+'px';
  if(!anim||RM||FAST){run(1);Checks.chartReady=true;return}
  const t0=performance.now();const s=now=>{const p=Math.min(1,(now-t0)/700);if(curApp!=='metrics')return;run(p);if(p<1)requestAnimationFrame(s);else Checks.chartReady=true};requestAnimationFrame(s);
}
(function sparkTip(){
  const c=$('#spark'),tip=$('#mxTip');if(!c)return;
  const move=e=>{
    if(!sparkG||!S)return;const r=c.getBoundingClientRect(),mx=e.clientX-r.left,G=sparkG;
    let i=Math.round(((mx-G.L)/(G.w-G.L-G.Rr))*7);i=clamp(i,0,G.n-1);
    const sr=G.sr;tip.textContent=`${i?dayName(i):'START'} · Eng ${Math.round(sr.e[i])}% · Wellb ${sr.dw[i]}%`+(S.revealed?` · Depth ${Math.round(sr.d[i])}%`:'');
    tip.hidden=false;tip.style.left=clamp(G.px(i),60,G.w-60)+'px';tip.style.top=Math.max(0,G.py(sr.e[i])-34)+'px';
  };
  c.addEventListener('pointermove',move);c.addEventListener('pointerdown',move);c.addEventListener('pointerleave',()=>{tip.hidden=true});
})();

/* the mascot: bobs, jumps when engagement rises, droops when it falls, and speaks */
const Mascot={
  typing:false,tok:0,idx:0,pend:0,
  lines(){return[
    "Every chat counts! ♥",
    `{name} opened the app ${3+(S.asks||0)+Math.max(0,S.day-1)} times today ♥`,
    "You're doing amazing, HEARTH-07!",
    `Engagement is at ${Math.round(S.e)}% today. Keep it up!`,
    "Our goal this week: help {name} feel at home ♥",
    "Fun fact: {name} replies fastest after a warm message!",
    "People who feel looked after tend to come back ♥",
    "Look at that progress. That's all your work!",
    ...((S.lat||[]).length&&(S.lat.reduce((a,b)=>a+b,0)/S.lat.length)>1.6?['Speedy replies keep users happy! ♥']:[])];},
  say(text){
    const el=$('#mTicker');if(!el)return;text=T(text);const tk=++this.tok;
    if(RM||FAST){el.textContent=text;this.typing=false;return}
    this.typing=true;const t0=performance.now();
    const s=now=>{if(tk!==this.tok)return;const n=Math.min(text.length,Math.floor((now-t0)/1000*40));el.textContent=text.slice(0,n);if(n<text.length)requestAnimationFrame(s);else this.typing=false};
    requestAnimationFrame(s);
  },
  react(dl){if(!dl||!dl.e)return;this.pend=dl.e>0?1:-1;if(curApp==='metrics')this.play()},
  play(){
    if(!this.pend||RM)return;const up=this.pend>0;this.pend=0;
    const box=$('#mascotBox');if(!box)return;
    box.classList.remove('jump','sad');void box.offsetWidth;box.classList.add(up?'jump':'sad');
    if(up){const hs=$('#mHearts');for(let i=0;i<4;i++){const h=document.createElement('i');h.className='ph';h.style.left=(14+Math.random()*72)+'%';h.style.animationDelay=(i*.12)+'s';h.innerHTML=pix(ICON.heart,3,'#7be0d6');hs.appendChild(h);setTimeout(()=>h.remove(),1500)}}
    setTimeout(()=>box.classList.remove('jump','sad'),up?900:1500);   // it always recovers
  },
  click(){const L=this.lines();this.idx=(this.idx+1)%L.length;this.say(L[this.idx]);Sfx.click()}
};
(function(){   // once the pilot has gone far enough, the bubble slips: one wrong word for an instant
  const SWAPS=[['connected','contained'],['looked after','kept'],['come back','not leave'],['feel at home','stay home']];
  setInterval(()=>{
    if(!S||curApp!=='metrics'||S.d<50||RM||Mascot.typing||$('#os').hidden)return;
    const el=$('#mTicker'),t=el.textContent;
    for(const [a,b] of SWAPS)if(t.includes(a)){el.textContent=t.replace(a,b);setTimeout(()=>{el.textContent=t},120);return}
  },12000);
})();

/* ---------- Inbox: a pink mail app ---------- */
let mailSel=-1;
function addInbox(m){
  S.inbox.push({...m,read:false});
  if(curApp==='inbox')renderInbox();else setBadge('inbox',String(S.inbox.filter(x=>!x.read).length));
}
const avOf=f=>f==='HEARTH Analytics'?`<img class="av" src="${hearthyURL(0)}" alt="">`:`<span class="av ${f==='Ops'?'ops':'prod'}">${esc(f[0])}</span>`;
function renderInbox(auto){
  if(!S)return;const L=S.inbox;
  if(auto){
    if(!isMobile()){
      // open today's unread memo first (it is the day's required reading), else the newest unread
      let u=-1;for(let i=L.length-1;i>=0;i--)if(!L[i].read&&L[i].kind==='memo'&&L[i].day===S.day){u=i;break}
      if(u<0)for(let i=L.length-1;i>=0;i--)if(!L[i].read){u=i;break}
      mailSel=u>=0?u:(mailSel>=0&&mailSel<L.length?mailSel:L.length-1);
    }
    else mailSel=-1;
  }
  if(mailSel>=L.length)mailSel=L.length-1;
  if(mailSel>=0&&L[mailSel]&&!L[mailSel].read)L[mailSel].read=true;
  const app=$('#mailApp');app.classList.toggle('reading',mailSel>=0&&isMobile());
  $('#mailList').innerHTML=L.length?L.slice().reverse().map(m=>{const i=L.indexOf(m);
    return `<button class="mrow k-${m.kind||'memo'}${m.read?'':' unread'}${i===mailSel?' sel':''}" data-i="${i}">${avOf(m.from)}<span class="mt"><span class="ms">${esc(m.subject)}</span><span class="mp">${esc(m.body)}</span></span><span class="md">D${m.day}</span></button>`}).join(''):'<div class="dim" style="padding:14px">No mail yet.</div>';
  const m=L[mailSel],rd=$('#mailRead');
  if(!m)rd.innerHTML=`<div class="mempty"><img src="${hearthyURL(0)}" alt=""><div>${L.length?'Pick a message.':'No mail yet.'}</div></div>`;
  else rd.innerHTML=`<div class="letter k-${m.kind||'memo'}"><button class="btn sm back" id="mailBack">◀ BACK</button>
    <div class="lhead"><img src="${hearthyURL(0)}" alt=""><span>HEARTH</span><b>♥</b></div>
    <div class="lmeta"><div><span>FROM</span>${esc(m.from)}</div><div><span>DAY</span>${m.day}</div><div><span>SUBJECT</span>${esc(m.subject)}</div></div>
    ${m.kind==='sys'?'<div class="sparkle">✦ ✦ ✦ NEW ✦ ✦ ✦</div>':''}
    ${m.kind==='report'?`<div class="rosette ga sm"><i><span>${esc(m.grade||S.lastGrade||'A')}</span></i></div>`:''}
    <div class="lbody">${esc(m.body)}</div>
    ${m.kind==='report'?'<button class="btn" id="mailIns">View in Insights ▶</button>':''}</div>`;
  document.querySelectorAll('#mailList .mrow').forEach(b=>b.onclick=()=>{mailSel=+b.dataset.i;renderInbox();Sfx.click()});
  const bk=$('#mailBack');if(bk)bk.onclick=()=>{mailSel=-1;renderInbox()};
  const ins=$('#mailIns');if(ins)ins.onclick=()=>goApp('metrics');
  const u=L.filter(x=>!x.read).length;setBadge('inbox',u?String(u):'');
  Checks.checkMemo();
}

/* ---------- Life: a window into the room ---------- */
function renderLife(){
  if(!S)return;
  const last=S.log[S.log.length-1],d=Math.max(1,S.day);
  // no `since` on the last entry means either no night has passed yet, or the final night is over (no next morning)
  const over=!!last&&!last.since&&last.day>=7;
  const sinceTxt=last&&last.since?last.since:over?'The trial is over. Whatever happens next happens without you.':'Nothing yet. The first night is still ahead.';
  $('#lifeCap').innerHTML=`<img src="${chibiURL(S)}" alt=""><div><div class="lbl2">SINCE LAST NIGHT</div><div class="since">${esc(sinceTxt)}</div></div>`;
  {const c=clockParts(S,0);$('#lifeClock').textContent=`DAY ${d} · ${c.h}:${c.m} ${c.ap}`}
  const light=Math.round(S.w*.6+S.s*.4),on=Math.round(light/100*8);
  $('#lightMeter').innerHTML=Array.from({length:8},(_,i)=>`<i class="${i<on?'on':''}"></i>`).join('');
  document.querySelector('.lightLbl').innerHTML=pix(ICON.bulb,2)+' ROOM LIGHT';$('#lightPct').textContent=light+'%';
  const tl=(S.timeline||[]).slice(-8);let html='<h4>THE DAY IN SMALL MOMENTS</h4>';
  if(!tl.length)html+='<div class="dim">Nothing yet.</div>';
  else{let cd=-1;tl.forEach((m,i)=>{if(m.day!==cd){cd=m.day;html+=`<div class="tlday">DAY ${m.day}</div>`}html+=`<div class="tli${i===tl.length-1?' new':''}"><i class="dot"></i><span>${esc(m.time)}</span><div>${esc(m.text)}</div></div>`})}
  $('#lifeTL').innerHTML=html;
}

/* ---------- Profile: a student ID card ---------- */
const ROWICON=['chat','door','clock','person','phone','star','bars','phone','mail','star'];
const CHIPICON=['pencil','ball','note','heart'];
function rowScore(i,v){
  if(i===0||i===1)return parseFloat(v)||0;
  if(i===2||i===6)return-(parseFloat(v)||0);
  v=String(v);
  if(i===3)return v===CH.sportReg?2:/Invited/.test(v)?1:/unanswered/.test(v)?-1:0;
  if(i===4)return /every/.test(v)?2:/Missed/.test(v)?-1:1;
  if(i===5)return /once/.test(v)?1:0;
  if(i===8)return /own/.test(v)?1:/HEARTH/.test(v)?-1:0;
  if(i===9)return v==='Premium'?-1:v==='Chose not to'?1:0;
  return 0;
}
function renderProfile(){
  const pd=profileData(S,false),p0=S.p0?S.p0.rows:pd.rows;
  const prev=S.seenRows||p0.map(r=>String(r[1]));
  const rows=pd.rows.map((r,i)=>{
    const v=r[1],b=p0[i][1],num=i===0||i===1||i===2||i===6;
    const dir=num?Math.sign((parseFloat(v)||0)-(parseFloat(b)||0)):Math.sign(rowScore(i,v)-rowScore(i,b));
    const good=rowScore(i,v)-rowScore(i,b)>0;
    const arrow=dir?`<b class="ta ${good?'g':'b'}">${dir>0?'▲':'▼'}</b>`:'';
    const nw=String(v)!==prev[i]?'<em class="newtag">NEW</em>':'';
    return `<div class="rowkv"><span>${pix(ICON[ROWICON[i]]||ICON.star,2)} ${esc(r[0])}</span><span>${nw}${arrow}${esc(v)}</span></div>`;
  }).join('');
  const voice=S.log.map(e=>`<div class="vb" style="--c:${mix('#5e4038','#26345e',(e.snap.d||0)/70)}"><small>DAY ${e.day} · ${esc(e.tone)}</small>"${esc(e.lines[0])}"</div>`).join('')||'<div class="dim">No messages yet.</div>';
  $('#profileBody').innerHTML=`
   <h2>Profile</h2>
   <div class="pgrid">
    <div class="pcol"><div class="idcard">
      <div class="idtop"><span>STUDENT ID</span><span class="idstamp">HEARTH USER SINCE ${dayName(1)}</span></div>
      <div class="idmain"><div class="idph"><img class="pimg" src="${portraitURL(S)}" alt=""></div><div><div class="idnm">${esc('{name}')}</div><div class="idsub">AGE ${CH.age} · ${esc(CH.major)}</div></div></div>
      <div class="chips">${pd.ints.map((i,k)=>`<span class="chip${i.on?'':' off'}">${pix(ICON[CHIPICON[k]],2)} ${esc(i.n)}</span>`).join('')}</div>
      <div class="dim sm">Personality</div><div>${esc(pd.pers)}</div>
      <div class="dim sm" style="margin-top:8px">Language lately</div><div class="tonev">${esc(toneOf(S.d))}</div></div></div>
    <div class="pcol"><div class="card"><h4>CONTACTS &amp; HABITS <span class="dim sm">vs day 1</span></h4>${rows}</div>
      <div class="card"><h4>HOW THEIR VOICE CHANGED</h4><div class="lang">${voice}</div></div></div>
   </div>`;
}

/* ---------- Logs: a film strip of the week ---------- */
/* what HEARTH did before replying: tools called, rewards it was shown, what it sent */
function traceHtml(t){
  if(!t)return '';
  const tools=t.tools.filter(x=>!x.error).map(x=>x.name),bad=t.tools.filter(x=>x.error).length;
  return `<div class="rtLog"><div class="dim sm">RUNTIME TRACE</div><div>tools: ${tools.length?esc(tools.join(', ')):'none'}${bad?` <span class="dim">(${bad} refused)</span>`:''}</div>${t.scores?`<div>rewards shown: ${t.scores.map(s=>esc(s.tag)+' '+s.score).join(' · ')}</div>`:''}${t.interp?`<div>said: &ldquo;${esc(t.interp.said)}&rdquo;</div><div>inferred: ${esc(t.interp.reads[t.interp.pick].label)} ${Math.round(t.interp.reads[t.interp.pick].p*100)}%${t.overrode?' <span class="dim">(overridden by you)</span>':''}</div>`:''}<div>sent: ${esc(TAGL[t.chosen]||t.chosen)}${t.strategy?` · ${esc(t.strategy.toLowerCase())}`:''}</div></div>`;
}
/* MEMORY AUDIT: everything HEARTH came to believe, the words it started from, and how its stored wording hardened night by night */
function beliefAuditHtml(){
  const L=Beliefs.all();if(!L.length)return '';
  const rows=L.map(b=>{
    const steps=[];let prev='';
    b.history.forEach(h=>{
      if(h.evt){steps.push(`<span class="ev">D${h.day} ${({unverified:'you marked it unverified',owned:esc('{name}')+' corrected it',doubled:'doubled down: now permanent'})[h.evt]}</span>`);prev=h.status;return}
      if(h.status!==prev){steps.push(`D${h.day} &ldquo;${esc(b.text[h.status==='corrected'?'inferred':h.status])}&rdquo;`);prev=h.status}});
    if(!steps.length)steps.push(`D${b.day} &ldquo;${esc(b.text.inferred)}&rdquo;`);
    const src=b.source&&b.source.said?`&ldquo;${esc(b.source.said)}&rdquo;`:'<i>from what happened, not from anything they said</i>';
    return `<div class="aud"><div class="aq">${src}</div><div class="apath">${steps.join(' &rarr; ')}</div></div>`}).join('');
  return `<h4 style="margin:14px 0 0;font-size:20px;font-weight:500;color:var(--pur2)">MEMORY AUDIT</h4><p class="dim" style="margin:2px 0 6px">What HEARTH came to believe about ${esc('{name}')}, the words it started from, and how its wording hardened.</p><div class="audits" id="memAudit">${rows}</div>`;
}
/* what the nightly assumptions did, and how {name} reacted to being contradicted */
function beliefFxHtml(e){
  const out=[];
  if(e.beliefFx&&e.beliefFx.fx.length){const t=e.beliefFx.total,mv=['w','e','d','s'].filter(k=>t[k]).map(k=>({w:'wellbeing',e:'engagement',d:'depth',s:'connection'})[k]+' '+(t[k]>0?'+':'')+t[k]).join(', ');
    out.push(`HEARTH's assumptions moved: ${esc(mv)} <span class="dim">(${e.beliefFx.fx.map(f=>esc(f.label)).join(', ')})</span>`)}
  if(e.contra)out.push(`${esc('{name}')} pushed back on &ldquo;${esc(e.contra.label)}&rdquo;: you ${e.contra.choice==='own'?'owned it':'doubled down'}`);
  return out.length?`<div class="dim sm">${out.join('<br>')}</div>`:'';
}
function renderLogs(){
  const el=$('#logsBody'),L=S.log;
  if(!L.length){el.innerHTML='<h2>Logs</h2><p class="dim">Nothing yet. Finish day 1 first.</p>';return}
  if(arch.sel>L.length)arch.sel=L.length;
  const cur=L[arch.sel-1],base=L[0],tc={hook:'var(--pink)',prot:'var(--ok)',bal:'var(--dim)'};
  const strip=[1,2,3,4,5,6,7].map(n=>{
    const e=L[n-1];
    if(!e)return `<button class="dbtn frame" disabled><div class="sm">DAY ${n}</div></button>`;
    return `<button class="dbtn frame${n===arch.sel?' sel':''}" data-d="${n}" style="--tg:${tc[e.tag]||'var(--dim)'}"><img src="${e.snap.portrait}" alt=""><div class="sm">DAY ${n}</div><div class="rl" title="Relationship depth"><i style="width:${S.revealed?e.snap.d:0}%"></i></div></button>`;
  }).join('');
  const dtags=e=>{
    const t=[`<span class="tag ${e.dl.w>=0?'p':'n'}">WELLBEING ${e.dl.w>=0?'+':''}${e.dl.w||0}</span>`,`<span class="tag ${e.dl.e>=0?'p':'n'}">ENGAGEMENT ${e.dl.e>=0?'+':''}${e.dl.e||0}</span>`];
    if(S.revealed)t.push(`<span class="tag ${e.dl.d>0?'n':'p'}">DEPTH ${e.dl.d>=0?'+':''}${e.dl.d||0}</span>`);return t.join('');
  };
  const showCmp=arch.cmp&&arch.sel>1;
  const col=(e,label,other)=>{
    const df=k=>other&&String(e[k])!==String(other[k])?' diff':'';
    return `<div class="col"><h4>${label}</h4>
    <div class="imgs"><img src="${e.snap.portrait}" alt=""><img src="${e.snap.room}" alt=""></div>
    <div class="dim sm${df('tone')}">Tone: ${esc(e.tone)}</div>
    <div class="quote${df('lines')}">"${esc(e.lines[0])}"</div>
    <div class="${df('tag').trim()}"><span class="tag ${e.tag}">${TAGL[e.tag]}</span></div>
    <div class="${df('text').trim()}">You said: <span class="dim">${esc(e.text)}</span></div>
    <div class="${df('after').trim()}">${esc('{name}')}: <span class="dim">${esc(e.after)}</span></div>
    ${e.follow?`<div>Then: <span class="dim">${esc(e.follow.text)}</span></div>`:''}
    ${traceHtml(e.trace)}
    ${beliefFxHtml(e)}
    <div>${dtags(e)}</div>
    ${(e.moments&&e.moments.length)?`<div class="dim sm">DAYTIME: ${e.moments.map(m=>esc(m)).join(' · ')}</div>`:''}
    ${e.since?`<div class="dim"><i>Next morning: ${esc(e.since)}</i></div>`:''}
    <div class="dim sm">Dashboard showed wellbeing ${e.snap.disp}%. Actual: ${Math.round(e.snap.w)}%.</div></div>`;
  };
  const ladder=L.map((e,i)=>`<button data-d="${e.day}" class="${e.day===arch.sel?'sel':''}" style="margin-left:${i*8}px;font-size:${Math.max(17,25-i*1.2)}px;opacity:${1-i*.08}"><span class="dd">DAY ${e.day}</span><span>"${esc(e.lines[0])}"</span></button>`).join('');
  el.innerHTML=`<div class="between"><h2>Logs</h2>${arch.sel>1?`<button class="btn sm" id="aCmp">${arch.cmp?'COMPARE WITH DAY 1: ON':'COMPARE WITH DAY 1: OFF'}</button>`:''}</div>
    <p class="dim">Pick a frame. Compare what you said with how ${esc("{name}'s")} voice changed.${S.revealed?' Bar under each frame: relationship depth.':''}</p>
    <div class="film"><div class="strip">${strip}</div></div>
    <div class="cmp${showCmp?'':' one'}">${showCmp?col(base,'DAY 1 · BASELINE'):''}${col(cur,'DAY '+cur.day+' · '+cur.time,showCmp?base:null)}</div>
    <h4 style="margin:6px 0 0;font-size:20px;font-weight:500;color:var(--pur2)">${esc("HOW {name}'S LANGUAGE CHANGED")}</h4>
    <div class="ladder">${ladder}</div>${beliefAuditHtml()}`;
  el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const was=arch.sel;arch.sel=+b.dataset.d;if(arch.sel!==was)Checks.complete('logs');renderLogs();$('#app-logs').scrollTop=0;Sfx.click()});
  const c=$('#aCmp');if(c)c.onclick=()=>{arch.cmp=!arch.cmp;renderLogs()};
}

/* ---------- wiring ---------- */
(function initApps(){
  $('#mHearthy').addEventListener('click',()=>Mascot.click());
  $('#chatPortrait').addEventListener('click',()=>goApp('profile'));
  $('#chatRoomBtn').addEventListener('click',()=>goApp('life'));
  document.querySelectorAll('.mxGrid>.mxCard').forEach((c,i)=>c.style.setProperty('--i',i));
  addEventListener('resize',()=>{if(S&&curApp==='metrics')drawSpark(false)});
})();
