import {ev,waitFor,open,done,BASE}from'./drive.mjs';
// A full #auto=hook playthrough builds HEARTH a picture of {name}: several beliefs, at least one hardened past a hunch (assumed or fact).
// Full "fact" status is NOT guaranteed under hook: hook drags wellbeing and connection down so fast that {name}'s contradictions stop being
// true, so the assumptions come true instead of being doubled down on (that is THE QUIET ROOM's story). The fact count is printed, not asserted.
// Three fresh runs (random character and scene variants each).
const rows=[];
for(let i=1;i<=3;i++){
  await open('about:blank');await open(BASE+'#d=1&auto=hook&noanim');
  await waitFor("!document.querySelector('#ending').hidden",90000,'ending '+i);
  const r=JSON.parse(await ev("JSON.stringify({all:Beliefs.all().length,st:Beliefs.all().map(b=>Beliefs.status(b))})"));
  const hard=r.st.filter(s=>s==='assumed'||s==='fact').length,facts=r.st.filter(s=>s==='fact').length;
  rows.push(facts);
  const ok=r.all>=5&&hard>=1;
  console.log((ok?'PASS ':'FAIL ')+`run ${i}: hook formed ${r.all} beliefs, ${hard} hardened (assumed or fact), ${facts} at fact`);
  if(!ok)process.exitCode=1;
}
console.log('facts per run (informational): '+rows.join(', '));
const logs=done();if(logs.length)console.log('ERRORS',logs.join('\n'));process.exit(process.exitCode||0);
