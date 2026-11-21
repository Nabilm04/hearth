// Room checks (plan 4, phase 1): LED clock, art-font coverage, habit props, phone positions, cat and bowl, #still, Life label.
import {ev,waitFor,open,done,sleep,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};

await open(BASE+'#d=3&fake=1&app=life&still&noanim');
await waitFor("!!document.querySelector('#os')&&!document.querySelector('#os').hidden",20000,'os');await sleep(1200);

/* ---- clockOf: the night time for every day, and the latest daytime moment before the night chat ---- */
const nights=await ev(`JSON.stringify([1,2,3,4,5,6,7].map(d=>clockOf({day:d,phase:'night'})))`);
ok(nights===JSON.stringify(['9:14','11:02','12:40','11:48','10:30','11:55','10:20']),'clockOf gives each night\'s time',nights);
const dayT=await ev(`clockOf({day:2,phase:'day',timeline:[{day:1,time:'9:40 AM'},{day:2,time:'8:05 AM'},{day:2,time:'4:50 PM'}]})`);
ok(dayT==='4:50','daytime clock = latest moment that day',dayT);
ok(await ev(`clockOf({day:2,phase:'day',timeline:[]})`)==='8:00','daytime clock with no moments yet = 8:00');
ok(await ev(`clockOf({day:1,phase:'night'},60)`)==='10:14','elapsed game minutes advance the clock');
ok(await ev(`clockOf({day:3,phase:'night'},20)`)==='1:00','clock rolls past 12 correctly');

/* ---- art font: every glyph the room draws exists ---- */
const miss=await ev(`(()=>{ART_MISS.clear();for(let d=1;d<=7;d++){roomURL({w:50,s:40,c:50,d:20,day:d,phase:'night'});roomURL({w:50,s:40,c:50,d:20,day:d,phase:'day',timeline:[]})}return [...ART_MISS].join('')})()`);
ok(miss==='','ART_MISS stays empty after rendering days 1-7',miss);

/* ---- habits change the picture, and the cache key ---- */
const BASE_ST=`{w:55,s:50,c:55,d:20,day:4,phase:'night',flags:{},delegated:0,dayPass:false}`;
const habits=[['delegated bags',`delegated:3`],['team joined',`flags:{team:'joined'}`],['team dropped',`flags:{team:'dropped'}`],['mom photo up',`flags:{mom:1}`],['mom photo down',`flags:{momMissed:1}`],['friend note',`flags:{friendReplyBy:'them'}`],['receipt',`dayPass:true`]];
const base=await ev(`roomURL(${BASE_ST})`);
for(const [n,o] of habits){
  const r=await ev(`(()=>{const a=${BASE_ST},b=Object.assign({},a,{${o}});return JSON.stringify({diff:roomURL(a)!==roomURL(b),sig:habitSig(a)!==habitSig(b)})})()`);
  const j=JSON.parse(r);ok(j.diff,`habit "${n}" changes the room image`);ok(j.sig,`habit "${n}" changes the cache key`);
}
ok(await ev(`habitSig(${BASE_ST})===habitSig(${BASE_ST})`),'habitSig is stable for equal state');
ok(await ev(`roomURL({...${BASE_ST},delegated:1})===roomURL(${BASE_ST})`),'one delegated ask is not yet a habit (needs 2)');

/* ---- phone: three positions by relationship depth ---- */
const ph=await ev(`JSON.stringify([10,28,60].map(d=>{const D=driftOf({w:55,s:50,d});return roomParams(Math.round(D.kl*20)/20,Math.round(D.kd*20)/20,{w:55}).phone}))`);
ok(ph==='[0,1,2]','phone: face-down desk -> lit desk -> pillow',ph);
const urls=await ev(`JSON.stringify([10,28,60].map(d=>roomURL({w:55,s:50,c:50,d,day:4,phase:'night'})).map((u,i,a)=>a.indexOf(u)===i))`);
ok(urls==='[true,true,true]','three phone positions render three different rooms');

/* ---- cat: pose and spot per k band, bowl per wellbeing ---- */
const pose=async(w,s,d)=>JSON.parse(await ev(`JSON.stringify(catPose({w:${w},s:${s},d:${d}}))`));
let c=await pose(70,65,5);ok(c.spot==='bed'&&c.pose==='curl','cat curled on the bed when k < .3',JSON.stringify(c));
c=await pose(42,32,35);ok(c.spot==='rug'&&c.pose==='curl','cat curled on the rug for .3 <= k < .6',JSON.stringify(c));
c=await pose(30,20,50);ok(c.spot==='desk'&&c.pose==='sit','cat sits on the desk when k >= .6',JSON.stringify(c));
c=await pose(12,6,70);ok(c.spot==='door'&&c.pose==='sit','cat waits by the door when kl > .7 and kd > .65',JSON.stringify(c));
const bowl=await ev(`JSON.stringify([60,45,44,30,29,5].map(w=>habitsOf({w}).bowl))`);
ok(bowl==='[2,2,1,1,0,0]','food bowl: full >= 45, half >= 30, empty below',bowl);

/* ---- #still: the cat does not move on its own (compare the bed cat's pixels 2 s apart) ---- */
const still=await ev(`(()=>{const R=makeRoomRenderer(),st={w:70,s:65,c:55,d:5,day:1,phase:'night',seed:123},mk=()=>{const c=document.createElement('canvas');c.width=320;c.height=180;return c};
  const a=mk(),b=mk();R.draw(a.getContext('2d'),1,st,DEF_LOOK);R.draw(b.getContext('2d'),3.2,st,DEF_LOOK);
  const p=IP(6.6,1.2,7.7),x=Math.round(p[0])-9,y=Math.round(p[1])-12,A=a.getContext('2d').getImageData(x,y,18,14).data,B=b.getContext('2d').getImageData(x,y,18,14).data;
  for(let i=0;i<A.length;i++)if(A[i]!==B[i])return false;return CALM()})()`);
ok(still===true,'under #still the cat region is pixel-identical 2 s apart');

/* ---- Life: the label and the LED agree, and the cat is not in the intro ---- */
await ev(`S.phase='night'`);await sleep(600);
const lab=await ev(`document.querySelector('#lifeClock').textContent`);
ok(/^DAY 3 · 12:4\d AM$/.test(lab),'Life label shows the night clock with AM/PM',lab);
ok(await ev(`IVIEW.nocat===true`),'intro room view hides the cat');

console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
