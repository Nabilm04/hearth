/* ===== Opening cutscene =====
   Five pixel-art shots on a 160x100 canvas, each with a typed caption.
   Space/Enter/click: finish the caption, then advance. Esc or SKIP INTRO: leave.
   Test hooks: #intro=3 shows shot 3 as a still frame (add #noanim for headless screenshots). */

/* ---------- tiny 3x5 bitmap font ---------- */
const PXF={
 A:['.X.','X.X','XXX','X.X','X.X'],B:['XX.','X.X','XX.','X.X','XX.'],C:['.XX','X..','X..','X..','.XX'],D:['XX.','X.X','X.X','X.X','XX.'],
 E:['XXX','X..','XX.','X..','XXX'],F:['XXX','X..','XX.','X..','X..'],G:['.XX','X..','X.X','X.X','.XX'],H:['X.X','X.X','XXX','X.X','X.X'],
 I:['XXX','.X.','.X.','.X.','XXX'],L:['X..','X..','X..','X..','XXX'],M:['X.X','XXX','XXX','X.X','X.X'],N:['XXX','X.X','X.X','X.X','X.X'],
 O:['.X.','X.X','X.X','X.X','.X.'],R:['XX.','X.X','XX.','X.X','X.X'],S:['.XX','X..','.X.','..X','XX.'],T:['XXX','.X.','.X.','.X.','.X.'],
 U:['X.X','X.X','X.X','X.X','XXX'],W:['X.X','X.X','XXX','XXX','X.X'],Y:['X.X','X.X','.X.','.X.','.X.'],
 0:['XXX','X.X','X.X','X.X','XXX'],1:['.X.','XX.','.X.','.X.','XXX'],2:['XX.','..X','.X.','X..','XXX'],3:['XX.','..X','.X.','..X','XX.'],
 4:['X.X','X.X','XXX','..X','..X'],5:['XXX','X..','XX.','..X','XX.'],6:['.XX','X..','XXX','X.X','XXX'],7:['XXX','..X','.X.','.X.','.X.'],
 8:['XXX','X.X','XXX','X.X','XXX'],9:['XXX','X.X','XXX','..X','XX.'],
 '-':['...','...','XXX','...','...'],':':['...','.X.','...','.X.','...'],'%':['X.X','..X','.X.','X..','X.X'],'.':['...','...','...','...','.X.'],
 '!':['.X.','.X.','.X.','...','.X.'],' ':['...','...','...','...','...'],
 J:['..X','..X','..X','X.X','.X.'],K:['X.X','X.X','XX.','X.X','X.X'],P:['XX.','X.X','XX.','X..','X..'],Q:['.X.','X.X','X.X','.X.','..X'],
 V:['X.X','X.X','X.X','X.X','.X.'],X:['X.X','X.X','.X.','X.X','X.X'],Z:['XXX','..X','.X.','X..','XXX']
};
const PX_MISS=new Set();   // characters pxText was asked for but has no glyph for (checked by #lint)
function pxText(x,str,px,py,col,sc=1){
  x.fillStyle=col;
  [...str].forEach((ch,i)=>{const g=PXF[ch];if(!g){PX_MISS.add(ch);return}
    g.forEach((row,r)=>{for(let c=0;c<3;c++)if(row[c]==='X')x.fillRect(px+(i*4+c)*sc,py+r*sc,sc,sc)})});
}
const pxW=(str,sc=1)=>(str.length*4-1)*sc;
const iease=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
const IR=(x,c,a,b,w,h)=>{x.fillStyle=c;x.fillRect(Math.round(a),Math.round(b),w,h)};

/* ---------- shots 1 and 2 use the game's own art ---------- */
const introRoom=makeRoomRenderer();
const IVIEW={w:55,s:45,c:55,d:0,nocat:true}; // the first day: cosy, boxes still on the floor
const introCity=new TitleScene(.05);                        // layered city (js/scene.js), drawn straight onto the hi-res canvas
function shotCity(x,c){introCity.render(x,640,360,c.t,iease(c.p)*70)}
/* their building is static at k=0: draw it once, upscale it 4x with nearest-neighbour, and zoom that bitmap.
   Scaling one finished bitmap (instead of re-drawing every rect under a scale transform) removes the edge shimmer. */
