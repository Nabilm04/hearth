import {ev,waitFor,open,done,sleep,BASE}from'./drive.mjs';
await open(BASE+'#music=off');
await waitFor("typeof drawTitleFrame==='function'",10000);await sleep(800);
const r=await ev(`(()=>{const c=document.createElement('canvas');c.width=320;c.height=180;const x=c.getContext('2d');let t0=performance.now();for(let i=0;i<60;i++)drawTitleFrame(x,i/30,.1,i);const title=(performance.now()-t0)/60;
 t0=performance.now();for(let i=0;i<60;i++)drawBuildingFrame(x,i/30,0);const bld=(performance.now()-t0)/60;
 const rr=makeRoomRenderer();t0=performance.now();for(let i=0;i<60;i++)rr.draw(x,i/30,{w:55,s:45,c:55,d:0},DEF_LOOK);const room=(performance.now()-t0)/60;
 return JSON.stringify({titleMs:title.toFixed(2),buildingMs:bld.toFixed(2),roomMs:room.toFixed(2)})})()`);
console.log(r);
// frame cadence on the title (the loop throttles to 30fps)
const cad=await ev(`new Promise(res=>{const d=[];let last=0,n=0;const orig=drawTitleFrame;window.drawTitleFrame=function(...a){const t=performance.now();if(last)d.push(t-last);last=t;return orig.apply(this,a)};setTimeout(()=>{d.sort((a,b)=>a-b);res(JSON.stringify({frames:d.length,median:d[d.length>>1].toFixed(1),p95:d[Math.floor(d.length*.95)].toFixed(1)}))},2000)})`);
console.log('title cadence',cad);
console.log(done().join('\n')||'');process.exit(0);
