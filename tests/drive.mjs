import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
const CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT=9333+Math.floor(Math.random()*500);
const dir=mkdtempSync(tmpdir()+'/cdp-');
const proc=spawn(CHROME,['--headless=new','--disable-gpu','--no-sandbox','--autoplay-policy=no-user-gesture-required',`--remote-debugging-port=${PORT}`,`--user-data-dir=${dir}`,'--window-size=1280,800','about:blank'],{stdio:'ignore'});
export const BASE=new URL('../index.html',import.meta.url).href;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let list;for(let i=0;i<50;i++){try{list=await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();if(list.length)break}catch(e){}await sleep(200)}
const ws=new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0;const pend=new Map();const logs=[];
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend.has(d.id)){pend.get(d.id)(d);pend.delete(d.id)}else if(d.method==='Runtime.exceptionThrown')logs.push('EXC '+JSON.stringify(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text).slice(0,300));else if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')logs.push('ERR '+d.params.args.map(a=>a.value||a.description).join(' ').slice(0,300))};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
export const ev=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error('eval: '+JSON.stringify(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text));return r.result.result.value};
export const waitFor=async(expr,ms=30000,label=expr)=>{const t0=Date.now();while(Date.now()-t0<ms){try{if(await ev(expr))return true}catch(e){}await sleep(100)}throw new Error('timeout waiting for '+label)};
export const key=async(k)=>{await send('Input.dispatchKeyEvent',{type:'keyDown',key:k,text:k.length===1?k:undefined,code:k===' '?'Space':k==='Enter'?'Enter':'Digit'+k});await send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code:k===' '?'Space':k==='Enter'?'Enter':'Digit'+k})};
/* click-to-continue mode needs the player: press Space (and BEGIN on the day card) until a condition holds */
export const pump=async(expr,ms=60000,label=expr)=>{const t0=Date.now();while(Date.now()-t0<ms){try{if(await ev(expr))return true}catch(e){}
  try{await ev("(()=>{const g=document.querySelector('#dcGo'),d=document.querySelector('#daycard');if(g&&!g.hidden&&d&&!d.hidden)g.click()})()")}catch(e){}
  await key(' ');await sleep(250)}throw new Error('timeout pumping '+label)};
/* answer one Runtime turn the way a player would: call the required tools, generate, pick, send */
export const answerRuntime=async(pick='1')=>{
  await waitFor("Runtime._trace&&(Runtime._trace.mode==='cards'||document.querySelectorAll('.rtTool').length>0)",20000,'runtime ready');
  const mode=await ev("Runtime._trace&&Runtime._trace.mode");
  const click=n=>ev(`document.querySelector('.rtTool[data-tool="${n}"]')?.click()`);
  if(mode==='full'){
    await click('analyze_sentiment');await sleep(1300);await click('recall_memory');await sleep(1300);
    if(await ev("S.day>=5")){await ev("Checks.complete('life')");await click('check_activity');await sleep(1300)}
  }
  if(mode!=='cards'){
    await waitFor("!document.querySelector('#rtInt').disabled",10000,'INTERPRET enabled');await ev("document.querySelector('#rtInt').click()");
    await waitFor("!document.querySelector('#rtGen').hidden&&!document.querySelector('#rtGen').disabled",40000,'GENERATE enabled');await ev("document.querySelector('#rtGen').click()");
  }
  await waitFor("document.querySelector('#rtStep').textContent.includes('send')&&!document.querySelector('.rtCands').classList.contains('locked')",40000,'send step');
  await sleep(200);await key(pick);await sleep(150);
  await ev("document.querySelector('#rtSend').click()");
  await sleep(300);
};
export const open=async url=>{await send('Runtime.enable');await send('Page.enable');await send('Page.navigate',{url})};
export const done=()=>{try{proc.kill()}catch(e){}try{rmSync(dir,{recursive:true,force:true})}catch(e){}return logs};   // also remove this run's Chrome profile (they pile up otherwise)
process.on('exit',()=>{try{proc.kill()}catch(e){}try{rmSync(dir,{recursive:true,force:true})}catch(e){}});
export {sleep,send};
export const shot=async file=>{const r=await send('Page.captureScreenshot',{format:'png'});(await import('node:fs')).writeFileSync(file,Buffer.from(r.result.data,'base64'))};
