/* ================= voice: the chat read aloud =================
   Three tiers (settings.vmode):
     STUDIO  Kokoro-82M, a neural voice model that runs in the browser (kokoro-js, Apache-2.0), in a Web Worker so
             synthesis never blocks animation. About 88 MB, downloaded once and cached by the browser.
     SYSTEM  the Web Speech API, picking the best installed voices (Natural / Neural / Online / Premium / Enhanced / Siri).
     OFF
   Text always comes first: a voice starts only after the line's first word is on screen, and for STUDIO the typing
   speed is derived from the audio length so the text finishes just before the voice does. Lines are pre-generated
   when a scene starts; if a line's audio isn't ready 400 ms after its bubble starts, that line plays without voice. */

const KOKORO_VER='1.2.1';
const KOKORO_URL=`https://cdn.jsdelivr.net/npm/kokoro-js@${KOKORO_VER}/dist/kokoro.web.js`;
const KOKORO_MODEL='onnx-community/Kokoro-82M-v1.0-ONNX',KOKORO_MB=88;
const HEARTH_VOICE='af_heart';                                   // warm, polished: the highest-graded Kokoro voice
const PERSON_VOICES=['af_bella','af_nicole','bf_emma','am_michael','am_fenrir','bm_george','bm_fable'];   // {name} gets one at random, never by name

/* ---- the Studio engine: a module worker that loads kokoro-js from a CDN ---- */
function makeKokoroWorker(){
  const src=`import {KokoroTTS} from '${KOKORO_URL}';
let tts=null;
self.onmessage=async e=>{
  const m=e.data;
  if(m.type==='init'){
    try{
      tts=await KokoroTTS.from_pretrained('${KOKORO_MODEL}',{dtype:'q8',device:'wasm',progress_callback:p=>self.postMessage({type:'progress',file:p.file||'',status:p.status||'',progress:p.progress||0})});
      self.postMessage({type:'ready'});
    }catch(err){self.postMessage({type:'error',message:String(err&&err.message||err)})}
  }else if(m.type==='speak'){
    try{
      const a=await tts.generate(m.text,{voice:m.voice,speed:m.speed||1});
      self.postMessage({type:'audio',id:m.id,samples:a.audio,rate:a.sampling_rate},[a.audio.buffer]);
    }catch(err){self.postMessage({type:'fail',id:m.id,message:String(err&&err.message||err)})}
  }
};`;
  return new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})),{type:'module'});
}
const Studio={
  state:'idle',pct:0,worker:null,id:0,pending:new Map(),err:'',queue:[],busy:false,
  start(){
    if(this.state!=='idle')return;
    this.state='loading';
    try{
      this.worker=(window.__TEST_WORKER||makeKokoroWorker)();        // tests inject a fake worker
      this.worker.onmessage=e=>this.msg(e.data);
      this.worker.onerror=e=>this.fail(e.message||'worker error');
      this.worker.postMessage({type:'init'});
    }catch(e){this.fail(e.message)}
    Voice.chip();
  },
  msg(m){
    if(m.type==='progress'){if(/\.onnx$/.test(m.file)&&m.status==='progress'){this.pct=Math.round(m.progress);Voice.chip()}}
    else if(m.type==='ready'){this.state='ready';this.pct=100;Voice.chip();Voice.syncButtons()}
    else if(m.type==='error')this.fail(m.message);
    else if(m.type==='audio'){const p=this.pending.get(m.id);if(p){this.pending.delete(m.id);p.res({samples:m.samples,rate:m.rate})}this.busy=false;this.pump()}
    else if(m.type==='fail'){const p=this.pending.get(m.id);if(p){this.pending.delete(m.id);p.rej(new Error(m.message))}this.busy=false;this.pump()}
  },
  fail(msg){
    if(this.state==='failed')return;
    this.state='failed';this.err=String(msg||'');
    this.pending.forEach(p=>p.rej(new Error('studio failed')));this.pending.clear();this.queue.forEach(j=>j.rej(new Error('studio failed')));this.queue=[];
    try{this.worker&&this.worker.terminate()}catch(e){}
    Voice.chip();Voice.syncButtons();
  },
  /* generation is a queue of jobs, one at a time. The job for the line on screen jumps to the front; jobs for lines that
     were skipped or dropped are cancelled before they start, so a slow machine doesn't waste time on stale lines. */
  synth(text,voice){
    const job={text,voice,started:false,cancelled:false};
    job.promise=new Promise((res,rej)=>{job.res=res;job.rej=rej});
    job.bump=()=>{const i=this.queue.indexOf(job);if(i>0){this.queue.splice(i,1);this.queue.unshift(job)}};
    job.cancel=()=>{if(job.started||job.cancelled)return false;job.cancelled=true;const i=this.queue.indexOf(job);if(i>=0)this.queue.splice(i,1);job.rej(new Error('cancelled'));return true};
    if(this.state!=='ready'){job.rej(new Error('not ready'));return job}
    this.queue.push(job);this.pump();return job;
  },
  pump(){
    if(this.busy||this.state!=='ready')return;
    const job=this.queue.shift();if(!job)return;
    this.busy=true;job.started=true;
    const id=++this.id;this.pending.set(id,{res:job.res,rej:job.rej});
    this.worker.postMessage({type:'speak',id,text:job.text,voice:job.voice,speed:1});
  }
};

