import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanSetup,setupIdentity,setupSummary,setupChoices,exerciseIdentity,sameV4Exercise,cleanProfiles,readProfiles,writeProfiles,mergeProfiles,readRoutines,writeRoutines,mergeRoutines,routineFromWorkout,routineExercises,cleanPreferences,readPreferences,writePreferences,compareSessions,sideTrends,matchWeights,inspectDraft,calendarMonth,fillPlannedSets,workingStats} from '../v4-tools.js';
import {backupJSON,parseBackup,parseGymCSV,saveWorkout,readWorkouts,mergeWorkouts} from '../local-storage.js';
import {previousPerformance,lastDraftSet} from '../workout-tools.js';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))}};
const setup={machine:'Life Fitness A',attachment:'Rope',height:'18',pulleys:'1',ratio:'4:1',weightBasis:'Displayed load'};
const exercise={id:'e1',equipment:'Adjustable cable',group:'Triceps',name:'Cable pushdown',emphasis:'General triceps',side:'Right',setup,sets:[{kg:11.25,reps:15,type:'Working'},{kg:13,reps:10,type:'Working'},{kg:3,reps:10,type:'Warm-up'}]};
const session=(ex=[exercise],overrides={})=>({id:'w1',title:'Synthetic workout',date:'2026-12-29',duration:60,notes:'',location:'Gym A',exercises:ex,...overrides});
test('setup cleans known options, leaves legacy unspecified, and separates machines',()=>{
 assert.deepEqual(cleanSetup({...setup,pulleys:'3',extra:'bad'}),{machine:'Life Fitness A',attachment:'Rope',height:'18',ratio:'4:1',weightBasis:'Displayed load'});
 assert.equal(setupIdentity({...setup,machine:' LIFE FITNESS A  '}),setupIdentity(setup));
 assert.ok(!sameV4Exercise(exercise,{...exercise,setup:{...setup,ratio:'2:1'}}));
 assert.ok(!sameV4Exercise(exercise,{...exercise,setup:undefined}));
 assert.notEqual(exerciseIdentity(exercise),exerciseIdentity({...exercise,setup:{...setup,attachment:'Bar'}}));
 assert.ok(setupSummary(setup).includes('4:1'));
});
test('V5 saves setup snapshot and preserves legacy data and old keys',()=>{
 const s=memory(),w=session(),legacy=session([{...exercise,setup:undefined}],{id:'old',date:'2026-12-28'});
 saveWorkout(w,s);saveWorkout(legacy,s);
 const data=readWorkouts(s);
 assert.deepEqual(data[0].exercises[0].setup,setup);
 assert.equal(data[1].exercises[0].setup,undefined);
 assert.deepEqual(parseBackup(backupJSON(data)),data);
});
test('V5 CSV stable IDs retain separate same-day sessions and exact machine setup',()=>{
 const header=['Date','Workout','Duration (min)','Equipment','Muscle group','Exercise','Side','Set','Type','Weight (kg)','Reps','Notes','Gym location','RPE','Muscle emphasis','Machine / model','Attachment','Pulley height','Pulleys used','Pulley ratio','Weight basis','Workout ID','Exercise ID'];
 const row=['2026-12-29','Synthetic workout',60,exercise.equipment,exercise.group,exercise.name,exercise.side,1,'Working',11.25,15,'','Gym A','',exercise.emphasis,setup.machine,setup.attachment,setup.height,setup.pulleys,setup.ratio,setup.weightBasis,'w1','e1'];
 const same=[...row];same[21]='w2';same[22]='e2';
 const csv=[header,row,same].map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\n');
 const parsed=parseGymCSV(csv);
 assert.equal(parsed.hasStableIds,true);assert.equal(parsed.length,2);
 assert.equal(parsed[1].id,'w2');assert.deepEqual(parsed[0].exercises[0].setup,setup);
 const store=memory();assert.equal(mergeWorkouts(parsed,store,{dedupeContent:false}).added,2);
 assert.equal(mergeWorkouts(parsed,store,{dedupeContent:false}).skipped,2);
});
test('setup suggestions and previous comparisons use matching gym, setup and side',()=>{
 const a=session(),b=session([{...exercise,setup:{...setup,machine:'Other'}}],{id:'w2',date:'2026-12-30',location:'Gym B'});
 assert.equal(setupChoices([a,b],[],exercise.equipment,'Gym A').length,1);
 const draft=session([{...exercise,sets:[{kg:11.25,reps:15,type:'Working'},{kg:'',reps:'',type:'Working'}]}],{id:'draft',date:'2026-12-31'});
 assert.equal(previousPerformance([a,b],draft,exercise).last.kg,13);
 assert.equal(previousPerformance([a,b],draft,{...exercise,setup:{...setup,ratio:'2:1'}}),null);
 const c=compareSessions([a,b],draft,exercise);
 assert.equal(c.previous.sets,2);assert.equal(c.previous.reps,25);assert.equal(c.current.sets,1);
 assert.equal(c.current.volume,168.75);
 assert.equal(lastDraftSet(draft,exercise).kg,11.25);
});
test('side progress excludes warmups, other setups and missing sides',()=>{
 const w=session([{...exercise,side:'Right'},{...exercise,id:'e2',side:'Left',sets:[{kg:11.25,reps:12,type:'Working'}]},{...exercise,id:'e3',side:'Both',setup:{...setup,ratio:'2:1'}}]);
 assert.deepEqual(sideTrends([w],exercise,'max'),[{date:w.date,Right:13,Left:11.25,Both:null}]);
 assert.deepEqual(sideTrends([w],exercise,'atWeight',11.25),[{date:w.date,Right:15,Left:12,Both:null}]);
 assert.deepEqual(matchWeights([w],exercise),[13,11.25]);
});
test('personal exercise saved with setup and guide, backup merges without duplicates',()=>{
 const s=memory(),p={...exercise,guide:'https://www.muscleandstrength.com/exercises',notes:'Handle position'};
 const a=writeProfiles([p],s);
 assert.equal(a.length,1);assert.equal(a[0].guide,p.guide);assert.deepEqual(a[0].setup,setup);
 assert.equal(mergeProfiles([p],s).length,1);assert.equal(readProfiles(s)[0].notes,p.notes);
 assert.equal(cleanProfiles([{...p,guide:'javascript:alert(1)'}])[0].guide,'');
});
test('routine copies setup but loads only blank planned rows',()=>{
 const s=memory(),r=routineFromWorkout(session(),'Arms');
 assert.deepEqual(r.exercises[0].plan,['Working','Working','Warm-up']);
 assert.deepEqual(r.exercises[0].setup,setup);
 const ex=routineExercises(r);
 assert.ok(ex[0].sets.every(x=>x.kg===''&&x.reps===''));
 assert.equal(inspectDraft({exercises:ex}).exercises.length,0);
 writeRoutines([r],s);assert.equal(readRoutines(s).length,1);assert.equal(mergeRoutines([r],s).length,1);
});
test('fill blank planned sets of matching type; do not overwrite populated or partial rows',()=>{
 const planned=[{kg:'',reps:'',type:'Warm-up'},{kg:'',reps:'',type:'Working'},{kg:11,reps:'',type:'Working'},{kg:'',reps:'',type:'Working'}];
 const logged={kg:12,reps:10,type:'Working'};
 const out=fillPlannedSets(planned,[logged,logged,logged]);
 assert.equal(out.length,5);assert.equal(out[0].kg,'');assert.equal(out[1].kg,12);assert.equal(out[2].kg,11);assert.equal(out[3].kg,12);assert.equal(out[4].kg,12);
 const report=inspectDraft({exercises:[{...exercise,sets:out}]});
 assert.equal(report.empty,1);assert.equal(report.partial,1);assert.equal(report.exercises[0].sets.length,3);
});
test('backup includes profiles, routines, preferences and permits zero workouts',()=>{
 const p=cleanProfiles([exercise]),r=[routineFromWorkout(session())],preferences={weeklyGoal:4,restSeconds:150,keepValues:true};
 const json=backupJSON([],[],[],{profiles:p,routines:r,preferences});
 assert.deepEqual(parseBackup(json),[]);
 const raw=JSON.parse(json);
 assert.deepEqual(raw.profiles,p);assert.deepEqual(raw.routines,r);assert.deepEqual(raw.preferences,preferences);
 const store=memory();writePreferences(preferences,store);assert.deepEqual(readPreferences(store),preferences);assert.equal(cleanPreferences({weeklyGoal:99}).weeklyGoal,3)
});
test('calendar counts sessions and distinct days in the correct month',()=>{
 const month=calendarMonth(2026,11,[session(),session([],{id:'other'}),session([],{id:'next',date:'2027-01-01'})]);
 assert.equal(month.days,31);assert.equal(month.offset,1);assert.equal(month.dates[28].count,2);assert.equal(month.dates.reduce((n,x)=>n+x.count,0),2);
});
