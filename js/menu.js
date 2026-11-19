/* ================= menu / title ================= */
function info(html){const el=$('#info');el.innerHTML=`<div class="sheet">${html}<div class="btns"><button class="btn" id="iClose">BACK</button></div></div>`;el.hidden=false;$('#iClose').onclick=()=>{el.hidden=true}}
function buildMenu(){
  const save=store.get('retention_save');
  const items=[['START',()=>launch()]];
  if(save&&save.S&&save.S.ch&&save.done<7)items.push(['CONTINUE',()=>launch(save)]);
  items.push(['SETTINGS',()=>{
    const draw=()=>info(`<h1>SETTINGS</h1>
      <div class="btns"><button class="btn" id="sSnd">SOUND: ${settings.sound?'ON':'OFF'}</button><button class="btn" id="sVoc">VOICES: ${Voice.label()}</button><button class="btn" id="sMus">MUSIC: ${(settings.music||'med').toUpperCase()}</button><button class="btn" id="sGfx">GRAPHICS: ${(settings.gfx||'high').toUpperCase()}</button><button class="btn" id="sAdv">TEXT: ${settings.advance==='auto'?'AUTO':'CLICK TO CONTINUE'}</button><button class="btn" id="sSpd">TEXT SPEED: ${settings.speed===1?'NORMAL':settings.speed>1?'SLOW':'FAST'}</button><button class="btn" id="sIntro">INTRO: ${({first:'FIRST TIME ONLY',always:'ALWAYS',off:'OFF'})[settings.intro||'always']}</button></div>${settings.vmode==='studio'?`<p class="dim sm">${Studio.state==='failed'?'STUDIO voices could not start in this browser, so system voices are used.':'STUDIO uses a neural voice model (about '+KOKORO_MB+' MB, downloaded once).'}</p>`:''}`);
    draw();
    $('#info').onclick=e=>{
      if(e.target.id==='sSnd'){Sfx.setOn(!settings.sound);draw()}
      if(e.target.id==='sAdv'){settings.advance=settings.advance==='auto'?'click':'auto';store.set('retention_settings',settings);draw()}
      if(e.target.id==='sVoc'){Voice.cycle();draw()}
      if(e.target.id==='sMus'){settings.music=({off:'low',low:'med',med:'high',high:'off'})[settings.music||'med'];store.set('retention_settings',settings);Music.setLevel();draw()}
      if(e.target.id==='sGfx'){settings.gfx=(settings.gfx==='low')?'high':'low';store.set('retention_settings',settings);draw()}
      if(e.target.id==='sIntro'){settings.intro=({always:'first',first:'off',off:'always'})[settings.intro||'always'];store.set('retention_settings',settings);draw()}
      if(e.target.id==='sSpd'){settings.speed=settings.speed===1?.5:settings.speed===.5?1.6:1;store.set('retention_settings',settings);draw()}
    };
  }]);
  items.push(['CREDITS',()=>info(`<h1>CREDITS</h1><p>A quiet game about a helpful app and the person who leans on it.</p><p class="dim">Design, writing and pixel art: built in the browser with HTML, CSS and JavaScript. Music and sound are synthesized live with the Web Audio API.</p>`)]);
  items.push(['QUIT',()=>info(`<h1>QUIT</h1><p>You can close the tab whenever you like.</p><p class="dim">The person on the other side of the screen doesn't get that option so easily.</p>`)]);
  const m=$('#menu');m.innerHTML='';let idx=0;
  const btns=items.map(([t,fn],i)=>{const b=document.createElement('button');b.textContent=t;b.onclick=fn;b.onmouseenter=()=>sel(i);m.appendChild(b);return b});
  const sel=i=>{idx=i;btns.forEach((b,k)=>b.classList.toggle('on',k===i))};sel(0);
  document.addEventListener('keydown',e=>{
    if($('#title').hidden||!$('#info').hidden||!$('#gate').hidden)return;
    if(e.key==='ArrowDown'){sel((idx+1)%btns.length);e.preventDefault()}
    else if(e.key==='ArrowUp'){sel((idx+btns.length-1)%btns.length);e.preventDefault()}
    else if(e.key==='Enter'){items[idx][1]()}
  });
}
$('#btnSound').onclick=()=>Sfx.setOn(!settings.sound);
$('#btnSound').textContent='SOUND: '+(settings.sound?'ON':'OFF');
$('#btnVoice').onclick=()=>Voice.cycle();Voice.syncButtons();
buildMenu();

/* "press any key" gate: browsers only allow sound after a gesture, so the title music starts here */
const gate=$('#gate'),hookHash=/(^|[#&])(d=|loadtest|intro|music|phone|lint|boot)/.test(location.hash);
if(hookHash||!settings.sound)gate.hidden=true;
else{
  const go=()=>{if(gate.style.opacity==='0')return;document.removeEventListener('keydown',go);gate.style.opacity=0;setTimeout(()=>{gate.hidden=true},600);Sfx.init();Music.start('title');Voice.warm()};   // the first key press is also when STUDIO voices start downloading
  document.addEventListener('keydown',go);gate.addEventListener('click',go);
}
const _q=new URLSearchParams(location.hash.slice(1));
if(location.hash.includes('lint')){$('#title').hidden=true;gate.hidden=true;runLint()}
else if(location.hash.includes('boot')){CH=newChar();$('#title').hidden=true;gate.hidden=true;bootSequence(CH)}   // test hook: #boot
else if(location.hash.includes('d='))runGame(null,newChar());
else if(location.hash.includes('loadtest')){Sfx.init();Music.to('loading');showLoading(newChar())}
else if(_q.get('music')){Sfx.init();Music.start(_q.get('music')==='loading'?'loading':'title')}
else if(_q.get('phone')){CH=newChar();S=freshState();S.ch=CH;S.day=+(_q.get('day')||5);S.d=+(_q.get('dep')||40);S.homeSlot=_q.get('slot')||'dock';$('#title').hidden=true;Phone.test(_q.get('phone'))}
else if(/intro/.test(location.hash)){const n=+(_q.get('intro')||1);$('#title').hidden=true;playIntro(newChar(),n-1)}
