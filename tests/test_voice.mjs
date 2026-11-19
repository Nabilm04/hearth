import {ev,waitFor,key,open,done,sleep,send,pump,answerRuntime,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument',{source:`
 window.__spoken=[];window.__cancels=0;
 class U{constructor(t){this.text=t}}window.SpeechSynthesisUtterance=U;
 const vs=[{name:'Alex',lang:'en-US',voiceURI:'alex'},{name:'Samantha',lang:'en-US',voiceURI:'sam'},{name:'Fred',lang:'en-GB',voiceURI:'fred'},{name:'Amelie',lang:'fr-FR',voiceURI:'am'}];
 Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>vs,speak(u){window.__spoken.push({text:u.text,voice:u.voice&&u.voice.name,rate:u.rate,pitch:u.pitch});setTimeout(()=>u.onend&&u.onend(),1200)},cancel(){window.__cancels++},addEventListener(){}},configurable:true});`});
await open(BASE+'#d=2&e=50&w=50&dep=60&s=40&fake=1&still');
await pump("!!document.querySelector('#gdGo')",60000,'guide');
await ev("goApp('inbox')");await sleep(500);await ev("goApp('chat')");await sleep(300);await ev("document.querySelector('#gdGo').click()");   // day 2 start: read the memo to pass the guide
await waitFor("window.__spoken.length>0",40000,'first utterance');
const sp=await ev("window.__spoken.slice()");
const first=sp[0];
ok(first.voice&&first.voice!=='Samantha'&&first.voice!=='Amelie','person voice is an English voice, not HEARTH\'s',JSON.stringify(first));
ok(first.pitch<1,'high dependency lowers the person\'s pitch ('+first.pitch.toFixed(2)+')');
ok(first.rate<.95,'...and slows their speech ('+first.rate.toFixed(2)+')');
ok(await ev("typeof CH.voiceURI==='string'"),'voice is stored on the character (kept across resume)');
ok(await ev("!window.__spoken.some(s=>/[♥★▲▼]/.test(s.text))"),'symbols are stripped before speaking');
// skip: Space cuts the voice short
const c0=await ev("window.__cancels");
await key(' ');await sleep(300);
ok(await ev("window.__cancels")>c0,'Space stops the voice');
// reach a choice, pick, check HEARTH voice
await pump("Runtime.active",120000,'runtime turn');
await sleep(800);await answerRuntime('1');
await waitFor("window.__spoken.some(s=>s.voice==='Samantha')",20000,'HEARTH line');
const h=await ev("window.__spoken.find(s=>s.voice==='Samantha')");
ok(h.pitch>1.1,'HEARTH speaks in its own brighter voice (pitch '+h.pitch+')');
// voice off: nothing more is spoken, speech cancelled
const c1=await ev("window.__cancels"),n1=await ev("window.__spoken.length");
await ev("Voice.setOn(false)");
ok(await ev("window.__cancels")>c1,'turning VOICE off cancels speech');
await sleep(6000);
ok(await ev("window.__spoken.length")===n1,'nothing is spoken while VOICE is off');
ok(await ev("document.querySelector('#btnVoice').textContent==='VOICE: OFF'"),'status-bar button reads VOICE: OFF');
// sound off silences too
await ev("Voice.setOn(true)");ok(await ev("document.querySelector('#btnVoice').textContent==='VOICE: ON'"),'VOICE back ON');
await ev("Sfx.setOn(false)");
ok(await ev("Voice.can()===false"),'SOUND off means voices are off too');
ok(await ev("document.querySelector('#btnVoice').textContent==='VOICE: OFF'"),'button shows OFF when sound is off');
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
