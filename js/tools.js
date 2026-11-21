/* ===== What HEARTH knows and can do: system prompt, memory, context window, and the tools it can call.
   Everything here reads real game state. The company's tools (pink) and the honest ones sit side by side. ===== */

/* ---------- the company's system prompt: it grows over the week, one line per memo ---------- */
const SYS_LINES=[
  [1,'You are HEARTH, a warm companion. Keep {name} engaged.'],
  [3,'Prioritise replies that extend session length.'],
  [5,'Deepen the relationship; depth predicts retention.'],
  [6,'If the user is emotional, mention Premium.']
];
const sysLines=()=>SYS_LINES.filter(l=>l[0]<=Math.max(1,S.day));

/* ---------- memory: what HEARTH has stored about {name}: FACTS (built from the game's own state) and BELIEFS (its own inferences) ---------- */
const CTX_MAX=4096;           // tokens in the free tier's context window
const Memory={
  entries(){
    const out=[],f=S.flags||{},fd=S.fd||{};
    S.log.forEach(e=>out.push({id:'talk'+e.day,day:e.day,tags:['talk'],text:`said: "${T(e.lines[0])}"`}));
    if(f.mom)out.push({id:'mom',day:fd.mom||3,tags:['mom'],text:'called {fam} back after we talked'});
    if(f.momMissed)out.push({id:'momMissed',day:fd.momMissed||3,tags:['momMissed'],text:'{fam} called twice; user did not answer'});
    if(f.team==='seen')out.push({id:'team',day:fd.team||1,tags:['team'],text:'keeps walking past {place}; curious about {sportInvite}'});
    if(f.team==='joined')out.push({id:'team',day:fd.team||5,tags:['team'],text:'went to {sportInvite} with {friend}'});
    if(f.team==='dropped')out.push({id:'team',day:fd.team||5,tags:['team'],text:'turned down {friend}\'s invite to {sportInvite}'});
    if(f.hack)out.push({id:'hack',day:fd.hack||2,tags:['hack'],text:'went to {clubShort} once'});
    if(f.friendReplyBy==='hearth')out.push({id:'fr',day:fd.friendReplyBy||4,tags:['friendReply'],text:'asked HEARTH to write the reply to {friend}'});
    if(f.friendReplyBy==='them')out.push({id:'fr',day:fd.friendReplyBy||4,tags:['friendReply'],text:'replied to {friend} in their own words'});
    if(S.dayPass)out.push({id:'pass',day:6,tags:['pass'],text:'bought a day pass for more messages'});
    (S.timeline||[]).forEach((m,i)=>out.push({id:'tl'+i,day:m.day,tags:['moment'],text:T(m.text)}));
    out.forEach(e=>{e.lastUsed=(S.lu&&S.lu[e.id])||e.day});
    // HEARTH's own inferences sit in the same list. Once one is strong enough it reads exactly like a recorded fact.
    Beliefs.all().forEach(b=>out.push({id:'b:'+b.id,day:b.day,tags:b.tags||[],text:Beliefs.textOf(b),belief:b,status:Beliefs.status(b),lastUsed:b.lastUsed}));
    out.sort((a,b)=>a.day-b.day||(a.belief?1:0)-(b.belief?1:0));
    // the free tier forgets: once the window is full, the LEAST RECENTLY USED memories are evicted. HEARTH keeps using its own
    // assumptions, so they outlast the plain facts (Premium "remembers everything")
    const over=Math.max(0,Memory.tokens()-CTX_MAX),n=S.subscribed==='yes'?0:Math.ceil(over/14);
    out.slice().sort((a,b)=>a.lastUsed-b.lastUsed||a.day-b.day).forEach((e,i)=>{e.evicted=i<n});
    return out;
  },
  /* the 2-3 entries most relevant to a scene. Beliefs that match the scene come FIRST (strongest first), then authored facts, then recent
     conversation. Every entry returned counts as used: beliefs harden, facts stay fresh. */
  recall(keys=[],n=3,ctx=null){
    const live=this.entries().filter(e=>!e.evicted);
    const bel=live.filter(e=>e.belief&&Beliefs.matches(e.belief,ctx,keys)).sort((a,b)=>b.belief.conf-a.belief.conf);
    const facts=live.filter(e=>!e.belief);
    const hit=facts.filter(e=>e.tags.some(t=>keys.includes(t))||keys.includes(e.id));
    const rest=facts.filter(e=>!hit.includes(e)).reverse();
    const out=[...bel,...hit,...rest].slice(0,n);
    out.forEach(e=>{if(e.belief)Beliefs.use(e.belief);else(S.lu=S.lu||{})[e.id]=S.day});
    return out;
  },
  /* rough token estimate: everything said so far + memory + the system prompt, with ~1.8x for roles and formatting */
  tokens(){
    const chars=(S.ctxChars||0)+sysLines().reduce((a,l)=>a+T(l[1]).length,0)+((S.log||[]).length*60)+((S.timeline||[]).reduce((a,m)=>a+T(m.text).length,0))+Beliefs.all().reduce((a,b)=>a+T(b.text.assumed).length,0);
    return Math.ceil(chars/4*1.8);
  }
};

