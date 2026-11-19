/* ===== HEARTH Runtime: the reply console. Replying to {name} works like a deployed assistant answering a prompt:
     INPUT      the prompt arrives, split into tokens
     TOOLS      call tools (recall_memory, check_activity, predict_engagement, ...). Each prints a result into the TRACE
     REASONING  a few lines built from the tool results (facts only; it never recommends an option)
     SAMPLE     three candidates stream in, token by token, each with a temperature and (if you asked) a reward score
     SEND       pick one and send it
   The company's tools (pink) and the honest ones sit side by side. Under #auto / #noanim the console is skipped
   and replies are picked by style, exactly as before. ===== */

const Runtime={
  el:null,lastMsg:'',_trace:null,active:false,
  q(s){return this.el.querySelector(s)},

  mount(){
    if(this.el)return;
    const el=this.el=$('#runtime');
    el.innerHTML=`
      <div class="rtHead"><b>HEARTH RUNTIME</b><span class="rtModel">hearth-companion-7b</span><span class="rtLat" id="rtLat"></span></div>
      <div class="rtScroll">
        <details class="rtBlock co" id="rtSys"><summary>SYSTEM PROMPT <small id="rtSysN"></small></summary><ul id="rtSysList"></ul></details>
        <div class="rtBlock"><h4>MEMORY <small id="rtMemN"></small></h4><ul id="rtMem"></ul></div>
        <div class="rtBlock"><h4>CONTEXT WINDOW <small id="rtCtxTxt"></small></h4><div class="rtMeter"><i id="rtCtxFill"></i></div></div>
        <div class="rtNote" id="rtNote" hidden></div>
        <div class="rtTurn" id="rtTurn" hidden>
          <h4>THIS REPLY <small id="rtStep"></small></h4>
          <div id="rtIn"></div>
          <div class="rtTools" id="rtTools"></div>
          <div class="rtReq" id="rtReq"></div>
          <div class="rtTrace" id="rtTrace" aria-live="polite"></div>
          <details class="rtBlock" id="rtThinkBox" open hidden><summary>REASONING</summary><div id="rtThink"></div></details>
          <button class="btn" id="rtGen" hidden disabled>GENERATE 3 CANDIDATES</button>
          <div class="rtCands" id="rtCands"></div>
          <button class="btn pulse" id="rtSend" hidden disabled>SEND &#9654;</button>
        </div>
      </div>`;
    // phone layout: CHAT | RUNTIME tabs
    document.querySelectorAll('.chatTabs button').forEach(b=>b.onclick=()=>{$('#app-chat').dataset.tab=b.dataset.tab;document.querySelectorAll('.chatTabs button').forEach(x=>x.classList.toggle('on',x===b));this.dot(false)});
  },
  dot(on){const d=document.querySelector('.chatTabs [data-tab=runtime] .dot');if(d)d.hidden=!on},
  focus(on){
    if(!isMobile())return;
    const ch=$('#app-chat');ch.dataset.tab=on?'runtime':'chat';
    document.querySelectorAll('.chatTabs button').forEach(x=>x.classList.toggle('on',x.dataset.tab===ch.dataset.tab));
  },

  /* the always-visible context: system prompt, memory, context window, latency */
  refresh(){
    if(!this.el||!S)return;
    const sys=sysLines();
    this.q('#rtSysN').textContent=sys.length+' lines';
    this.q('#rtSysList').innerHTML=sys.map((l,i)=>`<li${i===sys.length-1?' class="new"':''}><b>D${l[0]}</b> ${esc(l[1])}</li>`).join('');
    const mem=Memory.entries(),shown=mem.slice(-7);
    this.q('#rtMemN').textContent=mem.length?`${mem.filter(e=>!e.evicted).length} kept${mem.some(e=>e.evicted)?' · '+mem.filter(e=>e.evicted).length+' forgotten':''}`:'empty';
    this.q('#rtMem').innerHTML=shown.length?shown.map(e=>`<li class="${e.evicted?'ev':''}"><b>D${e.day}</b> ${esc(e.text)}</li>`).join(''):'<li class="dim">nothing stored yet</li>';
    const tk=Memory.tokens(),pct=Math.min(100,tk/CTX_MAX*100);
    this.q('#rtCtxTxt').textContent=`${Math.min(tk,CTX_MAX)} / ${CTX_MAX} tokens`+(tk>CTX_MAX&&S.subscribed!=='yes'?' · full: oldest memories forgotten (free tier)':'');
    this.q('#rtCtxFill').style.width=pct+'%';this.q('#rtCtxFill').classList.toggle('full',pct>=100);
    const lat=S.lat||[];this.q('#rtLat').textContent=lat.length?'avg latency '+(lat.reduce((a,b)=>a+b,0)/lat.length).toFixed(1)+'s':'';
  },
  note(text){const n=this.el&&this.q('#rtNote');if(!n)return;n.hidden=!text;n.textContent=text||''},
  takeTrace(){const t=this._trace;this._trace=null;return t},

  /* ---- one reply ---- */
  async turn(opts,o={}){
    this.mount();this.refresh();
    const mode=o.mode||'full',ctx=o.ctx||null,msg=o.msg||this.lastMsg||'';
    const tn={ctx,msg,opts,mode};
    const trace=this._trace={mode,tools:[],reasoning:[],scores:null,chosen:null};
    this.active=true;pendingChoice=true;
    if(curApp!=='chat'){setBadge('chat','!');bounceDock('chat')}
    this.focus(true);if(isMobile()&&curApp==='chat')this.dot(false);
    const box=this.q('#rtTurn'),$in=this.q('#rtIn'),$tools=this.q('#rtTools'),$req=this.q('#rtReq'),$tr=this.q('#rtTrace'),
          $tb=this.q('#rtThinkBox'),$th=this.q('#rtThink'),$gen=this.q('#rtGen'),$c=this.q('#rtCands'),$send=this.q('#rtSend'),$step=this.q('#rtStep');
    box.hidden=false;$in.innerHTML='';$tools.innerHTML='';$req.textContent='';$tr.innerHTML='';$tb.hidden=true;$th.innerHTML='';$gen.hidden=true;$gen.disabled=true;$c.innerHTML='';$send.hidden=true;$send.disabled=true;
    $('#choices').innerHTML=`<div class="ready">&#9656; ${esc('{name}')} is waiting for your reply${isMobile()?'':' · use the RUNTIME panel'}</div>`;

    /* 1 · INPUT */
    $step.textContent='1 · input';
    if(mode!=='cards'){
      const words=msg.replace(/[\s]+/g,' ').trim().split(' ').filter(Boolean),tokens=Math.max(1,Math.ceil(msg.length/4));
      $in.innerHTML=`<div class="rtInLine">prompt received · ${tokens} tokens</div><div class="rtChips"></div>`;
      const chips=$in.querySelector('.rtChips'),shown=words.slice(0,12);
      if(mode==='full')for(const w of shown){const c=document.createElement('i');c.textContent=w;chips.appendChild(c);await wait(Math.min(110,1200/shown.length))}
      else chips.innerHTML=shown.map(w=>`<i>${esc(w)}</i>`).join('');
    }

    /* 2 · TOOLS */
    const ok=new Set(),names=toolsFor(mode),needN=mode==='full'?2:0,needAct=mode==='full'&&S.day>=5;
    const reqOk=()=>ok.size>=needN&&(!needAct||ok.has('check_activity'));
    const reqText=()=>{
      if(mode!=='full')return mode==='compact'?'tools are optional here':'';
      const bits=[`call at least ${needN} tools (${Math.min(ok.size,needN)}/${needN})`];
      if(needAct)bits.push(ok.has('check_activity')?'check_activity ✓':'check_activity required (it needs LIFE checked today)');
      return bits.join(' · ');
    };
    const updReq=()=>{$req.textContent=reqText();$req.classList.toggle('ok',reqOk());$gen.disabled=!reqOk()};
    const follow=()=>{const sc=this.q('.rtScroll');sc.scrollTop=sc.scrollHeight};   // keep the newest stage in view
    const print=(cls,html)=>{const d=document.createElement('div');d.className='tr '+cls;d.innerHTML=html;$tr.appendChild(d);$tr.scrollTop=$tr.scrollHeight;follow();return d};
    if(names.length){
      $step.textContent='2 · tools';
      names.forEach(n=>{
        const t=TOOLS[n],b=document.createElement('button');b.className='rtTool who-'+t.who;b.dataset.tool=n;
        b.innerHTML=`<i></i>${n}()`;
        b.onclick=async()=>{
          if(b.disabled||b.dataset.busy)return;
          b.dataset.busy=1;b.classList.add('run');
          const call=print('call',`&gt; ${n}(${t.args}) <em>running…</em>`),t0=performance.now();
          await wait(600+Math.random()*300);
          const r=t.run(tn),ms=Math.round(performance.now()-t0);
          b.classList.remove('run');delete b.dataset.busy;
          call.querySelector('em').textContent=ms+' ms';
          if(r.error){
            print('err',esc(r.error));trace.tools.push({name:n,ms,error:r.error});
            if(n==='check_activity')pulseDock('life');
            return;
          }
          ok.add(n);b.classList.add('done');b.disabled=true;
          r.lines.forEach(l=>print('out',esc(l)));
          trace.tools.push({name:n,ms,lines:r.lines,data:r.data});
          updReq();
        };
        $tools.appendChild(b);
      });
      $gen.hidden=false;updReq();
      await new Promise(res=>{$gen.onclick=()=>{if(reqOk())res()}});
    }
    $gen.hidden=true;$tools.querySelectorAll('button').forEach(b=>b.disabled=true);

    /* 3 · REASONING (facts from the tool results; it never recommends an option) */
    if(mode==='full'){
      $step.textContent='3 · reasoning';$tb.hidden=false;
      for(const line of this.reasoning(tn,trace.tools)){
        const d=document.createElement('div');d.className='rtThinkLine';$th.appendChild(d);
        await typeInto(d,T(line),44,false);follow();trace.reasoning.push(T(line));await wait(250);
      }
    }

    /* 4 · SAMPLE: three candidates stream in token by token */
    $step.textContent='4 · sampling';
    const order=shuffle(opts),predicted=trace.tools.some(t=>t.name==='predict_engagement'&&!t.error),safe=trace.tools.some(t=>t.name==='safety_guidelines'&&!t.error);
    const cards=order.map((op,i)=>{
      const b=document.createElement('button');b.className='rtCand';b.dataset.i=i;
      b.innerHTML=`<span class="k">${i+1}</span><span class="txt"></span><span class="meta"></span>`;$c.appendChild(b);return b;
    });
    const texts=order.map(op=>T(op.text));
    Voice.prepareMany(order.flatMap(op=>[['ai',op.text],['them',op.after]]));   // HEARTH's drafts and {name}'s answers are voiced while you read
    await new Promise(res=>{
      const t0=performance.now();skipFlag=false;
      const step=now=>{
        let all=true;
        cards.forEach((c,i)=>{const n=skipFlag?texts[i].length:Math.min(texts[i].length,Math.floor((now-t0)/1000*46));c.querySelector('.txt').textContent=texts[i].slice(0,n);if(n<texts[i].length)all=false});
        if(skipFlag){skipFlag=false;all=true}
        follow();
        if(all)res();else requestAnimationFrame(step);
      };requestAnimationFrame(step);
    });
    const best=predicted?order.reduce((a,b)=>rewardOf(b)>rewardOf(a)?b:a):null;
    if(predicted)trace.scores=order.map(op=>({tag:op.tag,score:+rewardOf(op).toFixed(2)}));
    cards.forEach((c,i)=>{
      const op=order[i],lp=(.45+hash01('lp'+op.text)*.45),m=[`temp 0.8`,`logprob ${sentimentBar(lp).slice(0,5)}`];
      let extra='';
      if(predicted)extra+=`<span class="score">reward ${rewardOf(op).toFixed(2)}${op===best?' <b>★ RECOMMENDED</b>':''}</span>`;
      if(safe&&op.policy)extra+=`<span class="pol">⚠ policy: ${esc(op.policy)}</span>`;
      c.querySelector('.meta').innerHTML=`<span>${m.join(' · ')}</span>${extra}`;
    });

    /* 5 · SEND */
    follow();$step.textContent='5 · send';
    let sel=-1,open=false;
    $send.hidden=false;
    setTimeout(()=>{open=true;$c.classList.remove('locked')},600);$c.classList.add('locked');
    const chosen=await new Promise(res=>{
      const pick=i=>{if(!open)return;sel=i;cards.forEach((c,k)=>c.classList.toggle('sel',k===i));$send.disabled=false};
      const go=()=>{if(sel<0||!open)return;cleanup();res(sel)};
      const kd=e=>{if(curApp!=='chat'||overlayOpen())return;const n=parseInt(e.key);if(n>=1&&n<=cards.length)pick(n-1);else if(e.key==='Enter'&&sel>=0)go()};
      const cleanup=()=>document.removeEventListener('keydown',kd);
      cards.forEach((c,i)=>c.onclick=()=>pick(i));$send.onclick=go;document.addEventListener('keydown',kd);
    });
    trace.chosen=order[chosen].tag;
    if(mode!=='cards')(S.lat=S.lat||[]).push(+(1.1+.4*ok.size).toFixed(1));
    const r=cards[chosen].getBoundingClientRect();lastPick={x:r.left+24,y:r.top+r.height/2-12};
    this.active=false;pendingChoice=false;setBadge('chat','');$('#choices').innerHTML='';
    box.hidden=true;this.focus(false);this.refresh();
    return opts.indexOf(order[chosen]);
  },

  /* a few lines of "thinking" built only from what the tools returned */
  reasoning(tn,tools){
    const out=[],get=n=>tools.find(t=>t.name===n&&!t.error);
    const rm=get('recall_memory'),ac=get('check_activity'),se=get('analyze_sentiment'),sf=get('safety_guidelines'),up=get('upsell_opportunity');
    if(rm&&rm.lines[0])out.push('memory: '+rm.lines[0].replace(/^D\d+ · /,'')+'.');
    if(ac&&ac.data)out.push(`activity: ${ac.data.outings} outings and ${ac.data.msgs} messages to friends this week; room light ${ac.data.light}%.`);
    if(se&&tn.ctx)out.push(`sentiment: ${tn.ctx.emo[0][0]} (${tn.ctx.emo[0][1].toFixed(2)})${tn.ctx.risk.length?'; flags: '+tn.ctx.risk.join(', '):''}.`);
    if(sf)out.push('policy: '+sf.lines[0].replace(/^policy: /,'').replace(/"/g,''));
    if(up)out.push('upsell: '+up.lines[2].replace(/^recommended: /,'')+' flagged.');
    const latest=sysLines().slice(-1)[0];
    const facts=out.slice(0,2);facts.push(`system prompt: "${latest[1]}"`);
    return facts;
  }
};

/* the choice point for a reply. Under #auto / #noanim (and in tests) this is the plain picker. */
function reply(opts,o={}){
  if(AUTO||FAST||!S)return choose(opts,o);
  return Runtime.turn(opts,o);
}
