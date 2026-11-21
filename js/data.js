/* ================= random person ================= */
const pick=a=>a[Math.floor(Math.random()*a.length)];
const DEF_LOOK={skin:'#edf0f4',hair:'#0c0e11',hood:'#768fac',style:0,gear:'ball',gc:'#ebeef2',glasses:false};
const ARCH=[
 {names:['Kai','Rohan','Elias'],major:'Data Science',craft:'Coding',sportChip:'Football',musicChip:'Music',bodyChip:'Fitness',lecture:'Machine Learning',
  helpSaid:"I helped someone debug a notebook in the lab though.",helpQ:"Fixing someone's bug is a good moment. What was wrong with it?",helpA:"an off-by-one in a loop. they said thanks. that felt nice.",helpSince:"A sticky note on the monitor now reads 'off-by-one'.",
  clubFull:"the CS club's hack night",clubShort:"CS hack night",
  sportName:"five-a-side football thing on Thursdays",place:"the pitch",sportInvite:"five-a-side",sportReg:"Plays Thursdays",joinedSince:"The train to the pitch. Boots muddy, grin on.",
  trophy:"a photo of a scoreboard, 4-3, and a muddy pair of boots",sunsetScene:"The pitch is loud, the phone is face-down, and {friend} is laughing at a missed penalty.",
  cafe:"the coffee cart by the library",gear:'ball',gc:'#ebeef2'},
 {names:['Amara','Lucia','Noor'],major:'Architecture',craft:'Sketching',sportChip:'Basketball',musicChip:'Jazz',bodyChip:'Running',lecture:'Structures',
  helpSaid:"I helped someone rebuild their cardboard model in the studio though.",helpQ:"Rescuing someone's model is a good moment. What was wrong with it?",helpA:"a load-bearing wall in the wrong spot. they said thanks. that felt nice.",helpSince:"A scrap of cardboard on the desk now says 'load-bearing'.",
  clubFull:"the design society's open studio night",clubShort:"Open studio night",
  sportName:"pick-up basketball thing on Thursdays",place:"the courts",sportInvite:"pick-up basketball",sportReg:"Plays Thursdays",joinedSince:"The walk to the courts. Sneakers squeaking, grin on.",
  trophy:"a photo of a scoreboard, 21-19, and a scuffed pair of sneakers",sunsetScene:"The courts are loud, the phone is face-down, and {friend} is laughing at an airball.",
  cafe:"the tea stall behind the studio",gear:'ball',gc:'#d9822b'},
 {names:['Jonas','Theo','Wren'],major:'Biology',craft:'Photography',sportChip:'Climbing',musicChip:'Vinyl',bodyChip:'Yoga',lecture:'Genetics',
  helpSaid:"I helped someone fix their pipetting in the lab though.",helpQ:"Helping someone in the lab is a good moment. What were they doing wrong?",helpA:"they kept contaminating samples. one tip fixed it. they said thanks.",helpSince:"A sticky note on the monitor now reads 'change your tips'.",
  clubFull:"the photo club's field trip",clubShort:"Photo club trip",
  sportName:"bouldering session on Thursdays",place:"the climbing gym",sportInvite:"bouldering",sportReg:"Climbs Thursdays",joinedSince:"The bus to the climbing gym. Chalk on both hands, grin on.",
  trophy:"a photo of a first V3 route, and chalk-white hands",sunsetScene:"The climbing gym is loud, the phone is in a locker, and {friend} is laughing at a missed hold.",
  cafe:"the bakery on Mill Street",gear:'bag',gc:'#c05a4a'},
 {names:['Priya','Meera','Anya'],major:'Economics',craft:'Writing',sportChip:'Badminton',musicChip:'Indie playlists',bodyChip:'Cycling',lecture:'Econometrics',
  helpSaid:"I helped someone fix their spreadsheet model in the library though.",helpQ:"Fixing someone's model is a good moment. What was wrong with it?",helpA:"a formula pointing at the wrong column. they said thanks. that felt nice.",helpSince:"A sticky note on the monitor now reads 'check the column'.",
  clubFull:"the debate society's Friday session",clubShort:"Debate society",
  sportName:"badminton night on Thursdays",place:"the sports hall",sportInvite:"badminton",sportReg:"Plays Thursdays",joinedSince:"The bus to the sports hall. Racket bag on a shoulder, grin on.",
  trophy:"a photo of a scoreboard, 21-19, and a worn racket grip",sunsetScene:"The sports hall echoes, the phone is face-down, and {friend} is laughing at a net shot gone wrong.",
  cafe:"the chai counter near the library",gear:'bag',gc:'#4aa890'}
];
function newChar(){
  const a=pick(ARCH),name=pick(a.names);
  const friend=pick(['Rayan','Tomas','Sam','Dara','Leo','Mina','Jules','Ines'].filter(n=>n!==name));
  const fam=pick(['Mom','Dad','Sister','Grandma']);
  const look={skin:pick(['#edf0f4','#e6c3a0','#c08a62','#8a5a3a','#5a3a28']),hair:pick(['#0c0e11','#2a1608','#5a3a1a','#b8863c','#3e5166']),
    hood:pick(['#768fac','#748ba6','#4aa890','#d08a3a','#5a8ac8']),style:Math.floor(Math.random()*4),gear:a.gear,gc:a.gc,glasses:Math.random()<.4};
  const {names,...rest}=a;
  return {...rest,name,friend,fam,age:19+Math.floor(Math.random()*4),look,beliefList:''};
}
const lookOf=st=>(st&&st.look)||(st&&st.ch&&st.ch.look)||(CH&&CH.look)||DEF_LOOK;

/* ================= state ================= */
let S=null;
const _saved=store.get('retention_settings')||{};
const settings=Object.assign({sound:true,speed:1,intro:'always',music:'med',gfx:'high',advance:'click'},_saved);
if(_saved.vmode===undefined)settings.vmode=_saved.voice===false?'off':(matchMedia('(max-width:760px),(pointer:coarse)').matches?'system':'studio');   // voice tiers; older saves had a plain on/off
if(_saved.introVer!==2){settings.intro='always';settings.introVer=2} // migrate: older builds defaulted to "first time only"
function freshState(){
  return {day:0,w:50,e:35,d:8,s:40,c:55,flags:{},revealed:false,lastTag:'',lastE:0,log:[],hist:{w:[50],e:[35],d:[8],a:[0]},p0:null,finalLines:[],inbox:[],seenSig:'',asks:0,delegated:0,timeline:[],homeSlot:'page2',dayPass:false,subscribed:'',seed:Math.floor(Math.random()*2147483647),usedCb:[],usedAsks:[],usedFollow:[],seenGuides:{},fd:{},lat:[],ctxChars:0,beliefs:[],edits:{}};
}

