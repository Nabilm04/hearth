/* ===== Layered scene compositor for the pixel-art city (title screen and intro shots 1-2) =====
   The old renderer redrew every rect each frame onto a 320x180 canvas and rounded the parallax offsets to whole
   *canvas* pixels, which CSS then scaled 4-6x: slow pans moved in 4-6 screen-pixel jumps. Now:
     - each layer (sky, far, mid, near) is drawn once, at 320-wide pixel-art resolution, into its own canvas;
     - every frame the layers are drawn onto a display canvas sized in device pixels, at an INTEGER scale, and the
       camera offsets are rounded to whole *screen* pixels, so a pan advances one screen pixel at a time while the
       art stays crisp;
     - the few moving parts (clouds, antenna blinks, neon flicker, rain) are drawn per frame, also in screen space. */

const SCENE_OFF=10;   // layers are drawn with a 10px margin so they can pan left of x=0

function cloudSprite(c,n){
  const base=mixH('#fff1e6','#2a3058',n),sh=mixH('#e7a0b0','#1e2346',n);
  const w=Math.ceil(c.s*6)+10,h=Math.ceil(c.s*3)+10,ax=Math.ceil(c.s*2.4)+3,ay=c.s+4;
  const sp=layer(w,h),x=sp.x;
  disc(x,sh,ax,ay+2,c.s);disc(x,sh,ax+c.s,ay+3,c.s*.8|0);disc(x,sh,ax-c.s,ay+4,c.s*.7|0);
  disc(x,base,ax,ay,c.s);disc(x,base,ax+c.s,ay+1,c.s*.8|0);disc(x,base,ax-c.s,ay+2,c.s*.7|0);
  PR(x,base,ax-c.s*1.6,ay+2,c.s*3.4,c.s*.9);
  return{c:sp.c,ax,ay,w,h};
}