let _bldBig=null;
function introBld(){
  if(_bldBig)return _bldBig;
  const a=layer(320,180);drawBuildingFrame(a.x,0,0);
  const b=document.createElement('canvas');b.width=1280;b.height=720;const bx=b.getContext('2d');bx.imageSmoothingEnabled=false;bx.drawImage(a.c,0,0,1280,720);
  return _bldBig=b;
}
function shotWindow(x,c,stage){
  const p=c.p,u=iease(p/.55);
  x.fillStyle='#000';x.fillRect(0,0,640,360);
  if(p<.63){
    const sc=1+7*u*u;
    x.save();x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';
    x.setTransform(1,0,0,1,0,0);x.translate(320,180);x.scale(2*sc,2*sc);x.translate(-BLD_WINDOW.x,-BLD_WINDOW.y);
    x.drawImage(introBld(),0,0,320,180);x.restore();
  }
  if(p>=.5){
    stage.x.clearRect(0,0,320,180);introRoom.draw(stage.x,c.t,IVIEW,c.ch.look);
    x.save();x.globalAlpha=iease((p-.5)/.12);x.imageSmoothingEnabled=false;x.drawImage(stage.c,0,0,640,360);x.restore();
  }
}
/* shot 3: the HEARTH app page, in the brand pinks */
function shotPhone(x,c){
  const p=c.p,skin=c.ch.look.skin;
  IR(x,'#080a0c',0,0,160,100);
  IR(x,PK[700],52,3,56,94);IR(x,PK[50],54,5,52,90);IR(x,'#05090d',72,5,16,2);
  IR(x,PK[400],54,8,52,3);                                              // status band
  // app icon: a cream tile with the mascot
  IR(x,PK[300],58,15,20,20);IR(x,PK[100],59,16,18,18);miniHearthy(x,62,20,2,(c.t%4)<.14);
  pxText(x,'HEARTH',82,18,PK.ink);pxText(x,'FRIEND',82,26,PK[700]);
  pxText(x,'ALWAYS THERE',58,40,PK[500]);
  for(let i=0;i<5;i++){const sx=58+i*8,sy=50;IR(x,PK[400],sx+2,sy,1,5);IR(x,PK[400],sx,sy+2,5,1);IR(x,PK[400],sx+1,sy+1,3,3)}
  pxText(x,'4.9 STARS',58,57,PK.ink);pxText(x,'2M DOWNLOADS',58,64,PK[700]);
  const pressed=p>.42&&p<.5;
  if(p<.5){
    IR(x,pressed?PK[700]:PK[500],62,72,36,12);IR(x,pressed?PK[700]:PK[700],62,83,36,1);
    pxText(x,'INSTALL',67+(pressed?1:0),76+(pressed?1:0),'#fff');
  }else{
    IR(x,PK[200],62,74,36,8);IR(x,PK[400],63,75,Math.round(34*clamp((p-.5)/.4,0,1)),6);
  }
  // thumb
  const tp=iease((p-.2)/.25);
  if(p>.2&&p<.62){const tx=100-14*tp,ty=100-24*tp-(p>.5?(p-.5)*40:0);IR(x,skin,tx,ty,9,16);IR(x,skin,tx+2,ty-4,5,5)}
  // the notification arrives over a dimmed page, below the status bar, so nothing overlaps the app's own text
  if(p>.88){
    const e=iease((p-.88)/.08);
    x.fillStyle='rgba(58,24,48,'+(.55*e).toFixed(2)+')';x.fillRect(54,11,52,84);
    const by=Math.round(4+18*e);
    IR(x,PK[300],56,by-1,48,19);IR(x,PK[100],57,by,46,17);
    IR(x,PK[200],59,by+2,9,9);miniHearthy(x,60,by+4,1);
    pxText(x,'HEARTH',72,by+3,PK.ink);pxText(x,'HI',72,by+10,PK[700]);
  }
}
/* shot 4: three screens showing the HEARTH Insights dashboard in miniature. The grey survey monitor is ignored on purpose. */
function shotOffice(x,c){
  const p=c.p,e=iease(p),tick=c.tick;
  IR(x,'#0b0e12',0,0,160,100);IR(x,'#11161b',0,78,160,22);
  const panel=(px,w,title)=>{IR(x,PK[300],px-1,9,w+2,50);IR(x,PK[50],px,10,w,48);IR(x,PK[400],px,10,w,8);IR(x,PK[500],px,17,w,1);pxText(x,title,px+3,12,'#fff')};
  // A: engagement gauge filling to the target
  panel(6,46,'ENGAGEMENT');
  {
    const cx=29,cy=45,r1=9,r2=16,f=clamp(.35+.5*e,0,1)*(1/.85)*.85;
    for(let j=cy-r2;j<=cy;j++)for(let i=cx-r2;i<=cx+r2;i++){
      const d=Math.hypot(i+.5-cx,j+.5-cy);if(d<r1||d>r2)continue;
      const fr=1-Math.atan2(-(j+.5-cy),i+.5-cx)/Math.PI;
      IR(x,fr<=clamp(.35+.5*e,0,1)?PK[d>r2-1.5?500:400]:PK[200],i,j,1,1);
    }
    pxText(x,String(Math.round(35+50*e))+'%',18,47,PK.ink,2);
  }
  // B: leaderboard; HEARTH-07 climbs to number one
  panel(57,46,'LEADERS');
  {
    const you=35+50*e,rows=[['03',66],['12',58],['19',54],['07',you]].sort((a,b)=>b[1]-a[1]);
    rows.forEach((r,i)=>{
      const ry=22+i*9,me=r[0]==='07';
      if(me)IR(x,PK[400],58,ry-1,44,8);
      pxText(x,String(i+1),60,ry,me?'#fff':PK[700]);pxText(x,r[0],66,ry,me?'#fff':PK.ink);
      IR(x,me?'#fff':PK[200],76,ry+1,24*r[1]/100,3);
    });
  }
  // C: the target, with the mascot celebrating
  panel(108,46,'TARGET 85');
  {
    const bob=tick%2?0:1;miniHearthy(x,121,21+bob,4,false);
    if(p>.55){pxText(x,'REACHED',120,50,PK[500]);
      const r=rng(7);for(let i=0;i<14;i++){const cx=110+Math.floor(r()*42),cy=((r()*40+c.t*28)%40)+12;IR(x,[PK[400],PK[300],PK.mint,'#ffd36a'][i%4],cx,Math.floor(cy),2,2)}}
  }
  // the grey column nobody is looking at
  IR(x,'#202730',115,66,40,24);IR(x,'#10161c',116,67,38,22);
  pxText(x,'SURVEY',118,70,'#757f8b');
  IR(x,'#202730',118,82,34,3);IR(x,'#505a66',118,82,3,3);
  // three people watching the screens (backs to us)
  [24,58,92].forEach((fx,i)=>{
    const up=p>.7&&i===1&&tick%2===0?1:0;
    IR(x,'#161d26',fx,68,14,26);IR(x,'#161d26',fx+3,60,8,9);
    IR(x,'#4f6987',fx+3,60,8,1);IR(x,'#4f6987',fx,68,14,1);
    if(p>.7&&i===1){IR(x,'#161d26',fx-3,60-up,3,10);IR(x,'#161d26',fx+14,60-up,3,10)}
  });
  x.fillStyle='rgba(123,224,214,.07)';x.fillRect(0,0,160,60);
}
function shotRole(x,c){
  x.fillStyle='#000';x.fillRect(0,0,320,180);
  const h=tmp(32,32,'ih');drawHearthy(h.x,c.t,0);
  x.imageSmoothingEnabled=false;x.globalAlpha=clamp(c.p*3,0,1)*.95;x.drawImage(h.c,0,0,32,32,128,12,64,64);x.globalAlpha=1;
}
/* the 160x100 shots (phone, office) are drawn small and scaled onto the 320x180 canvas */
const _small=layer(160,100);
const wrapSmall=fn=>(x,c)=>{x.fillStyle='#000';x.fillRect(0,0,320,180);_small.x.clearRect(0,0,160,100);fn(_small.x,c);x.imageSmoothingEnabled=false;x.drawImage(_small.c,0,0,160,100,16,0,288,180)};

