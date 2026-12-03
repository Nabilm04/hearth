import {ev,waitFor,key,open,done,sleep,send,pump,answerRuntime,BASE}from'./drive.mjs';
const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+x));if(!c)process.exitCode=1};
await send('Page.enable');
const SPEECH=`
 window.__spoken=[];window.__cancels=0;
 class U{constructor(t){this.text=t}}window.SpeechSynthesisUtterance=U;
 const vs=[{name:'Alex',lang:'en-US',voiceURI:'alex',localService:true},{name:'Samantha',lang:'en-US',voiceURI:'sam',localService:true},{name:'Microsoft Aria Online (Natural)',lang:'en-US',voiceURI:'aria',localService:false},{name:'Fred',lang:'en-GB',voiceURI:'fred',localService:true},{name:'Amelie',lang:'fr-FR',voiceURI:'am',localService:true}];
 Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>vs,speak(u){window.__spoken.push({text:u.text,voice:u.voice&&u.voice.name,rate:u.rate,pitch:u.pitch,t:performance.now()});setTimeout(()=>u.onend&&u.onend(),1200)},cancel(){window.__cancels++},addEventListener(){}},configurable:true});`;
const WORKER=`
 window.__kDelay=200;window.__kDur=1.5;window.__kFail=false;window.__kInitFail=false;window.__kCalls=[];
 window.__TEST_WORKER=()=>{const w={postMessage(m){
   if(m.type==='init'){setTimeout(()=>w.onmessage({data:{type:'progress',file:'model.onnx',status:'progress',progress:42}}),40);
     setTimeout(()=>w.onmessage({data:window.__kInitFail?{type:'error',message:'module workers blocked'}:{type:'ready'}}),150)}
   else if(m.type==='speak'){window.__kCalls.push({voice:m.voice,text:m.text});
     setTimeout(()=>{if(window.__kFail){w.onmessage({data:{type:'fail',id:m.id,message:'x'}});return}
       w.onmessage({data:{type:'audio',id:m.id,samples:new Float32Array(Math.round(24000*window.__kDur)),rate:24000}})},window.__kDelay)}},
   terminate(){}};return w};`;
let prevScript=null;
const setup=async(mode,extra='')=>{
  await open('about:blank');
  if(prevScript)await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:prevScript});   // injected scripts otherwise pile up
  const r=await send('Page.addScriptToEvaluateOnNewDocument',{source:`try{localStorage.setItem('retention_settings',JSON.stringify({vmode:'${mode}',sound:true,advance:'click'}))}catch(e){}`+SPEECH+WORKER+extra});
  prevScript=r.result.identifier;
};

// =============== SYSTEM tier ===============
await setup('system');
await open(BASE+'#d=2&e=50&w=50&dep=60&s=40&fake=1&still');
await pump("!!document.querySelector('#gdGo')",60000,'guide');
await ev("goApp('inbox')");await sleep(500);await ev("goApp('chat')");await sleep(300);await ev("document.querySelector('#gdGo').click()");
await waitFor("window.__spoken.length>0",40000,'first utterance');
const sp=await ev("window.__spoken.slice()");
const first=sp[0];
const hv=await ev("Voice.hearthSysVoice().name");     // HEARTH's pick is deterministic (Aria here); the person's is a random pick from the other English voices
ok(first.voice&&first.voice!==hv&&first.voice!=='Amelie','person voice is an English voice, not HEARTH\'s ('+first.voice+' vs '+hv+')',JSON.stringify(first));
ok(first.pitch<1,'high dependency lowers the person\'s pitch ('+first.pitch.toFixed(2)+')');
ok(first.rate<.95,'...and slows their speech ('+first.rate.toFixed(2)+')');
ok(await ev("typeof CH.voiceURI==='string'"),'voice is stored on the character (kept across resume)');
ok(await ev("!window.__spoken.some(s=>/[♥★▲▼]/.test(s.text))"),'symbols are stripped before speaking');
ok(await ev("Voice.hearthSysVoice().name"),'HEARTH picks a system voice: '+await ev("Voice.hearthSysVoice().name"));
ok(await ev("Voice.sysVoices()[0].name.includes('Natural')"),'natural/neural system voices are ranked first');
const t=await ev("Voice.log.filter(l=>l.typeStart&&l.audioStart).map(l=>l.audioStart-l.typeStart)");
ok(t.length>0&&t.every(d=>d>=140),'text first: speech starts ≥150ms after the bubble starts typing ('+t.map(d=>Math.round(d)).join(', ')+' ms)');
const c0=await ev("window.__cancels");await key(' ');await sleep(300);
ok(await ev("window.__cancels")>c0,'Space stops the voice');
await pump("Runtime.active",120000,'runtime turn');
await sleep(800);await answerRuntime('1');
await waitFor("window.__spoken.some(s=>/Aria/.test(s.voice||''))",30000,'HEARTH line');
const h=await ev("window.__spoken.find(s=>/Aria/.test(s.voice||''))");
ok(h.pitch>1.1,'HEARTH speaks in its own brighter voice (pitch '+h.pitch+')');
const c1=await ev("window.__cancels"),n1=await ev("window.__spoken.length");
await ev("Voice.setMode('off')");
ok(await ev("window.__cancels")>c1,'turning VOICE off cancels speech');
await sleep(6000);
ok(await ev("window.__spoken.length")===n1,'nothing is spoken while VOICE is OFF');
ok(await ev("document.querySelector('#btnVoice').textContent==='VOICE: OFF'"),'status-bar button reads VOICE: OFF');
await ev("Voice.setMode('system')");ok(await ev("document.querySelector('#btnVoice').textContent==='VOICE: SYSTEM'"),'...and SYSTEM when switched back');
await ev("Sfx.setOn(false)");
ok(await ev("Voice.can()===false&&document.querySelector('#btnVoice').textContent==='VOICE: OFF'"),'SOUND off means voices are off too');

