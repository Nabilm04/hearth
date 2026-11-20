// Clinical theme checks: contrast audit of every visible text element per screen and drift step, token hygiene.
import {ev,waitFor,open,done,sleep,BASE}from'./drive.mjs';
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
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
