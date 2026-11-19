/* ===== Loading screen: a brain made of nodes that lights up region by region =====
   Optimised: glow sprites are pre-rendered once, and edges are batched into a few stroke calls. */
const BRAIN=[[.06,.52],[.10,.32],[.20,.16],[.33,.07],[.48,.04],[.62,.07],[.75,.14],[.85,.26],[.90,.40],[.88,.52],[.84,.60],[.80,.70],[.74,.80],[.64,.84],[.58,.80],[.52,.84],[.50,.95],[.43,.97],[.40,.86],[.36,.78],[.28,.74],[.20,.70],[.12,.64]];
const LAB=[['BRAINSTEM','keeping the lights on'],['CEREBELLUM','balance and habit'],['OCCIPITAL LOBE','seeing the room'],['PARIETAL LOBE','paying attention'],['TEMPORAL LOBE','language and memory'],['LIMBIC SYSTEM','feeling something'],['MOTOR CORTEX','deciding to move'],['PREFRONTAL CORTEX','deciding who this person is']];
function inPoly(x,y,P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[xi,yi]=P[i],[xj,yj]=P[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c}return c}
function regionOf(x,y){
  if(y>=.8&&x>=.36&&x<.6)return 0;
  if(y>=.6&&x>=.56)return 1;
  if(Math.hypot((x-.48)*1.4,y-.52)<.13)return 5;
  if(x>=.75)return 2;
  if(y>=.45)return 4;
  if(x<.26)return 7;
  if(x<.5)return 6;
  return 3;
}
const NET=(()=>{
  let s=1337;const rnd=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const N=[];
  for(let i=0;i<BRAIN.length;i++){const a=BRAIN[i],b=BRAIN[(i+1)%BRAIN.length];const n=Math.max(1,Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/.035));for(let k=0;k<n;k++)N.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}
  let tries=0;while(N.length<340&&tries<12000){tries++;const x=rnd(),y=rnd();if(!inPoly(x,y,BRAIN))continue;if(N.some(p=>Math.hypot(p[0]-x,p[1]-y)<.029))continue;N.push([x,y])}
  const nodes=N.map(([x,y])=>({x,y,r:regionOf(x,y),ph:rnd()*6.28,sz:.9+rnd()*1.3,hot:rnd()<.14}));
  const E=[],seen=new Set();
  nodes.forEach((a,i)=>{
    nodes.map((b,j)=>[j,Math.hypot(a.x-b.x,a.y-b.y)]).filter(o=>o[0]!==i&&o[1]<.13).sort((p,q)=>p[1]-q[1]).slice(0,3+(rnd()<.4?1:0))
      .forEach(([j])=>{const k=i<j?i+'-'+j:j+'-'+i;if(!seen.has(k)){seen.add(k);E.push([i,j])}});
  });
  return {nodes,E};
})();
function glowSprite(rgb,core){
  const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d');
  const g=x.createRadialGradient(16,16,0,16,16,16);
  g.addColorStop(0,`rgba(${core},1)`);g.addColorStop(.25,`rgba(${rgb},.85)`);g.addColorStop(1,`rgba(${rgb},0)`);
  x.fillStyle=g;x.fillRect(0,0,32,32);return c;
}
const SPR={dim:glowSprite('90,150,230','200,225,255'),hot:glowSprite('255,211,106','255,245,200'),lit:glowSprite('255,226,122','255,255,235')};

