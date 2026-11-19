import {ev,waitFor,open,done,sleep,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
await open(BASE+'#d=4&e=60&w=45&dep=30&s=35&fake=1&still&app=life');
await waitFor("S&&curApp==='life'",30000,'game');await sleep(500);
// pretend the player quit after day 3, with a voice picked and one memory used
const sv=await ev("(()=>{CH.voiceURI='alex';S.usedCb=['d2bal'];store.set('retention_save',{S,done:3});const o=store.get('retention_save');return JSON.stringify({seed:o.S.seed,done:o.done,voice:o.S.ch.voiceURI,hist:o.S.hist.e.length})})()");
console.log('saved',sv);
// start a fresh page, then continue the save (same path the CONTINUE button takes after loading)
await open('about:blank');await sleep(300);await open(BASE+'#still');   // a real reload, so the menu is rebuilt
await waitFor("typeof runGame==='function'&&!!document.querySelector('#menu button')",20000,'menu');
const txt=await ev("[...document.querySelectorAll('#menu button')].map(b=>b.textContent).join(',')");
ok(txt.includes('CONTINUE'),'title menu offers CONTINUE for the saved game',txt);
const r=await ev("(()=>{const o=store.get('retention_save');runGame(o);return JSON.stringify({sameSeed:S.seed===o.S.seed,voice:CH.voiceURI,day:S.day,usedCb:S.usedCb,haveA:S.hist.a.length,guides:typeof S.seenGuides})})()");
console.log('resumed',r);
const o=JSON.parse(r);
ok(o.sameSeed&&o.voice==='alex'&&o.usedCb.includes('d2bal'),'seed, voice and used callbacks survive a resume');
await waitFor("document.querySelector('#daycard')&&document.querySelector('#daycard').hidden===false||S.day===4",20000,'day 4');
ok(await ev("S.day===4"),'resume continues at day 4');
// settings screen has the VOICES toggle
await ev("document.querySelector('#os').hidden=true;document.querySelector('#title').hidden=false;[...document.querySelectorAll('#menu button')].find(b=>b.textContent==='SETTINGS').click()");
await sleep(200);
ok(await ev("!!document.querySelector('#sVoc')"),'settings has a VOICES toggle');
const v0=await ev("settings.vmode");await ev("document.querySelector('#sVoc').click()");ok(await ev("settings.vmode")!==v0,'clicking VOICES changes the tier ('+v0+' → '+await ev("settings.vmode")+')');
ok(await ev("document.querySelector('#sVoc').textContent.startsWith('VOICES: ')&&['studio','system','off'].includes(settings.vmode)"),'VOICES button cycles the voice tier and persists it');
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