const Voice={
  sysOk:typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined',
  voices:[],cache:new Map(),log:[],cur:null,_tok:0,_res:null,_to:0,_src:null,
  get ok(){return this.sysOk||settings.vmode==='studio'},
  init(){
    if(!this.sysOk)return;
    const load=()=>{this.voices=(speechSynthesis.getVoices()||[]).filter(v=>/^en/i.test(v.lang))};
    load();try{speechSynthesis.addEventListener('voiceschanged',load)}catch(e){speechSynthesis.onvoiceschanged=load}
  },
  /* which engine would speak right now */
  engine(){
    if(!settings.sound||settings.vmode==='off'||FAST||AUTO)return null;
    if(settings.vmode==='studio'&&Studio.state==='ready')return 'studio';
    return this.sysOk?'system':null;        // STUDIO still downloading (or failed): fall back to system voices
  },
  can(){return !!this.engine()},
  warm(){if(settings.vmode==='studio'&&settings.sound)Studio.start()},
  clean(t){return T(t).replace(/[♥★▲▼▒▶◀•✓⚠]/g,'').replace(/\s+/g,' ').trim()},
  duck(on){try{if(typeof Music!=='undefined')Music.duck(on);Sfx.duck(on)}catch(e){}},
  mark(text,what,extra){let e=this.log.find(l=>l.text===text&&!l.done);if(!e){e={text,done:false};this.log.push(e);if(this.log.length>60)this.log.shift()}e[what]=performance.now();if(extra)Object.assign(e,extra);if(what==='audioEnd'||(what==='typeEnd'&&(e.dropped||extra&&extra.done)))e.done=true;return e},

  /* ---- who speaks ---- */
  studioVoice(kind){
    if(kind==='ai')return HEARTH_VOICE;
    if(CH&&!CH.voiceId)CH.voiceId=PERSON_VOICES[Math.floor(Math.random()*PERSON_VOICES.length)];   // stored on the character: a resumed save sounds the same
    return(CH&&CH.voiceId)||PERSON_VOICES[0];
  },
  rank(v){return(/Natural|Neural|Online|Premium|Enhanced|Siri/i.test(v.name)?4:0)+(/Google/i.test(v.name)?2:0)+(v.localService?0:1)},
  sysVoices(){return this.voices.slice().sort((a,b)=>this.rank(b)-this.rank(a))},
  hearthSysVoice(){const v=this.sysVoices();return v.find(x=>/Samantha|Google US English|Zira|Karen|Moira|Aria|Jenny/i.test(x.name))||v[0]||null},
  personSysVoice(){
    const v=this.sysVoices();if(!v.length)return null;
    if(CH&&CH.voiceURI){const f=v.find(x=>x.voiceURI===CH.voiceURI);if(f)return f}
    const h=this.hearthSysVoice(),pool=(v.length>1?v.filter(x=>x!==h):v).slice(0,4);
    const p=pool[Math.floor(Math.random()*pool.length)];if(CH&&p)CH.voiceURI=p.voiceURI;return p;
  },
  /* the person's voice drifts with dependency: a touch slower and quieter. HEARTH stays bright. */
  drift(kind){const d=(S?S.d:0)/100;return kind==='ai'?{rate:1,gain:1,pitch:1.15+(S&&S.d>40?.05:0)}:{rate:1-d*.08,gain:1-d*.25,pitch:1-d*.25}},

  /* ---- generation, cached (LRU of 60) ---- */
  _get(key){const c=this.cache.get(key);if(c){this.cache.delete(key);this.cache.set(key,c)}return c},
  _put(key,val){this.cache.set(key,val);while(this.cache.size>60)this.cache.delete(this.cache.keys().next().value)},
  prepare(kind,text){
    if(this.engine()!=='studio')return;
    const clean=this.clean(text);if(!clean)return;
    const voice=this.studioVoice(kind),key=voice+'|'+clean;
    if(this._get(key))return this._get(key);
    const job=Studio.synth(clean,voice);
    const p=job.promise.then(a=>{
      const c=Sfx.ctx||(Sfx.init(),Sfx.ctx);
      if(!c)throw new Error('no audio');
      const buf=c.createBuffer(1,a.samples.length,a.rate);buf.copyToChannel(a.samples,0);return buf;
    });
    p.catch(()=>{this.cache.delete(key)});
    p.job=job;this._put(key,p);return p;
  },
  prepareMany(items){items.forEach(([k,t])=>{try{this.prepare(k,t)}catch(e){}})},

  /* ---- a line: what say() plays. ready resolves true when audio exists; dur is its length in seconds ---- */
  line(kind,text){
    const eng=this.engine(),clean=this.clean(text);
    if(!eng||!clean)return null;
    const L={engine:eng,kind,text,clean,dur:null,cancelled:false};
    if(eng==='studio'){
      const p=this.prepare(kind,text),dr=this.drift(kind);
      if(p&&p.job)p.job.bump();                 // this line is on screen now: generate it before anything queued behind it
      L.job=p&&p.job;
      L.ready=p?p.then(buf=>{L.buf=buf;L.dur=buf.duration/dr.rate;return true},()=>false):Promise.resolve(false);
      L.play=()=>this._playBuf(L,dr);
    }else{
      L.ready=Promise.resolve(true);
      L.play=()=>this._speak(L);
    }
    L.cancel=()=>{L.cancelled=true;if(L.job)L.job.cancel()};   // a skipped/dropped line that hasn't started generating is removed from the queue
    return L;
  },
  _playBuf(L,dr){
    return new Promise(res=>{
      if(L.cancelled||!L.buf){res();return}
      this.stop();
      const c=Sfx.ctx;if(!c){res();return}
      try{c.resume&&c.resume()}catch(e){}
      const src=c.createBufferSource(),g=c.createGain();src.buffer=L.buf;src.playbackRate.value=dr.rate;g.gain.value=dr.gain;
      src.connect(g);g.connect(c.destination);
      const tok=++this._tok;this._src=src;this._res=res;this.duck(true);
      src.onended=()=>{if(tok===this._tok){this._src=null;this.duck(false);this.mark(L.text,'audioEnd');const r=this._res;this._res=null;r&&r()}};
      this.mark(L.text,'audioStart',{engine:'studio'});
      try{src.start()}catch(e){src.onended()}
    });
  },
  _speak(L){
    this.stop();
    const parts=L.clean.match(/[^.!?…]+[.!?…]*\s*/g)||[L.clean];   // short utterances: long ones can stall silently in Chrome
    const tok=++this._tok,dr=this.drift(L.kind);
    const voice=L.kind==='ai'?this.hearthSysVoice():this.personSysVoice();
    const rate=L.kind==='ai'?1.0:.95-((S?S.d:0)/100)*.12;
    this.duck(true);this.mark(L.text,'audioStart',{engine:'system'});
    return new Promise(res=>{
      this._res=res;let i=0;
      const next=()=>{
        clearTimeout(this._to);
        if(tok!==this._tok)return;
        if(i>=parts.length){this._done(tok,L);return}
        const part=parts[i++],u=new SpeechSynthesisUtterance(part);
        if(voice)u.voice=voice;u.lang=voice?voice.lang:'en-US';u.rate=rate;u.pitch=dr.pitch;u.volume=1;
        u.onend=u.onerror=next;
        this._to=setTimeout(next,part.length*130+4000);   // watchdog if an utterance never reports back
        try{speechSynthesis.speak(u)}catch(e){next()}
      };
      next();
    });
  },
  _done(tok,L){if(tok!==this._tok)return;this.duck(false);if(L)this.mark(L.text,'audioEnd');const r=this._res;this._res=null;if(r)r()},
  stop(){
    this._tok++;clearTimeout(this._to);
    if(this._src){try{this._src.onended=null;this._src.stop()}catch(e){}this._src=null}
    if(this.sysOk){try{speechSynthesis.cancel()}catch(e){}}
    this.duck(false);
    const r=this._res;this._res=null;if(r)r();
  },

  /* ---- UI: mode button, settings, download chip ---- */
  modes(){return['studio',...(this.sysOk?['system']:[]),'off']},
  label(){return({studio:'STUDIO',system:'SYSTEM',off:'OFF'})[settings.sound?settings.vmode:'off']},
  syncButtons(){
    const b=document.querySelector('#btnVoice');if(!b)return;
    b.hidden=false;b.textContent='VOICE: '+this.label()+(settings.vmode==='studio'&&settings.sound&&Studio.state==='loading'?' ('+Studio.pct+'%)':'');
  },
  setMode(m){
    settings.vmode=m;store.set('retention_settings',settings);
    if(m==='off')this.stop();
    if(m==='studio')this.warm();
    this.syncButtons();this.chip();
  },
  cycle(){const ms=this.modes();this.setMode(ms[(ms.indexOf(settings.vmode)+1)%ms.length])},
  setOn(v){this.setMode(v?(settings.vmode==='off'?this.defaultMode():settings.vmode):'off')},      // kept for older call sites
  defaultMode(){return matchMedia('(max-width:760px),(pointer:coarse)').matches?'system':'studio'},
  chip(){
    const el=document.querySelector('#voiceChip');if(!el)return;
    clearTimeout(this._chipT);
    if(settings.vmode!=='studio'||!settings.sound){el.hidden=true;return}
    if(Studio.state==='loading'){el.hidden=false;el.textContent=`VOICES ${Studio.pct}% ▸ ${KOKORO_MB} MB`;el.className='vchip'}
    else if(Studio.state==='ready'){el.hidden=false;el.textContent='VOICES READY';el.className='vchip ok';this._chipT=setTimeout(()=>{el.hidden=true},2500)}
    else if(Studio.state==='failed'){el.hidden=false;el.textContent='STUDIO VOICES UNAVAILABLE · USING SYSTEM VOICES';el.className='vchip bad';this._chipT=setTimeout(()=>{el.hidden=true},6000)}
    else el.hidden=true;
  }
};
Voice.init();
