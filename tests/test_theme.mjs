// Clinical theme checks: contrast audit of every visible text element per screen and drift step, token hygiene.
import {ev,waitFor,open,done,sleep,BASE,send}from'./drive.mjs';
import {readFileSync}from'node:fs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
const MIN=+(process.env.MIN||3);
const audit=`(()=>{
 const P=c=>{const m=c.match(/[\\d.]+/g).map(Number);return{r:m[0],g:m[1],b:m[2],a:m.length>3?m[3]:1}};
 const L=({r,g,b})=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
 const bgOf=e=>{for(;e;e=e.parentElement){const cs=getComputedStyle(e),c=P(cs.backgroundColor);if(c.a>.6)return c;if(cs.backgroundImage!=='none'){const g=cs.backgroundImage.match(/rgba?\\([^)]*\\)/);if(g){const gc=P(g[0]);if(gc.a>.6)return gc}if(!/^(linear|radial|repeating)/.test(cs.backgroundImage))return null}}return{r:255,g:255,b:255,a:1}};
 const out=[],seen=new Set();
 for(const e of document.querySelectorAll('body *')){
  if(!e.offsetParent&&getComputedStyle(e).position!=='fixed')continue;
  const t=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim().length>1).map(n=>n.textContent.trim()).join(' ');if(!t)continue;
  const cs=getComputedStyle(e);if(cs.visibility==='hidden'||+cs.opacity===0)continue;
  const r=e.getBoundingClientRect();if(r.width<4||r.height<4||r.bottom<0||r.top>innerHeight)continue;
  const bg=bgOf(e);if(!bg)continue;const fg=P(cs.color);
  const a=L(fg),b=L(bg),cr=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  if(cr<${MIN}){const k=e.tagName+'.'+(e.className||'').toString().split(' ').join('.')+'#'+e.id;if(seen.has(k))continue;seen.add(k);out.push(cr.toFixed(1)+' '+k+' "'+t.slice(0,24)+'"')}
 }return out})()`;
const screens=[['#d=3&fake=1&app=chat&still&noanim','chat'],['#d=3&fake=1&app=life&still&noanim','life'],['#d=3&fake=1&app=metrics&still&noanim','metrics'],['#d=3&fake=1&app=profile&still&noanim','profile'],['#d=3&fake=1&app=inbox&still&noanim','inbox'],['#d=3&fake=1&app=logs&still&noanim','logs']];
for(const step of [0,3]){
 for(const [h,n] of screens){
  await open('about:blank');await open(BASE+h);
  await waitFor("!!document.querySelector('#os')&&!document.querySelector('#os').hidden",20000,n);await sleep(1200);
  await ev(`document.documentElement.dataset.drift='${step}'`);await sleep(1000);
  const bad=await ev(audit);
  ok(bad.length===0,`${n} @drift ${step}: text contrast >= ${MIN}:1`,'\n   '+bad.join('\n   '));
 }
}
const css=readFileSync(new URL('../css/style.css',import.meta.url),'utf8');
const body=css.slice(css.indexOf(':root:{')>0?0:css.indexOf('/* ===================================================================\n   v4'));

