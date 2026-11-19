import {ev,waitFor,open,done,sleep,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
await open(BASE+'#lint');
await waitFor("!!document.querySelector('#lintOut')",20000,'lint');
const lint=await ev("document.querySelector('#lintOut').textContent");
ok(lint.startsWith('LINT OK'),'lint passes, including pixel-font glyphs for every intro string',lint.slice(0,200));
// the glyph check must actually catch a missing letter
ok(await ev("(()=>{PX_MISS.clear();pxText(layer(20,20).x,'A~',0,0,'#fff');const r=PX_MISS.has('~');PX_MISS.clear();return r})()"),'glyph detector flags an unsupported character');
ok(await ev("['J','K','P','Q','V','X','Z'].every(g=>!!PXF[g])"),'pixel font now has J K P Q V X Z');
// the tower and its billboard: both legs on the tower roof, centred
const g=await ev(`(()=>{const b=TC.mid.find(b=>b.hearth);if(!b)return null;const sx=b.x+Math.round((b.w-62)/2);return {w:b.w,h:b.h,tower:[b.x,b.x+b.w],legs:[sx+10,sx+51],sign:[sx,sx+62],count:TC.mid.filter(b=>b.hearth).length}})()`);
ok(g&&g.count===1,'exactly one HEARTH tower exists');
ok(g.w>=70&&g.h>=96,'tower is wide and tall enough ('+g.w+'x'+g.h+')');
ok(g.legs[0]>=g.tower[0]+4&&g.legs[1]<=g.tower[1]-4,'both billboard legs stand on the tower roof',JSON.stringify(g));
ok(g.sign[0]>=g.tower[0]&&g.sign[1]<=g.tower[1],'the sign is no wider than its tower');
// the tower stays on screen across the whole camera sweep (0..60) with room for the sign
const vis=await ev(`(()=>{const b=TC.mid.find(b=>b.hearth);return [0,30,60].map(cam=>({cam,left:b.x-cam*.5,right:b.x+b.w-cam*.5}))})()`);
ok(vis.every(v=>v.left>=0&&v.right<=320),'tower is fully visible at camera 0, 30 and 60',JSON.stringify(vis));
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
