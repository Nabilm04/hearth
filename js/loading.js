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
/* The brain is a real 3D network: the 2D outline above is the side profile, extruded into two hemispheres with a gap
   between them (the longitudinal fissure), a cerebellum, and a brainstem column. X = left-right, depth into the screen. */
const NET=(()=>{
  let s=1337;const rnd=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const N=[];
  for(let i=0;i<BRAIN.length;i++){const a=BRAIN[i],b=BRAIN[(i+1)%BRAIN.length];const n=Math.max(1,Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/.035));for(let k=0;k<n;k++)N.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}
  let tries=0;while(N.length<340&&tries<12000){tries++;const x=rnd(),y=rnd();if(!inPoly(x,y,BRAIN))continue;if(N.some(p=>Math.hypot(p[0]-x,p[1]-y)<.029))continue;N.push([x,y])}
  /* half-thickness of a hemisphere at a point of the profile: fullest in the middle, thinning to the edges */
  const env=(x,y)=>{const ex=(x-.48)/.46,ey=(y-.45)/.5;return Math.sqrt(Math.max(.04,1-.85*(ex*ex+ey*ey)))*.27};
  const nodes=[];
  N.forEach(([x,y])=>{
    const r=regionOf(x,y),hot=rnd()<.14,sz=.9+rnd()*1.3;
    if(r===0){nodes.push({x,y,X:(rnd()-.5)*.07,h:0,r,ph:rnd()*6.28,sz,hot})}                 // brainstem: one central column
    else for(const sd of [-1,1]){                                                              // each hemisphere gets its own copy
      const f=r===1?.5:1,th=env(x,y)*f,sh=.55+.45*rnd();                                       // mostly on the outer shell, some inside
      nodes.push({x:x+(rnd()-.5)*.012,y:y+(rnd()-.5)*.012,X:sd*(.028+th*sh),h:sd,r,ph:rnd()*6.28,sz,hot:rnd()<.14});
    }
  });
  const E=[],seen=new Set();
  const d3=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.X-b.X);
  nodes.forEach((a,i)=>{
    nodes.map((b,j)=>[j,d3(a,b)]).filter(o=>o[0]!==i&&o[1]<.12&&(nodes[o[0]].h===a.h||nodes[o[0]].h===0||a.h===0)).sort((p,q)=>p[1]-q[1]).slice(0,3+(rnd()<.4?1:0))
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
const SPR={dim:glowSprite('90,130,220','190,210,255'),hot:glowSprite('170,140,255','225,215,255'),lit:glowSprite('255,122,182','255,225,240')};   // activation is the HEARTH pink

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
    const nodes=NET.nodes,E=NET.E,P=nodes.map(()=>[0,0,0,1]);          // per node: screen x, screen y, depth (toward the viewer), perspective scale
    const BUCKETS=6,L=new Float32Array(N),G=BUCKETS*2;                    // edge groups: [far levels..., near levels...]
    const eA=new Int32Array(E.length),eB=new Int32Array(E.length),eRA=new Int8Array(E.length),eRB=new Int8Array(E.length);
    E.forEach(([i,j],k)=>{eA[k]=i;eB[k]=j;eRA[k]=nodes[i].r;eRB[k]=nodes[j].r});
    const group=Array.from({length:G},()=>new Int32Array(E.length)),gn=new Int32Array(G);
    const pulse=new Int32Array(E.length);let pn=0,pIdx=-2;
    const order=Int32Array.from(nodes.map((_,i)=>i));                      // nodes sorted back to front each frame (in place)
    const byDepth=(a,b)=>P[a][2]-P[b][2];
    // unlit edges are a dim blue; activated edges are the HEARTH pink. Edges on the far side of the brain are fainter.
    const STROKE=Array.from({length:G},(_,g)=>{const b=g%BUCKETS,far=g<BUCKETS?.42:1;return b===0?`rgba(70,110,200,${(.34*far).toFixed(2)})`:`rgba(255,122,182,${((.3+b/(BUCKETS-1)*.6)*far).toFixed(2)})`});
    const draw=now=>{
      const t=(now-t0)/1000,idx=Math.min(N,Math.floor(t/DUR)),w=(t%DUR)/DUR;
      if(idx!==last){last=idx;labEl.textContent=idx<N?`${LAB[idx][0]} · ${LAB[idx][1]}`:`SUBJECT LOADED · ${ch.name}, ${ch.age} · ${ch.major}`;if(idx<N)Music.region(idx);else Music.swell()}
      const pct=Math.min(100,Math.round(t/(N*DUR)*100));if(pct!==lastPct){lastPct=pct;barEl.style.width=pct+'%'}
      Music.progress(Math.min(1,t/(N*DUR)));
      for(let r=0;r<N;r++)L[r]=idx>=N?.8+.2*Math.sin(t*3):r<idx?.7:r===idx?ease(Math.min(1,w*1.5)):0;
      if(idx>=N&&!ready){ready=true;if(FAST)setTimeout(finish,400);else go.hidden=false}
      const bw=Math.min(W*.8,H*.62*1.75),bh=bw/1.75,cx=W/2,cy=H/2-H*.03;
      // a real 3D turn about the vertical axis (one revolution every 12s), seen with perspective
      const ang=t*(Math.PI*2/12),ca=Math.cos(ang),sa=Math.sin(ang),D=bw*2.2,zr=bw*.5;
      x.fillStyle='#000';x.fillRect(0,0,W,H);
      for(let i=0;i<nodes.length;i++){
        const n=nodes[i],dx=(n.x-.5+Math.sin(t*.6+n.y*6)*.003)*bw,dy=(n.y-.5+Math.cos(t*.5+n.x*6)*.003)*bh,dz=n.X*bw;
        const xr=dx*ca+dz*sa,z=-dx*sa+dz*ca,pr=D/(D-z);
        P[i][0]=cx+xr*pr;P[i][1]=cy+dy*pr;P[i][2]=z;P[i][3]=pr;
      }
      order.sort(byDepth);
      // sort edges into level x near/far groups (every frame: which side an edge is on changes as the brain turns)
      gn.fill(0);
      for(let k=0;k<E.length;k++){
        const l=(L[eRA[k]]+L[eRB[k]])/2,b=Math.min(BUCKETS-1,Math.round(l*(BUCKETS-1))),far=(P[eA[k]][2]+P[eB[k]][2])<0?0:BUCKETS,g=far+b;
        group[g][gn[g]++]=k;
      }
      if(idx!==pIdx){pIdx=idx;pn=0;if(idx<N)for(let k=0;k<E.length;k+=3)if(eRA[k]===idx||eRB[k]===idx)pulse[pn++]=k}
      const edges=(g0,g1)=>{
        x.lineWidth=1;
        for(let g=g0;g<g1;g++){
          if(!gn[g])continue;
          x.strokeStyle=STROKE[g];x.beginPath();
          const arr=group[g];for(let q=0;q<gn[g];q++){const k=arr[q],A=P[eA[k]],B=P[eB[k]];x.moveTo(A[0],A[1]);x.lineTo(B[0],B[1])}
          x.stroke();
        }
      };
      const dot=(i)=>{
        const n=nodes[i],l=L[n.r],tw=.7+.3*Math.sin(t*2+n.ph),df=.3+.7*((P[i][2]/zr+1)/2),   // depth fade: far nodes are dimmer and smaller
              pul=(idx===n.r&&idx<N)?1+.35*Math.sin(t*8+n.ph):1,pr=P[i][3];
        const sz=(l>.05?n.sz*(2.6+l*3):n.sz*2.6)*pul*3*pr*(.6+.4*Math.min(1,df));
        x.globalAlpha=(l>.05?Math.min(1,.55+l*.45):(n.hot?.5*tw:.6*tw))*Math.min(1,df+.1);
        x.drawImage(l>.05?SPR.lit:n.hot?SPR.hot:SPR.dim,P[i][0]-sz/2,P[i][1]-sz/2,sz,sz);
      };
      // painter's order: far edges, far nodes, near edges, near nodes
      edges(0,BUCKETS);
      let q=0;for(;q<order.length&&P[order[q]][2]<0;q++)dot(order[q]);
      edges(BUCKETS,G);
      x.globalAlpha=1;x.fillStyle='#ffd6e8';
      for(let r=0;r<pn;r++){const k=pulse[r],A=P[eA[k]],B=P[eB[k]],u=(t*1.4+k*.37)%1;x.fillRect(A[0]+(B[0]-A[0])*u-1,A[1]+(B[1]-A[1])*u-1,3,3)}
      for(;q<order.length;q++)dot(order[q]);
      x.globalAlpha=1;
      raf=requestAnimationFrame(draw);       // keeps glowing until the player presses MEET
    };
    raf=requestAnimationFrame(draw);
  });
}
