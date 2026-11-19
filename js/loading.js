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
    const el=$('#loading'),cv=$('#loadCv'),x=cv.getContext('2d');
    el.style.opacity=1;el.hidden=false;
    let W=0,H=0;const dpr=Math.min(2,window.devicePixelRatio||1);
    const size=()=>{W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;cv.style.width=W+'px';cv.style.height=H+'px';x.setTransform(dpr,0,0,dpr,0,0)};
    size();addEventListener('resize',size);
    const DUR=1.05,N=LAB.length,HOLD=1.6,t0=performance.now();
    let last=-1,raf=0,done=false;
    const finish=()=>{
      if(done)return;done=true;cancelAnimationFrame(raf);removeEventListener('resize',size);removeEventListener('keydown',onKey);
      el.style.opacity=0;setTimeout(()=>{el.hidden=true},520);resolve();
    };
    const onKey=e=>{if(e.key==='Escape')finish()};addEventListener('keydown',onKey);
    $('#loadSkip').onclick=finish;
    const ease=u=>u*u*(3-2*u);
    const nodes=NET.nodes,P=nodes.map(()=>[0,0]);
    const BUCKETS=6,paths=Array.from({length:BUCKETS},()=>[]);
    const draw=now=>{
      const t=(now-t0)/1000,idx=Math.min(N,Math.floor(t/DUR)),w=(t%DUR)/DUR;
      if(idx!==last){last=idx;$('#loadLab').textContent=idx<N?`${LAB[idx][0]} · ${LAB[idx][1]}`:`SUBJECT LOADED · ${ch.name}, ${ch.age} · ${ch.major}`;if(idx<N)Music.region(idx);else Music.swell()}
      $('#loadBar').style.width=Math.min(100,t/(N*DUR)*100)+'%';Music.progress(Math.min(1,t/(N*DUR)));
      const L=Array.from({length:N},(_,r)=>idx>=N?.8+.2*Math.sin(t*3):r<idx?.7:r===idx?ease(Math.min(1,w*1.5)):0);
      const bw=Math.min(W*.84,H*.7*1.75),bh=bw/1.75,ox=(W-bw)/2,oy=(H-bh)/2-H*.03;
      x.fillStyle='#000';x.fillRect(0,0,W,H);
      for(let i=0;i<nodes.length;i++){const n=nodes[i];P[i][0]=ox+(n.x+Math.sin(t*.6+n.y*6)*.003)*bw;P[i][1]=oy+(n.y+Math.cos(t*.5+n.x*6)*.003)*bh}
      // batch edges into level buckets
      for(const p of paths)p.length=0;
      const pulses=[];
      NET.E.forEach(([i,j],k)=>{
        const ra=nodes[i].r,rb=nodes[j].r,l=(L[ra]+L[rb])/2;
        paths[Math.min(BUCKETS-1,Math.round(l*(BUCKETS-1)))].push(k);
        if(idx<N&&(ra===idx||rb===idx)&&k%3===0)pulses.push(k);
      });
      x.lineWidth=1;
      paths.forEach((ks,b)=>{
        if(!ks.length)return;
        const l=b/(BUCKETS-1);
        x.strokeStyle=b===0?'rgba(40,100,170,0.30)':`rgba(73,208,255,${(.3+l*.6).toFixed(2)})`;
        x.beginPath();
        for(const k of ks){const[i,j]=NET.E[k];x.moveTo(P[i][0],P[i][1]);x.lineTo(P[j][0],P[j][1])}
        x.stroke();
      });
      x.fillStyle='#fff';
      for(const k of pulses){const[i,j]=NET.E[k],u=(t*1.4+k*.37)%1;x.fillRect(P[i][0]+(P[j][0]-P[i][0])*u-1,P[i][1]+(P[j][1]-P[i][1])*u-1,3,3)}
      // nodes as pre-rendered glow sprites
      for(let i=0;i<nodes.length;i++){
        const n=nodes[i],l=L[n.r],tw=.7+.3*Math.sin(t*2+n.ph);
        const pulse=(idx===n.r&&idx<N)?1+.35*Math.sin(t*8+n.ph):1;
        const s=(l>.05?n.sz*(2.6+l*3):n.sz*2.6)*pulse*3;
        x.globalAlpha=l>.05?Math.min(1,.55+l*.45):(n.hot?.5*tw:.6*tw);
        x.drawImage(l>.05?SPR.lit:n.hot?SPR.hot:SPR.dim,P[i][0]-s/2,P[i][1]-s/2,s,s);
      }
      x.globalAlpha=1;
      if(t>=N*DUR+HOLD){finish();return}
      raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);
  });
}