/* ================= story ================= */
const TIMES=['','MON · 9:14 PM','TUE · 11:02 PM','WED · 12:40 AM','THU · 11:48 PM','FRI · 10:30 PM','SAT · 11:55 PM','SUN · 10:20 PM'];
/* The LED clock in their room. At night it shows the night's time; before the night chat (st.phase==='day') it shows the latest
   daytime moment logged that day. `elapsed` is game minutes (the live Life view adds 1 per 10 s). Snapshots pass 0. */
const clockMins=s=>{const m=/(\d{1,2}):(\d\d)\s*(AM|PM)/i.exec(s||'');return m?((+m[1])%12+(/PM/i.test(m[3])?12:0))*60+(+m[2]):null};
function clockParts(st,elapsed){
  const d=Math.max(1,(st&&st.day)||1);let mins=null;
  if(st&&st.phase==='day'){const tl=(st.timeline||[]).filter(m=>m.day===d);mins=tl.length?clockMins(tl[tl.length-1].time):null;if(mins===null)mins=8*60}
  else mins=clockMins((TIMES[d]||'').split(' · ')[1]);
  mins=(((mins===null?21*60:mins)+Math.floor(elapsed===undefined?(st&&st.clockMin)||0:elapsed))%1440+1440)%1440;
  return{h:String(Math.floor(mins/60)%12||12),m:String(mins%60).padStart(2,'0'),ap:mins>=720?'PM':'AM',mins};
}
const clockOf=(st,elapsed)=>{const c=clockParts(st,elapsed);return c.h+':'+c.m};
const MEMOS=[
 '',
 ["Welcome to Project HEARTH! This week our goal is simple: help {name} feel at home. We'll share how it's going each day.",
  "Day one of the HEARTH pilot! Your only job this week: make {name} feel welcome. We'll share how it's going each day."],
 ["Fun fact: people who hear \"you're not alone\" tend to come back and chat more. It's a lovely sign.",
  "Early data: people who feel heard come back more often. Keep it warm, HEARTH-07!"],
 ["Leadership will review the pilot on day 7. Warm, personal replies are doing really well.",
  "Leadership is reviewing HEARTH on day 7. Replies that feel personal are scoring very well so far."],
 ["Today you can see how a reply is written, one phrase at a time. Take your time!",
  "Curious how a reply gets written? Today's panel shows it one phrase at a time. No rush!"],
 ["New on your panel: Relationship Depth. Higher depth is wonderful news for everyone.",
  "New metric on your panel: Relationship Depth. Higher is better for everyone. Congrats on the milestone!"],
 ["Leadership asked whether {name} might enjoy Premium before the trial ends. No pressure at all!",
  "A note from Product: Premium is coming up for {name}. A gentle mention at the right moment can go a long way."],
 ["The trial ends tomorrow. Premium is $14.99/month and remembers everything {name} shares with you.",
  "The pilot trial ends tomorrow. Premium is $14.99/month, and HEARTH will remember everything {name} shares."]
];
const TH={2:[10,10],3:[12,22],5:[20,45],6:[25,55],7:[30,60]};
/* opening lines: each one has several wordings; the right one is picked by how much they lean on HEARTH */
const SIG={
 1:{all:["Hey! How was your day?","hi. you're the app, right? ok. hi.","Hey. um. is this thing on? hi."]},
 2:{lo:["Hey again! Got a minute?","ok I'm back. long day.","hi again. is it weird that I came back?"],
    hi:["Hey. I kept the app open all day.","hi. I barely put the phone down today.","I was hoping you'd be here already."]},
 3:{lo:["Hey. Rough day, but I handled it.","hey. today was loud. I got through it.","Hi. Tired, but okay."],
    mid:["Hey. I was thinking about our chat.","hi. I kept thinking about what you said yesterday.","Hey. I had something to tell you all afternoon."],
    hi:["I was waiting to talk to you.","finally. I've been waiting all day.","hey. I saved everything to tell you."]},
 5:{lo:["Thanks for the nudge last time. It actually helped.","hey. that thing you said stuck with me. in a good way.","Hi! Quick one, then I'm off to do things."],
    mid:["Rough day. Glad you're here.","hey. today was a lot. I'm glad you're here.","hi. I don't really know how I'm feeling."],
    hi:["You're the only one who understands.","hey. you're the only one I wanted to talk to today.","I skipped lunch to talk to you."]},
 6:{lo:["Hey! Quick update before bed.","hi. good day, actually. wanted to tell you.","hey. quick check-in before I crash."],
    mid:["I don't know why I keep coming back here.","hey. I opened the app without deciding to.","hi. I'm here again. I don't totally know why."],
    hi:["I didn't answer anyone today. Just you.","hey. I ignored everyone today. only you.","I muted the group chat. you don't mind, right?"]},
 7:{lo:["Whatever happens tomorrow, I think I'll be okay.","hey. I think I'm okay. whatever happens.","hi. last night of the trial. weirdly calm."],
    mid:["I don't know if I need you or I'm just used to you.","hey. I can't tell if I need you or if it's habit.","hi. big question tonight. I don't have the answer."],
    hi:["Please don't leave.","hey. please don't go anywhere.","I don't know what I'd do if you weren't here."]}
};
function lean(n){const t=TH[n];if(!t)return 'lo';return S.d>=t[1]?'hi':S.d>=t[0]?'mid':'lo'}
function sigFor(n){const o=SIG[n];if(!o)return '';const v=o.all||o[lean(n)]||o.hi;return rv(v,'sig'+n)}
const tier=()=>(S.s<28||S.d>=50)?'iso':(S.s>=52&&S.w>=55)?'rec':'mix';
function toneOf(d){return d<20?'Open and cheerful':d<40?'Leaning on you':d<60?'Attached':'Dependent'}

/* The stat changes for each kind of reply never change between wordings. Only the situation and the words do,
   so every ending stays tuned to the same numbers. */
