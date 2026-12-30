import test from 'node:test';
import assert from 'node:assert/strict';
import {previousPerformance,lastDraftSet,filterGym,gymChoices} from '../workout-tools.js';
const entry={equipment:'Adjustable cable',group:'Biceps',name:'Rope',side:'Right'};
const exercise={...entry,id:'e',sets:[{kg:6.25,reps:15,type:'Working',rpe:8}]};
const workout=(id,location,date,ex=exercise)=>({id,location,date,exercises:[ex]});
test('previous performance matches location, side, equipment, group, and name',()=>{
 const a=workout('a','Gym A','2025-01-01');
 const b=workout('b','Gym B','2025-01-02',{...exercise,sets:[{kg:12,reps:10,type:'Working'}]});
 const c=workout('c','Gym A','2025-01-03',{...exercise,side:'Left'});
 const draft=workout('draft','Gym A','2025-01-04');
 assert.equal(previousPerformance([b,c,a],draft,entry).last.kg,6.25);
 assert.equal(previousPerformance([b,c],draft,entry),null);
 assert.equal(previousPerformance([draft],draft,entry),null);
 assert.equal(previousPerformance([a],draft,{...entry,name:'Straight bar'}),null);
});
test('location filter retains legacy location-less records separately',()=>{
 const a=workout('a','Gym A','2025-01-01'),b=workout('b','Gym B','2025-01-02'),legacy=workout('legacy','','2025-01-03');
 assert.deepEqual(filterGym([a,b,legacy],'gym a'),[a]);
 assert.deepEqual(filterGym([a,b,legacy],''),[legacy]);
 assert.deepEqual(gymChoices([a,b,legacy]),['Gym A','Gym B','']);
});
test('repeat selects last completed matching set, not blank template entries',()=>{
 const draft=workout('draft','Gym A','2025-01-04',{...exercise,sets:[...exercise.sets,{kg:'',reps:'',type:'Working'}]});
 assert.equal(lastDraftSet(draft,entry).kg,6.25);
 assert.equal(lastDraftSet(draft,{...entry,side:'Both'}),null);
});
