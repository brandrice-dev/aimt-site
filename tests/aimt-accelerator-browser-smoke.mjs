// Real Chromium layout and interaction smoke for the free AIMT classroom.
// No external dependencies, live endpoints, medical data, or production edits.
// On Ubuntu Actions: google-chrome --headless; content served from localhost only.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import path from 'node:path';

const port=8771;
const origin='http://127.0.0.1:'+port;
const artifactDir=path.resolve('artifacts/aimt-accelerator-browser-smoke');
mkdirSync(artifactDir,{recursive:true});
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{
 cwd:process.cwd(),stdio:'ignore'
});
function sleep(ms){return new Promise(r=>setTimeout(r,ms));}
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
  const flags=[
   '--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
   '--disable-background-networking','--no-first-run',
   '--disable-features=Translate,MediaRouter',
   '--window-size='+Math.max(width,500)+',960',
   '--force-device-scale-factor=1',
   // Use the app's existing instant navigation path for deterministic capture.
   '--force-prefers-reduced-motion',
   '--virtual-time-budget=12000',
   '--screenshot='+screenshot,
   '--dump-dom',
   origin+'/tests/aimt-accelerator-browser-smoke.html?width='+width+'&capture=1'
  ];
  const output=execFileSync(binary,flags,{encoding:'utf8',timeout:45000,
   maxBuffer:8*1024*1024,stdio:['ignore','pipe','ignore']});
  const status=output.match(/<html[^>]*data-smoke="(PASS|FAIL)"/i)?.[1]||'TIMEOUT';
  const report=output.match(/<pre id="report">([\s\S]*?)<\/pre>/i)?.[1]?.replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')||'No embedded results';
  writeFileSync(path.join(artifactDir,width+'px-report.txt'),report+'\n');
  const jsonStart=report.indexOf('{');
  let details;
  try {details=jsonStart>=0?JSON.parse(report.slice(jsonStart)):undefined;}catch {}
  const result={width,status,screenshot:path.basename(screenshot),screenshotCaptured:existsSync(screenshot),...details};
  results.push(result);
  writeFileSync(path.join(artifactDir,'report.json'),JSON.stringify(results,null,2)+'\n');
  console.log('CLASSROOM VIEW '+width+'px: '+status);
  if(status!=='PASS')console.error(report.slice(0,12000));
 }
 assert.ok(results.every(result=>result.status==='PASS'),'Accelerator browser smoke failed; see '+artifactDir);
 assert.ok(results.every(result=>result.screenshotCaptured),'Accelerator screenshot capture was incomplete');
 console.log('All six browser widths and lesson interactions passed. Evidence: '+artifactDir);
}finally {
 server.kill('SIGTERM');
}
