/* ===== #lint: test hook. Runs every piece of dialogue through T() for each character archetype and reports any
   leftover {token}. Prints to the console and into the page (#lintOut) ===== */
function runLint(){
  const bad=new Set();let count=0;const seen=new Set();
  const check=(str,where)=>{
    if(typeof str!=='string')return;count++;
    const t=T(str);
    if(/\{\w+\}/.test(t)||/undefined|\[object|NaN/.test(t))bad.add(`${where}: ${t.slice(0,90)}`);
  };
  const walk=(x,where)=>{
    if(typeof x==='string')check(x,where);
    else if(Array.isArray(x))x.forEach((v,i)=>walk(v,where));
    else if(x&&typeof x==='object')for(const k in x)if(typeof x[k]!=='function')walk(x[k],where);
  };
  let tries=0;
  while(seen.size<ARCH.length&&tries++<400){
    const ch=newChar();if(seen.has(ch.major))continue;seen.add(ch.major);
    CH=ch;S=freshState();S.ch=ch;
    walk(SIG,'SIG');walk(MEMOS,'MEMOS');walk(TOKSETS,'TOK');walk(TOKLINES,'TOKLINES');walk(TOKAFTER,'TOKAFTER');
    walk(FOLLOW,'FOLLOW');CALLBACKS.forEach(c=>walk(c.lines,'CALLBACK '+c.id));walk(ASK_POOL,'ASK');walk(SYS_LINES,'SYS');walk(DAY_CTX,'DAY_CTX');walk(ASK_CTX,'ASK_CTX');walk(ENDINGS,'ENDINGS');walk(SEEDS,'SEEDS');Object.values(SEEDS).forEach(sd=>walk(sd.text,'SEEDTEXT'));walk(COACH,'COACH');
    const tiers=[{s:60,d:5,w:60},{s:10,d:5,w:40},{s:40,d:20,w:50},{s:30,d:60,w:30}];
    for(const t of tiers){
      Object.assign(S,t);
      [1,2,3,5,6,7].forEach(n=>DAYV[n]().forEach((sc,vi)=>walk(sc,`DAY${n}v${vi}`)));
    }
    [90,60,40,28,10].forEach(e=>{S.e=e;check(tickerMsg(),'ticker')});
    S.day=4;S.e=50;walk(profileData(S,false),'profile');walk(profileData(S,true),'profile0');
    walk(Mascot.lines(),'mascot');
  }
  /* pixel-font glyphs: draw every intro shot once and report any character the bitmap fonts can't draw */
  try{
    PX_MISS.clear();ART_MISS.clear();
    const st=layer(320,180),big=layer(640,360);
    SHOTS.forEach(sh=>{const c={p:.95,t:1,tick:2,ch:CH};if(sh.hi)sh.draw(big.x,c,st);else sh.draw(st.x,c)});
    drawBuildingFrame(st.x,1,.6);
    PX_MISS.forEach(g=>bad.add('missing pixel-font glyph: "'+g+'"'));ART_MISS.forEach(g=>bad.add('missing art-font glyph: "'+g+'"'));
  }catch(e){bad.add('glyph check failed: '+e.message)}
  const out=bad.size?`LINT FAIL (${bad.size})\n`+[...bad].join('\n'):`LINT OK · ${count} strings · ${seen.size} archetypes`;
  console.log(out);
  const pre=document.createElement('pre');pre.id='lintOut';pre.textContent=out;pre.style.cssText='position:fixed;inset:0;z-index:999;background:#000;color:#0f0;padding:16px;font:14px monospace;white-space:pre-wrap;overflow:auto';
  document.body.appendChild(pre);
}

/* test hook (#d=5&fake=1): fill in earlier days so the charts, logs and inbox have something to show */
function fakeDays(upto){
  const e1=S.e,w1=S.w,d1=S.d,tags=['hook','bal','hook','bal','hook','hook','hook'];
  for(let n=1;n<upto;n++){
    const f=n/upto,tag=tags[n-1];
    S.day=n;S.e=35+(e1-35)*f;S.w=50+(w1-50)*f;S.d=8+(d1-8)*f;S.asks=Math.min(n,4);
    dailyReport(tag);
    const entry={lines:[sigFor(n)||'Hey. Rough day.'],text:'(test reply)',after:'ok. thanks.',dl:{e:8,d:7,w:-2,s:-3,c:0},since:'A quiet evening. The plant needed water.',tag};
    finishDay(n,entry);
  }
  S.e=e1;S.w=w1;S.d=d1;S.day=upto;
}
