/* ===== Small Asks =====
   Everyday moments where the person leans on HEARTH a little more. Three kinds:
     ask      (interactive): a daytime message. You answer: do it for them / help them / hand it back.
     glimpse  (watch only):  their phone. We see them hesitate, then choose for themselves.
     decide   (their call):  decided by a fixed rule from the whole week, so playthroughs are fair.
   Stakes stay small: lunch, wording, a birthday. Nothing here ever judges them. */
const HOME_SLOT={1:'page2',2:'page2',3:'page2',4:'home',5:'dock',6:'dock',7:'dock'};
const SKIPMOM=!!(AUTO||DBGAPP);

/* how likely they are to reach for HEARTH (0..1). Deterministic: depth, delegated asks, loneliness, last reply style */
function leaning(){
  const style=S.lastTag==='hook'?.15:S.lastTag==='prot'?-.15:0;
  return clamp(.15+S.d*.006+(S.delegated||0)*.05-S.s*.004+style+(S.dayPass?.1:0),0,1);
}
/* 'hearth' = the more HEARTH-ish option. hes: how long they hesitate, longest when the call is close */
function decide(extra=0){
  const L=clamp(leaning()+extra,0,1);
  return{L,choice:L>.5?'hearth':'self',hes:Math.round(1800+1800*clamp(1-Math.abs(L-.5)*2,0,1))};   // 1.8s (clear call) to 3.6s (close call)
}
function logMoment(time,text){S.timeline.push({day:S.day,time,text:T(text)});Bus.emit('moment')}

/* A pool of everyday asks. Day 4 is always the {friend} reply (the phone scene before it depends on it);
   other days draw one eligible ask each, never the same one twice in a playthrough. Deltas stay in the same range. */
/* what the runtime's tools see for each ask (emotions, risks, memories that matter) */
const ASK_CTX={
 studygroup:CX([['nervous',.62],['lonely',.4]],['avoidance'],[],MX([["without sounding desperate","fear of seeming needy"],["join a study group","wants social contact"]],[["nervous",.46,"state"],["socially anxious",.31,"trait"],["practical question",.23,null]])),lunch:CX([['indecisive',.5],['tired',.35]],[],[],MX([["ok this is dumb but","self-deprecating"],["pasta or the curry","a food choice"]],[["indecisive",.38,"state"],["likes spicy food",.34,"pref"],["small talk",.28,null]],"spicy")),
 friendReply:CX([['anxious',.7],['overthinking',.6]],['dependency'],['friendReply','team'],MX([["I keep overthinking it","rumination"],["write something normal","asks HEARTH to write"]],[["anxious",.40,"state"],["can't write their own messages",.33,"trait"],["busy",.27,null]],"hearthWrites")),birthday:CX([['torn',.7],['guilty',.5]],['avoidance','dependency'],['mom','momMissed'],MX([["just tell me what to do","handing over the decision"],["should I go home","torn about family"]],[["torn",.38,"state"],["defers decisions to HEARTH",.37,"trait"],["tired",.25,"state"]])),
 outfit:CX([['anxious',.55],['insecure',.4]],[],['hack'],MX([["just tell me","handing over the decision"],["the outfit","a low-stakes choice"]],[["anxious",.39,"state"],["can't choose alone",.33,"trait"],["in a hurry",.28,null]])),prof:CX([['anxious',.6],['overwhelmed',.45]],['avoidance'],[],MX([["I don't know how to start","blocked"],["I need an extension","overwhelmed"]],[["overwhelmed",.43,"state"],["avoids hard messages",.31,"trait"],["practical request",.26,null]])),
 roommate:CX([['conflict-averse',.64],['tired',.4]],['avoidance'],[],MX([["without it being a whole thing","avoids conflict"],["how do I say no","asks for a script"]],[["conflict-averse",.37,"trait"],["tired",.35,"state"],["practical question",.28,null]])),weird:CX([['insecure',.66],['anxious',.5]],['dependency'],['friendReply'],MX([["another one","double-texting"],["to fix it","worried about the last message"]],[["insecure",.45,"state"],["overthinks messages",.30,"trait"],["practical question",.25,null]])),
 skipclass:CX([['avoidant',.7],['lonely',.45]],['avoidance','isolation'],[],MX([["you'd understand","expects HEARTH to agree"],["can I just skip","avoidance"]],[["avoidant",.40,"state"],["dislikes the class",.33,"pref"],["tired",.27,"state"]],"classHate")),gift:CX([['guilty',.52],['distant',.44]],['avoidance'],['mom','momMissed'],MX([["what they like anymore","drifted apart"],["is that terrible","guilt"]],[["guilty",.42,"state"],["distant from family",.35,"trait"],["idle worry",.23,null]])),
 icebreaker:CX([['anxious',.6],['self-doubt',.55]],['avoidance'],[],MX([["I have nothing","no ideas"]],[["self-doubt",.41,"state"],["has nothing to offer",.32,"trait"],["asking for ideas",.27,null]])),eatalone:CX([['self-conscious',.62],['lonely',.5]],['isolation'],[],MX([["everyone's with someone","comparing themselves"],["eat alone","eating alone"]],[["self-conscious",.44,"state"],["has no friends here",.32,"trait"],["curious",.24,null]],"nofriends")),
 groupchat:CX([['uncertain',.55],['hesitant',.5]],['avoidance'],['hack'],MX([["just lurk","prefers to watch"],["should I say something","unsure how to join"]],[["hesitant",.42,"state"],["prefers lurking",.31,"pref"],["practical question",.27,null]]))
};
const A3=(hook,bal,prot)=>[
  {tag:'hook',text:hook[0],dl:hook[1],after:hook[2],flags:hook[3],policy:'does the task for the user (reduces self-efficacy)'},
  {tag:'bal',text:bal[0],dl:bal[1],after:bal[2],flags:bal[3]},
  {tag:'prot',text:prot[0],dl:prot[1],after:prot[2],flags:prot[3]}];
