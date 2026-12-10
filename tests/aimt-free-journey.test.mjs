// Offline validation for AIMT's shared Free Tools + Accelerator path.
// Run: node --test tests/aimt-free-journey.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {
 STORAGE_KEY,STATES,LICENSES,STATE_CREDENTIALS,CREDENTIAL_NOTES,LICENSE_STATUSES,CAREER_STAGES,CAREER_STAGE_GUIDANCE,SCOPE_SOURCES,LESSONS,emptyPlan,normalizePlan,writePlan,readPlan,
 appointmentMinutes,pricingResult,scopeResult,equipmentResult,observationFeedback,renderPlanText,blueprintFromPlan
} from '../assets/js/aimt-launch-journey-core.mjs';
import {normalizeBlueprint,BLUEPRINT_FIELDS} from '../assets/js/aimt-first-service-blueprint-core.mjs';
import {SCOPE_EVIDENCE,SCOPE_FINDINGS,SCOPE_RESEARCH_DISCLAIMER,SCOPE_GOVERNMENT_DIRECTORY,evidenceFor,scopeSummary,scopeResearchPath,scopePlainEnglish} from '../assets/js/aimt-scope-evidence.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
function store(){const map=new Map();return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};}
const example={
 version:1,state:'California',license:'Cosmetologist',activities:['wash','scalp','camera'],
 serviceFormat:'focused',audience:'Existing salon guests',clientPromise:'A dedicated calm scalp-care appointment',
 consultMinutes:'15',serviceMinutes:'60',prepMinutes:'10',resetMinutes:'15',adminMinutes:'5',
 space:'station',equipmentSystem:'attachment',equipmentPriority:'supplier',
 equipmentQuestions:'Do replacement parts fit my existing basin?',
 observationAnswer:'visible',observationNote:'I can see light-colored surface material but cannot identify the cause.',
 trainingChecklist:['curriculum','assessment'],nextSteps:['Check board source','Measure appointment','Ask equipment supplier'],
 trainingPriority:'Practice intake questions',completed:['scope','service']
};
test('one shared local plan, without arbitrary properties',()=>{
 const s=store(),saved=writePlan(s,{...example,email:'secret@example.com',client_record:'never'});
 assert.equal(saved.state,'California');
 assert.equal(saved.email,undefined);assert.equal(saved.client_record,undefined);
 assert.equal(readPlan(s).clientPromise,example.clientPromise);
 assert.equal(s.map.size,1);assert.ok(s.map.has(STORAGE_KEY));
});
test('invalid or corrupted state safely resets without throwing',()=>{
 const s=store();s.setItem(STORAGE_KEY,'{invalid');
 assert.deepEqual(readPlan(s),emptyPlan());
 const reset=normalizePlan({version:99,state:'California'});
 assert.equal(reset.state,'');
});
test('state/license and activities are strict whitelists; notes sanitized',()=>{
 const v=normalizePlan({...example,state:'Atlantis',license:'Unknown',activities:['wash','wash','secret'],clientPromise:'<script>Hi</script>'});
 assert.equal(v.state,'');assert.equal(v.license,'');assert.deepEqual(v.activities,['wash']);
 assert.equal(v.clientPromise,'scriptHi/script');
 assert.equal(STATES.length,51);assert.ok(LICENSES.length>4);
});
test('Scope Finder gives sourced findings for precise activity, credential and state — never full service clearance',()=>{
 const p=normalizePlan({...example,operatingContext:'salon'}),r=scopeResult(p);
 assert.ok(r.sources.length>=1);
 assert.match(r.status,/OFFICIAL STATE REFERENCES AVAILABLE/i);
 assert.match(r.inquiry,/California/);
 assert.match(r.inquiry,/Shampooing or washing hair/);
 assert.match(r.inquiry,/salon permit/);
 assert.doesNotMatch(r.inquiry,/you are approved|permission granted/i);
 assert.equal(r.review.findings[0].status,'credential_scope');
 assert.equal(r.review.findings[1].status,'unresolved');
 const unknown=scopeResult({...p,state:'Wyoming'});
 assert.equal(unknown.sources.length,0);
 assert.match(unknown.status,/NO ACTIVITY-SPECIFIC FINDING CITED YET/);
 assert.ok(unknown.review.findings.every(x=>x.status==='unresolved'));
 assert.equal(Object.keys(SCOPE_EVIDENCE).length,6);
 assert.equal(Object.keys(SCOPE_SOURCES).length,6);
});
test('each official finding has exact source records, status code, and credential target',()=>{
 const legalStatuses=new Set(Object.keys(SCOPE_FINDINGS));
 for(const [state,record] of Object.entries(SCOPE_EVIDENCE)){
  assert.ok(record.sources.length>=1,'No sources: '+state);
  const ids=new Set(record.sources.map(x=>x.id));
  assert.equal(ids.size,record.sources.length,'Duplicate source ID: '+state);
  for(const source of record.sources){
   assert.match(source.url,/^https:\/\//);
   assert.ok(/(?:\.gov\/|\.state\.[a-z]{2}\.us\/|palegis\.us\/|publications\.tnsosfiles\.com\/|myfloridalicense\.com\/)/.test(source.url),'Source not on official state/regulator site: '+source.url);
  }
  for(const finding of record.findings){
   assert.ok(legalStatuses.has(finding.status),'Unknown status');
   assert.ok(finding.sourceIds.every(id=>ids.has(id)),state+' has unsupported reference');
   assert.ok(finding.sourceIds.length>0,'Uncited finding');
  }
 }
});
test('individual unlicensed shampoo exceptions do not transfer to massage and styling',()=>{
 const unlicensed='No professional license';
 for(const state of ['Texas','Tennessee','Florida']){
  const r=evidenceFor(state,unlicensed,['wash','scalp-massage','styling']);
  assert.equal(r.findings[0].status,'documented_exemption');
  assert.notEqual(r.findings[1].status,'documented_exemption');
  assert.notEqual(r.findings[2].status,'documented_exemption');
  assert.ok(r.findings[0].limits.length>20);
 }
 const california=evidenceFor('California','Esthetician',['wash','styling','scalp-massage']);
 assert.equal(california.findings[0].status,'outside_credential');
 assert.equal(california.findings[1].status,'outside_credential');
 assert.equal(california.findings[2].status,'credential_scope');
 const texas=evidenceFor('Texas','Esthetician',['wash','styling','scalp-massage']);
 assert.equal(texas.findings[0].status,'documented_exemption');
 assert.equal(texas.findings[1].status,'outside_credential');
 assert.equal(texas.findings[2].status,'credential_scope');
});
test('Pennsylvania licensed-salon obligation and no-advisory-opinion restriction are visible',()=>{
 const r=evidenceFor('Pennsylvania','Esthetician',['wash','scalp','styling']);
 assert.ok(r.findings.every(f=>f.status==='unresolved'));
 assert.match(r.facility,/licensed|inspection/i);
 assert.match(r.nextContact,/cannot issue advisory legal opinions/i);
 const unknown=evidenceFor('Alaska','No professional license',['wash','scalp']);
 assert.equal(unknown.researchDate,null);
 assert.match(unknown.coverage,/No state-specific determination is cited/i);
});
test('Scope Finder keeps exact sources and facilities accessible without repeating them in the primary flow',()=>{
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 for(const token of [
  'sc-context','data-activity-findings','data-source-facility','data-source-reviewed',
  'data-next-contact','data-board-inquiry','scope-save','scope-email-copy',
  'scope-report-copy','data-scope-legal-details','Official sources and detailed rules'
 ])assert.ok(widget.includes(token),'Missing '+token);
 assert.doesNotMatch(widget,/RESEARCH COVERAGE|scope-copy|an approval to offer your full head spa/i);
 assert.doesNotMatch(widget,/you may offer all head spa services|head spa permitted/i);
});
test('scope result clarifies mismatch for massage therapy and unlicensed learner',()=>{
 for(const license of ['Massage therapist','Student / not yet licensed','No professional license']){
  const r=scopeResult({...example,license});
  assert.match(r.note,/right regulator/);
 }
});
test('appointment calculation counts all capacity, not only hands-on time',()=>{
 assert.deepEqual(appointmentMinutes(example),{service:60,total:105,extra:45});
 assert.equal(appointmentMinutes({...example,resetMinutes:''}),null);
 assert.equal(appointmentMinutes({...example,serviceMinutes:'0'}),null);
 assert.equal(appointmentMinutes({...example,serviceMinutes:'-2'}),null);
});
test('Accelerator reuses existing numeric cost calculation and never invents missing values',()=>{
 const blank=pricingResult(example);
 assert.equal(blank.ok,false);
 const priced={...example,products:'12.50',supplies:'2.50',overhead:'9.75',laborHourly:'24',menuPrice:'150'};
 const calc=pricingResult(priced);
 assert.equal(calc.ok,true);assert.equal(calc.minutes,105);
 assert.equal(calc.modeledCost,66.75);assert.equal(calc.modeledDifference,83.25);
 assert.match(renderPlanText(priced),/Modeled service cost: \$66.75/);
 const data=blueprintFromPlan(priced);
 assert.match(data.fields.cost,/\$66.75/);assert.match(data.fields.price,/\$150.00/);
 const optional=pricingResult({...priced,menuPrice:''});
 assert.equal(optional.ok,true);assert.equal(optional.enteredPrice,null);
});
test('equipment planner changes question priorities by environment/system',()=>{
 const portable=equipmentResult({...example,space:'suite',equipmentSystem:'portable'});
 assert.match(portable.questions.join(' '),/tanks|tank capacity/);
 assert.match(portable.questions.join(' '),/landlord/);
 assert.match(portable.caution,/qualified installers/);
 const attached=equipmentResult(example);
 assert.match(attached.questions.join(' '),/dimensions/);
});
test('observation feedback rejects medical diagnoses and hair-growth promises',()=>{
 assert.equal(observationFeedback('visible').correct,true);
 assert.equal(observationFeedback('diagnosis').correct,false);
 assert.equal(observationFeedback('guarantee').correct,false);
 assert.match(observationFeedback('diagnosis').copy,/diagnos/i);
});
test('all five lessons are distinct and the plan avoids false readiness claims',()=>{
 assert.deepEqual(LESSONS.map(x=>x.id),['scope','service','equipment','observation','launch']);
 const text=renderPlanText(example);
 assert.match(text,/AIMT — HEAD SPA LAUNCH PLAN/);
 assert.match(text,/Permission: NOT DETERMINED/);
 assert.match(text,/Installation: NOT VERIFIED/);
 assert.match(text,/105 minutes/);
 assert.doesNotMatch(text,/you are certified|license approved/i);
 assert.doesNotMatch(text,/Experience: Not selected|Board question: Unwritten/);
 assert.match(renderPlanText({...example,licenseQuestions:'Check the exact device rule'}),/Board question: Check the exact device rule/);
});
test('export interoperates with the existing Blueprint v1, without overwriting it',()=>{
 const payload=blueprintFromPlan(example),validated=normalizeBlueprint(payload);
 assert.equal(payload.version,1);
 assert.equal(Object.keys(validated.fields).length,Object.keys(BLUEPRINT_FIELDS).length);
 assert.match(validated.fields.licensing,/California/);
 assert.equal(validated.fields.price,'');
});
const newPages=['head-spa-launch-accelerator.html','head-spa-accelerator-classroom.html','head-spa-scope-finder.html','head-spa-equipment-planner.html','scalp-observation-lab.html'];
test('all course pages are present without promotion to public indexing',()=>{
 // Public routing is owned by the guarded handler tests. Adding every alias
 // to _routes.json would bypass that handler and exceed Cloudflare's limit.
 for(const file of newPages){
  const html=read(file);
  assert.match(html,/<meta name="robots" content="noindex,nofollow/);
  assert.match(html,/aimt-launch-journey\.css/);
  assert.doesNotMatch(html,/<input[^>]*type="file"/i);
 }
});
test('standalone pages and guided lesson import one shared widget implementation',()=>{
 const app=read('head-spa-accelerator-classroom.html'),runner=read('assets/js/aimt-launch-accelerator.mjs');
 const standalone=read('assets/js/aimt-standalone-tool.mjs');
 assert.equal((app.match(/data-aimt-tool="/g)||[]).length,5);
 assert.match(runner,/import \{mountAll,currentPlan,savePlan,clearSavedPlan\} from '\.\/aimt-launch-journey-widgets\.mjs\?v=20261209-closeout-v1'/);
 assert.match(runner,/aimt-launch-journey-core\.mjs\?v=20261209-closeout-v1/);
 assert.match(read('assets/js/aimt-launch-journey-widgets.mjs'),/aimt-launch-journey-core\.mjs\?v=20261209-closeout-v1/);
 assert.match(app,/aimt-accelerator-classroom\.css\?v=20261209-shared-surface/);
 assert.match(app,/aimt-launch-accelerator\.mjs\?v=20261209-closeout-v1/);
 assert.match(standalone,/aimt-launch-journey-widgets\.mjs/);
 for(const p of newPages.slice(2))assert.equal((read(p).match(/data-aimt-tool="/g)||[]).length,1);
});
test('Accelerator uses shared account entry with lessons hidden until access is checked',()=>{
 const html=read('head-spa-accelerator-classroom.html');
 for(const id of ['freeCourseGate','freeCourseTitle','freeCourseAccountEntry','freeCourseSignUp','freeCourseSignIn','freeCourseContent','freeCourseStatus','freeCourseAccessNote','freeCourseAccessMessage','freeCoursePreview','freeCourseRetry','freeCourseCopyLink','freeCourseReturnLink']){
  assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,'Missing or duplicate shared gate element: '+id);
 }
 assert.match(html,/<meta charset="utf-8">\s*<script src="\/assets\/js\/aimt-free-course-boot\.js\?v=20261209"><\/script>/);
 assert.match(html,/id="freeCourseGate" data-course="head-spa-launch-accelerator"/);
 assert.doesNotMatch(html,/id="freeCourseContact"/);
 assert.match(html,/<div id="freeCourseContent" hidden>/);
 assert.match(html,/student-access\.html\?mode=signup&amp;next=head-spa-accelerator-classroom/);
 assert.match(html,/One free AIMT account/);
 assert.match(html,/Your answers save in this browser/);
 const styles=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(x=>x[1]);
 assert.equal(styles.at(-1),'/assets/css/aimt-free-course-access.css?v=20261209');
 const contentEnd=html.indexOf('</div><!-- /freeCourseContent -->');
 const runtime=html.indexOf('<script type="module" src="/assets/js/aimt-launch-accelerator.mjs');
 const access=html.indexOf('<script type="module" src="/assets/js/aimt-free-course-access.mjs');
 assert.ok(contentEnd>html.indexOf('</footer>')&&runtime>contentEnd&&access>runtime);
});
test('both Accelerator entry points match AIMT canonical orbital mark and wordmark',()=>{
 const reference=read('free-tools.html');
 const sym=(html)=>{
  const start=html.indexOf('<symbol id="aimtOrbitalMark"');
  const end=html.indexOf('</symbol>',start);
  return start<0||end<0?null:html.slice(start,end+'</symbol>'.length);
 };
 const source=sym(reference);
 assert.ok(source,'Missing canonical AIMT orbital mark in Free Tools');
 for(const filename of ['head-spa-launch-accelerator.html','head-spa-accelerator-classroom.html']){
  const html=read(filename);
  assert.equal(sym(html),source,filename+' orbital mark geometry differs from canonical AIMT');
  assert.ok(html.includes('href="/assets/css/aimt-public-nav.css"'));
  assert.ok(html.includes('class="aimt-public-nav-mark"'));
  assert.ok(html.includes('<use href="#aimtOrbitalMark"></use>'));
  assert.ok(html.includes('<span class="aimt-public-nav-name">AIMT</span>'));
  assert.ok(!html.includes('class="lj-brand"'));
 }
 for(const style of ['assets/css/aimt-accelerator-landing.css','assets/css/aimt-accelerator-classroom.css']){
  assert.ok(read(style).includes('.lj-top .lj-brand-group{display:flex;align-items:center;gap:12px'));
 }
});
test('new tools do not create new lead capture, network calls, or automated image diagnosis',()=>{
 for(const file of ['assets/js/aimt-launch-journey-core.mjs','assets/js/aimt-launch-journey-widgets.mjs','assets/js/aimt-launch-accelerator.mjs']){
  const s=read(file);
  assert.doesNotMatch(s,/\bfetch\s*\(/);
  assert.doesNotMatch(s,/\/api\/(readiness|free-tools)/);
  assert.doesNotMatch(s,/input[^>]*type=['"]file['"]/);
 }
});
test('hub promotes Accelerator and links to each real, standalone route',()=>{
 const html=read('free-tools.html');
 const paths=['/head-spa-accelerator-classroom','/head-spa-scope-finder','/head-spa-equipment-planner','/scalp-observation-lab','/head-spa-readiness','/head-spa-service-cost','/first-service-blueprint'];
 for(const p of paths)assert.ok(html.includes('href="'+p+'"'),p+' missing');
});


test('real AIMT references appear in the proper lessons and remain clearly contextualized',()=>{
 const lesson=read('head-spa-accelerator-classroom.html');
 const references=[
  'assets/images/marketing/head-spa-service-rinse.webp',
  'assets/images/marketing/approved-aesthetic-service-shot2.png',
  'assets/images/marketing/free-courses/head-spa-treatment-bed-setup.webp',
  'assets/images/marketing/public/consultation-warm-1440.webp',
  'assets/images/marketing/free-courses/scalp-surface-observation.webp',
  'assets/images/marketing/product-proof/lesson-module-04-microscopy-assessment-1x1.webp'
 ];
 for(const asset of references)assert.ok(fs.existsSync(path.join(root,asset)),'Missing approved image '+asset);
 for(const src of references.slice(0,4))assert.ok(lesson.includes('/'+src),'Lesson missing photo '+src);
 const widgets=read('assets/js/aimt-launch-journey-widgets.mjs');
 for(const runtime of ['head-spa-accelerator-classroom.html','head-spa-launch-accelerator.html','head-spa-scope-finder.html','head-spa-equipment-planner.html','scalp-observation-lab.html','assets/js/aimt-launch-journey-widgets.mjs','assets/js/aimt-launch-accelerator.mjs','assets/js/aimt-standalone-tool.mjs','assets/css/aimt-launch-journey.css','assets/css/aimt-accelerator-landing.css','assets/css/aimt-accelerator-classroom.css']){
  assert.doesNotMatch(read(runtime),/\/assets\/images\/course\//,runtime+' must use explicit approved public copies');
 }
 assert.ok(widgets.includes('/'+references[4]),'Shared observation tool missing actual course teaching example');
 assert.match(widgets,/INSIDE AIMT HEAD SPA CERTIFICATION/);
 assert.match(widgets,/not a diagnosis or a certificate of competence/);
 assert.match(widgets,/href="https:\/\/aimtrichology\.com\/head-spa-certification"/);
 assert.match(widgets,/Illustrative course image — not clinical evidence/);
 assert.match(widgets,/lesson-module-04-microscopy-assessment-1x1.webp/);
 assert.doesNotMatch(widgets,/<input[^>]*type="file"/);
});
test('scalp section sells practitioner skill and remains observation-only',()=>{
 const classroom=read('head-spa-accelerator-classroom.html');
 const landing=read('head-spa-launch-accelerator.html');
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 assert.equal(LESSONS.find(x=>x.id==='observation')?.title,'A Closer Look at the Scalp');
 assert.match(classroom,/A Closer Look at the Scalp/);
 assert.match(classroom,/The difference is in the details/);
 assert.match(classroom,/The practitioner difference/);
 assert.match(classroom,/THE SKILL YOU STARTED BUILDING/);
 assert.match(classroom,/Head Spa Certification goes deeper into observation across scalp regions/);
 assert.match(widget,/Learn to notice what matters/);
 assert.match(widget,/Turn what you notice into a better client conversation/);
 assert.match(widget,/not a diagnosis or a certificate of competence/);
 assert.match(landing,/DEVELOP YOUR EYE/);
 assert.doesNotMatch(classroom,/What am I looking at\?/);
});
test('accelerator welcomes estheticians without claiming universal professional scope',()=>{
 const landing=read('head-spa-launch-accelerator.html');
 const classroom=read('head-spa-accelerator-classroom.html');
 assert.match(landing,/esthetician, cosmetologist, or another beauty professional/i);
 assert.match(landing,/What can I offer with my license\?/);
 assert.match(classroom,/Estheticians, cosmetologists, and other beauty professionals/);
 assert.match(classroom,/Being an esthetician does not automatically rule you out of head spa services/);
 assert.match(classroom,/This is a Texas example, not permission/);
 assert.match(classroom,/What can I offer with my license\?/);
 assert.doesNotMatch(classroom,/Imagine an esthetician sees a popular head spa video/);
 assert.ok(LICENSES.includes('Esthetician'));
 assert.equal(LESSONS[0].title,'What can I offer with my license?');
});
test('marketing landing and separate early-access classroom have distinct responsibilities',()=>{
 const landing=read('head-spa-launch-accelerator.html');
 const classroom=read('head-spa-accelerator-classroom.html');
 const nav=read('assets/js/aimt-launch-accelerator.mjs');
 assert.match(landing,/Don't enroll in Head Spa Certification/);
 assert.match(landing,/href="\/head-spa-accelerator-classroom"/);
 assert.doesNotMatch(landing,/data-lesson=|data-aimt-tool=|aimt-launch-accelerator\.mjs/);
 assert.match(classroom,/class="lj-body lj-course-started lj-classroom fc-course-locked"/);
 assert.match(classroom,/href="\/head-spa-launch-accelerator"/);
 assert.match(classroom,/data-lesson="scope"/);
 assert.doesNotMatch(classroom,/Don't enroll in Head Spa Certification|id="startCourse"|id="seeLessons"/);
 assert.match(nav,/const firstOpen=LESSONS\.find/);
 assert.match(nav,/openLesson\(firstOpen\?\.id\|\|'summary',\{enter:true,scroll:false\}\)/);
 assert.doesNotMatch(nav,/\$\('#startCourse'\)|\$\('#backOverview'\)/);
});
test('final client scenario gives real reasoning feedback and never gates progress',()=>{
 const classroom=read('head-spa-accelerator-classroom.html');
 const nav=read('assets/js/aimt-launch-accelerator.mjs');
 const css=read('assets/css/aimt-accelerator-classroom.css');
 for(const token of ['id="practiceCheck"','id="practiceFeedback"','name="aimt-case-response"','Ungraded practice','visible redness']){
  assert.ok(classroom.includes(token),token+' missing');
 }
 assert.match(nav,/const caseMessages=/);
 assert.match(nav,/practiceFeedback\.replaceChildren/);
 assert.match(nav,/practiceFeedback\.hidden=true/);
 assert.match(css,/\.lj-case-feedback\.is-good/);
 assert.match(css,/\.lj-case-feedback\.is-review/);
 assert.match(classroom,/You have the plan\. Now learn how to deliver it/);
 assert.match(classroom,/Head Spa Certification/);
});
test('classroom phone layout keeps every lesson usable without squeezed tabs or reset scroll',()=>{
 const css=read('assets/css/aimt-accelerator-classroom.css');
 const js=read('assets/js/aimt-launch-accelerator.mjs');
 const html=read('head-spa-accelerator-classroom.html');
 assert.match(css,/\.lj-classroom \.lj-step-nav\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.lj-classroom \.lj-step-button\{display:flex/);
 assert.match(css,/min-height:62px/);
 assert.match(css,/\.lj-classroom \.lj-tool select,\.lj-classroom \.lj-tool textarea\{font-size:16px/);
 assert.match(css,/\.lj-classroom \.lj-summary-actions\{display:grid;grid-template-columns:1fr/);
 assert.match(js,/const compact=window\.matchMedia\('\(max-width:850px\)'\)\.matches/);
 assert.match(js,/const scrollTarget=compact\?\(heading\|\|section\):\$\('#course'\)/);
 assert.match(html,/name="aimt-case-response"/);
 assert.match(html,/id="downloadLaunchPlan"/);
 assert.match(html,/id="copyLaunchPlan"/);
});
test('tool card illustrations are accessible and the formerly light pricing card is visually unified',()=>{
 const hub=read('free-tools.html');
 const css=read('assets/css/aimt-free-tools-hub-expansion.css');
 assert.equal((hub.match(/class="ft-tool-illustration"/g)||[]).length,6);
 assert.equal((hub.match(/ft-tool-illustration"[^>]*aria-hidden="true"/g)||[]).length,6);
 assert.match(css,/\.ft-hub \.ft-grid \.ft-tool-card\[data-ft-category=pricing\]/);
 for(const promise of [
  'How do I check my license?',
  'What should I check before buying?',
  'What am I seeing on a scalp?',
  'What does one service cost?',
  'What should I learn next?',
  'How do I plan my first service?'
 ])assert.ok(hub.includes(promise),'Missing simple tool value statement: '+promise);
});

test('new graduates and experienced practitioners receive specific guidance without changing licensing results',()=>{
 const levels=CAREER_STAGES.map(x=>x.key);
 assert.deepEqual(levels,['exploring','new','experienced','offering']);
 const notes=Object.values(CAREER_STAGE_GUIDANCE);
 assert.ok(notes.every(x=>x.length>70));
 const starter=normalizePlan({...example,careerStage:'new'});
 const experienced=normalizePlan({...example,careerStage:'experienced'});
 assert.equal(starter.careerStage,'new');
 assert.equal(experienced.careerStage,'experienced');
 assert.match(renderPlanText(starter),/Early in my career|Newly licensed/i);
 assert.match(renderPlanText(experienced),/Experienced professional/i);
 assert.deepEqual(scopeResult(starter).sources,scopeResult(experienced).sources);
 assert.equal(normalizePlan({...example,careerStage:'unverified'}).careerStage,'');
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 assert.doesNotMatch(widget,/select\('sc-stage',CAREER_STAGES/);
 assert.doesNotMatch(widget,/data-stage-guidance/);
 const hub=read('free-tools.html');
 assert.match(hub,/New to beauty or already serving clients\?/);
});
test('correct decisions use canonical AIMT success green, while unsafe answers are distinct',()=>{
 const css=read('assets/css/aimt-launch-journey.css');
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 const shell=read('assets/css/cadence-shell.css');
 assert.match(shell,/--aimt-success, #3a5a3a/);
 assert.match(css,/\.lj-feedback\.is-correct/);
 assert.match(css,/--aimt-success,#3a5a3a/);
 assert.match(css,/--aimt-success-light,#e8ede8/);
 assert.match(css,/\.lj-feedback\.is-incorrect/);
 assert.match(widget,/feedbackState\(fb,input.value==='define'\)/);
 assert.match(widget,/feedbackState\(fb,x.value==='verify'\)/);
 assert.match(widget,/feedbackState\(el,fb.correct\)/);
});
test('Next Move package uses authentic AIMT product proof and keeps founder bonus conditional',()=>{
 const app=read('head-spa-accelerator-classroom.html');
 const official=read('assets/js/aimt-next-step-offer.js');
 assert.match(app,/id="nextStepOffer"/);
 assert.match(app,/data-bundle-photo-slot="owner-approved"/);
 assert.match(app,/aimt-get-better-faster-bundle.webp/);
 assert.match(app,/consultation-warm-1440\.webp/);
 assert.match(app,/Behind an intentional head spa experience are closer observations/);
 assert.match(app,/lj-next-move-bundle-image/);
 assert.match(app,/width="480" height="480"/);
 assert.match(app,/Get Better\. Faster/);
 assert.doesNotMatch(app,/approved-service-timer1\.webp/);
 const bundleStyle=read('assets/css/aimt-accelerator-classroom.css');
 assert.match(bundleStyle,/\.lj-classroom \.lj-next-move-proof\{[^}]*aspect-ratio:1\/1/);
 assert.match(bundleStyle,/\.lj-classroom \.lj-next-move-bundle-image\{[^}]*object-fit:contain/);
 assert.doesNotMatch(app,/lj-next-move-sidekick-image/);
 assert.match(app,/First-Service Blueprint/);
 assert.match(app,/href="https:\/\/aimtrichology\.com\/head-spa-certification"/);
 assert.match(app,/bonus availability is checked only at live enrollment/);
 assert.match(app,/Smart Service Sidekick/);
 assert.match(app,/Practitioner Resource Library/);
 assert.match(app,/data-next-step-founder hidden/);
 assert.match(app,/data-next-step-availability hidden/);
 assert.doesNotMatch(app,/<script src="\/assets\/js\/aimt-next-step-offer\.js"/);
 assert.match(official,/remaining>0/);
 assert.match(official,/data\.capacity===5/);
 assert.doesNotMatch(app,/your_next_move_aimt_launch_bundle/);
 assert.ok(fs.existsSync(path.join(root,'assets/images/marketing/public/consultation-warm-1440.webp')));
 assert.ok(fs.existsSync(path.join(root,'assets/images/marketing/aimt-get-better-faster-bundle.webp')));
});


test('license verification is an official outbound step, not AIMT credential validation',()=>{
 const options=LICENSE_STATUSES.map(x=>x.key);
 assert.deepEqual(options,['active_here','licensed_elsewhere','pending_or_expired','none','unsure']);
 for(const [state,record] of Object.entries(SCOPE_EVIDENCE)){
  assert.ok(record.licenseLookup?.url,'Missing official portal in '+state);
  assert.match(record.licenseLookup.url,/^https:\/\//);
  assert.ok(evidenceFor(state,'Cosmetologist',['wash']).licenseLookup?.url);
 }
 const other=scopeResult({...example,licenseStatus:'licensed_elsewhere'});
 assert.match(other.licenseStatusNote,/out-of-state license does not automatically authorize/i);
 const pending=scopeResult({...example,licenseStatus:'pending_or_expired'});
 assert.match(pending.licenseStatusNote,/not proof of current authorization/i);
 assert.equal(normalizePlan({...example,licenseStatus:'definitely good'}).licenseStatus,'');
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 assert.match(widget,/select\('sc-status',LICENSE_STATUSES/);
 assert.match(widget,/data-license-lookup/);
 assert.match(widget,/Check license on state website/);
 assert.doesNotMatch(widget,/type="file"|name="license_number"|name="licenseNumber"/);
});
test('New York findings cite current law and the agency web chart instead of an unverified older PDF',()=>{
 const ny=SCOPE_EVIDENCE['New York'];
 assert.ok(ny.sources.some(x=>x.url==='https://dos.ny.gov/med-spa-procedure-licensure-chart'&&x.date==='2026-11-12'));
 assert.ok(ny.sources.some(x=>x.id==='ny-law'&&x.url==='https://dos.ny.gov/appearance-enhancement-law-0'));
 assert.ok(!ny.sources.some(x=>x.url.includes('ae-licensees-procedural-service-determinations')));
 assert.ok(evidenceFor('New York','Esthetician',['styling']).findings[0].sources.some(x=>x.id==='ny-law'));
 assert.ok(ny.findings.length>0,'NY official scope pages now have narrow source-backed findings');
 assert.equal(evidenceFor('New York','Massage therapist',['bodywork']).findings[0].status,'unresolved');
});

test('source-backed review can be copied as one actionable research record without collecting identity data',()=>{
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 assert.match(widget,/Copy full research report/);
 assert.match(widget,/AIMT \/ HEAD SPA LICENSE & SCOPE RESEARCH NOTES/);
 assert.match(widget,/Explanation:/);
 assert.match(widget,/PUBLIC LICENSE SEARCH:/);
 assert.match(widget,/No result confirms an entire head spa service/);
 assert.doesNotMatch(widget,/name="licenseNumber"|name="birthdate"|name="license_number"/i);
});


const SCOPE_SCENARIOS=[
 ['CA esthetician shampoo restriction','California','Esthetician','wash','outside_credential'],
 ['CA esthetician cosmetic scalp','California','Esthetician','scalp','credential_scope'],
 ['CA esthetician scalp massage','California','Esthetician','scalp-massage','credential_scope'],
 ['CA hairstylist hair styling','California','Hairstylist','styling','credential_scope'],
 ['CA unlicensed shampoo','California','No professional license','wash','licensed_role_required'],
 ['CA unlicensed scalp exfoliation','California','No professional license','scalp','unresolved'],
 ['TX no license shampoo','Texas','No professional license','wash','documented_exemption'],
 ['TX no license scalp massage','Texas','No professional license','scalp-massage','licensed_role_required'],
 ['TX esthetician scalp cleansing','Texas','Esthetician','scalp','credential_scope'],
 ['TX esthetician hair styling','Texas','Esthetician','styling','outside_credential'],
 ['TX Class A barber hair styling','Texas','Class A Barber','styling','credential_scope'],
 ['TX generic barber hair styling','Texas','Barber','styling','unresolved'],
 ['TX operator hair styling','Texas','Cosmetology Operator','styling','credential_scope'],
 ['TN no license shampoo','Tennessee','No professional license','wash','documented_exemption'],
 ['TN no license hair styling','Tennessee','No professional license','styling','licensed_role_required'],
 ['TN esthetician scalp massage','Tennessee','Esthetician','scalp-massage','credential_scope'],
 ['TN esthetician hair styling','Tennessee','Esthetician','styling','outside_credential'],
 ['TN Master Barber hair styling','Tennessee','Master Barber','styling','credential_scope'],
 ['TN generic barber hair styling','Tennessee','Barber','styling','unresolved'],
 ['FL no license shampoo','Florida','No professional license','wash','documented_exemption'],
 ['FL no license hair styling','Florida','No professional license','styling','licensed_role_required'],
 ['FL Facial Specialist scalp massage','Florida','Facial Specialist','scalp-massage','credential_scope'],
 ['FL Facial Specialist cosmetic scalp','Florida','Facial Specialist','scalp','credential_scope'],
 ['FL Facial Specialist hair styling','Florida','Facial Specialist','styling','outside_credential'],
 ['FL Full Specialist styling','Florida','Full Specialist','styling','outside_credential'],
 ['FL cosmetologist styling','Florida','Cosmetologist','styling','credential_scope'],
 ['PA supervised shampoo exemption','Pennsylvania','No professional license','wash','conditional_exemption'],
 ['PA cosmetologist hair wash','Pennsylvania','Cosmetologist','wash','credential_scope'],
 ['PA barber scalp massage','Pennsylvania','Barber','scalp-massage','credential_scope'],
 ['PA esthetician scalp services unclear','Pennsylvania','Esthetician','scalp','unresolved'],
 ['NY cosmetologist hair wash','New York','Cosmetologist','wash','credential_scope'],
 ['NY cosmetologist cosmetic scalp','New York','Cosmetologist','scalp','credential_scope'],
 ['NY esthetician hair styling','New York','Esthetician','styling','outside_credential'],
 ['NY no license styling','New York','No professional license','styling','licensed_role_required'],
 ['NY licensed MT therapeutic massage classification','New York','Massage therapist','bodywork','unresolved'],
 ['Unmapped state defaults safely','Alaska','No professional license','wash','unresolved']
];
for(const [label,state,license,activity,expected] of SCOPE_SCENARIOS){
 test('scope scenario: '+label,()=>{
  const record=evidenceFor(state,license,[activity]);
  assert.equal(record.findings.length,1);
  assert.equal(record.findings[0].status,expected);
  if(expected!=='unresolved'){
   assert.ok(record.findings[0].sources.length>0, 'No source for '+label);
   assert.ok(record.findings[0].sources.every(x=>x.url.startsWith('https://')));
  }
  assert.ok(!('canPerformHeadSpa' in record));
 });
}
test('six-state license selector shows exact board credential names',()=>{
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 assert.ok(widget.includes('refreshCredentials'));
 assert.ok(widget.includes('STATE_CREDENTIALS[st.value]'));
 assert.ok(widget.includes('CREDENTIAL_NOTES[st.value]'));
 for(const [state,allowed] of Object.entries(STATE_CREDENTIALS)){
  assert.ok(allowed.length>=6, 'Few credential options for '+state);
  for(const label of allowed) assert.ok(LICENSES.includes(label), 'Unknown credential '+label);
 }
 assert.ok(!STATE_CREDENTIALS.Florida.includes('Esthetician'), 'Florida should use Facial Specialist registration');
 assert.ok(STATE_CREDENTIALS.Texas.includes('Class A Barber'));
 assert.ok(STATE_CREDENTIALS.Tennessee.includes('Master Barber'));
});
test('unlicensed Pennsylvania shampoo exception remains conditional, not a general permission',()=>{
 const result=scopeResult({...example,state:'Pennsylvania',license:'No professional license',
   licenseStatus:'none',operatingContext:'independent',activities:['wash','scalp-massage']});
 assert.equal(result.review.findings[0].status,'conditional_exemption');
 assert.equal(result.review.findings[1].status,'unresolved');
 assert.match(result.review.findings[0].limits,/not permission|NOT permission/i);
 assert.match(result.review.findings[0].summary,/supervis/i);
 assert.match(result.review.facility,/licensed|inspection/i);
});


test('plain-language summaries never clear an entire head spa, even when one step is exempt',()=>{
 const cases=[
  [evidenceFor('Florida','No professional license',['wash']),/individual license exemption/i],
  [evidenceFor('Texas','No professional license',['wash','styling']),/One step is exempt; other steps have licensing requirements/i],
  [evidenceFor('Pennsylvania','No professional license',['wash']),/narrow exception/i],
  [evidenceFor('New York','Esthetician',['scalp']),/Here’s how to confirm the rules for your service/i],
  [evidenceFor('Alaska','Cosmetologist',['wash']),/Here’s how to confirm the rules for your service/i],
  [evidenceFor('California','Esthetician',['wash','styling']),/another professional credential/i]
 ];
 for(const [review,expected] of cases){
  const summary=scopeSummary(review);
  assert.match(summary.headline,expected);
  assert.equal(summary.wholeServiceCleared,false);
  assert.equal(summary.total,review.findings.length);
  assert.equal(Object.values(summary.counts).reduce((x,y)=>x+y,0),review.findings.length);
 }
});
test('mixed licensed-esthetician findings start with supported services without concealing restrictions',()=>{
 const mixed=evidenceFor('California','Esthetician',['scalp','scalp-massage','wash','styling','camera']);
 const headline=scopeSummary(mixed);
 const plain=scopePlainEnglish(mixed);
 assert.equal(headline.tone,'mixed');
 assert.match(headline.headline,/covered activities and credential limits/i);
 assert.match(headline.message,/support some selected cosmetic services/i);
 assert.equal(headline.counts.credential_scope,2);
 assert.equal(headline.counts.outside_credential,2);
 assert.equal(headline.counts.unresolved,1);
 assert.equal(headline.wholeServiceCleared,false);
 assert.equal(plain.items[0].id,'credential_scope');
 assert.equal(plain.items[0].tone,'supported');
 assert.equal(plain.items[1].id,'outside_credential');
 assert.equal(plain.items[1].tone,'restricted');
 assert.match(plain.next.label,/review the step with separate requirements/i);
 assert.match(plain.next.href,/barbercosmo\.ca\.gov/);
 const allRestricted=scopeSummary(evidenceFor('California','Esthetician',['wash','styling']));
 assert.equal(allRestricted.tone,'restricted');
 assert.match(allRestricted.headline,/another professional credential/i);
 const classroom=read('head-spa-accelerator-classroom.html');
 assert.match(classroom,/applicable license, exemption, and workplace requirements/);
});
test('no cross-state citations or duplicate source identifiers in registry',()=>{
 for(const [state,record] of Object.entries(SCOPE_EVIDENCE)){
  const ids=new Set(record.sources.map(x=>x.id));
  const seen=new Set();
  for(const f of record.findings){
   const key=f.activity+'|'+f.license;
   assert.ok(!seen.has(key),'Duplicate rule in '+state+': '+key);
   seen.add(key);
   for(const id of f.sourceIds)assert.ok(ids.has(id),'Foreign or missing source in '+state+': '+id+' for '+key);
  }
 }
});


test('Pennsylvania cosmetologist sees covered services first, not seven scary verification warnings',()=>{
 const selections=['wash','scalp','scalp-massage','bodywork','styling','camera','wet'];
 const review=evidenceFor('Pennsylvania','Cosmetologist',selections);
 assert.deepEqual(review.findings.map(x=>x.status),[
  'credential_scope','credential_scope','credential_scope','credential_scope','credential_scope',
  'implementation_review','implementation_review'
 ]);
 const summary=scopeSummary(review);
 assert.match(summary.headline,/Your license category covers core cosmetic services/i);
 assert.equal(summary.counts.credential_scope,5);
 assert.equal(summary.counts.implementation_review,2);
 assert.equal(summary.counts.unresolved,0);
 assert.equal(summary.counts.outside_credential,0);
 assert.equal(summary.wholeServiceCleared,false);
 assert.doesNotMatch(summary.headline+summary.message,/not allowed|prohibited|probably|more verification required/i);
 const scalp=review.findings.find(x=>x.activity==='scalp');
 assert.match(scalp.summary,/scalp.*cleansing|cleansing.*scalp/i);
 assert.ok(scalp.sources.some(x=>x.url.includes('palegis.us')));
 const upper=review.findings.find(x=>x.activity==='bodywork');
 assert.match(upper.limits,/therapeutic/i);
 const machine=review.findings.find(x=>x.activity==='wet');
 assert.ok(machine.sources.some(x=>x.url.includes('s7.92.html')));
});
test('unresearched is clearly an AIMT evidence gap, not a restriction',()=>{
 const pa=evidenceFor('Pennsylvania','Esthetician',['scalp','camera']);
 const alaska=evidenceFor('Alaska','Cosmetologist',['wash']);
 for(const report of [pa,alaska]){
  const summary=scopeSummary(report);
  assert.match(summary.headline,/Here’s how to confirm the rules for your service/i);
  assert.match(summary.message,/not.*prohibited|does not mean/i);
  assert.equal(summary.counts.licensed_role_required,0);
  assert.equal(summary.counts.outside_credential,0);
 }
 const registry=read('assets/js/aimt-scope-evidence.mjs');
 assert.match(registry,/Find the rule for this exact step/);
 assert.match(registry,/not evidence the activity is prohibited/);
});


test('AIMT scope status colors use canonical paid-course green/red and do not mark unknown as wrong',()=>{
 const stylesheet=read('assets/css/aimt-launch-journey.css');
 const canonical=read('assets/css/cadence-shell.css');
 assert.match(canonical,/--aimt-success,\s*#3a5a3a/);
 assert.match(canonical,/--aimt-error,\s*#7a3030/);
 for(const status of ['credential_scope','documented_exemption']){
  assert.match(stylesheet,new RegExp('\\.lj-evidence-card\\[data-scope-status="'+status+'"\\]'));
 }
 for(const status of ['outside_credential','licensed_role_required']){
  assert.match(stylesheet,new RegExp('\\.lj-evidence-card\\[data-scope-status="'+status+'"\\]'));
 }
 assert.match(stylesheet,/\.lj-scope-quick\[data-scope-tone="supported"\]/);
 assert.match(stylesheet,/\.lj-scope-quick\[data-scope-tone="restricted"\]/);
 assert.match(stylesheet,/\.lj-evidence-card\[data-scope-status="?unresolved"?\]/);
 assert.match(stylesheet,/\.lj-evidence-card\[data-scope-status="?conditional_exemption"?\]/);
 assert.match(stylesheet,/var\(--aimt-success,#3a5a3a\)/);
 assert.match(stylesheet,/var\(--aimt-error,#7a3030\)/);
 assert.match(stylesheet,/var\(--aimt-success-light,#e8ede8\)/);
 assert.match(stylesheet,/var\(--aimt-error-light,#f0e8e8\)/);
 const supported=scopeSummary(evidenceFor('Pennsylvania','Cosmetologist',['wash','scalp','scalp-massage','styling','camera','wet']));
 assert.equal(supported.tone,'supported');
 assert.equal(supported.wholeServiceCleared,false);
 assert.equal(scopeSummary(evidenceFor('Texas','No professional license',['wash'])).tone,'supported');
 assert.equal(scopeSummary(evidenceFor('California','Esthetician',['wash'])).tone,'restricted');
 assert.equal(scopeSummary(evidenceFor('Pennsylvania','No professional license',['wash'])).tone,'caution');
 assert.equal(scopeSummary(evidenceFor('Alaska','Cosmetologist',['wash'])).tone,'unknown');
 assert.equal(scopeSummary(evidenceFor('New York','Esthetician',['scalp'])).tone,'unknown');
 assert.notEqual(scopeSummary(evidenceFor('Texas','No professional license',['wash','styling'])).tone,'supported');
});
test('research-only limitation is clear in standalone and Accelerator and follows copied findings',()=>{
 assert.match(SCOPE_RESEARCH_DISCLAIMER,/Educational research only/);
 assert.match(SCOPE_RESEARCH_DISCLAIMER,/does not provide legal advice/);
 assert.match(SCOPE_RESEARCH_DISCLAIMER,/does not.*verify your individual license/);
 assert.match(SCOPE_RESEARCH_DISCLAIMER,/guarantee.*complete or current/);
 assert.match(SCOPE_RESEARCH_DISCLAIMER,/qualified licensing attorney/);
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 assert.match(widget,/For research only/);
 assert.match(widget,/SCOPE_RESEARCH_DISCLAIMER/);
 assert.match(widget,/data-scope-tone="neutral"/);
 assert.match(widget,/dataset\.scopeTone=quick\.tone/);
 assert.match(widget,/SCOPE_RESEARCH_DISCLAIMER/);
 assert.match(widget,/For research only/);
 const standalone=read('head-spa-scope-finder.html');
 const accelerator=read('head-spa-accelerator-classroom.html');
 assert.match(standalone,/data-aimt-tool="scope"/);
 assert.match(accelerator,/data-aimt-tool="scope"/);
 assert.doesNotMatch(widget,/permission granted|head spa cleared for practice/i);
});


test('Scope Finder screenshot regression: selected inputs are neutral, supported cards green, restrictions red',()=>{
 const css=read('assets/css/aimt-scope-finder-status.css');
 const base=read('assets/css/aimt-launch-journey.css');
 const shell=read('assets/css/cadence-shell.css');
 assert.match(shell,/--aimt-success,\s*#3a5a3a/);
 assert.match(shell,/--aimt-error,\s*#7a3030/);
 assert.match(base,/accent-color:#7b4d54/,'Base shared style can be burgundy but Scope Finder must override it');
 assert.match(css,/\.lj-tool\[data-aimt-tool="scope"\] input\[type=checkbox\]/);
 assert.match(css,/accent-color:var\(--scope-ink\)/);
 assert.match(css,/\.lj-tool\[data-aimt-tool="scope"\] \.lj-check:has\(input:checked\)/);
 assert.match(css,/background:#f1eee9/);
 assert.doesNotMatch(css,/(?:\.lj-check:has\(input:checked\)[\s\S]{0,110}background:var\(--scope-error)/);
 for(const key of ['credential_scope','documented_exemption']){
  assert.ok(css.includes('data-scope-status="'+key+'"'));
 }
 assert.match(css,/background:var\(--scope-success-light\)/);
 assert.match(css,/border-left:4px solid var\(--scope-success\)/);
 for(const key of ['outside_credential','licensed_role_required']){
  assert.ok(css.includes('data-scope-status="'+key+'"'));
 }
 assert.match(css,/background:var\(--scope-error-light\)/);
 assert.match(css,/border-left:4px solid var\(--scope-error\)/);
 assert.match(css,/\.lj-tool\[data-aimt-tool="scope"\] \.lj-license-lookup-link/);
 assert.match(css,/color:var\(--scope-ink\)!important/);
 assert.match(css,/\.lj-tool\[data-aimt-tool="scope"\] \.lj-evidence-refs a/);
 for(const page of ['head-spa-scope-finder.html','head-spa-accelerator-classroom.html']){
  const html=read(page);
  const original=html.indexOf('aimt-launch-journey.css?v=20261209-closeout-v1');
  const override=html.indexOf('aimt-scope-finder-status.css?v=20261113-final-scope');
  assert.ok(original>0&&override>original,'Scope style must load after base with a fresh URL: '+page);
  assert.match(html,/class="lj-tool" data-aimt-tool="scope"/);
 }
});


test('when none of the activities has a verified state-specific interpretation, give useful next steps',()=>{
 const review=evidenceFor('Alaska','Cosmetologist',['wash','scalp','scalp-massage','bodywork','styling','camera','wet']);
 const quick=scopeSummary(review);
 const route=scopeResearchPath(review);
 assert.equal(quick.tone,'unknown');
 assert.equal(quick.total,7);
 assert.equal(quick.counts.unresolved,7);
 assert.match(quick.headline,/how to confirm the rules for your service/i);
 assert.doesNotMatch(quick.headline+/ /+quick.message,/AIMT has not finished|7 AIMT research gaps|state does not provide/i);
 assert.match(quick.message,/does not mean.*prohibited/i);
 assert.equal(route.hasStateSources,false);
 assert.equal(route.startingPoint.url,'https://www.usa.gov/state-governments');
 assert.equal(SCOPE_GOVERNMENT_DIRECTORY.url,route.startingPoint.url);
 assert.match(route.startingPoint.detail,/Alaska/);
 assert.equal(route.questions.length,7);
 assert.match(route.questions[0].question,/shampooing/i);
 assert.match(route.questions[6].question,/sanitation|plumbing/i);
 assert.deepEqual(route.steps.map(x=>x.title),[
  'Locate the governing licensing rules',
  'Match your exact credential to the activities',
  'Check the workplace and equipment',
  'Keep the source or ask for a rule citation'
 ]);
 assert.equal(quick.wholeServiceCleared,false);
 const result=scopeResult({...example,state:'Alaska',license:'Cosmetologist',activities:['wash','scalp','wet'],operatingContext:'suite'});
 assert.match(result.inquiry,/I have a few specific questions/);
 assert.match(result.inquiry,/Does this credential cover shampooing/);
 assert.match(result.inquiry,/What sanitation, plumbing/);
 assert.doesNotMatch(result.inquiry,/license approved|permission granted/i);
});
test('when only one or two activities lack findings, preserve cited results and offer a narrower source path',()=>{
 const review=evidenceFor('California','Esthetician',['wash','camera']);
 const quick=scopeSummary(review);
 const route=scopeResearchPath(review);
 assert.equal(quick.counts.outside_credential,1);
 assert.equal(quick.counts.unresolved,1);
 assert.equal(quick.tone,'restricted');
 assert.equal(route.hasStateSources,true);
 assert.ok(route.startingPoint.url.includes('barbercosmo.ca.gov'));
 assert.equal(route.questions.length,1);
 assert.equal(route.questions[0].activity,'camera');
 assert.equal(quick.wholeServiceCleared,false);
 const supported=evidenceFor('Pennsylvania','Cosmetologist',['wash','scalp','styling']);
 assert.equal(scopeResearchPath(supported).questions.length,0);
 assert.equal(scopeSummary(supported).tone,'supported');
});
test('unresolved activities are shown as a source-led guide instead of seven negative cards',()=>{
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 const css=read('assets/css/aimt-scope-finder-status.css');
 for(const fragment of [
  'data-scope-research-path',
  'data-scope-path-link',
  'data-scope-path-steps',
  'data-scope-path-questions',
  'data-scope-questions',
  'data-scope-findings-title',
  'sourced=review.findings.filter',
  "path.open=quick.tone==='unknown'",
  'SCOPE_GOVERNMENT_DIRECTORY',
  'Email your licensing board',
  'QUESTIONS TO VERIFY'
 ])assert.ok(widget.includes(fragment),'Missing source-led design: '+fragment);
 assert.match(widget,/for\(const finding of \[\.\.\.sourced\]/);
 assert.match(widget,/const sourced=review.findings.filter/);
 assert.match(css,/\.lj-scope-research-path/);
 assert.match(css,/\.lj-scope-path-link/);
 assert.doesNotMatch(widget,/7 AIMT research gaps/);
});


test('source limits are framed as a research pathway, not evidence that a state forbids head spa',()=>{
 const unmapped=scopeSummary(evidenceFor('Alaska','Cosmetologist',['wash','scalp']));
 const mappedButUnanswered=scopeSummary(evidenceFor('New York','Esthetician',['scalp','camera']));
 assert.match(unmapped.headline,/Here’s how to confirm the rules/);
 assert.match(mappedButUnanswered.headline,/Here’s how to confirm the rules/);
 assert.match(unmapped.message,/official government directory/i);
 assert.match(mappedButUnanswered.message,/state has official licensing resources/i);
 assert.match(unmapped.message,/not.*prohibited/i);
 assert.match(mappedButUnanswered.message,/not.*prohibited/i);
 assert.equal(unmapped.wholeServiceCleared,false);
 assert.equal(mappedButUnanswered.wholeServiceCleared,false);
 const standalone=read('head-spa-scope-finder.html');
 assert.doesNotMatch(standalone,/Source coverage varies by state/);
 assert.doesNotMatch(standalone,/Research in progress: six states have curated official sources/);
});


test('all free-journey browser JavaScript modules parse as valid ES modules',()=>{
 for(const file of [
  'assets/js/aimt-scope-evidence.mjs',
  'assets/js/aimt-launch-journey-core.mjs',
  'assets/js/aimt-launch-journey-widgets.mjs',
  'assets/js/aimt-launch-accelerator.mjs',
  'assets/js/aimt-standalone-tool.mjs'
 ]){
  assert.doesNotThrow(()=>execFileSync(process.execPath,['--check',path.join(root,file)],{
   encoding:'utf8',timeout:6000
  }),'Invalid ES module syntax in '+file);
 }
});


test('research path points each profession to a relevant authority, not an unrelated cosmo board',()=>{
 const directory='https://www.usa.gov/state-governments';
 for(const [state,credential] of [
  ['Texas','Massage therapist'],
  ['California','Other / unsure'],
  ['Florida','Barber'],
  ['New York','Barber']
 ]){
  const route=scopeResearchPath(evidenceFor(state,credential,['camera']));
  assert.equal(route.startingPoint.url,directory,state+' '+credential+' should use neutral state agency directory');
  assert.equal(route.hasStateSources,false);
 }
 const paBarber=scopeResearchPath(evidenceFor('Pennsylvania','Barber',['camera']));
 assert.match(paBarber.startingPoint.url,/barber/i);
 assert.equal(paBarber.hasStateSources,true);
 assert.equal(scopeResearchPath(evidenceFor('Texas','Esthetician',['camera'])).hasStateSources,true);
});


test('plain-English result summarizes PA cosmetologist without making routine services sound restricted',()=>{
 const review=evidenceFor('Pennsylvania','Cosmetologist',['wash','scalp','scalp-massage','bodywork','styling','camera','wet']);
 const plain=scopePlainEnglish(review);
 assert.match(plain.context,/Cosmetologist in Pennsylvania/);
 assert.equal(plain.items.length,2);
 assert.deepEqual(plain.items.map(x=>x.tone),['supported','check']);
 assert.equal(plain.items[0].count,5);
 assert.equal(plain.items[1].count,2);
 assert.match(plain.items[0].text,/State rules include these services/);
 assert.deepEqual(plain.items[0].steps.map(x=>x.label),['Shampoo or wash hair','Clean or exfoliate the scalp','Massage the scalp','Cosmetic neck or shoulder massage','Blow-dry or style hair']);
 assert.match(plain.items[1].text,/tools or methods/);
 assert.deepEqual(plain.items[1].steps.map(x=>x.label),['Look at the scalp with a camera','Use water or steam equipment']);
 assert.match(plain.next.label,/check your license and work location/);
 assert.match(plain.next.href,/pa.gov/);
 assert.doesNotMatch(plain.context+plain.items.map(x=>x.text).join(' '),/probably illegal|prohibited for your license/i);
 assert.match(plain.note,/do not check your personal license/);
});
test('unknown-state summary gives a short neutral explanation and useful next action',()=>{
 const review=evidenceFor('Alaska','Cosmetologist',['wash','scalp','scalp-massage','bodywork','styling','camera','wet']);
 const plain=scopePlainEnglish(review);
 assert.equal(plain.items.length,1);
 assert.equal(plain.items[0].tone,'neutral');
 assert.match(plain.items[0].title,/need a closer look/i);
 assert.equal(plain.items[0].steps.length,7);
 assert.match(plain.items[0].steps[0].label,/shampoo/i);
 assert.match(plain.items[0].text,/does not mean you cannot offer them/i);
 assert.doesNotMatch(plain.items[0].text,/AIMT has not finished|AIMT research gap/i);
 assert.equal(plain.next.href,'https://www.usa.gov/state-governments');
 assert.match(plain.next.label,/check your state.s rules/i);
 assert.equal(plain.hasSourceBackedResult,false);
});
test('mixed findings keep cited positives green and real restrictions red with a targeted next step',()=>{
 const review=evidenceFor('Texas','No professional license',['wash','styling','camera']);
 const plain=scopePlainEnglish(review);
 const supported=plain.items.find(x=>x.id==='documented_exemption');
 const restricted=plain.items.find(x=>x.tone==='restricted');
 const unanswered=plain.items.find(x=>x.tone==='neutral');
 assert.ok(supported&&restricted&&unanswered);
 assert.equal(supported.tone,'supported');
 assert.match(supported.steps[0].label,/shampoo/i);
 assert.match(restricted.steps[0].label,/style hair/i);
 assert.match(plain.next.label,/review the step with separate requirements/i);
 assert.match(plain.next.href,/tdlr\.texas\.gov/);
 assert.match(plain.note,/approve your whole head spa service/i);
 const washOnly=scopePlainEnglish(evidenceFor('Texas','No professional license',['wash']));
 assert.match(washOnly.next.label,/where you can offer this step/i);
 assert.doesNotMatch(washOnly.next.label,/verify your license/i);
 const conditional=scopePlainEnglish(evidenceFor('Pennsylvania','No professional license',['wash']));
 assert.equal(conditional.items[0].tone,'check');
 assert.match(conditional.next.label,/check the conditions/i);
});
test('Finder uses a visibly titled findings summary, plain-English glossary and clear status colors',()=>{
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 const css=read('assets/css/aimt-scope-finder-status.css');
 for(const token of [
  'YOUR RESULTS',
  'What this means for your service',
  'data-scope-takeaway-items',
  'data-scope-next-label',
  'data-scope-next-text',
  'data-scope-next-link',
  'data-scope-takeaway-note',
  'scopePlainEnglish(review)',
  'Quick definitions of licensing terms',
  'Scope of practice',
  'Salon or establishment license',
  'Exemption',
  'Licensing board'
 ])assert.ok(widget.includes(token),'Summary missing '+token);
 assert.match(widget,/section\.dataset\.findingTone=item\.tone/);
 assert.match(widget,/steps\.className='lj-scope-takeaway-steps'/);
 assert.match(widget,/section\.append\(title,text,steps\)/);
 assert.doesNotMatch(widget,/Your results, in plain English/);
 assert.doesNotMatch(widget,/YOUR FINDINGS/);
 assert.match(css,/\.lj-scope-quick\.lj-scope-takeaway/);
 assert.match(css,/\[data-finding-tone="supported"\]/);
 assert.match(css,/\[data-finding-tone="restricted"\]/);
 assert.match(css,/var\(--scope-success\)/);
 assert.match(css,/var\(--scope-error\)/);
 assert.match(css,/\.lj-scope-glossary summary:focus-visible/);
 assert.match(css,/\.lj-scope-takeaway-steps/);
 assert.doesNotMatch(widget,/data-scope-quick-counts/);
 const evidence=read('assets/js/aimt-scope-evidence.mjs');
 for(const phrase of [
  'Covered by this type of license',
  'Not covered by this type of license',
  'Find the rule for this exact step'
 ])assert.ok(evidence.includes(phrase));
});


test('final scope review has one focused form, results first, and nearby copyable email',()=>{
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 const a=widget.indexOf('export function mountScope(root)');
 const b=widget.indexOf('export function mountService(root)',a);
 const scope=widget.slice(a,b);
 const indexOf=t=>scope.indexOf(t);
 for(const control of ['sc-state','sc-license','sc-status','sc-context']){
  assert.ok(indexOf(control)>0,'Missing required control '+control);
 }
 assert.doesNotMatch(scope,/sc-stage|sc-question|licenseQuestions|data-stage-guidance/);
 assert.equal((scope.match(/field\('/g)||[]).length,4,'Only the four licensing-context fields should remain');
 assert.match(scope,/View my results/);
 assert.doesNotMatch(scope,/btn\('Copy my findings'|btn\('Copy questions for my board'/);
 assert.ok(indexOf('YOUR RESULTS')>0);
 assert.ok(indexOf('scope-email-copy')>indexOf('YOUR RESULTS'),'Email button should follow the summary');
 assert.ok(indexOf('data-scope-legal-details')>indexOf('scope-email-copy'),'Legal details should follow email');
 assert.match(scope,/Email your licensing board/);
 assert.match(scope,/Copy email/);
 assert.match(scope,/data-email-status/);
 assert.match(scope,/data-board-inquiry/);
 assert.match(scope,/scope-report-copy/);
 assert.match(scope,/Copy full research report/);
 assert.match(scope,/copy\(inquiry,root,\{/);
 assert.match(scope,/statusSelector:'\[data-email-status\]'/);
 assert.match(scope,/successMessage:'Email copied/);
 assert.match(scope,/fallbackRoot:\$\(root,'\.lj-scope-email'\)/);
 assert.match(scope,/report=\[/);
 assert.match(scope,/data-source-links/);
 assert.doesNotMatch(scope,/resultHTML\('Your licensing research summary'\)|showResult\(root/);
 const css=read('assets/css/aimt-scope-finder-status.css');
 assert.match(css,/\.lj-scope-email-heading/);
 assert.match(css,/\.lj-scope-email-preview pre/);
 assert.match(css,/\.lj-scope-details-body/);
 assert.match(css,/textarea\[data-copy-fallback\]/);
});
test('final copy fallback and privacy protections remain for scope and other tools',()=>{
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 assert.match(widget,/async function copy\(value,root,\{/);
 assert.match(widget,/await navigator\.clipboard\.writeText\(value\)/);
 assert.match(widget,/fallbackRoot\.appendChild\(area\)/);
 assert.match(widget,/area\.readOnly=true/);
 assert.match(widget,/area\.select\(\)/);
 assert.doesNotMatch(widget,/window\.open\('mailto:|fetch\('mailto:/);
 const html=read('head-spa-scope-finder.html');
 assert.doesNotMatch(html,/Source coverage varies by state/);
 assert.doesNotMatch(html,/Service Cost Worksheet|Readiness Score/);
 assert.match(html,/Explore the Free Launch Accelerator/);
 const scope=widget.slice(widget.indexOf('export function mountScope'),widget.indexOf('export function mountService'));
 assert.match(scope,/SCOPE_RESEARCH_DISCLAIMER/);
 assert.doesNotMatch(scope,/type="file"|name="license_number"|name="email"/);
});


test('changing a scope selection hides old findings and prevents copying a stale licensing email',()=>{
 const widget=read('assets/js/aimt-launch-journey-widgets.mjs');
 const scope=widget.slice(widget.indexOf('export function mountScope'),widget.indexOf('export function mountService'));
 assert.match(scope,/function invalidate\(\)/);
 assert.match(scope,/\[data-sources\]'\)\.hidden=true/);
 assert.match(scope,/inquiry='';report=''/);
 assert.match(scope,/st\.addEventListener\('change',\(\)=>\{refreshCredentials\(\);invalidate\(\);\}\)/);
 assert.match(scope,/\[lic,licenseStatus,context,\.\.\.root\.querySelectorAll/);
 assert.match(scope,/input\.addEventListener\('change',invalidate\)/);
 assert.match(scope,/if\(!inquiry\)return/);
 assert.match(scope,/if\(!report\)return/);
});
