/* ================= helpers ================= */
const $=s=>document.querySelector(s);
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let CH=null; // the randomly generated person for this playthrough
const T=s=>{if(!CH)return String(s);let o=String(s);for(let i=0;i<2;i++)o=o.replace(/\{(\w+)\}/g,(m,k)=>(typeof CH[k]==='string'||typeof CH[k]==='number')?CH[k]:m);return o};
const esc=s=>T(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const rgb=c=>c[0]==='#'?[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)]:c.match(/\d+/g).slice(0,3).map(Number);
const mix=(a,b,t)=>{t=clamp(t,0,1);const A=rgb(a),B=rgb(b);return `rgb(${Math.round(A[0]+(B[0]-A[0])*t)},${Math.round(A[1]+(B[1]-A[1])*t)},${Math.round(A[2]+(B[2]-A[2])*t)})`};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
function pix(grid,size=3,color='currentColor'){
  const rows=grid.trim().split('\n').map(r=>r.trim());let r='';
  rows.forEach((row,y)=>[...row].forEach((ch,x)=>{if(ch==='X')r+=`<rect x="${x}" y="${y}" width="1" height="1"/>`}));
  return `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" width="${rows[0].length*size}" height="${rows.length*size}" fill="${color}" shape-rendering="crispEdges">${r}</svg>`;
}
const ICON={
 heart:`.XX.XX.\nXXXXXXX\nXXXXXXX\n.XXXXX.\n..XXX..\n...X...`,
 lock:`..XXX..\n.X...X.\n.X...X.\nXXXXXXX\nXXXXXXX\nXXX.XXX\nXXXXXXX\nXXXXXXX`,
 unlock:`..XXX..\n.X...X.\n.X.....\nXXXXXXX\nXXXXXXX\nXXX.XXX\nXXXXXXX\nXXXXXXX`,
 bars:`.....XX\n.....XX\n..XX.XX\n..XX.XX\nXXXXXXX\nXXXXXXX`,
 robot:`....X....\n.XXXXXXX.\nX.......X\nX.XX.XX.X\nX.XX.XX.X\nX.......X\nX.XXXXX.X\n.XXXXXXX.`
};


/* full-colour dock icons (letters index a palette), in the style of the night-room UI */
function pixC(rows,pal,size=3){
  rows=rows.trim().split('\n').map(r=>r.trim());let r='';
  rows.forEach((row,y)=>[...row].forEach((ch,x)=>{if(pal[ch])r+=`<rect x="${x}" y="${y}" width="1" height="1" fill="${pal[ch]}"/>`}));
  return `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" width="${rows[0].length*size}" height="${rows.length*size}" shape-rendering="crispEdges">${r}</svg>`;
}
const DOCKICON={
 chat:[`..AAAAAAAAAA..\n.ABBBBBBBBBBA.\nABBBBBBBBBBBBA\nABBCCCCCCCCBBA\nABBBBBBBBBBBBA\nABBCCCCCCBBBBA\nABBBBBBBBBBBBA\n.ABBBBBBBBBBA.\n..AAAABBAAAA..\n.....ABA......\n......A.......`,{A:'#e3e8ed',B:'#67dbd0',C:'#f7f8fa'}],
 life:[`......AA......\n.....ACCA.....\n....ACCCCA....\n...ACCCCCCA...\n..ACCCCCCCCA..\n.ACCCCCCCCCCA.\nACCCCCCCCCCCCA\n.ABBBBDDBBBBA.\n.ABBBBDDBBBBA.\n.ABBBBDDBBBBA.\n.AAAAAAAAAAAA.`,{A:'#eef1f4',B:'#50d6c8',C:'#94e6de',D:'#2e3c4b'}],
 profile:[`....AAAA....\n...ABBBBA...\n...ABBBBA...\n...ABBBBA...\n....AAAA....\n.AAAAAAAAAA.\nABBBBBBBBBBA\nABBBBBBBBBBA\nABBBBBBBBBBA\nAAAAAAAAAAAA`,{A:'#eef1f4',B:'#8ae4db'}],
 inbox:[`AAAAAAAAAAAAAA\nABBBBBBBBBBBBA\nACBBBBBBBBBBCA\nABCBBBBBBBBCBA\nABBCBBBBBBCBBA\nABBBCCCCCCBBBA\nABBBBBBBBBBBBA\nAAAAAAAAAAAAAA`,{A:'#d6dde4',B:'#f6f7f9',C:'#e0486c'}],
 logs:[`AAAAAAAA..\nABBBBBBAA.\nABBBBBBBAA\nABCCCCBBBA\nABBBBBBBBA\nABCCCCCCBA\nABBBBBBBBA\nABCCCCBBBA\nABBBBBBBBA\nAAAAAAAAAA`,{A:'#eef1f4',B:'#8ae4db',C:'#2e3c4b'}]
};
const dockIcon=a=>DOCKICON[a]?pixC(DOCKICON[a][0],DOCKICON[a][1],4):pix(ICON[APPICON[a]],3);

const Bus={h:{},on(e,f){(this.h[e]=this.h[e]||[]).push(f)},emit(e,d){(this.h[e]||[]).forEach(f=>f(d))}};
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
ICON.chat=`.XXXXXXX.\nX.......X\nX.XXXXX.X\nX.......X\nX.XXX...X\n.XXXXXXX.\n...XX....\n..X......`;
ICON.home=`....X....\n...XXX...\n..XXXXX..\n.XXXXXXX.\nXXXXXXXXX\nXX.XXX.XX\nXX.XXX.XX\nXXXXXXXXX`;
ICON.person=`..XXXXX..\n..XXXXX..\n..XXXXX..\n...XXX...\n.XXXXXXX.\nXXXXXXXXX\nXXXXXXXXX\nXXXXXXXXX`;
ICON.mail=`XXXXXXXXX\nXX.....XX\nX.X...X.X\nX..X.X..X\nX...X...X\nX.......X\nX.......X\nXXXXXXXXX`;
ICON.folder=`XXXX.....\nX..XXXXXX\nX.......X\nX.XXXXX.X\nX.......X\nX.XXXXX.X\nX.......X\nXXXXXXXXX`;

/* ---- seeded variety: a playthrough keeps the same wording across save/resume (S.seed), two playthroughs differ ---- */
const h32=s=>{s=String(s);let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const hash01=s=>{let t=(h32(s)+0x6D2B79F5)>>>0;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
const seedOf=()=>{try{return(S&&S.seed)||0}catch(e){return 0}};
const vidx=(n,key)=>Math.min(n-1,Math.floor(hash01(seedOf()+'|'+key)*n));
const vpick=(a,key)=>a[vidx(a.length,key)];
const rv=(x,key)=>Array.isArray(x)?vpick(x,key):x;   // any string field may become an array of wordings
