/* ================= audio: sound effects + the in-game ambient bed ================= */
const Sfx={ctx:null,amb:null,
  init(){ // creates the audio context only (needs a user gesture); music and ambience start separately
    if(this.ctx||!settings.sound)return;
    try{this.ctx=new (window.AudioContext||window.webkitAudioContext)()}catch(e){this.ctx=null}
  },
  ambient(){ // the soft bed that plays during the game itself
    if(this.amb||!this.ctx)return;
    try{
      const c=this.ctx;
      const master=c.createGain();master.gain.value=0;master.connect(c.destination);master.gain.linearRampToValueAtTime(.55,c.currentTime+3);
      const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=800;lp.connect(master);
      const mk=(type,f,g)=>{const o=c.createOscillator();o.type=type;o.frequency.value=f;const gn=c.createGain();gn.gain.value=g;o.connect(gn);gn.connect(lp);o.start();return {o,gn}};
      const a=mk('sine',110,.05),b=mk('sine',164.8,.035);mk('triangle',220,.012);
      const lfo=c.createOscillator();lfo.frequency.value=.12;const lg=c.createGain();lg.gain.value=.02;lfo.connect(lg);lg.connect(a.gn.gain);lfo.start();
      const buf=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
      const n=c.createBufferSource();n.buffer=buf;n.loop=true;const bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1800;const rg=c.createGain();rg.gain.value=0;n.connect(bp);bp.connect(rg);rg.connect(master);n.start();
      this.amb={master,lp,o2:b.o,rain:rg};
    }catch(e){this.amb=null}
  },
  dark(D){
    if(!this.amb)return;const t=this.ctx.currentTime;
    this.amb.o2.frequency.linearRampToValueAtTime(164.8-(164.8-116.5)*D,t+2);
    this.amb.lp.frequency.linearRampToValueAtTime(900-600*D,t+2);
    this.amb.rain.gain.linearRampToValueAtTime(.03*Math.max(0,D-.15),t+2);
  },
  duck(on){ // ambience steps back while someone is speaking
    if(!this.amb||!this.ctx)return;this.amb.master.gain.setTargetAtTime(on?.2:.55,this.ctx.currentTime,.15);
  },
  note(f,dur,vol,type='triangle',delay=0){
    if(!this.ctx||!settings.sound)return;const c=this.ctx,t=c.currentTime+delay;
    const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+dur+.05);
  },
  ping(){this.note(880,.25,.06);this.note(1318,.3,.05,'triangle',.08)},
  tick(){this.note(520+Math.random()*80,.03,.012,'square')},
  reward(tag){
    if(tag==='hook'){const k=1-(S&&S.revealed?S.d/100*.07:0);[523,659,784,1047].forEach((f,i)=>this.note(f*k,.22,.06,'square',i*.07))}   // cheerful, deceptive
    else if(tag==='prot'){this.note(330,.5,.05,'sine');this.note(247,.7,.05,'sine',.15)}
    else this.note(440,.3,.05,'sine');
  },
  glitch(){this.note(90,.12,.05,'sawtooth');this.note(1700,.05,.03,'square',.04)},
  click(){this.note(700,.03,.02,'square')},
  setOn(v){settings.sound=v;store.set('retention_settings',settings);if(v){this.ctx?this.ctx.resume():this.init()}else if(this.ctx)this.ctx.suspend();if(!v&&typeof Voice!=='undefined')Voice.stop();$('#btnSound').textContent='SOUND: '+(v?'ON':'OFF');if(typeof Music!=='undefined')Music.setLevel();if(typeof Voice!=='undefined'){Voice.syncButtons();if(v)Voice.warm();Voice.chip()}}
};