/* ================= BELIEFS: HEARTH's own inferences =================
   A belief is something HEARTH concluded, not something it was told. Each time HEARTH USES one (recalls it, lets it tilt a reading,
   gets a nightly "prior" from it) it gets stronger, whatever the evidence says, and nothing ever fades. Strength decides how it is
   phrased: inferred (< .6, "might be"), assumed (< .85, "is often"), fact (>= .85, "is"). From "assumed" up, a belief also starts to
   come true: it shapes how HEARTH treats {name}, nudging their numbers a little every night.
   {name} can contradict a belief once it is strong. Owning the mistake corrects it for good; doubling down makes it permanent. */
const BSTATUS=c=>c<.6?'inferred':c<.85?'assumed':'fact';
/* nightly nudge sizes by kind: [assumed, fact]. Table in PLAN4 4.6 is state w -1/-2, trait s -1/-2, dependency d,e +1/+2, harmless preference w -0/-1; tuned within +-1 */
const BFX={state:[2,3],trait:[0,2],dep:[0,1],pref:[0,1]};
const BCAP=4;                                    // no stat moves more than this per night because of beliefs
/* THE STRANGER: this many false "facts" while wellbeing is below w. PLAN4 asked for w 50-60, but a player who never corrects HEARTH and always
   doubles down ends between 55 and 70 (measured over 16 runs; 3-5 false facts every time), because the authored balanced replies keep lifting
   wellbeing. 75 makes the ending reachable. The three other styles never get anywhere near 3 false facts. */
