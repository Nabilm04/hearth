import {ev,waitFor,open,done,BASE}from'./drive.mjs';
const style=process.argv[2]||'bal';
await open(BASE+'#d=1&auto='+style+'&noanim');
await waitFor("!document.querySelector('#ending').hidden",60000,'ending');
const r=await ev(`JSON.stringify({ending:endingFor(),openers:S.log.map(e=>e.lines[0]),asks:S.log.map(e=>e.ask&&e.ask.text&&e.ask.text.slice(0,28)),follow:S.log.map(e=>e.follow&&e.follow.them&&e.follow.them.slice(0,24)),cb:S.log.map(e=>e.cb||null),seed:S.seed,unread:S.inbox.length})`);
console.log(r);
const want=process.argv[3];if(want){const got=JSON.parse(r).ending;console.log((got===want?'PASS':'FAIL')+' '+style+' ends '+got+' (expected '+want+')');if(got!==want)process.exitCode=1}
const logs=done();if(logs.length)console.log('ERRORS',logs.join('\n'));process.exit(0);