const SHOTS=[
 {dur:9,cap:"Tonight, in a city of two million, a lot of people will go to bed without talking to anyone.",draw:shotCity,hi:true,still:.9,start(){Sfx.ambient();Sfx.dark(.5)}},
 {dur:9,cap:"{name} moved here nine days ago. {major}, {age}. New city, no one to call.",draw:shotWindow,hi:true,still:.95},
 {dur:8,cap:"{fam} said to try it.",draw:wrapSmall(shotPhone),still:.95,start(){this.pinged=false},tick(p){if(p>.92&&!this.pinged){this.pinged=true;Sfx.ping()}}},
 {dur:8,cap:"At HEARTH, every conversation that continues is a good day.",draw:wrapSmall(shotOffice),still:.9,start(){Sfx.reward('hook')}},
 {dur:7,cap:"You are HEARTH. For seven days, every reply is yours. Be there for them.",draw:shotRole,still:.9,big:true}
];

/* ---------- player ---------- */
function introWanted(){
  const m=settings.intro||'always';
  if(m==='off')return false;
  if(m==='always')return true;
  return !store.get('retention_intro_seen');
}
function playIntro(ch,startIdx=0){
  return new Promise(resolve=>{
    CH=ch;
    const el=$('#intro'),cv=$('#introCv'),x=cv.getContext('2d'),capEl=$('#introCap'),pips=$('#introPips');
    x.imageSmoothingEnabled=false;
    const stage=layer(320,180);          // most shots are drawn at 320x180 and doubled onto the 640x360 canvas
    el.hidden=false;el.style.opacity=1;
    pips.innerHTML=SHOTS.map(()=>'<i></i>').join('');
    const still=FAST||RM; // settled frames, no timers
    let idx=-1,t0=0,gen=0,capDone=false,capSkip=false,raf=0,done=false;
    const typeCap=(text,g)=>new Promise(res=>{
      if(still){capEl.textContent=text;capDone=true;res();return}
      const s0=performance.now();let shown=0;
      const step=now=>{
        if(g!==gen||done){res();return}
        if(capSkip){capEl.textContent=text;capDone=true;res();return}
        const n=Math.min(text.length,Math.floor((now-s0)/1000*26/settings.speed));
        if(n!==shown){shown=n;capEl.textContent=text.slice(0,n)}
        if(n>=text.length){capDone=true;res();return}
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    const render=(now)=>{
      const sh=SHOTS[idx],el_=still?sh.dur*sh.still:(now-t0)/1000,p=still?sh.still:Math.min(1,el_/sh.dur);
      const c={p,t:now/1000,tick:Math.floor(now/250),ch};
      if(sh.hi)sh.draw(x,c,stage);
      else{sh.draw(stage.x,c);x.imageSmoothingEnabled=false;x.drawImage(stage.c,0,0,640,360)}
      if(sh.tick)sh.tick(p);
      if(!still){const f=Math.min(el_/.35,1);if(f<1){x.fillStyle=`rgba(0,0,0,${1-Math.max(0,f)})`;x.fillRect(0,0,640,360)}}   // fade in only; shots hold on their last frame
      return el_;
    };
    const startShot=i=>{
      idx=i;gen++;capDone=false;capSkip=false;t0=performance.now();
      const sh=SHOTS[i];
      [...pips.children].forEach((d,k)=>d.className=k<i?'done':k===i?'now':'');
      capEl.className='icap'+(sh.big?' big':'');capEl.textContent='';$('#introNext').classList.remove('pulse');
      $('#introNext').textContent=i===SHOTS.length-1?'BEGIN ▶':'NEXT ▶';
      if(sh.start)sh.start();
      typeCap(T(sh.cap),gen);
      if(still)render(performance.now());
    };
    const next=()=>{if(idx+1>=SHOTS.length)finish();else startShot(idx+1)};
    const adv=()=>{if(!capDone)capSkip=true;else next()};
    const frame=now=>{
      if(done)return;raf=requestAnimationFrame(frame);
      const sh=SHOTS[idx],el_=render(now);
      $('#introNext').classList.toggle('pulse',capDone&&el_>=sh.dur*.9);   // the shot waits for the player
    };
    const kd=e=>{
      if(e.code==='Space'||e.key==='Enter'){e.preventDefault();adv()}
      else if(e.key==='Escape')finish();
    };
    const onClick=e=>{if(e.target.id==='introSkip'||e.target.id==='introNext')return;adv()};
    function finish(){
      if(done)return;done=true;cancelAnimationFrame(raf);
      document.removeEventListener('keydown',kd);el.removeEventListener('click',onClick);
      store.set('retention_intro_seen',true);
      if(still&&FAST){/* test hooks keep the frame on screen */resolve();return}
      el.style.opacity=0;setTimeout(()=>{el.hidden=true},520);resolve();
    }
    document.addEventListener('keydown',kd);el.addEventListener('click',onClick);
    $('#introSkip').onclick=finish;$('#introNext').onclick=adv;
    startShot(Math.max(0,Math.min(SHOTS.length-1,startIdx)));
    if(!still)raf=requestAnimationFrame(frame);
  });
}