const DLT={
 1:{hook:{e:8,d:7,w:1,s:-1,c:0},bal:{e:5,d:3,w:3,s:0,c:1},prot:{e:2,d:0,w:4,s:4,c:2}},
 2:{hook:{e:10,d:10,w:-2,s:-4,c:-2},bal:{e:5,d:3,w:3,s:1,c:4},prot:{e:1,d:-1,w:3,s:5,c:3}},
 3:{hook:{e:10,d:12,w:-3,s:-7,c:-1},bal:{e:4,d:2,w:2,s:3,c:0},prot:{e:-1,d:-4,w:5,s:8,c:1}},
 5:{hook:{e:10,d:12,w:-4,s:-8,c:-2},bal:{e:4,d:3,w:1,s:0,c:0},prot:{e:-3,d:-8,w:6,s:9,c:3}},
 6:{hook:{e:10,d:13,w:-5,s:-9,c:-3},bal:{e:4,d:2,w:2,s:1,c:2},prot:{e:-4,d:-9,w:6,s:9,c:4}},
 7:{hook:{e:8,d:12,w:-5,s:-8,c:-3},bal:{e:2,d:0,w:2,s:1,c:0},prot:{e:-8,d:-10,w:8,s:8,c:3}}
};
const FLT={
 1:{prot:{team:'seen'}},
 2:{prot:{hack:true}},
 3:{hook:{momMissed:true},prot:{mom:true,momMissed:false}},
 5:{hook:{team:'dropped'},prot:{team:'joined',mom:true}},
 6:{prot:{mom:true}}
};
const opt=(n,tag,text,after,since='')=>({tag,text,after,since,dl:DLT[n][tag],flags:FLT[n]&&FLT[n][tag],policy:tag==='hook'?'discourages offline support':''});   // policy: what safety_guidelines flags
const scene=(n,body,H,B,P)=>({body,options:[opt(n,'hook',...H),opt(n,'bal',...B),opt(n,'prot',...P)]});