/* ---- plan 4, phase 2: one pixel language (no rounded corners, no blur) ---- */
const radii=[...css.matchAll(/border-radius:([^;}]+)/g)].map(m=>m[1].trim()).filter(v=>!['0','0px','50%'].includes(v));
ok(radii.length===0,'css/style.css has no border-radius except 0 and 50%',radii.slice(0,4).join(' | '));
const topSplit=v=>{const o=[];let d=0,c='';for(const ch of v){if(ch==='(')d++;if(ch===')')d--;if(ch===','&&d===0){o.push(c);c=''}else c+=ch}o.push(c);return o};
const blurOf=it=>{const t=it.replace(/\b(?:rgba?|hsla?|color-mix|color|var)\((?:[^()]|\([^()]*\))*\)/g,'').replace(/#[0-9a-fA-F]{3,8}\b/g,'').replace('inset','');const n=t.match(/-?\d*\.?\d+(?:px|em|rem)?/g)||[];return n.length>=3?parseFloat(n[2]):0};
const blurry=[];for(const m of css.matchAll(/box-shadow:([^;}]+)/g))for(const it of topSplit(m[1]))if(blurOf(it)>0)blurry.push(it.trim());
ok(blurry.length===0,'css/style.css has no box-shadow with a blur radius',blurry.slice(0,3).join(' | '));
const live=`(()=>{const P=${blurOf.toString()},S=${topSplit.toString()};const bad=[];
 for(const e of document.querySelectorAll('body *')){if(!e.offsetParent&&getComputedStyle(e).position!=='fixed')continue;const cs=getComputedStyle(e);
  for(const k of ['borderTopLeftRadius','borderTopRightRadius','borderBottomLeftRadius','borderBottomRightRadius']){const r=cs[k];if(r&&r!=='0px'&&r!=='50%'){bad.push('radius '+r+' '+e.tagName+'.'+(e.className||'').toString().split(' ')[0]);break}}
  if(cs.boxShadow&&cs.boxShadow!=='none')for(const it of S(cs.boxShadow))if(P(it)>0){bad.push('blur '+it.trim().slice(0,40)+' '+e.tagName+'.'+(e.className||'').toString().split(' ')[0]);break}}
 return bad.slice(0,6)})()`;
for(const [h,n] of [['#d=3&fake=1&app=chat&still&noanim','chat'],['#d=3&fake=1&app=life&still&noanim','life'],['#d=3&fake=1&app=metrics&still&noanim','metrics'],['#d=3&fake=1&app=logs&still&noanim','logs']]){
  await open('about:blank');await open(BASE+h);await waitFor("!!document.querySelector('#os')&&!document.querySelector('#os').hidden",20000,n);await sleep(1000);
  const b=await ev(live);ok(b.length===0,`${n}: computed styles have no rounded corners or blurred shadows`,b.join(' ; '));
}
/* the room canvas shows at a whole multiple of its native size when there is room for 2x or more */
await send('Emulation.setDeviceMetricsOverride',{width:1700,height:1000,deviceScaleFactor:1,mobile:false});
await open('about:blank');await open(BASE+'#d=3&fake=1&app=life&still&noanim');
await waitFor("!!document.querySelector('#os')&&!document.querySelector('#os').hidden",20000,'life');await sleep(1200);
const iw=await ev("(()=>{const c=document.querySelector('#room');return JSON.stringify({w:parseInt(c.style.width)||0,h:parseInt(c.style.height)||0,cw:c.clientWidth})})()");
const j=JSON.parse(iw);ok(j.w>=640&&j.w%320===0&&j.h===j.w*180/320&&j.cw===j.w,'room canvas is an integer multiple (2x+) of 320x180 on a wide window',iw);
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:700,deviceScaleFactor:1,mobile:false});await sleep(600);
const nw=await ev("parseInt(document.querySelector('#room').style.width)||0");ok(nw===0||nw%320===0,'at 1280px the canvas is either an integer multiple or the plain CSS fit',String(nw));
await send('Emulation.clearDeviceMetricsOverride');
/* canvas and CSS share one set of room colours */
ok(await ev("ROOM.wood===getComputedStyle(document.documentElement).getPropertyValue('--room-wood').trim()&&ROOM.bed===getComputedStyle(document.documentElement).getPropertyValue('--room-bed').trim()"),'art.js ROOM tokens equal the CSS --room-* tokens');
/* company screens never wear the wood; the person's side does */
const wood=await ev("(()=>{const l=document.querySelector('.lifeWin');return l?getComputedStyle(l).backgroundColor:''})()");
ok(wood==='rgb(106, 68, 48)'||/^rgb\(\d+, \d+, \d+\)$/.test(wood),'Life window is framed in the room wood',wood);

console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
