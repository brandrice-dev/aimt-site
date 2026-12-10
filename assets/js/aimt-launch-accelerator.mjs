// AIMT Head Spa Launch Accelerator navigation and export.
// Tool implementations live in aimt-launch-journey-widgets.mjs and are shared
// with independent Free Tools pages. No separate enrollment or grading system.
import {mountAll,currentPlan,savePlan,clearSavedPlan} from './aimt-launch-journey-widgets.mjs?v=20261209-closeout-v1';
import {LESSONS,STORAGE_KEY,appointmentMinutes,renderPlanText,blueprintFromPlan} from './aimt-launch-journey-core.mjs?v=20261209-closeout-v1';

const $=selector=>document.querySelector(selector);
const ids=LESSONS.map(x=>x.id).concat('summary');
let active='scope';
const getPlan=currentPlan;
function lessonReady(id,p=getPlan()){
 if(id==='scope')return !!(p.state&&p.license&&p.licenseStatus&&p.operatingContext&&p.activities.length);
 if(id==='service')return !!(p.serviceFormat&&p.clientPromise&&appointmentMinutes(p));
 if(id==='equipment')return !!(p.space&&p.equipmentSystem&&p.equipmentPriority);
 if(id==='observation')return !!(p.observationAnswer&&p.observationNote);
 if(id==='launch')return !!(p.nextSteps.length===3&&p.nextSteps.every(Boolean)&&p.trainingPriority);
 return false;
}
function refresh(){
 const p=getPlan(),done=LESSONS.filter(l=>p.completed.includes(l.id)&&lessonReady(l.id,p)).length;
 $('#progressNumber').textContent=done+' / 5';
 $('#progressFill').style.width=(done/5*100)+'%';
 document.querySelectorAll('[data-open-lesson]').forEach(btn=>{
  const id=btn.dataset.openLesson;
  btn.classList.toggle('is-active',id===active);
  if(id===active)btn.setAttribute('aria-current','step');else btn.removeAttribute('aria-current');
 });
 document.querySelectorAll('[data-done]').forEach(tag=>{
  const id=tag.dataset.done;
  tag.textContent=p.completed.includes(id)&&lessonReady(id,p)?'✓':'';
  tag.setAttribute('aria-label',tag.textContent?'Completed':'Not yet complete');
 });
 if(active==='summary')refreshSummary();
}
function refreshSummary(){
 const p=getPlan();
 $('#planSummary').textContent=renderPlanText(p);
 const ready=LESSONS.filter(l=>lessonReady(l.id,p)).length;
 $('#summaryIntro').textContent=ready===5
  ?'You have recorded all five early-stage decisions. This is a working plan, not proof of permission or professional service competence. Confirm each unresolved item before acting.'
  :'You have '+ready+' of 5 decision areas documented. The blank areas are worth revisiting, but you can keep this provisional plan now. No readiness or certification is implied.';
}
function openLesson(id,{enter=true,scroll=true}={}){
 if(!ids.includes(id))return;
 if(enter)document.body.classList.add('lj-course-started');
 active=id;
 document.querySelectorAll('[data-lesson]').forEach(section=>{section.hidden=section.dataset.lesson!==id;});
 refresh();
 if(!scroll)return;
 const section=$('[data-lesson="'+id+'"]');
 const heading=section.querySelector('h2');
 if(heading)heading.focus({preventScroll:true});
 // On phones the progress rail appears before the lesson. Scroll to the lesson
 // heading, not the top of the rail, after advancing or revisiting a lesson.
 const compact=window.matchMedia('(max-width:850px)').matches;
 const scrollTarget=compact?(heading||section):$('#course');
 const inset=compact?(window.matchMedia('(min-width:801px)').matches?80:12):12;
 window.scrollTo({top:Math.max(0,scrollTarget.getBoundingClientRect().top+window.scrollY-inset),
  behavior:window.matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
}
function markAndContinue(id){
 const p=getPlan();
 if(lessonReady(id,p)){
  const result=savePlan({completed:[...new Set(p.completed.concat(id))]});
  const label=$('[data-lesson-status="'+id+'"]');if(label)label.textContent=result.saved?'Your lesson decisions are saved. You can revise them later.':'Your lesson decisions are available in this tab. Download or copy your plan before leaving; browser saving is unavailable.';
 }else{
  const label=$('[data-lesson-status="'+id+'"]');
  if(label)label.textContent='Some plan fields are still open. You may continue and return when you have the information.';
 }
 const i=ids.indexOf(id);
 openLesson(ids[Math.min(i+1,ids.length-1)]);
}
function download(name,content,type){
 const blob=new Blob([content],{type});
 const url=URL.createObjectURL(blob);
 const link=document.createElement('a');
 link.href=url;link.download=name;link.style.display='none';
 document.body.appendChild(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('#planStatus').textContent='Your file was generated locally. AIMT has not received your plan content.';
}
async function copyPlan(){
 const value=renderPlanText(getPlan());
 try{await navigator.clipboard.writeText(value);$('#planStatus').textContent='Launch Plan copied.';}
 catch{
  $('#planSummary').parentElement.querySelector('[data-plan-copy-fallback]')?.remove();
  const area=document.createElement('textarea');area.value=value;area.readOnly=true;area.rows=10;area.setAttribute('aria-label','Select and copy your Launch Plan');
  area.dataset.planCopyFallback='';
  $('#planSummary').insertAdjacentElement('afterend',area);area.focus();area.select();
  $('#planStatus').textContent='Clipboard unavailable. Select and copy the text shown below.';
 }
}
mountAll();
document.querySelectorAll('[data-open-lesson]').forEach(btn=>btn.addEventListener('click',()=>openLesson(btn.dataset.openLesson)));
document.querySelectorAll('[data-continue]').forEach(btn=>btn.addEventListener('click',()=>markAndContinue(btn.dataset.continue)));
document.querySelectorAll('[data-back]').forEach(btn=>btn.addEventListener('click',()=>openLesson(btn.dataset.back)));
$('#downloadLaunchPlan').addEventListener('click',()=>download('AIMT-Head-Spa-Launch-Plan.txt',renderPlanText(getPlan()),'text/plain;charset=utf-8'));
$('#downloadBlueprintPlan').addEventListener('click',()=>{
 const data=blueprintFromPlan(getPlan());
 download('AIMT-First-Service-Blueprint-From-Accelerator.json',JSON.stringify(data,null,2),'application/json;charset=utf-8');
});
$('#copyLaunchPlan').addEventListener('click',copyPlan);
$('#printLaunchPlan').addEventListener('click',()=>window.print());
window.addEventListener('beforeprint',refreshSummary);
$('#clearPlan').addEventListener('click',()=>{
 if(!window.confirm('Clear the answers saved for this Free Accelerator on this device? The existing standalone Blueprint and Cost Worksheet will not be deleted.'))return;
 const result=clearSavedPlan();
 if(result.saved){window.location.reload();return;}
 mountAll();openLesson('scope');
 $('#progressNumber').textContent='0 / 5';
 const status=$('[data-lesson-status="scope"]');
 if(status)status.textContent='This tab’s plan was cleared. Browser storage is unavailable, so an older saved copy could not be checked or removed.';
});
window.addEventListener('aimt-launch-plan-change',refresh);
window.addEventListener('focus',refresh);
window.addEventListener('storage',e=>{if(e.key===STORAGE_KEY)refresh();});
// The classroom is a separate route: open immediately at the next unfinished lesson.
const initialPlan=getPlan();
const firstOpen=LESSONS.find(l=>!(initialPlan.completed.includes(l.id)&&lessonReady(l.id,initialPlan)));
openLesson(firstOpen?.id||'summary',{enter:true,scroll:false});

// A small, ungraded decision shows the difference between having a plan
// and making client-specific judgments. It does not store responses or gate progress.
const caseMessages={
 exfoliate:{
  heading:'Review the decision before proceeding.',
  detail:'A visible change and reported stinging are reasons to stop and gather more information, not to choose a different exfoliant automatically. Client preference does not replace suitability, product instructions, or scope.',
  strong:false
 },
 assess:{
  heading:'Strong first decision.',
  detail:'You recognized that discomfort and visible irritation call for more context before selecting any technique. Depending on the findings and your scope, deferring the service and an appropriate referral may be needed. The full certification develops this judgment across more client situations.',
  strong:true
 },
 camera:{
  heading:'A camera cannot make that determination.',
  detail:'Magnification can help describe visible features, but cannot identify a medical condition or determine whether exfoliation is suitable. Intake, symptoms, scope, and the responsible next step still matter.',
  strong:false
 }
};
const practiceCheck=$('#practiceCheck');
const practiceFeedback=$('#practiceFeedback');
if(practiceCheck&&practiceFeedback){
 practiceCheck.addEventListener('click',()=>{
  const choice=document.querySelector('input[name="aimt-case-response"]:checked');
  practiceFeedback.hidden=false;
  if(!choice){
   practiceFeedback.className='lj-case-feedback';
   practiceFeedback.textContent='Choose a response to review the practitioner reasoning.';
   return;
  }
  const result=caseMessages[choice.value];
  if(!result)return;
  practiceFeedback.className='lj-case-feedback '+(result.strong?'is-good':'is-review');
  const heading=document.createElement('strong');
  heading.textContent=result.heading;
  practiceFeedback.replaceChildren(heading,document.createTextNode(result.detail));
  practiceFeedback.scrollIntoView({block:'nearest',behavior:'auto'});
 });
 document.querySelectorAll('input[name="aimt-case-response"]').forEach(input=>input.addEventListener('change',()=>{
  practiceFeedback.hidden=true;
 }));
}