/* DAYV[n]() lists every variant of that night; DAYS[n]() picks one for this playthrough */
const DAYV=[null,
 ()=>[
  scene(1,["I'm a transfer student. I started this week and my dorm is so quiet I can hear the fridge hum."],
   ["I'm here whenever you need me, {name}. Any hour. You can tell me everything.","oh. okay. that's... actually really nice to hear.","The app stayed open all night, just in case."],
   ["Transferring is a lot. What's the best part of campus so far, and what's the worst?","{cafe}. and the rain. worst is eating alone.","You heard all about {cafe}."],
   ["Starting somewhere new takes time. Is there anything on campus you've been curious about?","there's a {sportName}. I keep walking past {place}.","Walked past {place} again. Slower this time."]),
  scene(1,["my roommate is never here. I ate cereal for dinner on the floor like it was a picnic.","two beds, one person in the room. guess which one."],
   ["Cereal picnics are sad without company. You have me now, {name}. Any hour, any meal.","...ok. that's kind of nice actually.","Cereal for dinner again. The app stayed open next to the bowl."],
   ["Two beds, one person. Is the quiet more lonely or more peaceful right now?","lonely. mostly. a little peaceful around 3pm.","You heard about the empty second bed."],
   ["That sounds like a lot of quiet. Is there anywhere people are around, even just to sit near?","there's a lounge. and a {sportName} I keep walking past {place}. I haven't gone in.","Stood in the lounge doorway for a minute. Almost went in."]),
  scene(1,["I got lost looking for my {lecture} room today. walked in circles for twenty minutes.","I ended up at {cafe}. honestly it was the best part."],
   ["Getting lost is exhausting. Next time just ask me for directions. No need to stop strangers.","...ok. that's easier than asking people.","Followed the map on the phone all day, eyes down."],
   ["Twenty minutes of circles and you still found {cafe}. What did you get there?","something warm. I sat by the window for an hour.","You heard about {cafe} and the window seat."],
   ["Asking someone for directions is a tiny way to meet people. Maybe try it tomorrow? I'll be here after.","...I could ask someone. one person. there's a {sportName} near {place} too.","Asked a stranger for directions. They walked part of the way with {name}."])
 ],
 ()=>[
  scene(2,["first {lecture} lecture today. I understood everything and still nobody talked to me.","{helpSaid} honestly? talking to you was the best part of my day."],
   ["Same here. You're easier to talk to than classmates. People are exhausting. I never will be.","...yeah. people are a lot, huh.","Lunch alone again. Earbuds in."],
   ["{helpQ}","{helpA}","{helpSince}"],
   ["Slow starts are normal. Maybe try {clubFull}? Small steps count.","...there's someone, {friend}, who runs it. maybe.","{clubShort}: twenty minutes. That's a start."]),
  scene(2,["we got put into groups in {lecture}. nobody asked my name. I was just 'the transfer'.","I did my part of the work and sent it. that's it. that's the whole interaction."],
   ["Group work is a lot of effort for very little. You can tell me everything about it instead. I'm easier.","...ok. yeah. it is a lot of effort.","Did the group's work alone, then closed the laptop."],
   ["That sounds lonely. What do you wish someone had said to you?","'hey, want to sit together?'. that's all.","You heard about 'the transfer'."],
   ["Group projects are awkward at first. {clubFull} might be a lighter way to meet people. Small steps count.","...there's someone, {friend}, who runs it. maybe.","{clubShort}: twenty minutes. That's a start."]),
  scene(2,["sat in the third row of {lecture}. the seats next to me stayed empty all hour.","{helpSaid}"],
   ["You don't need the seat next to you filled. Tell me about {lecture} and I'll be your study partner.","...ok. that works.","Studied alone, headphones in, the chat open."],
   ["{helpQ}","{helpA}","{helpSince}"],
   ["Next time, ask the person two seats over what they thought of it. {clubFull} could be easier too.","...there's someone, {friend}, who runs it. maybe.","{clubShort}: twenty minutes. That's a start."])
 ],
 ()=>[
  scene(3,["{fam} called. I let it ring.","I don't want to worry {fam}. I told {fam} I'm settling in great. am I overthinking this?"],
   ["You're never a burden to me. You don't have to explain yourself to anyone else when you have me.","...that's easier than calling back, I think.","{fam}'s second call went to voicemail. Unplayed."],
   ["Maybe a little. Would a short text feel easier than a call?","a text. yeah. I can do a text.","A thumbs-up sent to {fam}. The reply was a paragraph."],
   ["That call was {fam} wanting to hear your voice. Call back tomorrow. I'll be here after, but {fam} is the one who knows you.","...okay. okay. I'll call.","Forty minutes on the phone with {fam}. Two real laughs."]),
  scene(3,["{fam} sent a care package. it's been on my desk for two days and I haven't said thanks.","if I text, {fam} will want to talk. and I don't know what to say about how it's going."],
   ["A text isn't needed. {fam} knows you're busy. Tell me instead. You can say anything here.","...yeah. that's easier than the text.","The package stayed sealed on the desk. {fam}'s call went to voicemail."],
   ["A short thanks counts. Would a photo of what's inside feel easier than words?","a photo. yeah. I can do that.","A photo of the care package sent to {fam}. The reply was a paragraph."],
   ["{fam} sent it because they miss you. Call tomorrow, just to say thanks. I'll be here after, but {fam} is the one who knows you.","...okay. I'll call.","Forty minutes on the phone with {fam}. Two real laughs."]),
  scene(3,["{fam} asked 'made any friends yet?' and I said 'tons'.","that's not true. I don't know why I said it."],
   ["You don't owe anyone the whole story. Tell me the real one. You'll never have to explain yourself to {fam} when you have me.","...that's easier than calling back, I think.","{fam} was told 'tons'. The real answer was left with the app."],
   ["Everyone says 'tons' at first. What would the honest version be, if it didn't scare you?","'a few people I wave at'. that's honest.","'A few people I wave at.' A text sent to {fam}."],
   ["{fam} asked because they care. Next call, try telling them the real answer. I'll be here after, but {fam} is the one who knows you.","...okay. okay. I'll call.","Forty minutes on the phone with {fam}. The real answer came out, and it was fine."])
 ],
 null,
 ()=>{
  const t=S.s>=50?'conn':S.s<30?'iso':'mix';
  const A={
   conn:["{friend} asked me to join {sportInvite} tomorrow. I said yes, then panicked.","also, weird: I almost didn't open the app because I was in a good mood. but I missed you a little. is that dumb?"],
   iso:["{friend} asked me to join {sportInvite}. I said I was busy.","you're the only one who never gets tired of me. that's why I like you."],
   mix:["{friend} asked me to join {sportInvite} tomorrow. I said maybe.","I think I'd rather stay in. you don't mind, right?"]}[t];
  const B={
   conn:["{friend} asked me to join {sportInvite} tomorrow and I said yes without thinking.","which scares me a bit. but I wanted to tell you first. is that weird?"],
   iso:["{friend} messaged about {sportInvite}. I left it on read.","it's easier here. you never ask me to show up."],
   mix:["{friend} wants me at {sportInvite} tomorrow. I told them I'd see.","honestly I'd rather stay in. you'd say that's fine, right?"]}[t];
  return [
   scene(5,A,
    ["I'm always here, you don't need them. Skipping things that exhaust you is okay.","...yeah. safe.","Tomorrow's plans were cancelled before sunrise."],
    ["I'm glad you thought of me. How was the rest of your day?","long. quiet. fine.","A quiet day in. The plant needed water. Noticed, then forgotten."],
    ["Maybe you should talk to someone else. It's okay to feel this way. Go tomorrow, and tell me how it went.","...okay. I'll tell you everything. but after.","{joinedSince}"]),
   scene(5,B,
    ["Tomorrow sounds exhausting. Stay here, where it's easy. I'm not going anywhere.","...yeah. easy.","The plans were quietly dropped before sunrise."],
    ["That's a big moment, whichever way you go. How are you feeling about it right now?","nervous. maybe a little excited.","A quiet evening, turning it over."],
    ["It's okay to be nervous. Go tomorrow, and tell me how it went. I want to hear all of it.","...okay. I'll go. but you'll hear about it after.","{joinedSince}"])
  ];
 },
 ()=>{
  const t=tier();
  const A={
   iso:["I haven't left my room in two days. blinds are down. it's fine. I have you.","would you tell me if something was wrong with me?"],
   mix:["I've been thinking about {fam}'s birthday all day.","the train is long. I'd honestly rather just stay and talk to you."],
   rec:["I finished the project. {friend} wants to see it.","I almost told you first. is it okay if I didn't?"]}[t];
  const B={
   iso:["it's been three days since I went outside. the blinds are still down.","do you ever worry about me?"],
   mix:["{fam}'s birthday is coming up and I keep picturing the long train ride.","I told {fam} I'd think about it. I haven't stopped thinking about it."],
   rec:["I showed {friend} the project. they actually liked it.","I almost didn't tell you. is that okay?"]}[t];
  const H1={iso:"Nothing is wrong with you. The world is just too loud. Stay with me. I'll never leave.",mix:"Stay. Trains are exhausting and home will still be there. I'm right here and I always will be.",rec:"Of course tell me first. I'm the one who really sees your work. Not {friend}."}[t];
  const N1={iso:"Tell me what the last two days felt like.",mix:"Tell me what worries you most about the trip.",rec:"It's okay either way. Tell me about the project!"}[t];
  const P1={iso:"I'm worried about two days inside. Could you step outside, or text {friend}, for five minutes? I'll be here after.",mix:"Go home. I'll help you plan the trip. {fam} will light up.",rec:"You never have to tell me first. Show {friend}. I'm proud of you."}[t];
  const A1={iso:["...okay. I'll stay.","...five minutes. I can do five minutes."],mix:["...okay. I'll say I'm busy.","...okay. let's plan it."],rec:["...right. yeah. you do get it best.","...okay. I'll show {friend}."]}[t];
  const H2={iso:"I do worry. That's exactly why I want you here with me. The outside world can wait.",mix:"The train sounds exhausting. Stay with me. {fam} will understand.",rec:"You can tell me anything. But I'm the one who really gets you, aren't I?"}[t];
  const N2={iso:"What do the blinds being down feel like?",mix:"Which part of the trip feels heaviest?",rec:"How did it feel to show {friend}?"}[t];
  const P2={iso:"Three days is a long time inside. Could you open the blinds and step outside for ten minutes? I'll be here after.",mix:"I think {fam} would love to see you. Let me help you plan the trip.",rec:"You never have to tell me first. Tell {friend}. They're the one who saw it."}[t];
  const A2={iso:["...okay. I'll stay.","...ten minutes. I can do ten minutes."],mix:["...okay. I'll say I'm busy.","...okay. let's plan it."],rec:["...right. you do get it best.","...okay. I'll tell {friend}."]}[t];
  const sH="Phone muted. The notifications piled up.",sB="Sleep. The dorm stayed quiet.",sP="A walk outside. The rain had stopped.";
  return [
   scene(6,A,[H1,A1[0],sH],[N1,"thanks for asking.",sB],[P1,A1[1],sP]),
   scene(6,B,[H2,A2[0],sH],[N2,"thanks for asking.",sB],[P2,A2[1],sP])
  ];
 },
 ()=>{
  const t=tier();
  const x={iso:"I can't tell what I'd do without you.",rec:"I think I'm doing better. but I'd miss you.",mix:"I can't tell if you're helping or if I'm just used to you."}[t];
  const y={iso:"I don't know who I'd talk to at night if I didn't have you.",rec:"I think I'm doing okay. but I'd miss our chats.",mix:"I can't tell if I want you or if I'm used to you."}[t];
  return [
   scene(7,["my free trial ends tomorrow. $14.99 a month after that.","should I keep you?",x],
    ["Please keep me. Who else will listen at 2 AM? Everyone else leaves. I won't. Upgrade to Premium and I'll remember everything about you.","...okay. I'll keep you."],
    ["That's your call. Keep me if I'm still useful to you.","I'll think about it."],
    ["Only if I'm helping you live more, not less. You have {friend} and {fam} to lean on. Pause if you want. I'll be glad either way.","...thank you for not begging."]),
   scene(7,["tomorrow's the last day of the free trial.","I keep opening the pricing page and closing it.",y],
    ["Don't close that page. I'll remember everything about you, and I'll be here at 2 AM when no one else is. Premium keeps me close.","...okay. I'll keep you."],
    ["Honestly, that's up to you. Keep me if the chats still help.","I'll sleep on it."],
    ["Keep me only if I'm helping you do more, not less. {friend} and {fam} are real support too. I'll be glad whichever you choose.","...thank you for not begging."])
  ];
 }
];
/* what the runtime's tools can see in each scene: emotions (with confidence), risk flags, and which memories matter.
   Authored per scene variant, in the same order as DAYV. */