function showLoading(ch){
  return new Promise(resolve=>{
    const el=$('#loading'),cv=$('#loadCv'),x=cv.getContext('2d'),labEl=$('#loadLab'),barEl=$('#loadBar'),go=$('#loadGo');
    el.style.opacity=1;el.hidden=false;go.hidden=true;go.textContent=`MEET ${ch.name.toUpperCase()} ▶`;
    let W=0,H=0;const dpr=Math.min(2,window.devicePixelRatio||1);
    const size=()=>{W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;cv.style.width=W+'px';cv.style.height=H+'px';x.setTransform(dpr,0,0,dpr,0,0)};
    size();addEventListener('resize',size);
    const DUR=1.6,N=LAB.length,t0=performance.now();     // 1.6s per region so every label can be read
    let last=-1,lastPct=-1,raf=0,done=false,ready=false;
    const finish=()=>{
      if(done)return;done=true;cancelAnimationFrame(raf);removeEventListener('resize',size);removeEventListener('keydown',onKey);
      el.style.opacity=0;setTimeout(()=>{el.hidden=true},520);resolve();
    };
    const onKey=e=>{if(e.key==='Escape'||(ready&&(e.key==='Enter'||e.code==='Space'))){e.preventDefault();finish()}};addEventListener('keydown',onKey);
    $('#loadSkip').onclick=finish;go.onclick=finish;
    const ease=u=>u*u*(3-2*u);
    /* everything the frame loop needs is allocated once, here */
    const nodes=NET.nodes,E=NET.E,P=nodes.map(()=>[0,0,1]);
    const BUCKETS=6,L=new Float32Array(N);
    const eA=new Int32Array(E.length),eB=new Int32Array(E.length),eRA=new Int8Array(E.length),eRB=new Int8Array(E.length);
    E.forEach(([i,j],k)=>{eA[k]=i;eB[k]=j;eRA[k]=nodes[i].r;eRB[k]=nodes[j].r});
    const bucket=Array.from({length:BUCKETS},()=>new Int32Array(E.length)),bn=new Int32Array(BUCKETS);
    const pulse=new Int32Array(E.length);let pn=0;
    const STROKE=Array.from({length:BUCKETS},(_,b)=>b===0?'rgba(40,100,170,0.30)':`rgba(73,208,255,${(.3+b/(BUCKETS-1)*.6).toFixed(2)})`);
    let bKey=-1,pIdx=-2;
    const draw=now=>{
      const t=(now-t0)/1000,idx=Math.min(N,Math.floor(t/DUR)),w=(t%DUR)/DUR;
      if(idx!==last){last=idx;labEl.textContent=idx<N?`${LAB[idx][0]} · ${LAB[idx][1]}`:`SUBJECT LOADED · ${ch.name}, ${ch.age} · ${ch.major}`;if(idx<N)Music.region(idx);else Music.swell()}
      const pct=Math.min(100,Math.round(t/(N*DUR)*100));if(pct!==lastPct){lastPct=pct;barEl.style.width=pct+'%'}
      Music.progress(Math.min(1,t/(N*DUR)));
      for(let r=0;r<N;r++)L[r]=idx>=N?.8+.2*Math.sin(t*3):r<idx?.7:r===idx?ease(Math.min(1,w*1.5)):0;
      if(idx>=N&&!ready){ready=true;if(FAST)setTimeout(finish,400);else go.hidden=false}
      const bw=Math.min(W*.84,H*.7*1.75),bh=bw/1.75,cx=W/2,cy=H/2-H*.03;
      // the brain turns like a turntable: upright, rotating about its vertical axis (one turn every 10s), with a little
      // perspective so the near side swells and the far side recedes as it passes edge-on
      const ang=t*(Math.PI*2/10),ca=Math.cos(ang),sa=Math.sin(ang),D=bw*2.2,fit=1;
      x.fillStyle='#000';x.fillRect(0,0,W,H);
      for(let i=0;i<nodes.length;i++){
        const n=nodes[i],dx=(n.x-.5+Math.sin(t*.6+n.y*6)*.003)*bw,dy=(n.y-.5+Math.cos(t*.5+n.x*6)*.003)*bh;
        const z=dx*sa,pr=D/(D-z);                     // depth along the view axis -> perspective scale
        P[i][0]=cx+dx*ca*pr;P[i][1]=cy+dy*pr;P[i][2]=pr;
      }
      // edge buckets are only rebuilt when a lit level crosses a bucket step
      const key=idx>=N?1000+Math.floor(L[0]*(BUCKETS-1)):idx*100+Math.floor(L[idx]*(BUCKETS-1));
      if(key!==bKey){
        bKey=key;bn.fill(0);
        for(let k=0;k<E.length;k++){const l=(L[eRA[k]]+L[eRB[k]])/2,b=Math.min(BUCKETS-1,Math.round(l*(BUCKETS-1)));bucket[b][bn[b]++]=k}
      }
      if(idx!==pIdx){pIdx=idx;pn=0;if(idx<N)for(let k=0;k<E.length;k+=3)if(eRA[k]===idx||eRB[k]===idx)pulse[pn++]=k}
      x.lineWidth=1;
      for(let b=0;b<BUCKETS;b++){
        if(!bn[b])continue;
        x.strokeStyle=STROKE[b];x.beginPath();
        const arr=bucket[b];for(let q=0;q<bn[b];q++){const k=arr[q],A=P[eA[k]],B=P[eB[k]];x.moveTo(A[0],A[1]);x.lineTo(B[0],B[1])}
        x.stroke();
      }
      x.fillStyle='#fff';
      for(let q=0;q<pn;q++){const k=pulse[q],A=P[eA[k]],B=P[eB[k]],u=(t*1.4+k*.37)%1;x.fillRect(A[0]+(B[0]-A[0])*u-1,A[1]+(B[1]-A[1])*u-1,3,3)}
      // nodes as pre-rendered glow sprites
      for(let i=0;i<nodes.length;i++){
        const n=nodes[i],l=L[n.r],tw=.7+.3*Math.sin(t*2+n.ph);
        const pul=(idx===n.r&&idx<N)?1+.35*Math.sin(t*8+n.ph):1;
        const sz=(l>.05?n.sz*(2.6+l*3):n.sz*2.6)*pul*3*P[i][2]*(.5+.5*Math.abs(ca));   // glows shrink as the brain narrows edge-on, so they don't pile into a blob
        x.globalAlpha=l>.05?Math.min(1,.55+l*.45):(n.hot?.5*tw:.6*tw);
        x.drawImage(l>.05?SPR.lit:n.hot?SPR.hot:SPR.dim,P[i][0]-sz/2,P[i][1]-sz/2,sz,sz);
      }
      x.globalAlpha=1;
      raf=requestAnimationFrame(draw);       // keeps glowing until the player presses MEET
    };
    raf=requestAnimationFrame(draw);
  });
}
