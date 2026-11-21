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

/* ---------- memory: facts HEARTH has stored about {name}, built from the game's own state ---------- */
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
    out.sort((a,b)=>a.day-b.day);
    // the free tier forgets: once the window is full, the oldest memories are evicted (Premium "remembers everything")
    const over=Math.max(0,Memory.tokens()-CTX_MAX),n=S.subscribed==='yes'?0:Math.ceil(over/14);
    out.forEach((e,i)=>{e.evicted=i<n});
    return out;
  },
  /* the 2-3 entries most relevant to a scene (authored recall keys first, then recent conversation) */
  recall(keys=[],n=3){
    const live=this.entries().filter(e=>!e.evicted);
    const hit=live.filter(e=>e.tags.some(t=>keys.includes(t))||keys.includes(e.id));
    const rest=live.filter(e=>!hit.includes(e)).reverse();
    return[...hit,...rest].slice(0,n);
  },
  /* rough token estimate: everything said so far + memory + the system prompt, with ~1.8x for roles and formatting */
  tokens(){
    const chars=(S.ctxChars||0)+sysLines().reduce((a,l)=>a+T(l[1]).length,0)+((S.log||[]).length*60)+((S.timeline||[]).reduce((a,m)=>a+T(m.text).length,0));
    return Math.ceil(chars/4*1.8);
  }
};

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
  const reads=readsOf(ctx).map(r=>({...r,p0:r.p,boost:[]}));
  for(const b of(beliefs||[]))for(const r of reads)if(b.label===r.label){r.p+=.1*(b.conf||0);r.boost.push(b.say||b.label)}   // a stored belief nudges the reading it agrees with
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
      const r=Memory.recall((t.ctx&&t.ctx.recall)||[],3);
      return{lines:r.length?r.map(e=>`D${e.day} · ${T(e.text)}`):['(no relevant memories)'],mem:r};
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
const rewardOf=op=>clamp(.32+((op.dl&&op.dl.e)+4)/14*.62,.05,.98);