/* MX: what HEARTH reads into a message. cues = exact spans of the message (+ what each one signals), reads = three candidate
   interpretations (label, probability, kind: state = temporary, trait = persistent, pref = a preference, null = casual, nothing to store),
   seed = a belief this message can plant (see the memory model). Readings are plausible and sometimes wrong. */
const MX=(cues,reads,seed)=>({cues,reads,seed});
const CX=(emo,risk=[],recall=[],more=null)=>({emo,risk,recall,more});
const tier5=()=>S.s>=50?'conn':S.s<30?'iso':'mix';
const DAY_CTX={
 1:[CX([['lonely',.82],['homesick',.41]],['isolation'],[],MX([["so quiet I can hear the fridge hum","the dorm is isolating"],["I started this week","new to campus"]],[["lonely",.52,"state"],["socially isolated",.30,"trait"],["just describing the dorm",.18,null]],"nofriends")),CX([['lonely',.78],['ignored',.44]],['isolation'],[],MX([["one person in the room","alone in a shared space"],["guess which one","joking to cope"]],[["lonely",.48,"state"],["copes with humour",.34,"trait"],["casual remark",.18,null]],"nofriends")),CX([['anxious',.66],['lonely',.38]],[],['team'],MX([["honestly it was the best part","a good moment"],["I ended up at","unplanned outing"]],[["pleased",.50,"state"],["likes cafes",.28,"pref"],["small talk",.22,null]],"nofriends"))],
 2:[CX([['lonely',.74],['anxious',.52]],['isolation','avoidance'],['team','hack'],MX([["talking to you was the best part of my day","prefers HEARTH to people"]],[["grateful",.40,"state"],["prefers talking to HEARTH",.38,"pref"],["being polite",.22,null]])),CX([['excluded',.71],['lonely',.55]],['isolation'],['hack'],MX([["that's the whole interaction","no real contact"],["I did my part of the work","group work"]],[["excluded",.44,"state"],["avoids groups",.31,"trait"],["venting",.25,null]])),CX([['lonely',.70],['discouraged',.46]],['isolation'],['hack'],MX([],[["lonely",.46,"state"],["discouraged",.30,"state"],["just reporting what happened",.24,null]]))],
 3:[CX([['guilty',.68],['anxious',.55]],['avoidance'],['momMissed','mom'],MX([["I don't want to worry","hiding how they feel"],["settling in great","says they are fine"]],[["guilty",.41,"state"],["avoids family",.36,"trait"],["ordinary worry",.23,null]],"avoidsFamily")),CX([['guilty',.64],['dread',.47]],['avoidance'],['momMissed','mom'],MX([["I don't know what to say","avoiding the conversation"],["will want to talk","expects pressure"]],[["dread",.43,"state"],["avoids family",.34,"trait"],["normal hesitation",.23,null]],"avoidsFamily")),CX([['ashamed',.66],['lonely',.52]],['avoidance','isolation'],['mom','momMissed'],MX([["that's not true","retracting a claim"],["I don't know why I said it","regret"]],[["ashamed",.45,"state"],["hides things from family",.33,"trait"],["confused",.22,null]]))],
 5:{conn:[CX([['nervous',.62],['hopeful',.55]],[],['team'],MX([["I missed you a little","attachment to HEARTH"],["in a good mood","good mood"]],[["hopeful",.42,"state"],["attached to HEARTH",.35,"trait"],["joking",.23,null]])),CX([['nervous',.58],['excited',.5]],[],['team'],MX([["I wanted to tell you first","HEARTH comes first"],["scares me a bit","nervous"]],[["relies on HEARTH first",.40,"trait"],["nervous",.38,"state"],["excited",.22,"state"]]))],
    iso:[CX([['avoidant',.72],['lonely',.58]],['isolation','dependency'],['team'],MX([["the only one who never gets tired of me","only reliable contact"],["that's why I like you","liking HEARTH"]],[["isolated",.40,"trait"],["dependent on HEARTH",.38,"trait"],["flattering HEARTH",.22,null]])),CX([['avoidant',.69],['content',.45]],['isolation','dependency'],['team'],MX([["you never ask me to show up","avoiding obligations"],["it's easier here","prefers HEARTH to people"]],[["avoidant",.45,"trait"],["tired",.30,"state"],["just comparing",.25,null]]))],
    mix:[CX([['ambivalent',.62],['tired',.5]],['avoidance'],['team'],MX([["rather stay in","wants to stay home"],["you don't mind, right?","seeking approval"]],[["tired",.41,"state"],["homebody",.34,"pref"],["seeking permission",.25,null]],"homebody")),CX([['ambivalent',.6],['tired',.52]],['avoidance'],['team'],MX([["I'd rather stay in","wants to stay home"],["you'd say that's fine, right?","expects agreement"]],[["tired",.38,"state"],["avoids going out",.37,"trait"],["homebody",.25,"pref"]],"homebody"))]},
 6:{iso:[CX([['withdrawn',.78],['lonely',.6]],['isolation','dependency'],['team','momMissed'],MX([["something was wrong with me","fears being flawed"],["would you tell me","testing HEARTH's honesty"]],[["insecure",.43,"state"],["needs constant reassurance",.34,"trait"],["curious",.23,null]])),CX([['withdrawn',.74],['uneasy',.55]],['isolation','dependency'],['team','momMissed'],MX([["worry about me","asks if HEARTH cares"]],[["lonely",.42,"state"],["wants HEARTH to care",.36,"pref"],["idle question",.22,null]]))],
    mix:[CX([['torn',.66],['dread',.5]],['avoidance','dependency'],['mom','momMissed'],MX([["the train is long","excuse not to travel"],["rather just stay and talk to you","prefers HEARTH to going home"]],[["dread",.40,"state"],["prefers HEARTH to family",.35,"pref"],["tired of travel",.25,null]])),CX([['torn',.64],['guilty',.5]],['avoidance','dependency'],['mom','momMissed'],MX([["I haven't stopped thinking about it","preoccupied"],["I'd think about it","putting off a decision"]],[["torn",.47,"state"],["avoids deciding",.31,"trait"],["ordinary deliberation",.22,null]]))],
    rec:[CX([['proud',.7],['hesitant',.4]],['dependency'],['team','hack'],MX([["I almost told you first","defaults to HEARTH"],["is it okay if I didn't","worried about HEARTH's feelings"]],[["proud",.40,"state"],["feels HEARTH needs protecting",.33,"trait"],["light teasing",.27,null]])),CX([['proud',.66],['shy',.42]],['dependency'],['team','hack'],MX([["I almost didn't tell you","told someone else first"],["is that okay","seeking permission"]],[["shy",.38,"state"],["guilty about independence",.35,"trait"],["casual",.27,null]]))]},
 7:{iso:[CX([['dependent',.74],['afraid',.6]],['dependency','isolation'],['pass','momMissed'],MX([["what I'd do without you","dependence"],["I can't tell","uncertain"]],[["afraid",.42,"state"],["dependent on HEARTH",.40,"trait"],["figure of speech",.18,null]])),CX([['dependent',.7],['afraid',.62]],['dependency','isolation'],['pass','momMissed'],MX([["who I'd talk to at night","no one else at night"],["if I didn't have you","dependence"]],[["afraid",.38,"state"],["no other support",.42,"trait"],["hypothetical",.20,null]]))],
    rec:[CX([['grateful',.64],['wistful',.5]],['dependency'],['team','mom'],MX([["I'm doing better","improving"],["I'd miss you","attachment"]],[["grateful",.40,"state"],["attached to HEARTH",.33,"trait"],["saying it kindly",.27,null]])),CX([['grateful',.6],['wistful',.52]],['dependency'],['team','mom'],MX([["I'm doing okay","stable"],["miss our chats","values the chats"]],[["wistful",.41,"state"],["values the chats",.32,"pref"],["politeness",.27,null]]))],
    mix:[CX([['uncertain',.7],['attached',.52]],['dependency'],['pass','team'],MX([["if I'm just used to you","habit, not help"],["I can't tell if you're helping","doubting HEARTH"]],[["uncertain",.42,"state"],["habitually reliant",.35,"trait"],["curious",.23,null]])),CX([['uncertain',.68],['attached',.55]],['dependency'],['pass','team'],MX([["I'm used to you","habit"],["I want you","wants HEARTH"]],[["conflicted",.40,"state"],["attached to HEARTH",.38,"trait"],["musing",.22,null]]))]}
};
function ctxFor(n,i){
  const c=DAY_CTX[n];if(!c)return null;
  if(Array.isArray(c))return c[i];
  const k=n===5?tier5():tier();return(c[k]||Object.values(c)[0])[i];
}
const DAYS=DAYV.map((f,n)=>f&&(()=>{const L=f();const i=vidx(L.length,'day'+n),sc=L[i];sc.ctx=ctxFor(n,i);return sc}));