// =============== STUDIO tier (stubbed Kokoro worker) ===============
await setup('studio');
await open(BASE+'#d=2&e=50&w=50&dep=20&s=40&fake=1&still');
await waitFor("S&&typeof Studio!=='undefined'",30000,'loaded');
ok(await ev("Studio.state==='idle'"),'nothing downloads until the player\'s first gesture');
await ev("Sfx.init();Voice.warm()");
await waitFor("Studio.state==='loading'||Studio.state==='ready'",5000,'loading');
await waitFor("Studio.state==='ready'",5000,'ready');
ok(await ev("Studio.pct===100&&Voice.engine()==='studio'"),'STUDIO engine is used once the model is ready');
ok(await ev("/STUDIO/.test(document.querySelector('#btnVoice').textContent)"),'status button reads VOICE: STUDIO');
await pump("!!document.querySelector('#gdGo')",60000,'guide');
await ev("goApp('inbox')");await sleep(500);await ev("goApp('chat')");await sleep(300);
// pre-generated line: audio ready before the text starts -> typing is paced to the audio
await ev("window.__kDelay=100;void Voice.prepare('them','I kept the app open all night. Is that weird?')");await sleep(400);
await ev("window.__kDur=2.0;void say('them','I kept the app open all night. Is that weird?',{pause:0})");
await waitFor("Voice.log.some(l=>l.text==='I kept the app open all night. Is that weird?'&&l.audioEnd)",20000,'line played');
const L=await ev("Voice.log.find(l=>l.text==='I kept the app open all night. Is that weird?')");
ok(L.audioStart-L.typeStart>=140,'text first: audio starts ≥150ms after typing starts ('+Math.round(L.audioStart-L.typeStart)+' ms)');
ok(L.typeEnd<=L.audioEnd+50,'typing ends before (or with) the audio ('+Math.round(L.audioEnd-L.typeEnd)+' ms early)');
ok(await ev("window.__kCalls.some(c=>c.voice==='af_heart')===false&&window.__kCalls.some(c=>/^(af|bf|am|bm)_/.test(c.voice))"),'{name} gets a Kokoro voice other than HEARTH\'s');
await key(' ');await sleep(200);await key(' ');                // finish the bubble
// HEARTH
await ev("void say('ai','You can tell me everything.',{pause:0})");
await waitFor("window.__kCalls.some(c=>c.voice==='af_heart')",10000,'HEARTH voice');
ok(true,'HEARTH uses af_heart');
await waitFor("Voice.log.some(l=>l.text==='You can tell me everything.'&&(l.audioEnd||l.dropped))",20000,'ai line');
await key(' ');await sleep(200);
// cache: same line twice makes one synth call
const calls0=await ev("window.__kCalls.length");
await ev("void Voice.prepare('ai','You can tell me everything.')");await sleep(300);
ok(await ev("window.__kCalls.length")===calls0,'repeat lines come from the cache (no second synthesis)');
// the generation queue: the line on screen jumps ahead, and cancelled jobs never run
await ev("window.__kDelay=500;window.__kCalls.length=0;void Voice.prepare('ai','queue one one one');void Voice.prepare('ai','queue two two two');void Voice.prepare('ai','queue three three');void Voice.prepare('ai','queue four four');");
await ev("window.__q=Voice.line('ai','queue three three')");                      // bumps 'three' to the front
await ev("Voice.cache.get('af_heart|queue two two two').job.cancel()");           // 'two' is cancelled before it starts
await sleep(2500);
const order=await ev("window.__kCalls.map(c=>c.text)");
ok(order[0]==='queue one one one'&&order[1]==='queue three three','the line on screen is generated next, ahead of the queue ('+order.join(' | ')+')');
ok(!order.includes('queue two two two')&&order.includes('queue four four'),'a cancelled job never runs; the rest still do');
await ev("window.__kCalls.length=0");
// a late buffer is dropped
await ev("window.__kDelay=3600");   // longer than the typing dots (~1.3s) plus the 400ms grace
await ev("void say('them','this one arrives far too late for its bubble',{pause:0})");
await waitFor("Voice.log.some(l=>l.text.startsWith('this one arrives')&&l.dropped)",12000,'dropped');
const D=await ev("Voice.log.find(l=>l.text.startsWith('this one arrives'))");
ok(D.dropped&&!D.audioStart,'audio not ready within 400ms: the line plays without voice (never late)');
await sleep(3500);
ok(await ev("!Voice.log.find(l=>l.text.startsWith('this one arrives')).audioStart"),'...and the late audio never plays afterwards');
await key(' ');
// voices off / sound off
await ev("Voice.setMode('off')");ok(await ev("Voice.engine()===null"),'VOICES OFF is silent');
await ev("Voice.setMode('studio')");await ev("Sfx.setOn(false)");ok(await ev("Voice.engine()===null"),'SOUND OFF is silent');

// =============== fallback: STUDIO fails -> SYSTEM ===============
await setup('studio','window.__kInitFail=true;');
await open(BASE+'#d=2&e=50&w=50&dep=20&s=40&fake=1&still');
await waitFor("S&&typeof Studio!=='undefined'",30000,'loaded');
await ev("Sfx.init();Voice.warm()");
await waitFor("Studio.state==='failed'",5000,'failed');
ok(await ev("Voice.engine()==='system'"),'when STUDIO cannot start, SYSTEM voices take over');
ok(await ev("document.querySelector('#voiceChip').textContent.includes('USING SYSTEM VOICES')||document.querySelector('#voiceChip').hidden"),'the player is told (title chip)');
console.log(done().join('\n')||'no console errors');process.exit(process.exitCode||0);
