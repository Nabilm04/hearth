/* ===== Pixel art engine =====
   Everything is drawn in code. Objects are drawn flat, then given a 1px dark outline (ink) and shading, the look of
   the reference art. The world drifts with two numbers: kl (light/isolation, from wellbeing + connection) and
   kd (screen glow / HEARTH presence, from relationship depth). Static layers are cached, moving parts redraw. */
const OUT='#15191c';
/* the room's own colours live in css/style.css (--room-*); read once at startup so canvas and UI cannot diverge */
const ROOM=(()=>{const cs=getComputedStyle(document.documentElement),g=(k,d)=>(cs.getPropertyValue(k)||'').trim()||d;
  return{wood:g('--room-wood','#6a4430'),woodHi:g('--room-wood-hi','#8a5a3a'),woodLo:g('--room-wood-lo','#5a3826'),bed:g('--room-bed','#2a5a4a')}})();
const lerp=(a,b,k)=>a+(b-a)*k;
function rng(seed){let s=seed;return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const toHex=a=>'#'+a.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');
const mixH=(a,b,k)=>{const A=rgb(a),B=rgb(b);k=clamp(k,0,1);return toHex(A.map((v,i)=>v+(B[i]-v)*k))};
const dk=(c,k)=>toHex(rgb(c).map(v=>v*k)),lt=(c,k)=>toHex(rgb(c).map(v=>v+(255-v)*k));
function layer(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.imageSmoothingEnabled=false;return{c,x}}
const _TMP={};const tmp=(w,h,k)=>_TMP[k+w+'x'+h]||(_TMP[k+w+'x'+h]=layer(w,h));
const PR=(x,c,a,b,w,h)=>{x.fillStyle=c;x.fillRect(Math.round(a),Math.round(b),Math.round(w),Math.round(h))};
function crisp(x){const w=x.canvas.width,h=x.canvas.height,d=x.getImageData(0,0,w,h),a=d.data;for(let i=3;i<a.length;i+=4)a[i]=a[i]>110?255:0;x.putImageData(d,0,0)}
function ink(dst,fn,col=OUT){
  const w=dst.canvas.width,h=dst.canvas.height,t=tmp(w,h,'t'),s=tmp(w,h,'s');
  t.x.clearRect(0,0,w,h);fn(t.x);crisp(t.x);
  s.x.globalCompositeOperation='source-over';s.x.clearRect(0,0,w,h);s.x.drawImage(t.c,0,0);
  s.x.globalCompositeOperation='source-in';s.x.fillStyle=col;s.x.fillRect(0,0,w,h);s.x.globalCompositeOperation='source-over';
  for(const[dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])dst.drawImage(s.c,dx,dy);
  dst.drawImage(t.c,0,0);
}
function disc(x,c,cx,cy,r){for(let yy=-r;yy<=r;yy++){const w=Math.floor(Math.sqrt(r*r-yy*yy+r*.6));PR(x,c,cx-w,cy+yy,w*2+1,1)}}
const AF={A:['.X.','X.X','XXX','X.X','X.X'],B:['XX.','X.X','XX.','X.X','XX.'],C:['.XX','X..','X..','X..','.XX'],E:['XXX','X..','XX.','X..','XXX'],H:['X.X','X.X','XXX','X.X','X.X'],
 I:['XXX','.X.','.X.','.X.','XXX'],K:['X.X','X.X','XX.','X.X','X.X'],L:['X..','X..','X..','X..','XXX'],M:['X.X','XXX','XXX','X.X','X.X'],N:['XXX','X.X','X.X','X.X','X.X'],
 O:['.X.','X.X','X.X','X.X','.X.'],R:['XX.','X.X','XX.','X.X','X.X'],S:['.XX','X..','.X.','..X','XX.'],T:['XXX','.X.','.X.','.X.','.X.'],U:['X.X','X.X','X.X','X.X','XXX'],
 W:['X.X','X.X','XXX','XXX','X.X'],Y:['X.X','X.X','.X.','.X.','.X.'],' ':['...','...','...','...','...'],
 '0':['XXX','X.X','X.X','X.X','XXX'],'1':['.X.','XX.','.X.','.X.','XXX'],'2':['XXX','..X','XXX','X..','XXX'],'3':['XXX','..X','XXX','..X','XXX'],'4':['X.X','X.X','XXX','..X','..X'],
 '5':['XXX','X..','XXX','..X','XXX'],'6':['XXX','X..','XXX','X.X','XXX'],'7':['XXX','..X','.X.','.X.','.X.'],'8':['XXX','X.X','XXX','X.X','XXX'],'9':['XXX','X.X','XXX','..X','XXX'],':':['...','.X.','...','.X.','...']};
const ART_MISS=new Set();
function artTxt(x,str,px,py,col,sc=1){x.fillStyle=col;[...str].forEach((ch,i)=>{const g=AF[ch];if(!g){ART_MISS.add(ch);return}g.forEach((row,r)=>{for(let c=0;c<3;c++)if(row[c]==='X')x.fillRect(px+(i*4+c)*sc,py+r*sc,sc,sc)})})}
/* the HEARTH brand palette: the same values as the CSS --pk-* tokens, so canvas art and UI match */
const PK={50:'#f8f9fb',100:'#eef1f4',200:'#dbe1e8',300:'#96e6de',400:'#7be0d6',500:'#4ed6c8',700:'#4f6987',ink:'#202831',mint:'#4fcf9a',plum:'#4e6176'};
const HEART_PX=['.XX.XX.','XXXXXXX','XXXXXXX','.XXXXX.','..XXX..','...X...'];
/* a tiny mascot for small canvas scenes: the pixel heart with a face (sc = pixels per heart cell) */
function miniHearthy(x,px,py,sc,blink){
  heartPx(x,px,py,PK[400],sc);
  x.fillStyle=PK[200];x.fillRect(px+sc,py,Math.max(1,sc),Math.max(1,sc));            // highlight
  x.fillStyle=PK.ink;
  const e=Math.max(1,Math.round(sc*.6));
  if(blink){x.fillRect(px+Math.round(1.6*sc),py+Math.round(2.4*sc),e,1);x.fillRect(px+Math.round(4.2*sc),py+Math.round(2.4*sc),e,1)}
  else{x.fillRect(px+Math.round(1.6*sc),py+Math.round(1.9*sc),e,Math.max(1,Math.round(sc*.9)));x.fillRect(px+Math.round(4.2*sc),py+Math.round(1.9*sc),e,Math.max(1,Math.round(sc*.9)))}
  x.fillRect(px+Math.round(2.6*sc),py+Math.round(3.5*sc),Math.max(2,Math.round(sc*1.8)),1);   // smile
}
function heartPx(x,px,py,col,sc=1){x.fillStyle=col;HEART_PX.forEach((r,i)=>[...r].forEach((c,j)=>{if(c==='X')x.fillRect(px+j*sc,py+i*sc,sc,sc)}))}
const gfxOn=()=>settings.gfx!=='low';
function grain(x,a,seed){if(!gfxOn())return;const w=x.canvas.width,h=x.canvas.height,r=rng(seed);for(let i=0;i<w*h/140;i++){x.fillStyle=r()<.5?`rgba(255,255,255,${a})`:`rgba(0,0,0,${a*1.4})`;x.fillRect(Math.floor(r()*w),Math.floor(r()*h),1,1)}}
function bloom(x,amt){if(!gfxOn())return;const w=x.canvas.width,h=x.canvas.height,b=tmp(w,h,'b');if(!('filter' in b.x))return;b.x.clearRect(0,0,w,h);b.x.filter='blur(2px) brightness(1.15)';b.x.drawImage(x.canvas,0,0);b.x.filter='none';x.save();x.globalCompositeOperation='lighter';x.globalAlpha=amt;x.drawImage(b.c,0,0);x.restore()}

/* ---------- drift: two numbers drive the whole world ---------- */
function driftOf(st){
  const light=st.w*.6+st.s*.4;
  const kl=clamp((48-light)/40,0,1),kd=clamp(st.d/70,0,1);
  return{kl,kd,k:clamp(.65*kl+.5*kd,0,1)};
}
const roomDark=v=>driftOf(v).k;
const lookKey=L=>[L.skin,L.hair,L.hood,L.style,L.glasses?1:0].join('|');

/* ---------- the seated person, back view ---------- */
const SEAT=[
"......oooooo......",".....ohhhhhho.....","....ohhHHhhhho....","....ohhhhhhhho....","....ohhhhhhhho....","....oshhhhhhso....",".....ohhhhhho.....",
"...oooccccccooo...","..occcCCCCCCccco..",".occccCccccCcccco.",".occcccCccCccccco.","occckkkkkkkkkkccco","occckKKKKKKKKkccco","occckkkkkkkkkkccco",
".occkkkkkkkkkkcco.",".occkkkkkkkkkkcco.","..ookkkkkkkkkkoo..","...ookkkkkkkkoo...","...ppokkkkkkopp...","...ppo.okko.opp...","...ppo..kk..opp...",
"...sso..kk..oss...",".....wwwwwwww.....","....w..w..w..w...."];
function drawSeat(x,px,py,look,k,t,s=1){
  const pal={o:OUT,h:look.hair,H:lt(look.hair,.3),s:look.skin,c:look.hood,C:dk(look.hood,.8),k:'#25282b',K:'#3c4044',p:'#2a3048',w:'#16191c'};
  const sink=k>.55?1:0,bob=Math.sin(t*1.6)>.2?0:1;
  SEAT.forEach((row,r)=>{const dy=r<7?sink+bob*(1-sink):0,dx=r<7&&k>.8?-1:0;[...row].forEach((ch,c)=>{const col=pal[ch];if(col)PR(x,col,px+(c+dx)*s,py+(r+dy)*s,s,s)})});
}

/* ================= title city: flat layered skyline, dusk to night ================= */
const TC=(()=>{const r=rng(11),far=[],mid=[],near=[],clouds=[];
  for(let x=-10;x<440;){const w=14+r()*24,h=40+r()*50;far.push({x,w,h});x+=w-2}
  let hasTower=false;
  for(let x=-6;x<440;){let w=22+Math.floor(r()*26),h=60+Math.floor(r()*70);
    const tower=!hasTower&&x>=150;       // the HEARTH tower: always wide and tall enough to carry the billboard
    if(tower){w=Math.max(w,72);h=Math.max(h,96);hasTower=true}
    const win=[];
    for(let wy=6;wy<h-6;wy+=5)for(let wx=3;wx<w-4;wx+=4)win.push({x:wx,y:wy,k:r(),c:r()});
    mid.push({x,w,h,win,ant:!tower&&r()<.4,tank:!tower&&r()<.25,sign:r()<.5?Math.floor(r()*3):-1,rank:r(),hearth:tower});x+=w+Math.floor(r()*3)}
  for(let x=0;x<440;){const w=26+Math.floor(r()*30),h=22+Math.floor(r()*26);near.push({x,w,h,neon:r()<.5,col:r()<.5?'#7ff2ff':'#8ae4db'});x+=w+2}
  for(let i=0;i<7;i++)clouds.push({x:r()*360,y:54+r()*24,s:6+r()*9,sp:1+r()*2.5});
  return{far,mid,near,clouds}})();
function vignetteX(x,a){const w=x.canvas.width,h=x.canvas.height,g=x.createRadialGradient(w/2,h/2,h*.35,w/2,h/2,w*.62);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${a})`);x.fillStyle=g;x.fillRect(0,0,w,h)}

/* ================= their building: brick and stone ================= */
const BLD=[{x:-8,w:104,h:150,brick:'#7a3e46',trim:'#8a8fb0',fl:3},{x:96,w:128,h:168,brick:'#525962',trim:'#96abc4',fl:3,mine:true},{x:224,w:110,h:142,brick:'#7a3e46',trim:'#8a8fb0',fl:3}];
const BLD_WINDOW={x:170,y:77}; // centre of their window (for the zoom)
function drawBuildingFrame(x,t,k){
  x.imageSmoothingEnabled=false;
  PR(x,mixH('#3c4754','#1c2229',k),0,0,320,180);
  const rr=rng(4);for(let i=0;i<9;i++){const bx=i*40-10,bh=40+rr()*40;PR(x,mixH('#4c5764','#242a32',k),bx,0,38,bh);for(let y=6;y<bh-4;y+=6)for(let xx=4;xx<34;xx+=6)if(rr()<lerp(.55,.15,k))PR(x,'#c8b878',bx+xx,y,3,3)}
  const r=rng(21);
  BLD.forEach((b,bi)=>{
    const top=180-b.h-12;
    PR(x,OUT,b.x-1,top-1,b.w+2,b.h+2);PR(x,b.brick,b.x,top,b.w,b.h);
    for(let y=top+2;y<top+b.h;y+=3){PR(x,dk(b.brick,.82),b.x,y,b.w,1);for(let xx=b.x+((y/3)%2?0:3);xx<b.x+b.w;xx+=6)PR(x,dk(b.brick,.82),xx,y-2,1,2)}
    PR(x,OUT,b.x-1,top-1,b.w+2,8);PR(x,b.trim,b.x-1,top,b.w+2,6);PR(x,lt(b.trim,.3),b.x-1,top,b.w+2,1);PR(x,dk(b.trim,.7),b.x-1,top+5,b.w+2,1);
    const floorH=Math.floor((b.h-30)/b.fl),cols=Math.floor((b.w-10)/26);
    for(let f=0;f<b.fl;f++){
      const fy=top+10+f*floorH;PR(x,b.trim,b.x,fy+floorH-4,b.w,3);PR(x,dk(b.trim,.7),b.x,fy+floorH-2,b.w,1);
      for(let c=0;c<cols;c++){
        const wx=b.x+8+c*Math.floor((b.w-16)/cols)+2,wy=fy+4,ww=16,wh=floorH-12;
        const mine=b.mine&&f===1&&c===Math.floor(cols/2);
        const on=mine||r()<lerp(.62,.12,k)*(1+bi*.1);
        PR(x,OUT,wx-3,wy-3,ww+6,wh+6);PR(x,b.trim,wx-2,wy-2,ww+4,wh+4);PR(x,lt(b.trim,.25),wx-2,wy-2,ww+4,1);PR(x,dk(b.trim,.65),wx-2,wy+wh+1,ww+4,1);
        let glass=on?'#f2e7a6':'#22403e';
        if(mine)glass=mixH('#f2e7a6','#7fd8ff',k);
        PR(x,glass,wx,wy,ww,wh);PR(x,on?dk(glass,.86):'#1a3230',wx,wy+Math.floor(wh/2),ww,1);PR(x,on?dk(glass,.86):'#1a3230',wx+Math.floor(ww/2),wy,1,wh);
        if(!on)PR(x,'#2e5250',wx+1,wy+1,3,1);
        if(mine&&k>.4)PR(x,'#2a3040',wx,wy,ww,Math.floor(wh*(k-.4)*1.1));
      }
    }
    const dx=b.x+Math.floor(b.w/2)-10,dy=180-34;PR(x,OUT,dx-3,dy-3,26,26);PR(x,b.trim,dx-2,dy-2,24,24);PR(x,'#4a2e2a',dx,dy,20,20);PR(x,'#f2e7a6',dx+2,dy+2,7,8);PR(x,'#f2e7a6',dx+11,dy+2,7,8);
    PR(x,OUT,dx-6,180-12,32,3);PR(x,b.trim,dx-5,180-11,30,2);
  });
  PR(x,OUT,0,168,320,1);PR(x,'#626972',0,169,320,5);PR(x,'#424850',0,174,320,6);
  PR(x,OUT,48,96,3,72);PR(x,'#2e3236',49,96,1,72);PR(x,OUT,44,92,11,5);PR(x,Math.sin(t*9)>.97&&k>.5?'#a08060':'#ffd08a',45,93,9,3);
  if(k>.3){      // HEARTH pole sign: anchored to the pavement like the street lamp, so it can't float off the wall
    const sx=292,sy=130,sh=26;
    PR(x,OUT,sx+11,sy+sh,4,168-(sy+sh));PR(x,'#2e3236',sx+12,sy+sh,2,168-(sy+sh));PR(x,OUT,sx+8,166,10,3);PR(x,'#2e3236',sx+9,167,8,1);
    PR(x,OUT,sx-1,sy-1,28,sh+2);PR(x,'#1e2226',sx,sy,26,sh);PR(x,'#ffb38a',sx,sy,26,1);PR(x,'#ffb38a',sx,sy+sh-1,26,1);
    heartPx(x,sx+9,sy+3,'#93e6dd');artTxt(x,'HEARTH',sx+2,sy+11,'#ffe6d6');PR(x,'#ffc6a8',sx+4,sy+18,18,1);PR(x,'#ffc6a8',sx+6,sy+21,14,1)}
  if(k>.5){x.fillStyle='rgba(180,200,255,.25)';const rr2=rng(9);for(let i=0;i<50;i++)x.fillRect(Math.floor((rr2()*320+t*20)%320),Math.floor((rr2()*180+t*110)%180),1,3)}
  const g=x.createRadialGradient(160,72,2,160,72,30+20*k);g.addColorStop(0,k>.4?'rgba(127,216,255,.18)':'rgba(255,220,140,.12)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(110,30,100,90);
}

/* ================= the room: cosy isometric diorama ================= */
const ISO={ox:154,oy:76,tw:26,th:13,zs:1.3};
const IP=(x,y,z=0)=>[ISO.ox+(x-y)*ISO.tw/2,ISO.oy+(x+y)*ISO.th/2-z*ISO.zs];
function ipoly(x,pts,c){x.fillStyle=c;x.beginPath();pts.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.fill()}
function ibox(x,x0,y0,z0,w,d,h,c){
  ipoly(x,[IP(x0,y0,z0+h),IP(x0+w,y0,z0+h),IP(x0+w,y0+d,z0+h),IP(x0,y0+d,z0+h)],c);
  ipoly(x,[IP(x0,y0+d,z0),IP(x0+w,y0+d,z0),IP(x0+w,y0+d,z0+h),IP(x0,y0+d,z0+h)],dk(c,.8));
  ipoly(x,[IP(x0+w,y0,z0),IP(x0+w,y0+d,z0),IP(x0+w,y0+d,z0+h),IP(x0+w,y0,z0+h)],dk(c,.64));
}
function iplane(x,o,u,v,cw,ch,fn){x.save();x.setTransform((u[0]-o[0])/cw,(u[1]-o[1])/cw,(v[0]-o[0])/ch,(v[1]-o[1])/ch,o[0],o[1]);fn(x);x.restore()}
const faceX=(x,xp,y0,y1,z0,z1,cw,ch,fn)=>iplane(x,IP(xp,y0,z1),IP(xp,y1,z1),IP(xp,y0,z0),cw,ch,fn);
const faceY=(x,yp,x0,x1,z0,z1,cw,ch,fn)=>iplane(x,IP(x0,yp,z1),IP(x1,yp,z1),IP(x0,yp,z0),cw,ch,fn);
const faceT=(x,z,x0,x1,y0,y1,cw,ch,fn)=>iplane(x,IP(x0,y0,z),IP(x1,y0,z),IP(x0,y1,z),cw,ch,fn);
const ROOM_W=8,ROOM_D=7,ROOM_H=52;
function plantLeaves(x,cx,cy,z,size,stage){
  const leaf=['#3f9a4e','#7a9a3a','#9a8a3a'][stage],leaf2=['#5cc06a','#9ab04a','#b09a48'][stage];
  const p=IP(cx,cy,z),droop=stage*2;
  for(let i=0;i<7;i++){const a=i/7*Math.PI*2,lx=p[0]+Math.cos(a)*size*.9,ly=p[1]-size*.6+Math.sin(a)*size*.45+droop;disc(x,i%2?leaf:leaf2,Math.round(lx),Math.round(ly),Math.max(2,Math.round(size*.45)))}
  disc(x,leaf2,Math.round(p[0]),Math.round(p[1]-size*.8+droop),Math.max(2,Math.round(size*.5)));
}
const plantInk=(a,cx,cy,z,size,stage)=>ink(a,x=>plantLeaves(x,cx,cy,z,size,stage));

/* ---------- habits: what the person's life leaves in the room (read from state, never from the room itself) ---------- */
function habitsOf(st){
  const f=(st&&st.flags)||{},dg=(st&&st.delegated)||0,w=st&&typeof st.w==='number'?st.w:60;
  return{bags:dg>=2?Math.min(3,dg):0,team:f.team==='joined'?'joined':f.team==='dropped'?'dropped':'',
    photo:f.mom?'up':f.momMissed?'down':'',note:f.friendReplyBy==='them'?1:0,receipt:st&&st.dayPass?1:0,bowl:w>=45?2:w>=30?1:0};
}
/* part of the static layer's cache key: any change here redraws the props */
const habitSig=st=>{const h=habitsOf(st);return [h.bags,h.team,h.photo,h.note,h.receipt,h.bowl].join(':')};
const CALM=()=>RM||/still/.test(location.hash);          // reduced motion and #still: nothing in the room moves on its own
function pline(x,c,a,b){a=a.map(Math.round);b=b.map(Math.round);let[x0,y0]=a;const[x1,y1]=b,dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;x.fillStyle=c;
  for(let n=0;n<400;n++){x.fillRect(x0,y0,1,1);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}}
function cable(x,c,pts){for(let i=1;i<pts.length;i++)pline(x,c,pts[i-1],pts[i])}
function drawBag(x,x0,y0,open){
  ibox(x,x0,y0,0,.9,.6,3.4,'#3a6a8a');
  if(open){ipoly(x,[IP(x0+.08,y0+.08,3.4),IP(x0+.82,y0+.08,3.4),IP(x0+.82,y0+.52,3.4),IP(x0+.08,y0+.52,3.4)],'#1d2c3a');ibox(x,x0+.12,y0+.1,3.4,.65,.12,.5,'#4f86a8')}
  else ibox(x,x0+.1,y0+.05,3.4,.7,.5,.5,'#2a5a7a');
}
const phoneAt=P=>P.phone===2?[5.95,.35,9.2]:[.85,4.38,15.6];
/* ---------- the dark cat: where it sits tells you how they are, no caption needed ---------- */
function catFor(kl,kd){const k=clamp(.65*kl+.5*kd,0,1);
  if(kl>.7&&kd>.65)return{pose:'sit',spot:'door'};
  if(k>=.6)return{pose:'sit',spot:'desk'};
  if(k>=.3)return{pose:'lie',spot:'rug'};
  return{pose:'lie',spot:'bed'};}
function catPose(st){const D=driftOf(st);return catFor(Math.round(D.kl*20)/20,Math.round(D.kd*20)/20)}
const CAT_SPOT={bed:[6.6,2.2,7.7],rug:[4.2,4.0,.2],desk:[.62,2.5,15.6],door:[.85,6.45,0]};
/* the cat is the user's reference sprite sheet, pixel for pixel: o outline, w light fur, g shade */
const CAT_PAL={o:'#2f2f2e',w:'#e0e0e0',g:'#b5b5b5'};
const CAT_G={
  lie:['........oo...oo.','........ogooogo.','......ooowwwwwo.','....oowwooogooo.','...owwwwowwwwwo.','.oooowwwoooogoo.','owwwgowogwwwowwo','oooooooooooooooo'],
  sit:[['.....oo...oo','.....ogooogo','.....ogwwwwo','.....ogoggoo','.....ogwwwwo','.....ogggggo','....oggwwwo.','....oggwwwo.','....ogwwwwo.','.oooggwowowo','oggoggwowowo','oooooooooooo'],
       ['......oo..oo','......ogoogo','.....ogwwwo.','.....ogwoggo','.....ogwwwwo','.....ogggggo','....oggwwwo.','....oggwwwo.','....ogwwwwo.','.oooggwowowo','oggoggwowowo','oooooooooooo']],
  sitFlick:['.....oo...oo.','.....ogooogo.','.....ogwwwwo.','.....ogoogoo.','.....ogwwwwo.','.....ogggggo.','....oggwwooo.','....oggwogwwo','....ogwwoooo.','.oooggwowo...','oggoggwowo...','oooooooooo...']};
const _CATC=new Map();
/* o has frame, flick, flip, shade (0-3, how dark the room is) and sil (night-desk silhouette). Cached: a handful of tiny canvases */
function catSprite(pose,o){
  const key=pose+(o.frame?'B':'')+(o.flick?'F':'')+(o.flip?'L':'')+(o.sil?'S':o.shade||0);
  let c=_CATC.get(key);if(c)return c;
  let g=pose==='lie'?CAT_G.lie.slice():o.flick?CAT_G.sitFlick:CAT_G.sit[o.frame?1:0];
  if(pose==='lie'&&o.frame)g.splice(4,0,g[4]);                         // one row taller while it breathes in
  g=g.map(r=>o.flip?[...r].reverse():[...r]);
  const f=o.sil?.32:[1,.88,.76,.64][o.shade||0],H=g.length,W=g[0].length;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
  for(let y=0;y<H;y++)for(let xx=0;xx<W;xx++){const ch=g[y][xx];if(ch==='.'||!CAT_PAL[ch])continue;x.fillStyle=ch==='o'?CAT_PAL.o:dk(CAT_PAL[ch],f);x.fillRect(xx,y,1,1)}
  _CATC.set(key,cv);return cv;
}
function drawCat(x,S,st,t){
  const{pose,spot}=S.cat,calm=CALM()||!t,ph=((st.seed||7)%4)+4;           // flick every 4-7 s, decided by the seed
  const o={frame:!calm&&Math.floor(t/.8)%2===1,flick:!calm&&pose==='sit'&&((t+ph*.37)%ph)<.3,flip:spot==='door',shade:Math.round(S.k*3)};
  const sp=CAT_SPOT[spot],p=IP(sp[0],sp[1],sp[2]),cv=catSprite(pose,o);
  x.drawImage(cv,Math.round(p[0]-cv.width/2),Math.round(p[1]-cv.height));
}
/* the food bowl: a real little sprite on open floor by the foot of the bed (full, half or empty by wellbeing) */
const BOWL_P={o:'#15191c',w:'#e8ecf0',B:'#5a8ab0',K:'#d8a050',k:'#b8803a',d:'#3a2418'};
const BOWL_G=[['.ooooooooo.','odddddddddo','owwwwwwwwwo','oBBBBBBBBBo','.oBBBBBBBo.','..ooooooo..'],
              ['.ooooooooo.','oddKkKkKddo','owwwwwwwwwo','oBBBBBBBBBo','.oBBBBBBBo.','..ooooooo..'],
              ['...oKKKo...','.oKkKkKkKo.','owwwwwwwwwo','oBBBBBBBBBo','.oBBBBBBBo.','..ooooooo..']];
function drawBowl(x,level,px,py){BOWL_G[level].forEach((r,i)=>[...r].forEach((ch,j)=>{if(ch!=='.')PR(x,BOWL_P[ch],px+j,py+i,1,1)}))}
/* the HEARTH interface on a tiny screen: title bar, the heart, chat bubbles that multiply as they lean on it */
const HS_HEART=['X.X','XXX','.X.'];
function drawHearthScreen(c,w,h,kd,t){
  PR(c,'#18b5a8',0,0,w,Math.max(2,Math.round(h*.12)));
  const sc=kd>.5?2:1,hy=Math.round(h*.22);
  c.fillStyle='#93e6dd';HS_HEART.forEach((r,i)=>[...r].forEach((ch,j)=>{if(ch==='X')c.fillRect(1+j*sc,hy+i*sc,sc,sc)}));
  const n=kd<.33?2:kd<.66?3:4,x0=3+3*sc+1,rw=w-x0-1,rowH=Math.max(2,Math.floor((h-hy-3)/n)),fr=[.8,.55,.7,.45];
  for(let i=0;i<n;i++){const bw=Math.max(4,Math.round(rw*fr[i])),left=i%2===0;PR(c,left?'#ffc6a8':'#7ff2ff',left?x0:x0+rw-bw,hy+i*rowH,bw,Math.max(1,rowH-1))}
  if(Math.floor(t*2)%2)PR(c,'#fff',x0,Math.min(h-2,hy+n*rowH),1,2);
}
function roomParams(kl,kd,st){const k=clamp(.65*kl+.5*kd,0,1);return{k,kl,kd,hab:habitsOf(st),phone:kd<.35?0:kd<.65?1:2,cat:catFor(kl,kd),
  wall:mixH('#6e5a52','#474a4d',kl),wallL:mixH('#5e4c46','#3d4043',kl),wain:mixH('#4e3a32','#363038',kl),floor:mixH(ROOM.woodHi,'#5e4a3e',kl),
  lamp:kl<.78?1-kl*.6:0,candle:kl<.35?1:0,mon:lerp(.25,1,kd),blind:lerp(.05,.6,kl),plant:kl<.4?0:kl<.75?1:2,cans:Math.floor(kl*6),unmade:kl>.55,peel:kl>.6,notif:kd>.38,
  amb:[lerp(150,70,k),lerp(128,74,k),lerp(122,104,k)].map(Math.round),warm:lerp(.75,.12,kl),heart:lerp(.05,.85,kd)}}

function makeRoomRenderer(){
  const A=layer(320,180),LM=layer(320,180),WIN=layer(60,48);let key='',S=null;
  function renderStatic(S){
    const a=A.x;a.clearRect(0,0,320,180);
    ink(a,x=>{ipoly(x,[IP(0,ROOM_D,0),IP(ROOM_W,ROOM_D,0),IP(ROOM_W,ROOM_D,-5),IP(0,ROOM_D,-5)],'#5a3624');ipoly(x,[IP(ROOM_W,0,0),IP(ROOM_W,ROOM_D,0),IP(ROOM_W,ROOM_D,-5),IP(ROOM_W,0,-5)],'#46291c');
      for(let i=0;i<ROOM_W;i++)for(let j=0;j<ROOM_D;j++){ipoly(x,[IP(i,j),IP(i+1,j),IP(i+1,j+1),IP(i,j+1)],(i*3+j)%4?S.floor:dk(S.floor,.93));
        for(let q=1;q<3;q++){const a1=IP(i,j+q/3),b1=IP(i+1,j+q/3);x.strokeStyle=dk(S.floor,.72);x.lineWidth=1;x.beginPath();x.moveTo(a1[0],a1[1]);x.lineTo(b1[0],b1[1]);x.stroke()}}});
    ink(a,x=>{
      ipoly(x,[IP(0,0,0),IP(ROOM_W,0,0),IP(ROOM_W,0,ROOM_H),IP(0,0,ROOM_H)],S.wall);ipoly(x,[IP(0,0,0),IP(0,ROOM_D,0),IP(0,ROOM_D,ROOM_H),IP(0,0,ROOM_H)],S.wallL);
      ipoly(x,[IP(0,0,0),IP(ROOM_W,0,0),IP(ROOM_W,0,13),IP(0,0,13)],S.wain);ipoly(x,[IP(0,0,0),IP(0,ROOM_D,0),IP(0,ROOM_D,13),IP(0,0,13)],dk(S.wain,.9));
      ipoly(x,[IP(0,0,13),IP(ROOM_W,0,13),IP(ROOM_W,0,14.2),IP(0,0,14.2)],lt(S.wain,.25));ipoly(x,[IP(0,0,13),IP(0,ROOM_D,13),IP(0,ROOM_D,14.2),IP(0,0,14.2)],lt(S.wain,.18));
      ipoly(x,[IP(-.3,-.3,ROOM_H),IP(ROOM_W,-.3,ROOM_H),IP(ROOM_W,0,ROOM_H),IP(0,0,ROOM_H)],'#8a7a74');ipoly(x,[IP(-.3,-.3,ROOM_H),IP(0,0,ROOM_H),IP(0,ROOM_D,ROOM_H),IP(-.3,ROOM_D,ROOM_H)],'#7a6a64');
      ipoly(x,[IP(ROOM_W,-.3,0),IP(ROOM_W,0,0),IP(ROOM_W,0,ROOM_H),IP(ROOM_W,-.3,ROOM_H)],dk(S.wall,.7));ipoly(x,[IP(-.3,ROOM_D,0),IP(0,ROOM_D,0),IP(0,ROOM_D,ROOM_H),IP(-.3,ROOM_D,ROOM_H)],dk(S.wallL,.8));
    });
    ink(a,x=>{faceX(x,.02,4.8,5.9,30,42,12,12,c=>{PR(c,'#c8b090',0,0,12,12);PR(c,'#3a5a6a',1,1,10,10);PR(c,'#e8e0c8',3,4,6,1);PR(c,'#7a9aaa',2,7,8,3)});
      faceX(x,.02,6.1,6.8,33,41,8,8,c=>{PR(c,'#c8b090',0,0,8,8);PR(c,'#6a4a3a',1,1,6,6);PR(c,'#e8c070',2,3,4,2)});
      faceY(x,.02,1.1,2.6,26,44,14,18,c=>{PR(c,'#24282c',0,0,14,18);PR(c,'#1a2a4a',1,1,12,16);PR(c,'#e8ecf0',9,3,2,2);PR(c,'#2a4a5a',1,10,12,7);PR(c,'#3a6a6a',3,7,4,4);PR(c,'#4a7a7a',7,8,4,3);
        if(S.peel){PR(c,S.wall,11,0,3,3);PR(c,'#e8dcc0',11,2,3,1)}});});
    ink(a,x=>{faceY(x,.03,3.6,6.6,17,45,30,28,c=>{PR(c,'#6a4630',0,0,30,28);PR(c,'#000',2,2,26,24)});ibox(x,3.5,0,15.4,3.2,.45,1.6,ROOM.woodHi);ibox(x,3.7,.05,17,.5,.3,3,'#8a4a30');ibox(x,5.9,.1,17,.25,.25,2.2,'#e8d8c0')});   // the candle lives on the windowsill now
    plantInk(a,3.95,.2,20.5,4,S.plant);
    ink(a,x=>{ibox(x,.05,.05,0,1.5,.7,46,ROOM.wood);faceY(x,.75,.05,1.55,0,46,16,46,c=>{PR(c,'#4a2e20',1,1,14,44);
      const cols=['#c86a4a','#4a7a9a','#d8b060','#6a9a5a','#6a798a','#e8e0d0','#4a5a8a'];for(let s=0;s<4;s++){PR(c,ROOM.wood,0,s*11+10,16,2);let bx=2;const rr=rng(s+3);while(bx<14){const bw=1+Math.floor(rr()*2),bh=6+Math.floor(rr()*3);PR(c,cols[Math.floor(rr()*7)],bx,s*11+10-bh,bw,bh);bx+=bw+(rr()<.2?1:0)}}})});
    plantInk(a,.75,.4,47,4,S.plant);
    ink(a,x=>{ibox(x,0,2.4,34,.55,1.6,1.2,'#7a4e34');ibox(x,.05,3.4,35.2,.35,.18,5,'#c86a4a');ibox(x,.05,3.62,35.2,.35,.18,6,'#4a7a9a');ibox(x,.05,3.84,35.2,.35,.18,4.5,'#d8b060');ibox(x,.1,2.6,35.2,.35,.35,2.4,'#b8603a')});
    plantInk(a,.25,2.8,38,3,S.plant);
    ink(a,x=>{ibox(x,0,2.3,0,.12,.12,14,ROOM.woodLo);ibox(x,0,4.6,0,.12,.12,14,ROOM.woodLo);ibox(x,1.15,2.3,0,.12,.12,14,ROOM.woodLo);ibox(x,1.15,4.6,0,.12,.12,14,ROOM.woodLo);
      ibox(x,0,2.2,14,1.35,2.6,1.6,ROOM.woodHi);
      ibox(x,.15,2.85,15.6,.18,1.4,10.5,'#25272a');ibox(x,.33,3.45,15.6,.25,.2,2,'#25272a');
      ibox(x,.15,4.3,15.6,.25,.25,.6,'#2a2a30');ibox(x,.24,4.38,16.2,.06,.06,7,'#2a2a30');ibox(x,.15,4.25,23,.45,.4,2.2,'#c8a050');
      ibox(x,.9,2.45,15.6,.22,.22,1.8,'#e8e0d0');ibox(x,.9,4.0,15.6,.2,.2,1.6,'#4a6a8a');
      ibox(x,.75,3.0,15.6,.45,1.2,.4,'#3d4043');});
    /* the rug is drawn BEFORE the boxes and furniture, so nothing it touches can ever be covered by it */
    ink(a,x=>{ipoly(x,[IP(2.3,2.9,.1),IP(5.1,2.9,.1),IP(5.1,5.1,.1),IP(2.3,5.1,.1)],'#2e5a4c');ipoly(x,[IP(2.55,3.15,.12),IP(4.85,3.15,.12),IP(4.85,4.85,.12),IP(2.55,4.85,.12)],'#3a6e5c');
      ipoly(x,[IP(2.75,3.35,.14),IP(4.65,3.35,.14),IP(4.65,4.65,.14),IP(2.75,4.65,.14)],'#2e5a4c')});
    if(S.hab.team==='dropped')ink(a,x=>drawBag(x,6.0,3.3,false));      // they turned the team down: the bag is shoved against the foot of the bed, half hidden by it
    /* the bed now runs out from the window wall (head under the window), instead of along it */
    ink(a,x=>{ibox(x,5.4,0,0,2.4,3.4,5,ROOM.wood);faceY(x,3.4,5.4,7.8,0,5,24,5,c=>{PR(c,ROOM.woodLo,0,0,24,5);PR(c,'#7a5236',2,1,6,3);PR(c,'#7a5236',9,1,6,3);PR(c,'#7a5236',16,1,6,3)});
      ibox(x,5.5,.1,5,2.2,3.2,2.6,'#e8e0d8');
      faceT(x,7.7,5.5,7.7,1.15,3.3,22,22,c=>{PR(c,ROOM.bed,0,0,22,22);for(let i=0;i<22;i+=4)PR(c,'#1e4436',i,0,1,22);for(let j=0;j<22;j+=4)PR(c,'#1e4436',0,j,22,1);for(let i=2;i<22;i+=8)PR(c,'#4a8a6a',i,0,1,22);
        if(S.unmade){PR(c,'#21493b',3,4,9,6);PR(c,'#3a7a5c',4,4,7,1)}});
      ibox(x,5.5,1.1,7.6,2.2,.05,.1,'#1e4436');ibox(x,5.7,.15,7.6,.75,.9,1.6,'#e3e8ed');ibox(x,6.65,.15,7.6,.75,.9,1.6,'#3a6a5a');});
    /* the bedside table with the LED clock, at the head of the bed, right under the window */
    ink(a,x=>{ibox(x,3.8,.1,0,.8,.8,6,'#7a4e34');faceY(x,.9,3.8,4.6,0,6,8,6,c=>{PR(c,ROOM.wood,0,0,8,6);PR(c,'#8a5e3e',1,1,6,1);PR(c,'#8a5e3e',1,4,6,1);PR(c,'#d8b060',3,2,2,1)})});
    ink(a,x=>{
      ibox(x,2.2,5.4,0,1,.9,6.5,'#b0824e');ibox(x,2.35,5.55,6.5,.7,.6,4.5,'#c4945c');ibox(x,3.4,5.8,0,.8,.8,4.5,'#b0824e'); // the moving boxes, never move
      ipoly(x,[IP(2.2,5.4,6.5),IP(3.2,5.4,6.5),IP(3.2,5.52,6.5),IP(2.2,5.52,6.5)],'#e0c088');});
    ink(a,x=>{ibox(x,6.7,5.4,0,.7,.7,4.5,'#c87a54');ibox(x,6.75,5.45,4.5,.6,.6,.5,'#4a3020')});plantInk(a,7.05,5.75,10,7,S.plant);
    ink(a,x=>{const p=IP(5.3,6.1,0);disc(x,'#4f5459',p[0],p[1]-3,6);disc(x,'#60656b',p[0],p[1]-5,5);PR(x,'#3e4348',p[0]-6,p[1]-2,13,2)});
    if(S.cans)ink(a,x=>{[[1.5,4.9],[3.1,4.4],[5.2,3.4],[6.4,4.6],[1.8,5.6],[4.4,5.0]].slice(0,S.cans).forEach(([cx,cy],i)=>ibox(x,cx,cy,0,.14,.14,2.6,i%2?'#b8c0c8':'#c86060'))});
    /* ----- the door, the HEARTH-era props, and what their habits left behind ----- */
    ink(a,x=>{faceX(x,.03,5.95,6.95,0,29,10,29,c=>{PR(c,'#7a5238',0,0,10,29);PR(c,'#8a6244',1,1,8,12);PR(c,'#8a6244',1,15,8,13);PR(c,'#c8a860',8,16,1,2)})});
    const bp=IP(4.2,.55,6),bx=Math.round(bp[0]),by=Math.round(bp[1]);                  // the LED clock's case (its digits are drawn live)
    ink(a,x=>{PR(x,'#2e3138',bx-9,by-9,19,9)});
    if(S.hab.team==='joined')ink(a,x=>{drawBag(x,1.3,5.8,true);ibox(x,1.45,6.45,0,.3,.45,.8,'#e8e0d0');ibox(x,1.82,6.5,0,.3,.45,.8,'#d8dde3')});   // no bag lying around unless their choices put it there
    {const H=S.hab,BG=[[.25,5.0,'#d8503a',3.4],[.95,5.2,'#c4945c',2.8],[.3,5.65,'#e8e0d0',2.4]];
     if(H.bags)ink(a,x=>{for(let i=0;i<H.bags;i++){const[q,r,c,h]=BG[i];ibox(x,q,r,0,.5,.4,h,c);ibox(x,q+.05,r+.05,h,.4,.3,.15,lt(c,.45))}});
     if(H.photo==='up')ink(a,x=>{ibox(x,.4,2.28,15.6,.08,.5,5.5,ROOM.woodHi);faceX(x,.485,2.31,2.77,16.4,20.6,6,8,c=>{PR(c,'#e8e0c8',0,0,6,8);PR(c,'#c86a4a',2,1,2,2);PR(c,'#4a7a9a',1,4,4,3)})});
     if(H.photo==='down')ink(a,x=>{ibox(x,.4,2.28,15.6,.55,.5,.12,ROOM.wood)});
     if(H.receipt)ink(a,x=>{ibox(x,1.2,3.3,15.6,.13,.3,.06,'#f2efe4')});
     {const bq=IP(7.3,4.4,0);drawBowl(a,H.bowl,Math.round(bq[0])-5,Math.round(bq[1])-6)}}
    {const ph=phoneAt(S);
     ink(a,x=>{ibox(x,ph[0],ph[1],ph[2],.3,.45,.25,'#22262c');ipoly(x,[IP(ph[0]+.03,ph[1]+.03,ph[2]+.25),IP(ph[0]+.27,ph[1]+.03,ph[2]+.25),IP(ph[0]+.27,ph[1]+.42,ph[2]+.25),IP(ph[0]+.03,ph[1]+.42,ph[2]+.25)],S.phone?'#8fe8e0':'#1b1e23')});
     if(S.phone===0)cable(a,'#0e1114',[IP(.9,4.7,15.65),IP(.2,4.72,15.65),IP(.05,4.78,6)]);
     if(S.phone===2)cable(a,'#0e1114',[IP(5.95,.6,9.2),IP(5.5,1.0,7.6),IP(5.35,1.3,.12),IP(3.4,3.7,.12),IP(1.6,4.9,.12),IP(.12,5.0,.12)])}
    const l=LM.x;l.globalCompositeOperation='source-over';l.fillStyle=`rgb(${S.amb.join(',')})`;l.fillRect(0,0,320,180);l.globalCompositeOperation='lighter';
    const glow=(p,r,c)=>{const g=l.createRadialGradient(p[0],p[1],1,p[0],p[1],r);g.addColorStop(0,c);g.addColorStop(1,'rgba(0,0,0,0)');l.fillStyle=g;l.fillRect(p[0]-r,p[1]-r,r*2,r*2)};
    if(S.lamp>0)glow(IP(.4,4.4,22),95,`rgba(255,170,90,${(.85*S.lamp).toFixed(2)})`);
    if(S.candle)glow(IP(6.0,.3,19.5),40,'rgba(255,170,80,.55)');
    if(S.phone>=1){const q=S.phone===2?IP(6.1,.55,9.5):IP(1,4.6,16);glow(q,18,'rgba(120,230,255,.22)')}
    glow(IP(.9,3.5,20),40+60*S.mon,`rgba(90,200,255,${(.15+.45*S.mon).toFixed(2)})`);
    glow(IP(5.1,.6,24),70,`rgba(${Math.round(lerp(130,220,S.k))},${Math.round(lerp(150,90,S.k))},${Math.round(lerp(220,180,S.k))},.32)`);
    l.globalCompositeOperation='source-over';
  }
  function windowCity(t,S){
    const x=WIN.x;x.fillStyle=mixH('#1a2a5a','#070a1a',S.k);x.fillRect(0,0,60,48);
    disc(x,'#f4f0d8',46,9,4);
    const r=rng(42);for(let i=0;i<10;i++){const bx=i*6+Math.floor(r()*3),bh=14+Math.floor(r()*24);PR(x,'#0c1028',bx,48-bh,6,bh);
      for(let y=48-bh+2;y<46;y+=3)for(let xx=bx+1;xx<bx+5;xx+=2){const q=r();if(q<S.warm)PR(x,'#ffd890',xx,y,1,1);else if(q>.9)PR(x,'#7ff2ff',xx,y,1,1)}
      if(r()<S.heart)PR(x,'#93e6dd',bx+1,48-bh+2,3,2)}
    if(S.k>.5){x.fillStyle='rgba(190,210,255,.35)';const rr=rng(3);for(let i=0;i<14;i++)x.fillRect(Math.floor(rr()*60),Math.floor((rr()*48+t*30)%48),1,2)}
  }
  return{draw(x,t,st,look){
    look=look||DEF_LOOK;x.imageSmoothingEnabled=false;
    const D=driftOf(st),k2=Math.round(D.kl*20)+'|'+Math.round(D.kd*20)+'|'+habitSig(st);
    if(k2!==key){key=k2;S=roomParams(Math.round(D.kl*20)/20,Math.round(D.kd*20)/20,st);renderStatic(S)}
    x.globalCompositeOperation='source-over';x.fillStyle='#0e1013';x.fillRect(0,0,320,180);x.drawImage(A.c,0,0);
    const p=IP(1.85-S.k*.2,3.65,0);drawSeat(x,Math.round(p[0]-9),Math.round(p[1]-26),look,S.k,t);
    x.globalCompositeOperation='multiply';x.drawImage(LM.c,0,0);x.globalCompositeOperation='source-over';
    if(!st.nocat)drawCat(x,S,st,t);          // after the lighting pass, so it stays readable even in the darkest room
    windowCity(t,S);
    faceY(x,.04,3.75,6.45,18.2,43.8,60,48,c=>{c.drawImage(WIN.c,0,0);PR(c,'#6a4630',29,0,2,48);PR(c,'#6a4630',0,23,60,2);
      const bh=Math.round(48*S.blind),bl=mixH('#b8ae9e','#3c4044',S.k);PR(c,bl,0,0,60,bh);for(let y=2;y<bh;y+=3)PR(c,dk(bl,.82),0,y,60,1);PR(c,dk(bl,.6),0,bh,60,2)});
    faceX(x,.34,2.9,4.2,16.2,25.6,26,18,c=>{PR(c,mixH('#123a4a','#0e5a70',S.mon),0,0,26,18);drawHearthScreen(c,26,18,S.kd,t)});
    if(S.hab.note)faceX(x,.345,2.88,3.12,23.6,26.2,5,7,c=>{PR(c,'#f6e58a',0,0,5,7);PR(c,'#d8c06a',1,2,3,1)});          // a sticky note: they wrote the reply themselves
    if(S.lamp>0){const b=IP(.4,4.45,23.5);PR(x,lt('#ffd08a',.2),b[0]-2,b[1],5,2)}
    if(S.candle){const c=IP(6.02,.22,19.5);PR(x,Math.sin(t*12)>0?'#ffe08a':'#ffb84a',c[0],c[1]-2,1,2)}
    if(S.phone>=1&&Math.floor(t*1.3)%3===0){const ph=phoneAt(S),q=IP(ph[0]+.15,ph[1]+.22,ph[2]+.3);PR(x,'#ffb38a',q[0]-1,q[1]-1,2,2)}   // the phone's notification blink
    {const ck=clockParts(st),q=IP(4.2,.55,6),cx=Math.round(q[0]),cy=Math.round(q[1]),col='#ff4a36';                      // the LED clock: digits are screen-space, never skewed
     artTxt(x,ck.h.padStart(2,' '),cx-8,cy-7,col);artTxt(x,ck.m,cx+2,cy-7,col);if(CALM()||Math.floor(t)%2===0){PR(x,col,cx,cy-6,1,1);PR(x,col,cx,cy-4,1,1)}}
    bloom(x,lerp(.3,.42,S.k));grain(x,lerp(.015,.035,S.k),CALM()?0:Math.floor(t*12));
  }};
}
const snapRoom=makeRoomRenderer();
const roomURL=st=>{const c=document.createElement('canvas');c.width=320;c.height=180;snapRoom.draw(c.getContext('2d'),0,st,lookOf(st));return c.toDataURL()};

/* ================= the night screen: back view at the desk ================= */
function drawDeskFrame(x,t,st,look){
  look=look||DEF_LOOK;x.imageSmoothingEnabled=false;const k=driftOf(st).k;
  PR(x,mixH('#31373e','#1a1f25',k),0,0,160,90);PR(x,mixH('#282e34','#15191e',k),0,58,160,32);PR(x,mixH('#3b4249','#20252b',k),0,56,160,2);
  ink(x,c=>{PR(c,'#c8b090',10,8,22,28);PR(c,'#1a2a4a',11,9,20,26);PR(c,'#e8ecf0',25,12,2,2);PR(c,'#3a6a6a',11,24,20,11);PR(c,'#4a7a7a',16,20,8,6);if(k>.6)PR(c,mixH('#31373e','#1a1f25',k),28,8,4,4)});
  ink(x,c=>{PR(c,'#7a4e34',12,62,136,4);PR(c,ROOM.woodLo,12,66,136,1);[16,52,108,142].forEach(lx=>PR(c,ROOM.woodLo,lx,66,3,22));
    PR(c,'#26292c',54,26,48,30);PR(c,'#26292c',75,56,6,6);PR(c,'#26292c',68,61,20,1);
    if(k>.45){PR(c,'#26292c',106,34,32,22);PR(c,'#26292c',120,56,4,6)}
    PR(c,'#1c1e20',140,36,13,26);PR(c,'#2d2f32',141,37,11,24);
    if(k<.5){PR(c,'#d8e8f0',30,50,5,12);PR(c,'#4a7aaa',30,54,5,4);PR(c,'#2a3a6a',31,48,3,2)}
    else{[[28,56],[35,57],[42,57]].slice(0,1+Math.floor((k-.5)*5)).forEach(([cx,cy],i)=>{PR(c,i%2?'#b8c0c8':'#c86060',cx,cy,4,6);PR(c,'#e8ecf0',cx,cy,4,1)})}
    PR(c,'#2d2f32',62,62,22,1);});
  const sx=(c,w,h,mon)=>{const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,mixH('#2a3a8a','#0e5a7a',k));g.addColorStop(1,mixH('#7893b2','#1aa8d0',k));c.fillStyle=g;c.fillRect(0,0,w,h);
    drawHearthScreen(c,w,h,driftOf(st).kd,t)};
  x.save();x.translate(56,28);sx(x,44,26,true);x.restore();if(k>.45){x.save();x.translate(108,36);sx(x,28,18,false);x.restore()}
  PR(x,'#7ff2ff',146,42,1,7);if(Math.floor(t*2)%2)PR(x,'#7ff2ff',146,52,2,2);
  const g=x.createRadialGradient(80,40,2,80,40,55+30*k);g.addColorStop(0,`rgba(110,200,255,${(.15+.25*k).toFixed(2)})`);g.addColorStop(1,'rgba(0,0,0,0)');x.globalCompositeOperation='lighter';x.fillStyle=g;x.fillRect(0,0,160,90);x.globalCompositeOperation='source-over';
  if(k>=.6){const cv=catSprite('sit',{sil:1});x.drawImage(cv,129-Math.floor(cv.width/2),62-cv.height)}    // the cat waits on the desk in the monitor light
  drawSeat(x,Math.round(60-k*2),Math.round(40+k*2),look,k,t,2);
  const v=x.createRadialGradient(80,45,30,80,45,100);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,`rgba(0,0,0,${(.3+.3*k).toFixed(2)})`);x.fillStyle=v;x.fillRect(0,0,160,90);
}

/* ================= characters: bust, chibi, Hearthy ================= */
function drawBust(x,L,k,blink){
  x.clearRect(0,0,32,32);x.imageSmoothingEnabled=false;
  const shirt=L.hood||L.shirt,skS=dk(L.skin,.82),skL=lt(L.skin,.18),hS=dk(L.hair,.7),hL=lt(L.hair,.28);
  ink(x,c=>{
    PR(c,shirt,6,25,20,7);PR(c,shirt,8,24,16,1);PR(c,dk(shirt,.78),18,25,8,7);PR(c,skS,13,22,6,3);PR(c,dk(shirt,.6),12,24,8,1);
    if(L.style===1)PR(c,L.hair,8,8,16,16);
    PR(c,L.skin,10,9,12,12);PR(c,L.skin,11,21,10,1);PR(c,L.skin,12,22,8,1);PR(c,L.skin,8,13,2,4);PR(c,L.skin,22,13,2,4);
    PR(c,skS,19,10,3,11);PR(c,skS,18,21,3,1);PR(c,skS,22,14,1,3);PR(c,skL,11,10,3,4);
    if(L.style===0){PR(c,L.hair,9,5,14,6);PR(c,L.hair,8,7,2,6);PR(c,L.hair,22,7,2,5);PR(c,L.hair,11,4,8,1);PR(c,hL,11,5,5,1);PR(c,hS,18,8,4,2)}
    else if(L.style===1){PR(c,L.hair,9,4,14,7);PR(c,L.hair,8,6,2,12);PR(c,L.hair,22,6,2,12);PR(c,hL,12,5,6,1);PR(c,hS,19,7,3,3)}
    else if(L.style===2){PR(c,L.hair,10,6,12,4);PR(c,L.hair,9,7,2,4);PR(c,L.hair,21,7,2,3);PR(c,hL,12,6,5,1)}
    else{PR(c,L.hair,8,3,16,8);PR(c,L.hair,10,1,12,3);PR(c,L.hair,7,6,2,7);PR(c,L.hair,23,6,2,7);PR(c,hL,11,2,6,1);PR(c,hS,19,5,4,3)}
    if(k>.6){PR(c,L.hair,9,4,1,2);PR(c,L.hair,21,3,2,2);PR(c,L.hair,15,3,1,2)}
  });
  const half=k>.7;
  if(blink){PR(x,'#1e2226',12,16,2,1);PR(x,'#1e2226',18,16,2,1)}
  else{PR(x,'#f4f0ea',12,15,2,2);PR(x,'#f4f0ea',18,15,2,2);PR(x,'#1e2226',13,half?16:15,1,half?1:2);PR(x,'#1e2226',18,half?16:15,1,half?1:2);if(half){PR(x,skS,12,15,2,1);PR(x,skS,18,15,2,1)}}
  PR(x,hS,12,13,3,1);PR(x,hS,17,13,3,1);PR(x,skS,16,17,1,2);
  PR(x,k>.6?dk(L.skin,.6):'#a8505a',14,20,4,1);if(k<.6){PR(x,'#a8505a',13,19,1,1);PR(x,'#a8505a',18,19,1,1)}
  if(k>.5){PR(x,dk(L.skin,.72),12,17,2,1);PR(x,dk(L.skin,.72),18,17,2,1)}
  if(k<.5){PR(x,lt('#e88a8a',.2),11,18,1,1);PR(x,lt('#e88a8a',.2),20,18,1,1)}
  if(L.glasses){x.fillStyle=OUT;[[11,14],[17,14]].forEach(([gx,gy])=>{x.fillRect(gx,gy,4,1);x.fillRect(gx,gy+3,4,1);x.fillRect(gx,gy,1,4);x.fillRect(gx+3,gy,1,4)});x.fillRect(15,15,2,1)}
  if(k>.3){x.globalCompositeOperation='lighter';x.fillStyle=`rgba(90,190,255,${(k*.22).toFixed(2)})`;x.fillRect(8,9,4,14);x.fillRect(10,9,2,2);x.globalCompositeOperation='source-over'}
}
function drawChibi(x,L,k,t,blinkNow){
  x.clearRect(0,0,32,32);x.imageSmoothingEnabled=false;
  const skS=dk(L.skin,.82),shirt=L.hood||L.shirt;
  ink(x,c=>{
    PR(c,shirt,7,20,18,6);PR(c,L.skin,5,22,3,3);PR(c,L.skin,24,22,3,3);
    PR(c,L.skin,9,7,14,12);PR(c,L.skin,8,10,1,6);PR(c,L.skin,23,10,1,6);PR(c,skS,19,8,4,11);
    PR(c,L.hair,8,3,16,6);PR(c,L.hair,7,5,2,6);PR(c,L.hair,23,5,2,5);PR(c,L.hair,10,8,5,2);PR(c,lt(L.hair,.3),11,4,5,1);
    if(k>.25){PR(c,'#2a3a5a',6,6,2,8);PR(c,'#2a3a5a',24,6,2,8);PR(c,'#2a3a5a',8,2,16,2);PR(c,'#7ff2ff',6,9,2,2);PR(c,'#7ff2ff',24,9,2,2)}
    PR(c,'#3d4043',5,20,22,11);PR(c,'#4e5154',5,20,22,1);PR(c,'#2d2f32',3,30,26,2);
  });
  const blink=blinkNow||(t%3.7)<.12,half=k>.7;
  PR(x,'#1e2226',12,half?14:13,2,blink?1:(half?1:2));PR(x,'#1e2226',18,half?14:13,2,blink?1:(half?1:2));
  if(k>.5){PR(x,skS,12,15,2,1);PR(x,skS,18,15,2,1)}
  PR(x,k>.6?dk(L.skin,.6):'#a8505a',15,17,2,1);
  if(k<.5){PR(x,lt('#e88a8a',.2),10,15,2,1);PR(x,lt('#e88a8a',.2),20,15,2,1)}
  if(k>.5)heartPx(x,13,23,'#93e6dd');else{PR(x,'#7ff2ff',14,24,4,4);PR(x,'#3d4043',15,25,2,2)}
  x.globalCompositeOperation='lighter';x.fillStyle=`rgba(90,190,255,${(.04+k*.16).toFixed(2)})`;x.fillRect(8,7,16,12);x.globalCompositeOperation='source-over';
}
let _mouse={x:-1,y:-1};addEventListener('pointermove',e=>{_mouse={x:e.clientX,y:e.clientY}});
function drawHearthy(x,t,k,eyeCv){
  x.clearRect(0,0,32,32);x.imageSmoothingEnabled=false;
  ink(x,c=>{for(let j=0;j<32;j++)for(let i=0;i<32;i++){const u=(i-15.5)/12,v=-(j-15)/12;if(Math.pow(u*u+v*v-1,3)-u*u*v*v*v<=0){c.fillStyle=(i<12&&j<12)?'#ccd7e3':(i>20||j>21)?'#5ed9cd':'#7fe1d7';c.fillRect(i,j,1,1)}}});
  PR(x,'#e7ebf0',9,9,3,2);
  let dx=0,dy=0;if(k>.45&&_mouse.x>=0&&eyeCv){const r=eyeCv.getBoundingClientRect();dx=clamp(Math.round((_mouse.x-(r.left+r.width/2))/60),-1,1);dy=clamp(Math.round((_mouse.y-(r.top+r.height/2))/60),-1,1)}
  const blink=k<.85&&(t%4.2)<.14;
  if(blink){PR(x,'#262d33',11,14,3,1);PR(x,'#262d33',18,14,3,1)}else{PR(x,'#262d33',11+dx,13+dy,2,3);PR(x,'#262d33',19+dx,13+dy,2,3);PR(x,'#fff',11+dx,13+dy,1,1);PR(x,'#fff',19+dx,13+dy,1,1)}
  PR(x,'#262d33',13,19,6,1);PR(x,'#262d33',12,18,1,1);PR(x,'#262d33',19,18,1,1);PR(x,'#ccd7e3',8,17,2,1);PR(x,'#ccd7e3',22,17,2,1);
}

/* ---------- cached data URLs (portraits are tiny, so cache by look + mood) ---------- */
const _PC=new Map();
function _cached(key,w,h,fn){let u=_PC.get(key);if(!u){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));u=c.toDataURL();_PC.set(key,u)}return u}
const _kq=st=>Math.round(driftOf(st).k*10)/10;
const portraitURL=(st,blink)=>{const L=lookOf(st),k=_kq(st);return _cached('b|'+lookKey(L)+'|'+k+'|'+(blink?1:0),32,32,x=>drawBust(x,L,k,blink))};
const chibiURL=(st,blink)=>{const L=lookOf(st),k=_kq(st);return _cached('c|'+lookKey(L)+'|'+k+'|'+(blink?1:0),32,32,x=>drawChibi(x,L,k,1,blink))};
const hearthyURL=k=>_cached('h|'+Math.round(k*10),32,32,x=>drawHearthy(x,1,k));
function thumbURL(skin){return _cached('t|'+skin,16,24,x=>{x.imageSmoothingEnabled=false;ink(x,c=>{PR(c,skin,6,0,5,13);PR(c,skin,3,10,11,12);PR(c,skin,2,12,2,6);PR(c,dk(skin,.85),12,12,2,9);PR(c,dk(skin,.85),3,20,11,2)})})}