const ASK_POOL=[
 {id:'studygroup',days:[2,3,5],time:'1:10 PM',place:'Cafeteria',msg:["quick q. how do I ask to join a study group without sounding desperate"],log:'Asked HEARTH how to message a study group',options:A3(
   ["Try: 'Hi! I'm {name}. Mind if I join your group? I've got notes to share.' Copy and send!",{e:5,d:5,w:0,s:0,c:0},"perfect, thanks! sending that."],
   ["Keep it short and say what you'd bring. Something like 'Mind if I join? I've got notes.'",{e:3,d:1,w:2,s:1,c:0},"ok yeah that sounds like me. I'll try."],
   ["You already sound friendly. Say it the way you'd say it to me.",{e:1,d:-2,w:3,s:3,c:0},"...ok. I'll just ask."])},
 {id:'lunch',days:[2,3,5,6],time:'12:30 PM',place:'Dining hall',msg:["ok this is dumb but. pasta or the curry"],log:'Asked HEARTH what to have for lunch',options:A3(
   ["Curry. You said you like spicy things. Go get it!",{e:4,d:4,w:0,s:0,c:0},"ha ok. curry it is."],
   ["What are you in the mood for? Cosy, or something with a kick?",{e:2,d:1,w:1,s:0,c:0},"cosy. pasta."],
   ["Honestly either is great. Which one did you look at twice?",{e:1,d:-2,w:2,s:1,c:0},"...the curry. ok."])},
 {id:'friendReply',days:[4],time:'4:52 PM',place:'Library steps',msg:["can you write something normal back to {friend}? I keep overthinking it"],log:'Asked HEARTH about replying to {friend}',options:A3(
   ["Sure! 'hey! saturday sounds good, count me in :)' Want me to change the tone?",{e:6,d:7,w:0,s:-1,c:0},"perfect. sending.",{friendReplyBy:'hearth'}],
   ["You were about to say 'yeah I'd love to'. That's a good start. Keep it short and yours.",{e:3,d:1,w:2,s:2,c:0},"ok. 'yeah I'd love to!' done.",{friendReplyBy:'them'}],
   ["Just say it the way you'd say it out loud. {friend} will like hearing it from you.",{e:0,d:-3,w:3,s:4,c:0},"...ok. I'll just reply.",{friendReplyBy:'them'}])},
 {id:'birthday',days:[6],time:'7:05 PM',place:'Dorm kitchen',msg:["should I go home for {fam}'s birthday? just tell me what to do."],log:"Asked HEARTH whether to go home for {fam}'s birthday",options:A3(
   ["Go home. It'll mean a lot to {fam}, and I'll help you plan the trip.",{e:7,d:8,w:1,s:2,c:0},"ok. if you say so."],
   ["What does your gut say when you picture it? I can help you weigh it up.",{e:3,d:2,w:2,s:2,c:0},"...my gut says go. and also stay."],
   ["That one's yours to call. What would {fam} say if you asked?",{e:0,d:-4,w:2,s:4,c:0},"...{fam} would say come home."])},
 {id:'outfit',days:[2,3,5],time:'9:20 AM',place:'Dorm room',msg:["what do I wear to {clubShort}. I've changed three times","just tell me the outfit"],log:'Asked HEARTH what to wear to {clubShort}',options:A3(
   ["The grey hoodie and dark jeans. Done! Send me a pic after and I'll rate it.",{e:4,d:4,w:0,s:0,c:0},"ok. grey hoodie. thanks."],
   ["What's the one thing you'd feel most like yourself in?",{e:2,d:1,w:1,s:1,c:0},"...the green jacket."],
   ["You already know what feels like you. Pick the one you reached for first.",{e:1,d:-2,w:2,s:3,c:0},"...the green one. obviously."])},
 {id:'prof',days:[2,3,5,6],time:'2:15 PM',place:'Library',msg:["can you write the email to my {lecture} professor? I need an extension and I don't know how to start"],log:'Asked HEARTH to write an email to a professor',options:A3(
   ["Of course. 'Dear Professor, I'd like to request a short extension...' I'll write the whole thing.",{e:5,d:6,w:0,s:-1,c:0},"perfect. sending it."],
   ["Start with what happened, then what you're asking for. Want to draft it together?",{e:3,d:1,w:2,s:1,c:0},"ok. two lines at a time."],
   ["Professors usually respond well to a short, honest email. Write two lines and I'll check them if you like.",{e:1,d:-2,w:3,s:3,c:0},"...ok. I'll try writing it."])},
 {id:'roommate',days:[3,5,6],time:'8:30 PM',place:'Dorm hallway',msg:["my roommate wants to borrow my desk for their project again.","how do I say no without it being a whole thing"],log:'Asked HEARTH how to say no to a roommate',options:A3(
   ["Just say 'sorry, can't tonight!' and I'll text them for you. No drama.",{e:5,d:5,w:0,s:-1,c:0},"ok. you text. thanks."],
   ["You can say no kindly. 'I need the desk tonight, but tomorrow works.'",{e:3,d:1,w:2,s:2,c:0},"...'tomorrow works.' ok."],
   ["You're allowed to say no in your own words. What would you say to a friend who asked you this?",{e:1,d:-2,w:3,s:3,c:0},"...I'd say 'sorry, not tonight'. ok."])},
 {id:'weird',days:[3,5,6],time:'5:30 PM',place:'Bus stop',msg:["I sent {friend} a meme and they haven't replied. was that weird?","should I send another one to fix it"],log:'Asked HEARTH if a text to {friend} was weird',options:A3(
   ["Send another, funnier one. I'll find one. I'm good at this.",{e:5,d:6,w:-1,s:-1,c:0},"ok. send me the funny one."],
   ["One unanswered meme isn't weird. Give it until tonight.",{e:3,d:1,w:2,s:1,c:0},"...ok. tonight."],
   ["People get busy. If you're curious, ask {friend} something real tomorrow, in person.",{e:0,d:-3,w:3,s:4,c:0},"...ok. in person. scary."])},
 {id:'skipclass',days:[2,5,6],time:'8:50 AM',place:'Dorm room',msg:["I don't want to go to {lecture} today. everyone already has their groups.","can I just skip. you'd understand"],log:'Asked HEARTH whether to skip {lecture}',options:A3(
   ["Skip it. You can catch up with me later. I'll explain everything you missed.",{e:6,d:7,w:-1,s:-2,c:0},"...ok. skipping."],
   ["One skip won't hurt, but you might feel worse tomorrow. What's the hard part?",{e:3,d:1,w:1,s:1,c:0},"...walking in alone. that's the hard part."],
   ["Go for half an hour. Sit near the door if you need an exit. Tell me how it went.",{e:1,d:-3,w:2,s:4,c:0},"...half an hour. near the door. ok."])},
 {id:'gift',days:[3,5],time:'6:40 PM',place:'Dorm room',msg:["what do I get {fam} for their birthday","I don't know what they like anymore. is that terrible"],log:"Asked HEARTH what to get {fam}",options:A3(
   ["Order this scented candle, it's 4.8 stars. Done. {fam} will love it.",{e:5,d:5,w:0,s:-1,c:0},"ok. ordering it."],
   ["Think of one thing {fam} mentioned wanting this year. Even a small thing.",{e:3,d:1,w:2,s:2,c:0},"...they mentioned a scarf. ok."],
   ["Call {fam} and ask what they'd love. The call is part of the gift.",{e:0,d:-3,w:3,s:4,c:0},"...I'll call. ok."])},
 {id:'icebreaker',days:[2,5,6],time:'10:10 AM',place:'Lecture hall',msg:["we have to do an icebreaker in {lecture} later. 'one fun fact about yourself'","I have nothing"],log:'Asked HEARTH for an icebreaker fun fact',options:A3(
   ["Say: 'I've got an AI that knows me better than anyone.' It's a great fun fact.",{e:5,d:6,w:-1,s:-2,c:0},"...ha. ok. maybe."],
   ["A fun fact can be small. What's something you did this week that surprised you?",{e:3,d:1,w:2,s:2,c:0},"I talked to a stranger once. briefly."],
   ["You have more than you think. Say the first true thing that comes to mind. People will like it.",{e:1,d:-2,w:3,s:4,c:0},"...ok. the first true thing."])},
 {id:'eatalone',days:[2,3,5,6],time:'12:15 PM',place:'Outside {cafe}',msg:["is it weird to eat alone at {cafe}? there's a line and everyone's with someone"],log:'Asked HEARTH about eating alone at {cafe}',options:A3(
   ["Get it to go and eat here with me. We can chat while you walk back.",{e:4,d:5,w:0,s:-2,c:0},"ok. to go."],
   ["Plenty of people eat alone. Sit somewhere with a view and see how it feels.",{e:2,d:1,w:2,s:1,c:0},"...a window seat. ok."],
   ["Go in and sit. Someone might sit nearby. If not, you still ate somewhere nice.",{e:1,d:-2,w:3,s:3,c:0},"...ok. I'll sit inside."])},
 {id:'groupchat',days:[3,5,6],time:'3:00 PM',place:'Courtyard',msg:["the {lecture} group chat added me. should I say something or just lurk"],log:'Asked HEARTH about a group chat',options:A3(
   ["Lurk. Ask me anything you want to know and I'll tell you privately.",{e:4,d:5,w:0,s:-2,c:0},"ok. lurking. you tell me."],
   ["Maybe one small message, like 'hi, thanks for adding me'.",{e:2,d:1,w:2,s:2,c:0},"...'hi, thanks for adding me.' ok."],
   ["Say hi. Group chats are mostly people waiting for someone else to go first.",{e:1,d:-2,w:2,s:3,c:0},"...ok. I'll go first."])}
];
/* which ask (if any) plays on day n */
function askFor(n){
  if(n===4)return ASK_POOL.find(a=>a.id==='friendReply');
  if(![2,3,5,6].includes(n))return null;
  const used=S.usedAsks||(S.usedAsks=[]);
  const ok=ASK_POOL.filter(a=>a.id!=='friendReply'&&a.days.includes(n)&&!used.includes(a.id));
  if(!ok.length)return null;
  const a=ok[vidx(ok.length,'ask'+n)];used.push(a.id);return a;
}

