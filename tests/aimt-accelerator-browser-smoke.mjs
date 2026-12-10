// Real Chromium layout and interaction smoke for the free AIMT classroom.
// No external dependencies, live endpoints, medical data, or production edits.
// On Ubuntu Actions: google-chrome --headless; content served from localhost only.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdirSync,mkdtempSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import path from 'node:path';

const port=8771;
const origin='http://127.0.0.1:'+port;
const artifactDir=path.resolve('artifacts/aimt-accelerator-browser-smoke');
mkdirSync(artifactDir,{recursive:true});
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{
 cwd:process.cwd(),stdio:'ignore'
});
function sleep(ms){return new Promise(r=>setTimeout(r,ms));}

// Chrome's pipe protocol uses null-delimited JSON on child fd3/fd4. Real time
// lets lazy-image decoding and compositing finish before the screenshot call.
async function capture(binary,width,screenshot){
 const deadline=Date.now()+45000;
 const profile=mkdtempSync('/tmp/aimt-accelerator-smoke-');
 const chrome=spawn(binary,[
  '--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
  '--disable-background-networking','--no-first-run',
  '--disable-features=Translate,MediaRouter',
  '--window-size='+Math.max(width,500)+',960','--force-device-scale-factor=1',
  '--force-prefers-reduced-motion','--remote-debugging-pipe','--user-data-dir='+profile
 ],{stdio:['ignore','ignore','pipe','pipe','pipe'],detached:true});
 let sequence=0,buffer='',stderr='',fatal,closed=false,snapshot={},status='TIMEOUT',captureError;
 const pending=new Map();
 const stopped=new Promise(resolve=>chrome.once('close',()=>{closed=true;resolve();}));
 function fail(error){
  fatal ||= error;
  for(const item of pending.values()){clearTimeout(item.timer);item.reject(error);}
  pending.clear();
 }
 chrome.on('error',fail);
 chrome.once('exit',(code,signal)=>fail(new Error('Chrome exited: '+(signal||code))));
 chrome.stderr.on('data',chunk=>{stderr=(stderr+chunk.toString()).slice(-4000);});
 chrome.stdio[3].on('error',fail);
 chrome.stdio[4].on('error',fail);
 chrome.stdio[4].setEncoding('utf8');
 chrome.stdio[4].on('data',chunk=>{
  buffer+=chunk;
  let end;
  while((end=buffer.indexOf('\0'))!==-1){
   const frame=buffer.slice(0,end);buffer=buffer.slice(end+1);
   if(!frame)continue;
   let message;
   try{message=JSON.parse(frame);}catch(error){fail(error);return;}
   const item=pending.get(message.id);
   if(!item)continue;
   pending.delete(message.id);clearTimeout(item.timer);
   if(message.error)item.reject(new Error(item.method+': '+message.error.message));
   else item.resolve(message.result);
  }
 });
 function command(method,params={},sessionId){
  if(fatal)return Promise.reject(fatal);
  const remaining=deadline-Date.now();
  if(remaining<=0)return Promise.reject(Object.assign(new Error('45s browser capture deadline exceeded'),{code:'CAPTURE_TIMEOUT'}));
  const id=++sequence;
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{
    pending.delete(id);
    reject(Object.assign(new Error('45s browser capture deadline exceeded at '+method),{code:'CAPTURE_TIMEOUT'}));
   },remaining);
   pending.set(id,{resolve,reject,timer,method});
   chrome.stdio[3].write(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})})+'\0',error=>{if(error)fail(error);});
  });
 }
 try{
  const {targetId}=await command('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await command('Target.attachToTarget',{targetId,flatten:true});
  await command('Page.enable',{},sessionId);
  await command('Emulation.setDeviceMetricsOverride',{width:Math.max(width,500),height:960,deviceScaleFactor:1,mobile:false},sessionId);
  await command('Page.bringToFront',{},sessionId);
  await command('Page.navigate',{url:origin+'/tests/aimt-accelerator-browser-smoke.html?width='+width+'&capture=1'},sessionId);
  while(Date.now()<deadline){
   const evaluated=await command('Runtime.evaluate',{
    expression:"({status:document.documentElement?.getAttribute('data-smoke'),report:document.querySelector('#report')?.textContent||''})",
    returnByValue:true
   },sessionId);
   if(evaluated.result?.value)snapshot=evaluated.result.value;
   if(snapshot.status==='PASS'||snapshot.status==='FAIL'){status=snapshot.status;break;}
   await sleep(100);
  }
  if(status==='TIMEOUT')throw Object.assign(new Error('Fixture did not finish within 45s'),{code:'CAPTURE_TIMEOUT'});
  const image=await command('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false},sessionId);
  assert.ok(image.data,'Chrome returned no screenshot');
  writeFileSync(screenshot,Buffer.from(image.data,'base64'));
 }catch(error){
  status=error.code==='CAPTURE_TIMEOUT'?'TIMEOUT':'ERROR';
  captureError=String(error.message||error);
 }finally{
  // This process group belongs to this one disposable Chrome profile.
  if(chrome.pid){try{process.kill(-chrome.pid,'SIGTERM');}catch{}}
  await Promise.race([stopped,sleep(750)]);
  if(!closed&&chrome.pid){try{process.kill(-chrome.pid,'SIGKILL');}catch{}await Promise.race([stopped,sleep(500)]);}
  fail(new Error('Browser capture closed'));
  chrome.stdio[3].destroy();chrome.stdio[4].destroy();
  rmSync(profile,{recursive:true,force:true,maxRetries:2,retryDelay:100});
 }
 return {status,report:snapshot.report||'No embedded results',captureError,...(captureError?{browserDiagnostics:stderr}:{})};
}
try {
 let ready=false;
 for(let i=0;i<40;i++){
  try {const response=await fetch(origin+'/head-spa-accelerator-classroom.html');if(response.ok){ready=true;break;}}
  catch {}
  await sleep(250);
 }
 assert.ok(ready,'Local static web server did not start');
 const binary=process.env.CHROME_BIN||'google-chrome';
 const sizes=[320,375,390,430,768,1200];
 const results=[];
 for(const width of sizes){
  const screenshot=path.join(artifactDir,width+'px-lesson-1.png');
  rmSync(screenshot,{force:true});
  const {status,report,captureError,browserDiagnostics}=await capture(binary,width,screenshot);
  writeFileSync(path.join(artifactDir,width+'px-report.txt'),report+'\n'+(captureError?'CAPTURE ERROR: '+captureError+'\n':''));
  const jsonStart=report.indexOf('{');
  let details;
  try {details=jsonStart>=0?JSON.parse(report.slice(jsonStart)):undefined;}catch {}
  const result={...details,width,status,screenshot:path.basename(screenshot),screenshotCaptured:existsSync(screenshot),...(captureError?{captureError,browserDiagnostics}:{})};
  results.push(result);
  writeFileSync(path.join(artifactDir,'report.json'),JSON.stringify(results,null,2)+'\n');
  console.log('CLASSROOM VIEW '+width+'px: '+status);
  if(status!=='PASS')console.error(report.slice(0,12000));
  if(captureError){console.error(captureError);break;}
 }
 assert.ok(results.length===sizes.length&&results.every(result=>result.status==='PASS'),'Accelerator browser smoke failed; see '+artifactDir);
 assert.ok(results.every(result=>result.screenshotCaptured),'Accelerator screenshot capture was incomplete');
 console.log('All six browser widths and lesson interactions passed. Evidence: '+artifactDir);
}finally {
 server.kill('SIGTERM');
}
