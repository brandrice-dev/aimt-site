// Regression coverage for denied/quota-limited browser storage. Plans must stay
// available for local export without falsely promising persistence after reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlanStore,emptyPlan,renderPlanText,STORAGE_KEY} from '../assets/js/aimt-launch-journey-core.mjs';

function storage(){
 const values=new Map();
 return {values,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
}
const denied=()=>{throw new Error('Storage unavailable');};

test('a denied localStorage getter keeps the class usable and the current plan exportable',()=>{
 const store=createPlanStore(denied);
 assert.deepEqual(store.read(),emptyPlan());
 const first=store.write({state:'California',license:'Cosmetologist'});
 assert.equal(first.saved,false);
 const second=store.write({clientPromise:'A calm cosmetic scalp appointment',completed:['scope']});
 assert.equal(second.saved,false);
 assert.equal(second.plan.state,'California');
 assert.deepEqual(store.read().completed,['scope']);
 assert.match(renderPlanText(store.read()),/A calm cosmetic scalp appointment/);
});

test('quota failure preserves previous saved answers and each new decision in the tab',()=>{
 const disk=storage();
 disk.setItem(STORAGE_KEY,JSON.stringify({...emptyPlan(),state:'Texas',license:'Cosmetology Operator'}));
 disk.setItem=denied;
 const store=createPlanStore(()=>disk);
 assert.equal(store.write({serviceFormat:'focused'}).saved,false);
 assert.equal(store.write({trainingPriority:'Practice consultation'}).saved,false);
 assert.equal(store.read().state,'Texas');
 assert.equal(store.read().serviceFormat,'focused');
 assert.equal(store.read().trainingPriority,'Practice consultation');
 assert.equal(JSON.parse(disk.getItem(STORAGE_KEY)).serviceFormat,'');
});

test('a silent unsuccessful write is not reported as saved',()=>{
 const disk=storage();disk.setItem=()=>{};
 const store=createPlanStore(()=>disk);
 const result=store.write({state:'Florida'});
 assert.equal(result.saved,false);
 assert.equal(store.read().state,'Florida');
 assert.equal(disk.getItem(STORAGE_KEY),null);
});

test('when storage recovers, a new edit persists all accumulated current-tab answers',()=>{
 const disk=storage();let unavailable=true;
 const store=createPlanStore(()=>unavailable?denied():disk);
 store.write({state:'Pennsylvania',license:'Cosmetologist'});
 store.write({clientPromise:'A focused cosmetic scalp service'});
 unavailable=false;
 const result=store.write({equipmentSystem:'attachment'});
 assert.equal(result.saved,true);
 const saved=JSON.parse(disk.getItem(STORAGE_KEY));
 assert.equal(saved.state,'Pennsylvania');
 assert.equal(saved.clientPromise,'A focused cosmetic scalp service');
 assert.equal(saved.equipmentSystem,'attachment');
});

test('other-tab saves are observed when this tab has no unsaved changes',()=>{
 const disk=storage(),store=createPlanStore(()=>disk);
 assert.equal(store.write({state:'California'}).saved,true);
 disk.setItem(STORAGE_KEY,JSON.stringify({...emptyPlan(),state:'New York'}));
 assert.equal(store.read().state,'New York');
});

test('a later read failure retains the last usable saved plan',()=>{
 const disk=storage(),store=createPlanStore(()=>disk);
 store.write({state:'Tennessee'});
 disk.getItem=denied;
 assert.equal(store.read().state,'Tennessee');
 assert.equal(store.write({equipmentPriority:'sanitation'}).saved,false);
 assert.equal(store.read().equipmentPriority,'sanitation');
});

test('clear removes only the Accelerator draft and preserves unrelated tool data',()=>{
 const disk=storage(),store=createPlanStore(()=>disk);
 disk.setItem('other-tool-draft','keep');
 store.write({state:'California'});
 const result=store.clear();
 assert.equal(result.saved,true);
 assert.deepEqual(result.plan,emptyPlan());
 assert.deepEqual(store.read(),emptyPlan());
 assert.equal(disk.getItem(STORAGE_KEY),null);
 assert.equal(disk.getItem('other-tool-draft'),'keep');
});

test('failed removal clears the working tab without claiming the stored copy was removed',()=>{
 const disk=storage(),store=createPlanStore(()=>disk);
 store.write({state:'California'});
 disk.removeItem=denied;
 const result=store.clear();
 assert.equal(result.saved,false);
 assert.deepEqual(store.read(),emptyPlan());
 assert.equal(JSON.parse(disk.getItem(STORAGE_KEY)).state,'California');
});

test('malformed storage and unsupported fields cannot escape normalization',()=>{
 const disk=storage(),store=createPlanStore(()=>disk);
 disk.setItem(STORAGE_KEY,'{broken');
 assert.deepEqual(store.read(),emptyPlan());
 const result=store.write({state:'Texas',email:'private@example.com',activities:['wash','unknown']});
 assert.equal(result.saved,true);
 assert.equal(result.plan.email,undefined);
 assert.deepEqual(result.plan.activities,['wash']);
 result.plan.activities.push('styling');
 assert.deepEqual(store.read().activities,['wash']);
});