function TitleScene(k){
  const n=k*.95;
  const day=['#2a2f6a','#3b3f88','#5a4f9e','#8a5aa0','#c46a8e','#f08a7a','#ffb07a','#ffd08a'];
  const night=['#090b1c','#0d1028','#111533','#151a3c','#1a1f45','#20264e','#262c56','#2c335e'];
  const O=SCENE_OFF,ants=[],neons=[];
  /* ---- sky: gradient bands, stars, sun or moon ---- */
  const sky=layer(320,180);
  {
    const x=sky.x;
    for(let i=0;i<8;i++){const c=mixH(day[i],night[i],n),c2=mixH(day[Math.min(7,i+1)],night[Math.min(7,i+1)],n),y0=i*15;PR(x,c,0,y0,320,15);
      for(let xx=(i%2);xx<320;xx+=2)PR(x,c2,xx,y0+13,1,1);for(let xx=((i+1)%2);xx<320;xx+=2)PR(x,c2,xx,y0+14,1,1)}
    PR(x,mixH(day[7],night[7],n),0,120,320,60);
    if(k>.35){const r=rng(3);x.globalAlpha=clamp((k-.35)*2,0,1);for(let i=0;i<70;i++)PR(x,'#dfe6ff',Math.floor(r()*320),Math.floor(r()*80),1,1);x.globalAlpha=1}
    if(k<.55)disc(x,'#ffe0a8',236,104+k*60,13);else disc(x,'#eef0ff',262,26,7);
  }
  /* ---- far skyline ---- */
  const far=layer(520,180);
  for(const b of TC.far)PR(far.x,mixH('#7a68a8','#1b2048',n),b.x+O,180-b.h,b.w,b.h);
  /* ---- mid skyline: windows, signs, antennas, the HEARTH billboard ---- */
  const mid=layer(520,180);
  {
    const x=mid.x,lit=lerp(.72,.28,k),nHeart=Math.round(lerp(1,6,k));
    const sorted=TC.mid.slice().sort((a,b)=>a.rank-b.rank);
    for(const b of TC.mid){
      const bx0=b.x+O,by=180-b.h,body=mixH('#3a3570','#1b1d3e',n);
      PR(x,OUT,bx0-1,by-1,b.w+2,b.h+1);PR(x,body,bx0,by,b.w,b.h);PR(x,lt(body,.12),bx0,by,2,b.h);PR(x,lt(body,.2),bx0,by,b.w,1);
      if(b.ant){PR(x,OUT,bx0+5,by-8,1,8);ants.push({x:bx0+5,y:by-9,seed:b.x})}
      if(b.tank){PR(x,OUT,bx0+b.w-11,by-7,9,7);PR(x,dk(body,.8),bx0+b.w-10,by-6,7,6)}
      if(b.hearth){      // billboard: 62px wide, centred on the tower, both legs standing on its roof
        const sx0=bx0+Math.round((b.w-62)/2),sy0=by-26;
        PR(x,OUT,sx0-1,sy0-1,64,22);PR(x,'#3a1d1a',sx0,sy0,62,20);PR(x,'#ffb38a',sx0,sy0,62,1);PR(x,'#ffb38a',sx0,sy0+19,62,1);
        PR(x,OUT,sx0+10,sy0+20,2,6);PR(x,OUT,sx0+50,sy0+20,2,6);
        heartPx(x,sx0+3,sy0+5,'#ff9ab8');artTxt(x,'HEARTH',sx0+13,sy0+4,'#fff1e6');artTxt(x,'ALWAYS HERE',sx0+13,sy0+11,'#ffc6a8');
      }
      for(const w of b.win){const on=w.k<lit;PR(x,on?(w.c<.55?'#ffd98a':'#86f0ff'):mixH('#2a2a58','#151735',n),bx0+w.x,by+w.y,2,3)}
      const hi=sorted.indexOf(b)<nHeart;
      if(b.sign>=0||hi){const sx=bx0+b.w-6,sy=by+12;PR(x,OUT,sx-1,sy-1,6,20);PR(x,hi?'#3a1622':'#10243a',sx,sy,4,18);
        if(hi){heartPx(x,sx-1,sy+2,'#ff9ab8');PR(x,'#ffb38a',sx,sy+10,4,1);PR(x,'#ffb38a',sx,sy+13,4,1)}else{PR(x,'#7ff2ff',sx+1,sy+2,2,14);PR(x,'#10243a',sx+1,sy+6,2,1);PR(x,'#10243a',sx+1,sy+11,2,1)}}
    }
  }
  /* ---- near rooftops ---- */
  const near=layer(520,180);
  for(const b of TC.near){const x=near.x,bx0=b.x+O;PR(x,OUT,bx0-1,179-b.h,b.w+2,b.h+1);PR(x,mixH('#24204a','#0f1026',n),bx0,180-b.h,b.w,b.h);
    if(b.neon){PR(x,b.col,bx0+3,186-b.h,b.w-6,1);neons.push({x:bx0+3,y:190-b.h,w:Math.floor((b.w-6)/2),col:b.col,seed:b.x})}}
  /* ---- clouds ---- */
  const clouds=TC.clouds.map(c=>({c,spr:cloudSprite(c,n)}));
  /* ---- rain (late game) ---- */
  const rain=[];if(k>.6){const r=rng(9);for(let i=0;i<60;i++)rain.push([r()*320,r()*180])}
  let vig=null,vw=0,vh=0;

  this.k=k;
  /* draw into a display canvas of W x H device pixels. cam is in pixel-art units (0..70). */
  this.render=function(ctx,W,H,t,cam){
    const s=Math.max(1,Math.ceil(Math.max(W/320,H/180)));            // integer scale, covering the canvas
    const ox=Math.round((W-320*s)/2),oy=Math.round((H-180*s)/2);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(sky.c,ox,oy,320*s,180*s);
    for(const o of clouds){
      const cx=((o.c.x+t*o.c.sp)%380)-30;
      ctx.drawImage(o.spr.c,ox+Math.round((cx-o.spr.ax)*s),oy+Math.round((o.c.y-o.spr.ay)*s),o.spr.w*s,o.spr.h*s);
    }
    const lx=(par)=>ox+Math.round((-O-cam*par)*s);                    // camera offset snapped to whole screen pixels
    ctx.drawImage(far.c,lx(.2),oy,520*s,180*s);
    ctx.drawImage(mid.c,lx(.5),oy,520*s,180*s);
    ctx.fillStyle='#ff5a6a';
    for(const a of ants)if(Math.floor(t*1.5+a.seed)%2)ctx.fillRect(lx(.5)+a.x*s,oy+a.y*s,s,s);
    ctx.drawImage(near.c,lx(.8),oy,520*s,180*s);
    for(const nn of neons)if(Math.sin(t*3+nn.seed)>-.6){ctx.fillStyle=nn.col;ctx.fillRect(lx(.8)+nn.x*s,oy+nn.y*s,nn.w*s,s)}
    if(rain.length){
      ctx.fillStyle='rgba(180,200,255,.28)';
      for(const r of rain){const rx=((r[0]+t*20)%320),ry=((r[1]+t*120)%180);ctx.fillRect(ox+Math.round(rx*s),oy+Math.round(ry*s),s,3*s)}
    }
    if(!vig||vw!==W||vh!==H){   // vignette, cached per size
      vw=W;vh=H;vig=document.createElement('canvas');vig.width=W;vig.height=H;
      const v=vig.getContext('2d'),g=v.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,W*.62);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.4)');v.fillStyle=g;v.fillRect(0,0,W,H);
    }
    ctx.drawImage(vig,0,0);
  };
}

