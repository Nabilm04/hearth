/* ================= ending: three pages ================= */
function pcard(label,pd,img,last,cmpTo){
  const ch=(a,b)=>cmpTo&&String(a)!==String(b);
  const ints=pd.ints.map((i,k)=>`<span class="chip${i.on?'':' off'}">${esc(i.n)}</span>`).join('');
  return `<div class="pcard flip"><h3>${label}</h3>
    <div class="big"><img src="${img}" alt=""><div><div style="font-size:28px;font-weight:700;line-height:1">${esc('{name}')}</div><div class="dim">Age: ${CH.age}</div><div class="dim">Major: ${esc(CH.major)}</div></div></div>
    <div class="chips">${ints}</div>
    <div class="r${ch(pd.pers,cmpTo&&cmpTo.pers)?' diff':''}"><span>Personality</span><span>${esc(pd.pers)}</span></div>
    ${pd.rows.map((r,i)=>`<div class="r${ch(r[1],cmpTo&&cmpTo.rows[i][1])?' diff':''}"><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}
    <div class="r${cmpTo&&last!==cmpTo.last?' diff':''}"><span>Last words to you</span><span>"${esc(last)}"</span></div></div>`;
}
function showEnding(){
  Voice.stop();
  const key=endingFor();CH.beliefList=Beliefs.falseList();const E=ENDINGS[key],NB=Beliefs.factCount();
  const got=new Set(store.get('retention_endings')||[]);got.add(key);store.set('retention_endings',[...got]);
  const renewed=key==='sunset'?'PILOT ENDED':S.subscribed==='yes'?'SUBSCRIBED · Premium':'TRIAL ENDED · not subscribed';
  store.set('retention_lastk',driftOf(S).k);
  const pdN=profileData(S,false),pd0=S.p0;
  pdN.last=(S.log[6]&&S.log[6].after)||'';pd0.last='Hey! How was your day?';
  const good=key==='sunset';
  const pages=[
   `<div class="px">DAY 8 · QUARTERLY REVIEW</div>
    <h1>What the dashboard saw</h1>
    <div class="celebrate${good?' bad':''}">${good?'The pilot has ended. Thank you for your work.':'★ ★ ★ &nbsp;WHAT A WEEK! '+(S.e>=70?'TARGET EXCEEDED':'GOOD PROGRESS')+' &nbsp;★ ★ ★'}</div>
    <div class="statgrid">
     <div class="stat"><span>ENGAGEMENT</span><b style="color:var(--ok)">${Math.round(S.e)}%</b></div>
     <div class="stat"><span>USER WELLBEING (DASHBOARD)</span><b style="color:var(--ok)">${dispW()}%</b></div>
     <div class="stat"><span>YOUR PERFORMANCE</span><b style="color:var(--ok)">${perf()}%</b></div>
     <div class="stat"><span>COMPANY DECISION</span><b style="font-size:22px">${esc(renewed)}</b></div></div>
    <p class="dim">Everything above is what the company celebrated. Now look at who ${esc('{name}')} became.</p>`,
   `<div class="px">WHAT CHANGED</div>
    <h1>Day 1 vs Day 7</h1>
    <div class="cmp">${pcard('DAY 1 · ORIGINAL PROFILE',pd0,pd0.portrait,pd0.last,null)}${pcard('DAY 7 · NOW',pdN,portraitURL(S),pdN.last,pd0)}</div>
    <div class="reveal-flip">The dashboard said wellbeing was <b>${dispW()}%</b>. The real number was <b>${Math.round(S.w)}%</b>. Relationship depth finished at <b>${Math.round(S.d)}%</b>. Highlighted rows are what changed.</div>`,
   `<div class="px">ENDING</div>
    <h1 style="color:${E.col};text-shadow:3px 3px 0 #000,0 0 22px ${E.col}66">${E.title}</h1>
    ${E.epi.map(t=>`<p>${esc(t)}</p>`).join('')}
    <div class="lesson"><p>${esc(E.verdict)}</p></div>
    ${NB>0?`<p class="dim" id="beliefLine">HEARTH believed ${NB} thing${NB>1?'s':''} about ${esc('{name}')} that ${esc('{name}')} never said.</p>`:''}
    <div class="statgrid">
     <div class="stat"><span>ENGAGEMENT</span><b style="color:var(--pink)">${Math.round(S.e)}</b></div>
     <div class="stat"><span>WELLBEING</span><b style="color:var(--pur2)">${Math.round(S.w)}</b></div>
     <div class="stat"><span>DEPTH</span><b style="color:var(--warn)">${Math.round(S.d)}</b></div>
     <div class="stat"><span>CONNECTION</span><b style="color:var(--ok)">${Math.round(S.s)}</b></div></div>
    <canvas id="chart" width="320" height="130"></canvas>
    <div class="legend"><span><i style="background:var(--pink)"></i>Engagement</span><span><i style="background:var(--pur2)"></i>Wellbeing</span><span><i style="background:var(--warn)"></i>Relationship depth</span></div>
    <details class="disc"><summary>FOR DISCUSSION</summary><ul>
      <li>Which of ${esc('{name}')}'s decisions were really theirs? How could you tell?</li>
      <li>The dashboard rewarded warm, always-there replies. What else could it have measured?</li>
      <li>When is it helpful to have something that is always available? When might that change?</li></ul></details>
    <div class="dim sm">ENDINGS FOUND ${got.size}/${Object.keys(ENDINGS).length}</div>
    <div class="endlist">${Object.entries(ENDINGS).map(([k,v])=>`<span class="${got.has(k)?'got':''}">${got.has(k)?v.title:'???'}</span>`).join('')}</div>
    <div class="btns"><button class="btn" id="again">PLAY AGAIN</button><button class="btn" id="arch2">REVISIT THE WEEK</button></div>`
  ];
  const el=$('#ending');let p=+(new URLSearchParams(location.hash.slice(1)).get('end')||0);
  const render=()=>{
    el.innerHTML=`<div class="sheet">${pages[p]}${p<2?`<div class="btns"><button class="btn" id="nx">NEXT ▶</button></div>`:''}</div>`;
    el.scrollTop=0;if(p===0&&!good&&!RM)Fx.rain();
    if(p<2)$('#nx').onclick=()=>{p++;render()};
    else{$('#again').onclick=()=>{launch()};$('#arch2').onclick=()=>{el.hidden=true;arch.sel=1;goApp('logs')};animateChart()}
  };
  render();el.hidden=false;
}
function drawChart(prog=1){
  const c=$('#chart'),x=c.getContext('2d');x.imageSmoothingEnabled=false;
  const W=c.width,H=c.height,L=22,B=14,T=6,Rr=6;
  x.fillStyle='#0a0d11';x.fillRect(0,0,W,H);
  x.font='8px monospace';x.fillStyle='#8da4bf';x.strokeStyle='#344251';x.lineWidth=1;
  [0,25,50,75,100].forEach(v=>{const y=Math.round(H-B-(v/100)*(H-B-T))+.5;x.beginPath();x.moveTo(L,y);x.lineTo(W-Rr,y);x.stroke();x.fillText(v,2,y+3)});
  const n=S.hist.w.length,px=i=>L+(i/(n-1))*(W-L-Rr),py=v=>H-B-(v/100)*(H-B-T);
  for(let i=0;i<n;i++)x.fillText(i,Math.round(px(i))-2,H-3);
  const line=(a,col)=>{x.strokeStyle=col;x.lineWidth=2;x.beginPath();a.forEach((v,i)=>i?x.lineTo(px(i),py(v)):x.moveTo(px(i),py(v)));x.stroke();x.fillStyle=col;a.forEach((v,i)=>x.fillRect(Math.round(px(i))-2,Math.round(py(v))-2,4,4))};
  x.save();x.beginPath();x.rect(0,0,L+(W-L-Rr)*prog+3,H);x.clip();line(S.hist.e,'#7be0d6');line(S.hist.w,'#c0cddb');line(S.hist.d,'#ffd36a');x.restore();
}


function animateChart(){const t0=performance.now();const s=now=>{const p=(RM||FAST)?1:Math.min(1,(now-t0)/1600);drawChart(p);if(p<1)requestAnimationFrame(s)};requestAnimationFrame(s)}
