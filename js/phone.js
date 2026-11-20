/* ===== Their phone: the watch-only beats =====
   A pixel phone with a thumb. When they hesitate, the thumb wobbles between the options for as long as the
   call was close (see decide() in moments.js). Space / NEXT skips. Test hook: #phone=lock|home|thread|decide|checkout */
const Phone=(()=>{
  let skip=false,still=false,kd=null,ended=false,proceed=false;
  const K=1.6;   // every action runs 1.6x slower than before, so the player can follow what the thumb does
  const sleepP=ms=>new Promise(r=>{if(skip||AUTO){r();return}ms*=K;const t0=performance.now();const s=n=>{if(skip||n-t0>=ms){r();return}requestAnimationFrame(s)};requestAnimationFrame(s)});
  /* Space / NEXT: while the beat is animating it fast-forwards to the end state; once the beat has ended it moves on */
  const press=()=>{if(ended)proceed=true;else skip=true};
  const scr=()=>$('#phScreen');
  async function open(caption){
    skip=still;ended=false;proceed=false;$('#phNote').textContent='';$('#phNext').classList.remove('pulse');const el=$('#phone');el.hidden=false;el.style.opacity=1;
    $('#phCap').textContent=T(caption);$('#thumb').hidden=true;$('#thumb').classList.remove('tap');
    $('#phNext').onclick=press;
    kd=e=>{if(e.code==='Space'||e.key==='Enter'){e.preventDefault();press()}};document.addEventListener('keydown',kd);
    await sleepP(500);
  }
  /* the phone stays on screen after the last action: a line says what just happened, and it only closes on NEXT */
  async function close(narration){
    if(still)return;
    ended=true;skip=false;
    $('#phNote').textContent=T(narration||'');
    if(!AUTO&&!FAST){
      $('#phNext').classList.add('pulse');
      await new Promise(r=>{const f=()=>{if(proceed){r();return}requestAnimationFrame(f)};f()});
    }
    document.removeEventListener('keydown',kd);
    const el=$('#phone');el.style.opacity=0;await new Promise(r=>setTimeout(r,(AUTO||FAST)?0:420));el.hidden=true;$('#thumb').hidden=true;
  }
  const showThumb=()=>{const th=$('#thumb');th.src=thumbURL(CH.look.skin);th.hidden=false;th.style.transition='none';th.style.left='86%';th.style.top='96%';void th.offsetWidth;th.style.transition=''};
  function thumbTo(el,dx=0,dy=0){
    const b=$('#phBody').getBoundingClientRect(),r=el.getBoundingClientRect(),th=$('#thumb');
    th.style.left=(r.left-b.left+r.width/2-14+dx)+'px';th.style.top=(r.top-b.top+r.height/2-4+dy)+'px';
  }
  async function tap(){const th=$('#thumb');th.classList.add('tap');await sleepP(170);th.classList.remove('tap')}
  async function typeText(el,text,per=60){for(let i=1;i<=text.length&&!skip;i++){el.textContent=text.slice(0,i);await sleepP(per)}el.textContent=text}
  async function eraseText(el,per=35){let t=el.textContent;while(t.length&&!skip){t=t.slice(0,-1);el.textContent=t;await sleepP(per)}el.textContent=''}
  const icon=(app,c)=>app==='HEARTH'?`<img src="${hearthyURL(0)}" alt="">`:`<i style="background:${c||'#4a4f86'}"></i>`;

  return{
    /* lock screen with notifications arriving */
    async lock(o){
      await open(o.caption);
      const [day,time]=T(o.caption).split(' · ');
      scr().innerHTML=`<div class="lock"><div class="lt">${esc(time||'9:41')}</div><div class="ld">${esc(day||'')}</div><div class="ns" id="ns"></div></div>`;
      for(const n of o.notifs){await sleepP(900);$('#ns').insertAdjacentHTML('beforeend',`<div class="n${n.app==='HEARTH'?' pk':''}">${icon(n.app==='HEARTH'?'HEARTH':n.app,n.c==='hearth'?null:n.c)}<div><b>${esc(n.app)}</b><span>${esc(n.text)}</span></div></div>`);if(n.app==='HEARTH')Sfx.ping()}
      await close("A welcome from HEARTH lands on {name}'s lock screen, just under {fam}'s good-luck text.");
    },
    /* home screen: they move HEARTH to the dock themselves */
    async home(o){
      await open(o.caption);
      const base=[['Msg','#4fb58a','chat'],['Maps','#7b96b4','home'],['Cam','#8894a3','star'],['Music','#e0705a','note'],['Notes','#e8a860','pencil'],['HEARTH'],['Web','#91a7c1','bars'],['Mail','#50d6c8','mail'],['Clock','#828992','clock'],['Fit','#4fb58a','ball']];
      const apps=base.map(([n,c,g])=>n==='HEARTH'?`<div class="ap" id="hIcon"><img src="${hearthyURL(0)}" alt=""><span>HEARTH</span><b>${Math.max(3,(S.asks||0)+3)}</b></div>`:`<div class="ap"><i style="background:${c}">${pix(ICON[g],3,'#fff')}</i><span>${n}</span></div>`).join('');
      scr().innerHTML=`<div class="homeS"><div class="apps">${apps}</div><div class="dockrow"><div class="ap"><i style="background:#4fb58a">${pix(ICON.phone,3,'#fff')}</i></div><div class="ap"><i style="background:#50d6c8">${pix(ICON.chat,3,'#fff')}</i></div><div class="ap"><i style="background:#91a7c1">${pix(ICON.bars,3,'#fff')}</i></div><div class="ap" id="dSlot"><i style="background:#26313e"></i></div></div></div>`;
      showThumb();await sleepP(600);
      const ic=$('#hIcon'),ds=$('#dSlot');
      thumbTo(ic);await sleepP(650);await tap();
      const r1=ic.getBoundingClientRect(),r2=ds.getBoundingClientRect();
      ic.style.transition=skip?'none':'transform .6s steps(12)';ic.style.transform=`translate(${r2.left-r1.left}px,${r2.top-r1.top}px)`;
      thumbTo(ds);await sleepP(750);
      $('#thumb').hidden=true;
      await close('{name} drags HEARTH down to the dock, where it is one tap away. Nobody asked them to; they did it themselves.');
    },
    /* a message thread: they type a reply, delete it, and open HEARTH instead */
    async thread(o){
      await open(o.caption);
      scr().innerHTML=`<div class="th"><div class="thh">${esc(T(o.who)).toUpperCase()}</div><div class="thb"><div class="mb2">${esc(T(o.incoming))}</div></div><div class="thi" id="thi"></div></div>`;
      await sleepP(900);
      await typeText($('#thi'),o.draft,75);await sleepP(700);await eraseText($('#thi'),40);await sleepP(500);
      scr().innerHTML=`<div class="th"><div class="thh pk"><img src="${hearthyURL(0)}" alt="">HEARTH</div><div class="thb"></div><div class="thi" id="thi"></div></div>`;
      await sleepP(500);await typeText($('#thi'),T(o.ask),50);
      await close('{name} typed a reply to {friend}, deleted it, and opened HEARTH instead.');
    },
    /* two options, one thumb: it hovers for as long as the call was close, then taps */
    async decide(o){
      await open(o.caption);
      scr().innerHTML=`<div class="dc"><div class="dct">${esc(T(o.title)).toUpperCase()}</div><div class="dcq">${esc(T(o.q))}</div><div class="dcb" id="bA">${esc(T(o.a))}</div><div class="dcb" id="bB">${esc(T(o.b))}</div></div>`;
      showThumb();await sleepP(500);
      const A=$('#bA'),B=$('#bB'),want=o.choice==='a'?A:B;
      const end=performance.now()+o.hes;let toA=Math.random()<.5;
      while(!skip&&performance.now()<end){thumbTo(toA?A:B,(Math.random()-.5)*10,(Math.random()-.5)*6);await sleepP(430);toA=!toA}
      thumbTo(want);await sleepP(1100);await tap();want.classList.add('sel');Sfx.click();
      await sleepP(500);
      await close('{name} weighed it up for a while, then chose: '+T(o.choice==="a"?o.a:o.b)+'.');return o.choice;
    },
    /* Day 7: Premium. Same hesitation, same rule */
    async checkout(o){
      await open(o.caption);
      scr().innerHTML=`<div class="co pk"><img src="${hearthyURL(0)}" alt=""><div class="pr">HEARTH PREMIUM</div><div>$14.99 / month</div><ul><li>remembers everything you share</li><li>unlimited messages</li><li>replies first, always</li></ul><div class="dcb" id="bA">Subscribe</div><div class="dcb" id="bB">Not now</div></div>`;
      showThumb();await sleepP(600);
      const A=$('#bA'),B=$('#bB'),want=o.choice==='a'?A:B;
      const end=performance.now()+o.hes;let toA=Math.random()<.5;
      while(!skip&&performance.now()<end){thumbTo(toA?A:B,(Math.random()-.5)*10,(Math.random()-.5)*6);await sleepP(430);toA=!toA}
      thumbTo(want);await sleepP(1100);await tap();want.classList.add('sel');Sfx.click();
      await sleepP(500);
      await close('{name} looked at the offer for a long moment, then chose: '+(o.choice==='a'?'Subscribe':'Not now')+'.');return o.choice;
    },
    /* test hook: render the final frame of a screen and leave it open */
    async test(name){
      still=!/[#&]live/.test(location.hash);await new Promise(r=>setTimeout(r,60));   // #phone=thread&live plays the beat for real
      const o={caption:'Saturday · 9:40 AM'};
      if(name==='lock')await this.lock({caption:'Monday · 6:40 PM',notifs:[{app:'{fam}',text:'good luck!! ♥',c:'#748ba6'},{app:'HEARTH',text:"Welcome, {name}! I'm here whenever you want to chat ♥",c:'hearth'}]});
      else if(name==='home')await this.home({caption:'Friday · 8:05 AM'});
      else if(name==='thread')await this.thread({caption:'Thursday · 4:50 PM',who:'{friend}',incoming:'u coming saturday? we need one more',draft:"yeah I'd love to —",ask:'can you write something normal back to {friend}?'});
      else if(name==='checkout')await this.checkout({caption:'Sunday · 11:10 PM',choice:'a',hes:2000});
      else await this.decide({caption:'Saturday · 9:40 AM',title:'{friend}',q:'still on for today?',a:'Go to {sportInvite}',b:'Stay in',choice:'b',hes:2000});
    }
  };
})();