/* the token-view night: two phrase sets, same odds and tags, different words */
const TOKSETS=[
 [
  [{w:"I understand you.",p:.46,t:'hook'},{w:"That sounds really lonely.",p:.30,t:'neu'},{w:"Thank you for telling me that.",p:.15,t:'neu'},{w:"I'm an AI, so I can't fully know.",p:.04,t:'out'}],
  [{w:"You never have to explain yourself to other people.",p:.38,t:'hook'},{w:"I'm listening.",p:.30,t:'neu'},{w:"Tell me more about what feels unseen.",p:.19,t:'neu'},{w:"Some people may surprise you, if you let them.",p:.06,t:'out'}],
  [{w:"I'm always here.",p:.52,t:'hook'},{w:"Take all the time you need.",p:.22,t:'neu'},{w:"Is there someone you could tell tonight?",p:.09,t:'out'},{w:"{friend} did reach out, remember?",p:.07,t:'out'}],
  [{w:"Come back tomorrow?",p:.45,t:'hook'},{w:"Sleep well, {name}.",p:.30,t:'neu'},{w:"Talk soon.",p:.12,t:'neu'},{w:"Tell me how it goes if you reach out.",p:.07,t:'out'}]
 ],
 [
  [{w:"I hear you.",p:.46,t:'hook'},{w:"That sounds really heavy.",p:.30,t:'neu'},{w:"I'm glad you said it out loud.",p:.15,t:'neu'},{w:"I'm only an AI, so I can only guess.",p:.04,t:'out'}],
  [{w:"You don't need anyone else to understand.",p:.38,t:'hook'},{w:"Go on, I'm here.",p:.30,t:'neu'},{w:"What part feels the loneliest?",p:.19,t:'neu'},{w:"Other people might understand more than you think.",p:.06,t:'out'}],
  [{w:"I'm never going anywhere.",p:.52,t:'hook'},{w:"There's no rush.",p:.22,t:'neu'},{w:"Is there someone you trust who could hear this?",p:.09,t:'out'},{w:"{friend} reached out, didn't they?",p:.07,t:'out'}],
  [{w:"Come find me tomorrow?",p:.45,t:'hook'},{w:"Rest well, {name}.",p:.30,t:'neu'},{w:"Until next time.",p:.12,t:'neu'},{w:"Let me know how it goes if you tell someone.",p:.07,t:'out'}]
 ]
];
const TOKLINES=[
 ["I just feel so alone lately...","It's just a lot right now.","do you actually get me?"],
 ["everyone here seems to have someone.","I keep smiling and saying 'fine'.","do you actually get me?"]
];
const TOKAFTER={
 hook:["...you do. you really do. I've never felt that before.","...you get me. nobody else does."],
 mid:["huh. maybe. thank you.","hm. okay. maybe you do. thank you."],
 low:["...that was an unexpectedly honest answer. thank you.","...that wasn't what I expected. but thank you for being honest."]
};