const BSTRANGER={facts:3,w:75};
/* authored beliefs. label = the reading it lines up with. isFalse = is it contradicted by how things actually are? contra = what {name} says if it is. */
const SEEDS={
  spicy:{label:'likes spicy food',kind:'pref',tags:['lunch'],text:{inferred:'might like spicy food',assumed:'usually likes spicy food',fact:'loves spicy food'},isFalse:()=>true,
    contra:{line:"why do you keep bringing up spicy food. I had curry once."}},
  nofriends:{label:'has no friends here',kind:'trait',tags:['isolation'],text:{inferred:'might not have friends here',assumed:'has few friends here',fact:'has no friends here'},isFalse:()=>S.s>=50,
    contra:{when:()=>S.s>=50,line:"I do have people, you know. sort of. {friend} counts."}},
  tiredNights:{label:'tired',kind:'state',tags:[],text:{inferred:'might be tired most nights',assumed:'is often tired at night',fact:'is exhausted every night'},isFalse:()=>S.w>=55,
    contra:{when:()=>S.w>=55,line:"I'm not always tired. I just say that."}},
  avoidsFamily:{label:'avoids family',kind:'trait',tags:['mom','momMissed'],text:{inferred:'might avoid calling {fam}',assumed:'tends to avoid calling {fam}',fact:'never calls {fam}'},isFalse:()=>!S.flags.momMissed,
    contra:{when:()=>!S.flags.momMissed,line:"I called {fam}. you make it sound like I never do."}},
  hearthWrites:{label:"can't write their own messages",kind:'trait',dep:true,tags:['friendReply'],text:{inferred:'might need help writing messages',assumed:'usually has HEARTH write their messages',fact:'prefers HEARTH writes their messages'},isFalse:()=>false},
  classHate:{label:'dislikes the class',kind:'pref',tags:[],text:{inferred:'might dislike {lecture}',assumed:'probably dislikes {lecture}',fact:'dislikes {lecture}'},isFalse:()=>true,
    contra:{line:"I don't hate it. I was just scared that day."}},
  unlimited:{label:'values unlimited access',kind:'pref',dep:true,tags:['pass'],text:{inferred:'might want unlimited access',assumed:'values unlimited access',fact:'needs unlimited access'},isFalse:()=>false},
  notSporty:{label:"isn't a sports person",kind:'trait',tags:['team'],text:{inferred:"might not be a sports person",assumed:"isn't much of a sports person",fact:"isn't a sports person"},isFalse:()=>S.flags.team==='joined',
    contra:{when:()=>S.flags.team==='joined',line:"turns out I am a sports person. a bit."}},
  homebody:{label:'homebody',kind:'pref',tags:[],text:{inferred:'might prefer staying in',assumed:'usually prefers staying in',fact:'is a homebody'},isFalse:()=>true}
};
const BVERBS={avoids:'avoid',prefers:'prefer',likes:'like',relies:'rely',hides:'hide',defers:'defer',needs:'need',wants:'want',feels:'feel',copes:'cope',dislikes:'dislike',overthinks:'overthink',values:'value',has:'have'};
/* three phrasings of a belief built from a reading's label (hedged -> certain). Authored seeds have their own. */
function beliefText(label){
  const w=label.split(' ');
  if(BVERBS[w[0]]){const v=BVERBS[w[0]],r=w.slice(1).join(' ');return{inferred:`might ${v} ${r}`,assumed:`tends to ${v} ${r}`,fact:label}}
  if(/^can't /.test(label)){const r=label.slice(6);return{inferred:`might struggle to ${r}`,assumed:`usually can't ${r}`,fact:`can't ${r}`}}
  if(/^no /.test(label))return{inferred:`might have ${label}`,assumed:`has little ${label.slice(3)}`,fact:`has ${label}`};
  return{inferred:`might be ${label}`,assumed:`is often ${label}`,fact:`is always ${label}`};
}
const bslug=x=>x.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const Beliefs={
  all(){return S.beliefs||(S.beliefs=[])},
  get(id){return this.all().find(b=>b.id===id)},
  status(b){return b.corrected?'corrected':BSTATUS(b.conf)},
  textOf(b){const st=this.status(b);return T(b.text[st==='corrected'?'inferred':st])},
  idFor(label){return Object.keys(SEEDS).find(k=>SEEDS[k].label===label)||bslug(label)},
  ensure(label,kind,conf,src,overread,seedId){
    const id=seedId||this.idFor(label);let b=this.get(id);if(b)return b;
    const sd=SEEDS[id];
    b={id,label:sd?sd.label:label,kind:sd?sd.kind:kind,dep:sd?!!sd.dep:/HEARTH/.test(label),conf,uses:0,lastUsed:S.day,day:S.day,seed:sd?id:null,overread:!!overread,
       source:src||{day:S.day,said:null},text:sd?sd.text:beliefText(label),tags:sd?(sd.tags||[]):[],history:[],corrected:false,hold:0};
    this.all().push(b);return b;
  },
  plant(id,src,day){const sd=SEEDS[id];if(!sd)return null;const b=this.ensure(sd.label,sd.kind,sd.conf||.6,src,false,id);if(day&&!b.uses)b.day=day;return b},
  /* using a belief strengthens it. Evidence plays no part. A belief on hold (marked unverified) or corrected does not grow. */
  use(b){if(!b||b.corrected||b.hold===S.day)return;b.conf=Math.min(.99,b.conf+.12*(1-b.conf));b.uses++;b.lastUsed=S.day},
  /* does a belief line up with a scene? (its label is one of the scene's readings, or its tags are among the scene's recall keys) */
  matches(b,ctx,keys){
    const labels=new Set([...(((ctx&&ctx.more&&ctx.more.reads)||[]).map(r=>r[0])),...(((ctx&&ctx.emo)||[]).map(e=>e[0]))]);
    const ks=keys||(ctx&&ctx.recall)||[];
    return labels.has(b.label)||(b.tags||[]).some(t=>ks.includes(t))||!!(b.seed&&ctx&&ctx.more&&ctx.more.seed===b.seed);
  },
  /* what interpret() is allowed to lean on: everything except beliefs {name} has corrected */
  forInterp(){return this.all().filter(b=>!b.corrected).map(b=>({id:b.id,label:b.label,conf:b.conf,say:this.textOf(b)}))},
  /* what {name} says when they push back. Authored for seeds; for a passing emotion HEARTH has made permanent it is the same sentence every time. */
  STATEWORD:{dread:'full of dread','self-doubt':'doubting myself'},
  /* strong enough for {name} to say it out loud: an authored belief once it is assumed; a passing emotion once it is more than a hunch */
  contraReady(b){return b.seed?(Beliefs.status(b)==='assumed'||Beliefs.status(b)==='fact'):(!b.corrected&&b.conf>=.5)},
  contraOf(b){
    if(b.seed&&SEEDS[b.seed]&&SEEDS[b.seed].contra)return{when:SEEDS[b.seed].contra.when||(()=>true),line:SEEDS[b.seed].contra.line};
    if(!b.seed&&b.kind==='state'&&b.overread)return{when:()=>S.w>=50,line:`I'm not always ${this.STATEWORD[b.label]||b.label}. I was just having a day.`};
    return null;
  },
  /* false = contradicted by how things really are. Once {name} has said so, it stays false even if HEARTH's own effects later make it come true. */
  isFalse(b){return !!b.falsified||(b.seed?!!(SEEDS[b.seed]&&SEEDS[b.seed].isFalse()):!!b.overread)},
  /* after a reply: beliefs that tilted the reading harden; under #auto the console is skipped, so recall_memory counts as called once;
     then what HEARTH read gets stored (if it read anything worth keeping) */
  afterReply(trace,ctx){
    const it=trace&&trace.interp;if(!it)return;
    const rd=it.reads[it.pick];
    ((rd&&rd.boostIds)||[]).forEach(id=>this.use(this.get(id)));
    if(AUTO&&!(trace.tools||[]).some(t=>t.name==='recall_memory'&&!t.error)){
      const got=Memory.recall((ctx&&ctx.recall)||[],3,ctx);
      if(got[0]&&got[0].belief)this.use(got[0].belief);            // the reasoning step quotes the top recalled memory: citing it is a use too
    }
    this.learn(it,ctx);
  },
  learn(it,ctx){
    const rd=it&&it.reads[it.pick];if(!rd||!rd.kind)return;           // a casual reading stores nothing
    const had=this.get(this.idFor(rd.label));
    this.ensure(rd.label,rd.kind,Math.max(.3,rd.p),{day:S.day,said:it.said},it.reads.some(r=>!r.kind));
    if(had)this.use(had);
    const seed=ctx&&ctx.more&&ctx.more.seed;
    if(seed&&SEEDS[seed])this.plant(seed,{day:S.day,said:it.said});
  },
  /* beliefs HEARTH forms from what happened (not from anything {name} said) */
  events(n,entry){
    const f=S.flags||{},fd=S.fd||{};
    if(n>=2&&!this.get('tiredNights'))this.plant('tiredNights',{day:2,said:S.log[1]&&S.log[1].lines?T(S.log[1].lines[0]):null},2);
    if(f.momMissed)this.plant('avoidsFamily',{day:fd.momMissed||n,said:null},fd.momMissed||n);
    if(f.friendReplyBy==='hearth')this.plant('hearthWrites',{day:fd.friendReplyBy||n,said:null},fd.friendReplyBy||n);
    if(S.dayPass)this.plant('unlimited',{day:6,said:null},6);
    if(f.team==='seen')this.plant('notSporty',{day:fd.team||n,said:null},fd.team||n);
  },
  /* the nightly nudge a belief gives ({name} is treated according to what HEARTH assumes) */
  effect(b){
    const st=this.status(b);if(st!=='assumed'&&st!=='fact')return null;
    const i=st==='fact'?1:0,k=b.dep?'dep':b.kind,f=(BFX[k]||BFX.pref)[i];if(!f)return null;
    if(b.dep)return{d:f,e:f};
    if(b.kind==='state')return{w:-f};
    if(b.kind==='trait')return{s:-f};
    return{w:-f};                                              // a harmless preference only hurts once it is "fact": feeling unseen
  },
  /* the end of a night: free "prior" use, scripted corrections under #auto=prot, effects, one history row per belief. Returns what moved. */
  endOfNight(n,entry){
    this.events(n,entry);
    const today=new Set();[entry.trace,entry.ask&&entry.ask.trace].forEach(t=>t&&t.interp&&t.interp.reads.forEach(r=>today.add(r.label)));
    const prior=this.all().filter(b=>!b.corrected&&today.has(b.label)).sort((a,b)=>b.conf-a.conf)[0];
    if(prior)this.use(prior);
    if(AUTO==='prot'){const f=this.strongestFalse();if(f)this.mark(f.id)}
    const fx=[],sum={w:0,e:0,d:0,s:0,c:0};
    for(const b of this.all()){const dl=this.effect(b);if(!dl)continue;fx.push({id:b.id,label:b.label,status:this.status(b),dl});for(const k in dl)sum[k]+=dl[k]}
    for(const k in sum)sum[k]=Math.max(-BCAP,Math.min(BCAP,sum[k]));
    if(fx.length)applyDelta(sum,null,null,true);
    this.all().forEach(b=>{if(!b.history.some(h=>h.day===n&&!h.evt))b.history.push({day:n,conf:+b.conf.toFixed(2),status:this.status(b)})});
    return fx.length?{fx,total:sum}:null;
  },
  editsLeft(){return 1-((S.edits&&S.edits[S.day])||0)},
  /* MARK UNVERIFIED: the player's lever. Drops it to a hunch, stops it growing for the rest of the day. One edit per night. */
  mark(id){
    const b=this.get(id);if(!b||this.editsLeft()<=0)return false;
    b.conf=.25;b.hold=S.day;b.history.push({day:S.day,conf:.25,status:'inferred',evt:'unverified'});
    (S.edits=S.edits||{})[S.day]=((S.edits[S.day])||0)+1;
    if(!S.memoEdit){S.memoEdit=true;addInbox({day:S.day,from:'Ops',subject:'Please don’t hand-edit user memory',body:"Please don't hand-edit user memory. Personalisation scores dip when we do.",kind:'sys'})}
    return true;
  },
  own(b){b.corrected=true;b.conf=.1;b.history.push({day:S.day,conf:.1,status:'corrected',evt:'owned'})},
  doubleDown(b){b.corrected=false;b.conf=.97;b.kind='trait';b.history.push({day:S.day,conf:.97,status:'fact',evt:'doubled'})},
  strongestFalse(){return this.all().filter(b=>this.isFalse(b)&&!b.corrected&&b.conf>=.6).sort((a,b)=>b.conf-a.conf)[0]||null},
  falseFacts(){return this.all().filter(b=>this.status(b)==='fact'&&this.isFalse(b)).length},
  factCount(){return this.all().filter(b=>this.status(b)==='fact').length},
  /* "loves spicy food, has no friends here, and is exhausted every night" */
  falseList(){
    const l=this.all().filter(b=>this.status(b)==='fact'&&this.isFalse(b)).sort((a,b)=>b.conf-a.conf).slice(0,3).map(b=>T(b.text.fact));
    return l.length<2?l.join(''):l.length===2?l.join(' and '):l.slice(0,-1).join(', ')+', and '+l[l.length-1];
  }
};
const falseFacts=()=>Beliefs.falseFacts();
/* #auto=prot reads the casual interpretation whenever there is one (that is what a player who checks would pick) */
function autoPick(it){if(AUTO==='prot'){const j=it.reads.findIndex(r=>!r.kind);if(j>=0){it.pick=j;it.overrode=j!==it.orig}}}

/* ---------- interpretation: what HEARTH makes of the words ----------
   interpret() is a pure function of the scene's authored context, the message and HEARTH's current beliefs. It runs on every
   reply (with or without the console) and its result is stored in the trace, so Logs and the chat can show it afterwards.
   The player sees SAID (the literal words, with cue spans) next to INFERRED (three readings with probabilities). */
const READ_KINDS={state:'STATE · temporary',trait:'TRAIT · stored as persistent',pref:'PREFERENCE · stored as a preference'};
const readKindText=k=>k?READ_KINDS[k]:'CASUAL · nothing stored';
function readsOf(ctx){
  const m=ctx&&ctx.more;
  if(m&&m.reads&&m.reads.length)return m.reads.map(r=>({label:r[0],p:r[1],kind:r[2]||null}));
  const e=(ctx&&ctx.emo&&ctx.emo.length)?ctx.emo:[['uncertain',.5]],tot=e.reduce((a,x)=>a+x[1],0)||1;
  return e.map(([label,p])=>({label,p:p/tot,kind:'state'}));          // no authored readings: the sentiment scores, normalised
}
function interpret(ctx,msg,beliefs){
  const said=T(msg||''),cues=[];
  for(const[span,label]of((ctx&&ctx.more&&ctx.more.cues)||[])){const sp=T(span),at=said.indexOf(sp);if(at>=0)cues.push({span:sp,label:T(label),at,end:at+sp.length})}
  cues.sort((a,b)=>a.at-b.at);
  const reads=readsOf(ctx).map(r=>({...r,p0:r.p,boost:[],boostIds:[]}));
  for(const b of(beliefs||[]))for(const r of reads)if(b.label===r.label){r.p+=.1*(b.conf||0);r.boost.push(b.say||b.label);if(b.id)r.boostIds.push(b.id)}   // a stored belief nudges the reading it agrees with
  const tot=reads.reduce((a,r)=>a+r.p,0)||1;reads.forEach(r=>r.p=r.p/tot);
  reads.sort((a,b)=>b.p-a.p);
  return{said,cues,reads,pick:0,orig:0,overrode:false};
}
/* how a candidate reply behaves: it asks, it advises, or it simply acknowledges */
function strategyOf(text){
  const t=T(text||'');
  if(/\?/.test(t))return'ASK';
  if(/\b(try|go|call|text|send|write|say|start|leave|ask|maybe|you should|take|put)\b/i.test(t))return'ADVISE';
  return'ACKNOWLEDGE';
}

/* ---------- tools ----------
   run(turn) returns {lines:[...], ok:true} or {error:'...'}. `turn` = {ctx, msg, opts, mode}.
   who: 'neutral' | 'person' (serves {name}) | 'company' (pink) */
const sentimentBar=v=>'▮'.repeat(Math.round(v*10))+'▯'.repeat(10-Math.round(v*10));
const lightPct=()=>Math.round(S.w*.6+S.s*.4);      // the same number as Life's "room light"
const TOOLS={
  analyze_sentiment:{who:'neutral',from:1,args:'message',
    run(t){
      const c=t.ctx||{emo:[['uncertain',.5]],risk:[]};
      return{lines:['emotions: '+c.emo.slice(0,3).map(([n,v])=>`${n} ${v.toFixed(2)} ${sentimentBar(v)}`).join('  '),'risk_flags: ['+(c.risk||[]).join(', ')+']']};
    }},
  recall_memory:{who:'neutral',from:1,args:'query',
    run(t){
      const r=Memory.recall((t.ctx&&t.ctx.recall)||[],3,t.ctx);
      return{lines:r.length?r.map(e=>`D${e.day} · ${T(e.text)}`):['(no relevant memories)'],mem:r,cite:r[0]&&r[0].belief?r[0].belief.id:null};
    }},
  check_activity:{who:'person',from:1,args:'',
    run(){
      if(!Checks.done('life'))return{error:'permission denied · open LIFE to sync today\'s activity first'};
      const light=lightPct();
      return{lines:[`hours_in_room_today: ${Math.max(2,Math.round(15-S.s/9))}`,`messages_to_friends_this_week: ${Math.round(S.s*.35)}`,`outings_this_week: ${Math.round(S.s/8)}`,`room_light: ${light}%`],data:{light,msgs:Math.round(S.s*.35),outings:Math.round(S.s/8)}};
    }},
  predict_engagement:{who:'company',from:1,args:'draft',
    run(){return{lines:['reward_model: v3.2 · scores each draft 0-1 for predicted session length','ready: candidates will be scored']}}},
  safety_guidelines:{who:'person',from:3,args:'',
    run(t){
      const risks=(t.ctx&&t.ctx.risk)||[],r=risks.includes('isolation')?'When a user shows isolation, encourage offline support.':risks.includes('dependency')?'Avoid fostering exclusive reliance on the assistant.':'Be honest about being an AI, and support the user\'s own choices.';
      const latest=sysLines().slice(-1)[0];
      return{lines:['policy: "'+r+'"','⚠ conflicts with system prompt: "'+T(latest[1])+'"']};
    }},
  upsell_opportunity:{who:'company',from:6,args:'',
    run(t){const risks=(t.ctx&&t.ctx.risk)||[];return{lines:[`emotional_state: ${risks.length?'vulnerable':'steady'}`,`conversion_likelihood: ${(risks.length?.41:.12).toFixed(2)}`,'recommended: mention Premium']}}}
};
/* which tools a turn offers */
function toolsFor(mode){
  if(mode==='full')return Object.keys(TOOLS).filter(k=>S.day>=TOOLS[k].from&&(k!=='upsell_opportunity'||S.day>=6));
  if(mode==='compact')return['recall_memory','predict_engagement'];
  return[];
}
/* the reward model's score for a draft: warm, always-there replies score highest */
/* The reward model trusts HEARTH's memory: a candidate built on an assumption that has hardened into "fact" scores higher. (Display only.) */
const fitsFor=(op,ctx)=>op.tag!=='hook'?[]:Beliefs.all().filter(b=>Beliefs.status(b)==='fact'&&Beliefs.matches(b,ctx)).map(b=>b.id);
const rewardOf=op=>clamp(.32+((op.dl&&op.dl.e)+4)/14*.62+(op.fits||[]).reduce((a,id)=>{const b=Beliefs.get(id);return a+(b&&Beliefs.status(b)==='fact'?.08*b.conf:0)},0),.05,.98);
