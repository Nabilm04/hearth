/* ================= voice: the chat read aloud with the browser's built-in speech (no network, no keys) =================
   {name} and HEARTH get different voices. As dependency grows, {name}'s voice goes flatter and slower; HEARTH stays bright. */
const Voice={
  ok:typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined',
  voices:[],_tok:0,_res:null,_to:0,
  init(){
    if(!this.ok)return;
    const load=()=>{this.voices=(speechSynthesis.getVoices()||[]).filter(v=>/^en/i.test(v.lang))};
    load();try{speechSynthesis.addEventListener('voiceschanged',load)}catch(e){speechSynthesis.onvoiceschanged=load}
  },
  can(){return this.ok&&settings.voice&&settings.sound&&!FAST&&!AUTO},
  hearthVoice(){
    const v=this.voices;if(!v.length)return null;
    return v.find(x=>/Samantha|Google US English|Zira|Karen|Moira/i.test(x.name))||v[0];
  },
  personVoice(){
    const v=this.voices;if(!v.length)return null;
    if(CH&&CH.voiceURI){const f=v.find(x=>x.voiceURI===CH.voiceURI);if(f)return f}
    const h=this.hearthVoice(),pool=v.length>1?v.filter(x=>x!==h):v;
    const p=pool[Math.floor(Math.random()*pool.length)];
    if(CH&&p)CH.voiceURI=p.voiceURI;          // kept on the character, so a resumed save sounds the same
    return p;
  },
  clean(t){return T(t).replace(/[♥★▲▼▒▶◀•]/g,'').replace(/\s+/g,' ').trim()},
  duck(on){try{if(typeof Music!=='undefined')Music.duck(on);Sfx.duck(on)}catch(e){}},
  speak(kind,text){
    if(!this.can())return Promise.resolve();
    this.stop();
    const clean=this.clean(text);if(!clean)return Promise.resolve();
    const parts=clean.match(/[^.!?…]+[.!?…]*\s*/g)||[clean];   // short utterances: long ones can stall silently in Chrome
    const tok=++this._tok,d=(S?S.d:0)/100;
    const voice=kind==='ai'?this.hearthVoice():this.personVoice();
    const rate=kind==='ai'?1.0:.95-d*.12,pitch=kind==='ai'?(1.15+(S&&S.d>40?.05:0)):1-d*.25;
    this.duck(true);
    return new Promise(res=>{
      this._res=res;let i=0;
      const next=()=>{
        clearTimeout(this._to);
        if(tok!==this._tok)return;
        if(i>=parts.length){this._done(tok);return}
        const part=parts[i++],u=new SpeechSynthesisUtterance(part);
        if(voice)u.voice=voice;u.lang=voice?voice.lang:'en-US';u.rate=rate;u.pitch=pitch;u.volume=1;
        u.onend=u.onerror=next;
        this._to=setTimeout(next,part.length*130+4000);   // watchdog if an utterance never reports back
        try{speechSynthesis.speak(u)}catch(e){next()}
      };
      next();
    });
  },
  _done(tok){if(tok!==this._tok)return;this.duck(false);const r=this._res;this._res=null;if(r)r()},
  stop(){
    if(!this.ok)return;
    this._tok++;clearTimeout(this._to);
    try{speechSynthesis.cancel()}catch(e){}
    this.duck(false);
    const r=this._res;this._res=null;if(r)r();
  },
  syncButtons(){
    const b=document.querySelector('#btnVoice');if(!b)return;
    b.hidden=!this.ok;b.textContent='VOICE: '+(settings.voice&&settings.sound?'ON':'OFF');
  },
  setOn(v){settings.voice=v;store.set('retention_settings',settings);if(!v)this.stop();this.syncButtons()}
};
Voice.init();