/* the title screen's view of the scene: sizes the canvas in device pixels and draws every animation frame */
const Title={
  scene:null,w:0,h:0,
  fit(){
    const cv=$('#titleCv'),dpr=Math.min(2,window.devicePixelRatio||1),W=Math.max(1,Math.round(cv.clientWidth*dpr)),H=Math.max(1,Math.round(cv.clientHeight*dpr));
    if(W!==this.w||H!==this.h){this.w=W;this.h=H;cv.width=W;cv.height=H}
  },
  draw(t,camOverride){
    if(!this.scene)this.scene=new TitleScene(TITLE_K);
    if(!this.w)this.fit();
    const cv=$('#titleCv');
    const hook=/[#&]title=(\d+)/.exec(location.hash);          // test hook: #title=30 freezes the camera at 30
    this.scene.render(cv.getContext('2d'),this.w,this.h,hook?0:t,camOverride!==undefined?camOverride:hook?+hook[1]:Math.sin(t*.06)*30+30);
  }
};
addEventListener('resize',()=>{Title.w=0});

/* ===== The logo: the HEARTH heart perched on top of the RETENTION wordmark, a hand gripping each side.
   Drawn on tiny 44x40 canvases (class .logoHeart on the gate and the title) and redrawn every frame so it bobs and blinks. ===== */
const Logo={
  draw(t){
    document.querySelectorAll('canvas.logoHeart').forEach(cv=>{
      if(!cv.offsetParent)return;                       // hidden screens cost nothing
      const x=cv.getContext('2d');x.clearRect(0,0,44,40);x.imageSmoothingEnabled=false;
      const bob=(Math.sin(t*2.2)>.35)?1:0;
      const h=tmp(32,32,'logoH');drawHearthy(h.x,t,0);
      x.drawImage(h.c,6,bob);
      // arms: a 2px pink line from the heart's sides down to a hand on the wordmark (mirrored for the right)
      const arm=[[10,19],[9,21],[8,23],[7,25],[6,27],[5,29]];
      for(const side of [0,1]){
        const X=px=>side?42-px:px;
        arm.forEach(([ax,ay],i)=>{ay+=i<2?bob:0;PR(x,OUT,X(ax)-1,ay-1,4,4)});
        arm.forEach(([ax,ay],i)=>{ay+=i<2?bob:0;PR(x,'#ff7fae',X(ax),ay,2,2)});
        const hx=side?37:3;PR(x,OUT,hx-1,30,6,6);PR(x,'#ffb0cf',hx,31,4,4);PR(x,'#ffd8e8',hx,31,4,1);   // the hand, flat on the letters
      }
    });
  }
};