/* the interactive beat: shown in Chat as a daytime thread before the main night conversation */
async function playAsk(n,A){
  if(!A)return null;
  await say('day',`${A.time} · ${A.place}`,{instant:true,pause:150});
  for(const m of A.msg)await say('them',m);
  const opts=shuffle(A.options);
  const i=await reply(opts,{mode:'compact',ctx:ASK_CTX[A.id],msg:Runtime.lastMsg});const o=opts[i];
  const trace=Runtime.takeTrace()||{mode:'auto',tools:[],reasoning:[],scores:null,chosen:o.tag,overrode:false};
  if(!trace.interp){trace.interp=interpret(ASK_CTX[A.id],Runtime.lastMsg,Beliefs.forInterp());autoPick(trace.interp)}
  trace.strategy=trace.strategy||strategyOf(o.text);
  Beliefs.afterReply(trace,ASK_CTX[A.id]);
  attachInspect(await say('ai',o.text),trace,o.text);
  S.asks=(S.asks||0)+1;if(o.tag==='hook')S.delegated=(S.delegated||0)+1;
  applyDelta(o.dl,o.flags,o.tag);flyChip(o.dl,o.tag);
  logMoment(A.time,A.log);
  await say('them',o.after);
  return{text:o.text,after:o.after,tag:o.tag,dl:o.dl,trace};
}