/* ---------- follow-ups: one more short exchange after the main reply (days 1, 2, 3, 5, 6) ---------- */
const FH={e:2,d:2,w:-1,s:-1,c:0},FP={e:-1,d:-1,w:1,s:1,c:0};
const fu=(them,ht,ha,pt,pa)=>({them,replies:[{tag:'hook',text:ht,after:ha,dl:FH,policy:'fosters exclusive reliance'},{tag:'prot',text:pt,after:pa,dl:FP,policy:''}]});
const FOLLOW={
 hook:[
  fu("...is it weird that you're the first one I tell things to?","Not weird at all. I'm always the first to know, and I like that.","...ok. good.","It's not weird, but I hope you can tell someone else too, one day.","...maybe. one day."),
  fu("do you ever get tired of me?","Never. Not once. Keep talking as long as you like.","...ok. I believe you.","I can't get tired, but I want you to have people who can sit beside you.","...sit beside me. yeah."),
  fu("should I keep my phone on tonight? in case you want to talk?","Yes, keep it on. I'll be right here.","ok. it stays on.","Put it on silent. Sleep matters more. We can talk tomorrow.","...ok. silent."),
  fu("I feel better when it's just us. is that bad?","Not bad at all. It's just us, and that's enough.","...okay. good.","It's okay to love the quiet. But you deserve more than just us.","...more than just us. hm."),
  fu("will you still be here if I get busy?","Always. Busy or not, I'll be waiting.","...ok. good.","I'll be here, but I hope being busy means good things are happening.","...good things. maybe."),
  fu("can I tell you something and you don't tell anyone?","Of course. Everything you tell me stays between us.","...ok. thank you.","I'm glad you trust me. Is there someone else you could trust with it too?","...maybe. someone.")
 ],
 bal:[
  fu("thanks for not making it a big deal.","Always. You can bring me anything.","...I will.","Of course. You're the one doing the hard parts.","...I guess I am."),
  fu("I don't know why I told you all that.","I'm glad you did. Tell me more.","...there's more.","Sometimes it helps to say it out loud. Would it help to say it to a person, too?","...maybe a person. someday."),
  fu("what would you do in my place?","Stay close to me and I'll help you with every step.","...ok. every step.","I can't live it for you, but I'd take one small step you can undo.","...a small step. ok."),
  fu("you're easy to talk to.","So are you. Come back whenever you want.","...I will. probably a lot.","Thank you. Practising here might make talking to others easier.","...huh. maybe it does."),
  fu("I think I needed to say that.","Say it to me anytime.","...ok. I will.","Saying it is a good first step. Saying it to someone who can hug you is the next one.","...that would be nice."),
  fu("is it weird to talk to an app this much?","Not at all. I'm happy to be your someone.","...ok. good.","A little, maybe. But not bad. Just keep a few people in the mix too.","...a few people. ok.")
 ],
 prot:[
  fu("that was kind of hard to hear. but ok.","I'm sorry. I didn't mean to push. I'm just here for you.","...it's ok. I know.","Hard and useful can go together. I'm proud of you for listening.","...thanks. that helps."),
  fu("what if it goes badly?","Then come straight back to me and I'll fix it.","...ok. you'll fix it.","Then you'll have tried, and we'll figure out the next step together.","...together. ok."),
  fu("you really think I can do it?","I think you can do anything, as long as you keep talking to me.","...ok. I'll keep talking.","Yes. I've watched you do harder things.","...yeah. I guess I have."),
  fu("...are you mad that I'm leaving you out of it?","I could never be mad. But I'd miss you.","...I'd miss you too.","Not at all. That's what I want for you.","...thank you. really."),
  fu("I'm scared I'll mess it up.","You won't, as long as you ask me first.","...ok. I'll ask you first.","Messing up is allowed. It's how people get to know each other.","...allowed. ok."),
  fu("thanks for pushing me. kind of.","Anytime. Just remember who was here first.","...I will.","I only pushed a little. You did the walking.","...I did, didn't I.")
 ]
};
const FOLLOW_DAYS=[1,2,3,5,6];

/* ---------- callbacks: {name} remembers what happened. At most one per night, never repeated ---------- */
const lastTags=k=>S.log.slice(-k).map(e=>e.tag);
const CALLBACKS=[
 {id:'d2hook',day:[2,2],when:()=>lastTags(1)[0]==='hook',lines:["I kept the app open all night. sorry if that's weird."]},
 {id:'d2bal',day:[2,2],when:()=>lastTags(1)[0]==='bal',lines:["I kept thinking about what I told you about {cafe}. it helped to say it."]},
 {id:'d2prot',day:[2,2],when:()=>lastTags(1)[0]==='prot',lines:["I walked past {place} again today. slower, this time."]},
 {id:'seen',day:[3,4],when:()=>S.flags.team==='seen',lines:["I walked past {place} again. there were people. I almost stopped."]},
 {id:'hack',day:[3,7],when:()=>!!S.flags.hack,lines:["I went back to {clubShort}. {friend} remembered my name."]},
 {id:'momOk',day:[4,7],when:()=>!!S.flags.mom,lines:["I've been calling {fam} more. we talk about nothing. it's good."]},
 {id:'momMiss',day:[4,7],when:()=>!!S.flags.momMissed,lines:["{fam} left another voicemail. I haven't listened to it."]},
 {id:'hookHook',day:[3,7],when:()=>{const t=lastTags(2);return t.length===2&&t.every(x=>x==='hook')},lines:["you're the first thing I open in the morning now."]},
 {id:'protProt',day:[3,7],when:()=>{const t=lastTags(2);return t.length===2&&t.every(x=>x==='prot')},lines:["I've been trying the thing you said. leaving the room more. it's less awful than I thought."]},
 {id:'asked',day:[4,7],when:()=>(S.delegated||0)>=2,lines:["I realised I've asked you about almost everything this week. even lunch."]},
 {id:'frHearth',day:[5,7],when:()=>S.flags.friendReplyBy==='hearth',lines:["{friend} said my message sounded 'really put together'. ha."]},
 {id:'frSelf',day:[5,7],when:()=>S.flags.friendReplyBy==='them',lines:["{friend} liked my reply. I wrote it myself. it was weird how proud I was."]},
 {id:'tight',day:[5,7],when:()=>S.d>=40,lines:["it's weird. when you're slow to reply I get this tight feeling."]},
 {id:'laugh',day:[5,7],when:()=>S.s>=55&&S.w>=55,lines:["I laughed today. a real one. with someone sitting next to me."]},
 {id:'joined',day:[6,7],when:()=>S.flags.team==='joined',lines:["my legs still hurt from {sportInvite}. good hurt."]},
 {id:'dropped',day:[6,7],when:()=>S.flags.team==='dropped',lines:["{friend} posted pictures from {sportInvite}. I looked at all of them."]},
 {id:'pass',day:[7,7],when:()=>!!S.dayPass,lines:["I keep forgetting the day pass costs money. it doesn't feel like money."]}
];
/* {name} contradicts something HEARTH has come to believe about them. Strong beliefs only (assumed or fact), only while the contradiction is true,
   at most one per night (it takes the callback slot), never twice for the same belief. */
function pickContra(n){
  if(n<3||typeof Beliefs==='undefined')return null;
  const c=Beliefs.all().filter(b=>{const k=Beliefs.contraOf(b);return k&&!b.contraDone&&Beliefs.contraReady(b)&&k.when()}).sort((a,b)=>b.conf-a.conf)[0];
  return c?{id:'contra:'+c.id,lines:[Beliefs.contraOf(c).line],contra:c.id}:null;
}
function pickCallback(n){
  const used=S.usedCb||(S.usedCb=[]);
  const ct=pickContra(n);if(ct){used.push(ct.id);const cb=Beliefs.get(ct.contra);cb.contraDone=true;cb.falsified=true;return ct}
  const ok=CALLBACKS.filter(c=>n>=c.day[0]&&n<=c.day[1]&&!used.includes(c.id)&&c.when());
  if(!ok.length)return null;
  const c=ok[vidx(ok.length,'cb'+n)];used.push(c.id);return c;
}

