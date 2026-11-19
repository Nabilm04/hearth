/* ===== Music: generated live with the Web Audio API (no audio files) =====
   "Rain City"  : title theme. Slow, tempo-less, detuned minor pads, distant bells, rain, and every ~40 s the
                  game's cheerful "good job" chime played slow, low and drowned in reverb.
   "Synthesis"  : loading theme. A heartbeat, a rising noise sweep tied to the progress bar, one bell per brain
                  region, and a final swell with one slightly wrong note. Test hooks: #music=title / #music=loading */
const Music={
  ctx:null,bus:null,comp:null,revIn:null,echoIn:null,cur:null,_noise:null,
  LV:{off:0,low:.3,med:.55,high:.85},
  level(){return settings.sound?(this.LV[settings.music||'med']||0):0},
  ready(){
    if(this.bus)return true;
    Sfx.init();this.ctx=Sfx.ctx;if(!this.ctx)return false;
    const c=this.ctx;
    this.comp=c.createDynamicsCompressor();this.comp.threshold.value=-20;this.comp.ratio.value=4;this.comp.connect(c.destination);
    this.bus=c.createGain();this.bus.gain.value=this.level();this.bus.connect(this.comp);
    const len=c.sampleRate*3,ir=c.createBuffer(2,len,c.sampleRate);
    for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6)}
    const rev=c.createConvolver();rev.buffer=ir;const rg=c.createGain();rg.gain.value=.6;rev.connect(rg);rg.connect(this.bus);
    this.revIn=c.createGain();this.revIn.connect(rev);
    this.echoIn=c.createGain();const dl=c.createDelay(1.5);dl.delayTime.value=.46;const fb=c.createGain();fb.gain.value=.38;
    const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1800;
    this.echoIn.connect(dl);dl.connect(lp);lp.connect(fb);fb.connect(dl);lp.connect(this.bus);lp.connect(this.revIn);
    return true;
  },
  setLevel(){if(this.bus)this.bus.gain.setTargetAtTime(this.level(),this.ctx.currentTime,.3)},
  duck(on){if(this.bus)this.bus.gain.setTargetAtTime(on?this.level()*.4:this.level(),this.ctx.currentTime,.15)},
  noise(){
    if(this._noise)return this._noise;const c=this.ctx,b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return this._noise=b;
  },
  mk(name){const g=this.ctx.createGain();g.connect(this.bus);return{name,g,nodes:[],alive:true,iv:0}},
  osc(tr,type,f,vol,dest){
    const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;g.gain.value=vol;o.connect(g);g.connect(dest||tr.g);o.start();tr.nodes.push(o);return{o,g};
  },
  loopNoise(tr,freq,q,vol){
    const c=this.ctx,n=c.createBufferSource();n.buffer=this.noise();n.loop=true;const bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=freq;bp.Q.value=q;
    const g=c.createGain();g.gain.value=vol;n.connect(bp);bp.connect(g);g.connect(tr.g);n.start();tr.nodes.push(n);return{bp,g};
  },
  voice(tr,f,t0,vol,type,o={}){ // one enveloped note, optionally through lowpass, reverb and echo
    const c=this.ctx,g=c.createGain(),osc=c.createOscillator();osc.type=type;osc.frequency.value=f;if(o.det)osc.detune.value=o.det;
    const a=o.att??.01,r=o.rel??1;
    g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol,t0+a);g.gain.exponentialRampToValueAtTime(.0001,t0+a+r);
    osc.connect(g);let out=g;
    if(o.lp){const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=o.lp;g.connect(lp);out=lp}
    out.connect(tr.g);if(o.rev)out.connect(this.revIn);if(o.echo)out.connect(this.echoIn);
    osc.start(t0);osc.stop(t0+a+r+.1);
  },
  to(name,fade=1.8){
    if(!this.ready())return;const c=this.ctx;if(c.state==='suspended')c.resume();
    if(this.cur&&this.cur.name===name)return;
    if(this.cur)this.kill(this.cur,fade);
    const tr=this.mk(name);this.cur=tr;tr.g.gain.setValueAtTime(0,c.currentTime);tr.g.gain.linearRampToValueAtTime(1,c.currentTime+fade);
    this[name](tr);
  },
  start(name){this.to(name,2.5)},
  fade(sec=2){if(this.cur){this.kill(this.cur,sec);this.cur=null}},
  kill(tr,sec){
    tr.alive=false;clearInterval(tr.iv);const c=this.ctx,now=c.currentTime;
    tr.g.gain.cancelScheduledValues(now);tr.g.gain.setValueAtTime(tr.g.gain.value,now);tr.g.gain.linearRampToValueAtTime(0,now+sec);
    setTimeout(()=>{tr.nodes.forEach(n=>{try{n.stop()}catch(e){}});try{tr.g.disconnect()}catch(e){}},sec*1000+400);
  },

  /* ---- "Rain City" ---- */
  title(tr){
    const c=this.ctx;
    const d1=this.osc(tr,'sine',55,.09),d2=this.osc(tr,'triangle',110.4,.035);
    const lfo=c.createOscillator();lfo.frequency.value=.07;const lg=c.createGain();lg.gain.value=.035;lfo.connect(lg);lg.connect(d1.g.gain);lfo.start();tr.nodes.push(lfo);
    this.loopNoise(tr,2200,.6,.014);
    const CH=[[110,130.81,164.81,246.94],[87.31,110,130.81,164.81],[73.42,87.31,110,164.81],[82.41,103.83,146.83,174.61]]; // Am(add9) Fmaj7 Dm9 E7(b9)
    let next=c.currentTime+.2,chord=0,nextBell=c.currentTime+2.5,nextChime=c.currentTime+34,nextClick=c.currentTime;
    tr.chord=CH[0];
    const tick=()=>{
      if(!tr.alive)return;const now=c.currentTime;
      while(next<now+1){const ch=CH[chord%4];tr.chord=ch;
        ch.forEach((f,i)=>[-6,6].forEach(det=>this.voice(tr,f*(i===3?2:1),next+i*.15,.045,'sine',{det,att:3,rel:5.5,lp:900,rev:1})));
        chord++;next+=8}
      while(nextBell<now+1){const f=tr.chord[Math.floor(Math.random()*4)]*(Math.random()<.5?4:2),det=(Math.random()-.5)*24;
        this.voice(tr,f,nextBell,.05,'sine',{att:.01,rel:2.8,rev:1,echo:1,det});this.voice(tr,f*2.76,nextBell,.01,'sine',{att:.005,rel:1.1,rev:1,det});
        nextBell+=2.5+Math.random()*3.5}
      while(nextChime<now+1){[261.6,329.6,392,523.3].forEach((f,i)=>{this.voice(tr,f,nextChime+i*1.4,.05,'triangle',{att:.03,rel:3.6,rev:1,echo:1,det:-18});this.voice(tr,f,nextChime+i*1.4,.03,'sine',{att:.03,rel:3.6,rev:1,det:12})});
        nextChime+=38+Math.random()*10}
      while(nextClick<now+1){const b=c.createBufferSource();b.buffer=this.noise();const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=3200;const g=c.createGain();g.gain.value=.025;
        b.connect(hp);hp.connect(g);g.connect(tr.g);b.start(nextClick,Math.random()*1.5,.012);nextClick+=.12+Math.random()*.4}
    };
    tr.iv=setInterval(tick,250);tick();
  },

  /* ---- "Synthesis" ---- */
  loading(tr){
    const c=this.ctx;
    this.osc(tr,'sine',55,.1);this.osc(tr,'triangle',82.4,.03);
    tr.sweep=this.loopNoise(tr,200,5,.03);
    const period=60/56;let next=c.currentTime+.3;
    const thump=(t,vol)=>{const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.setValueAtTime(75,t);o.frequency.exponentialRampToValueAtTime(38,t+.14);
      g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.24);o.connect(g);g.connect(tr.g);o.start(t);o.stop(t+.3)};
    const tick=()=>{if(!tr.alive)return;const now=c.currentTime;while(next<now+1){thump(next,.55);thump(next+.26,.3);next+=period}};
    tr.iv=setInterval(tick,250);tick();
  },
  progress(p){
    const tr=this.cur;if(!tr||tr.name!=='loading'||!tr.sweep)return;const now=this.ctx.currentTime;
    tr.sweep.bp.frequency.setTargetAtTime(200+p*3800,now,.3);tr.sweep.g.gain.setTargetAtTime(.03+p*.09,now,.3);
  },
  region(i){ // one bell per brain region, climbing a minor scale
    const tr=this.cur;if(!tr||tr.name!=='loading')return;const t=this.ctx.currentTime,f=[220,261.63,293.66,329.63,392,440,523.25,659.25][i%8];
    this.voice(tr,f,t,.07,'triangle',{att:.01,rel:2.2,rev:1,echo:1});this.voice(tr,f*2,t,.025,'sine',{att:.01,rel:1.6,rev:1});
  },
  swell(){ // "SUBJECT LOADED": a warm chord with one slightly wrong note, then near-silence
    const tr=this.cur;if(!tr||tr.name!=='loading')return;const c=this.ctx,t=c.currentTime;
    [220,261.63,329.63,493.88,233.08].forEach((f,i)=>this.voice(tr,f,t+i*.05,i===4?.03:.05,'sine',{att:1.2,rel:3,rev:1,lp:1400}));
    tr.g.gain.cancelScheduledValues(t+2.6);tr.g.gain.setValueAtTime(1,t+2.6);tr.g.gain.linearRampToValueAtTime(.12,t+4.2);
  }
};