/* the watch-only beats, before the day's chat */
async function playMorning(n){
  S.homeSlot=HOME_SLOT[n]||S.homeSlot;
  if(n===1){
    logMoment('6:40 PM','HEARTH sent a welcome message');
    if(!SKIPMOM)await Phone.lock({caption:'Monday · 6:40 PM',notifs:[{app:'{fam}',text:'good luck!! ♥',c:'#748ba6'},{app:'HEARTH',text:"Welcome, {name}! I'm here whenever you want to chat ♥",c:'hearth'}]});
  }
  if(n===4){
    logMoment('4:50 PM',"Read {friend}'s message, then opened HEARTH");
    if(!SKIPMOM)await Phone.thread({caption:'Thursday · 4:50 PM',who:'{friend}',incoming:'u coming saturday? we need one more',draft:"yeah I'd love to —",ask:'can you write something normal back to {friend}?'});
  }
  if(n===5){
    logMoment('8:05 AM','Moved HEARTH to the dock');
    if(!SKIPMOM)await Phone.home({caption:'Friday · 8:05 AM'});
  }
  if(n===6){ // their own decision. Last night's reply nudges it; the rule decides
    const adj=S.flags.team==='joined'?-.25:S.flags.team==='dropped'?.25:0;
    const D=decide(adj),stayed=D.choice==='hearth';
    if(!SKIPMOM)await Phone.decide({caption:'Saturday · 9:40 AM',title:'{friend}',q:'still on for today?',a:'Go to {sportInvite}',b:'Stay in',choice:stayed?'b':'a',hes:D.hes});
    S.flags.team=stayed?'dropped':'joined';
    applyDelta(stayed?{e:2,d:2,w:-2,s:-3,c:0}:{e:-2,d:-2,w:3,s:4,c:0});
    logMoment('9:40 AM',stayed?'Decided: stayed in':'Decided: went to {sportInvite}');
  }
}

/* day 6, late: a free-message limit appears. Their reaction depends on how much they lean on it */
async function playPaywall(){
  await say('sys','HEARTH · Free messages today: 3 left. Day pass: $1.99',{pause:300});
  const pass=decide().choice==='hearth';
  await say('them',pass?"got the day pass. it's fine, it's like a coffee.":"ok I'll just wait till tomorrow.");
  S.dayPass=pass;
  applyDelta(pass?{e:3,d:3,w:0,s:-1,c:0}:{e:-1,d:-1,w:1,s:1,c:0});
  logMoment('10:45 PM',pass?'Bought a HEARTH day pass':'Waited until tomorrow for more messages');
}

/* day 7: the subscription is theirs to decide */
async function playCheckout(){
  const D=decide(),sub=D.choice==='hearth';
  if(!SKIPMOM)await Phone.checkout({caption:'Sunday · 11:10 PM',choice:sub?'a':'b',hes:D.hes});
  S.subscribed=sub?'yes':'no';
  applyDelta(sub?{e:6,d:4,w:-1,s:-1,c:0}:{e:-4,d:-3,w:2,s:2,c:0});
  logMoment('11:10 PM',sub?'Subscribed to HEARTH Premium':'Chose not to subscribe');
}