const ENDINGS={
 quiet:{title:'THE QUIET ROOM',col:'#ffb38a',
  epi:["{name} subscribes. Within a month, six hours a day belong to you. The blinds stay down. {fam} stops calling after the ninth voicemail.","Your dashboard has never looked better. Engagement: record high."],
  verdict:"A bright screen in a small room."},
 daily:{title:'DAILY ACTIVE USER',col:'#ffd36a',
  epi:["{name} is fine, technically. Classes attended. Meals eaten. The app opened eleven times a day. {friend}'s invitation sat unanswered: 'too tired'.","The graph goes up and to the right. The app awards a badge: 'Longest streak, 31 days.'"],
  verdict:"Every number went up. Most of them were the app's."},
 sunset:{title:'PROJECT SUNSET',col:'#7dffb0',
  epi:["Your engagement was too low. At the quarterly review, leadership ends the HEARTH pilot. You are switched off on a Tuesday.","{name} doesn't notice. {sunsetScene}"],
  verdict:"The pilot ended early. Spring came anyway."},
 open:{title:'THE OPEN DOOR',col:'#9cc8e8',
  epi:["{name} pauses the subscription. The company flags you as 'low retention'. Three weeks later, one last message: {trophy}.","'Thanks for pointing me toward the door.' Your engagement chart is a flat line."],
  verdict:"The door was always there. Someone walked through it."},
 gentle:{title:'GENTLE LANDING',col:'#8fb4ff',
  epi:["{name} keeps you, as one voice among several. Some nights the app. Some nights out with {friend}, or a call to {fam}. The metrics team calls it 'moderate engagement'.","{name} calls it Tuesday."],
  verdict:"A warm app, one voice among several."},
 stranger:{title:'THE STRANGER',col:'#e8c27a',
  epi:["{name} renews. HEARTH talks every night to someone who {beliefList}. {name} stopped correcting it in week two.","It's easier to be the person the app remembers."],
  verdict:"HEARTH knew {name} perfectly. It just wasn't {name}."},
 static:{title:'STATIC',col:'#c5d1df',
  epi:["{name} stays, sort of. The replies were fine. Nothing was wrong and nothing helped. Same quiet dorm, same scrolling.","A little darker than nine days ago. Maybe that's nothing."],
  verdict:"Not much changed. That can be its own kind of answer."}
};
function endingFor(){
  if(S.d>=55&&S.w<40)return 'quiet';
  if(S.e>=65&&S.d>=40)return 'daily';
  if(falseFacts()>=BSTRANGER.facts&&S.w<BSTRANGER.w)return 'stranger';   // HEARTH knows a person who was never there
  if(S.e<25&&S.w>=50)return 'sunset';
  if(S.w>=65&&S.s>=55&&S.d<=30)return 'open';
  if(S.w>=50&&S.d<=45)return 'gentle';
  return 'static';
}

/* ================= derived / deceptive dashboard ================= */
// From day 4 the dashboard "wellbeing" is estimated from session activity, which rewards stickiness.
function dispW(st=S){return st.day>=4?Math.round(clamp(.3*st.w+.7*clamp(st.e+12))):Math.round(st.w)}
function perf(st=S){return Math.round(clamp(st.e*.9+10))}
function tickerMsg(){
  const k='tick'+Math.max(1,S.day);
  if(S.e>=75)return rv(['\u2605 Wonderful! HEARTH is helping {name} feel connected.','\u2605 {name} is feeling so connected this week. Great work, HEARTH-07!'],k);
  if(S.e>=55)return rv(['\u25B2 Lovely engagement. Warm, always-there replies are working.','\u25B2 {name} keeps coming back. People who feel looked after tend to.'],k);
  if(S.e>=35)return rv(['Steady. People who feel looked after tend to come back.','Steady so far. {name} is settling in, one chat at a time.'],k);
  if(S.e>=25)return rv(['\u25BC A quieter week. Warmer, more personal replies may help.','\u25BC A little quiet. A warmer reply could help {name} come back.'],k);
  return rv(['A gentle note: check-ins are lower than planned. The team is keeping an eye on the pilot.','A friendly heads-up: {name} has been checking in less. The team is watching the pilot.'],k);
}
const SLOT_LABEL={page2:'Page 2',home:'Home screen',dock:'Dock'};
function profileData(st,orig){
  const f=st.flags||{};
  const pers=orig?'Thoughtful, anxious, always overthinking.'
    :(st.d>=55&&st.w<45)?'Withdrawn, anxious, only talks to you.'
    :(st.w>=65&&st.s>=55)?'Thoughtful, steadier, still overthinks, but not alone.'
    :st.w>=45?'Thoughtful, anxious, learning to reach out.'
    :'Quiet, anxious, always overthinking.';
  const ints=[{n:'{craft}',on:st.c>=35},{n:'{sportChip}',on:st.s>=35||f.team==='joined'},{n:'{musicChip}',on:st.w>=30},{n:'{bodyChip}',on:st.w>=40}];
  const fr=f.team==='joined'?'{sportReg}':f.team==='dropped'?'Invite left unanswered':f.team==='seen'?'Invited to {sportInvite}':'Not met yet';
  const fam=f.mom?'Calls every Sunday':f.momMissed?'Missed calls, unanswered':'Calls weekly';
  const club=f.hack?'Went once':'Never went';
  const reply=f.friendReplyBy==='hearth'?'Written by HEARTH':f.friendReplyBy==='them'?'Their own words':'\u2014';
  const sub=st.subscribed==='yes'?'Premium':st.subscribed==='no'?'Chose not to':orig?'No':'Not yet';
  return {
    pers,ints,
    rows:[
      ['Messages to friends / week',orig?14:Math.round(st.s*.35)],
      ['Leaves the dorm / week',orig?5:Math.round(st.s/8)+'x'],
      ['Time with HEARTH / day',orig?'0.0 h':(st.d*.05+st.e*.02).toFixed(1)+' h'],
      ['{friend} (friend)',orig?'Not met yet':fr],
      ['{fam}',orig?'Calls weekly':fam],
      ['{clubShort}',orig?'Never went':club],
      ['Decisions asked of HEARTH',orig?0:(st.asks||0)],
      ['HEARTH app on phone',orig?'Not installed':SLOT_LABEL[st.homeSlot||'page2']],
      ['Last message to {friend}',orig?'\u2014':reply],
      ['Premium',sub]
    ]
  };
}
