import test from 'node:test';
import assert from 'node:assert/strict';
import {readWorkouts,saveWorkout,backupJSON,parseBackup,parseGymCSV,mergeWorkouts} from '../local-storage.js';
import {previousPerformance,filterGym} from '../workout-tools.js';
import {coverageOf,bestWorking,sameV4Exercise,selectLibrary,v4Library,fullBodyIds,cleanFavourites,readFavourites,writeFavourites,mergeFavourites} from '../v4-tools.js';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))}};
const entry={equipment:'Adjustable cable',group:'Shoulders',name:'Cable raise',emphasis:'Side deltoid',side:'Right'};
const exercise={...entry,id:'e1',sets:[{kg:6.25,reps:15,type:'Working',rpe:8}]};
const session=(exercises=[exercise],options={})=>({id:'w1',date:'2026-12-30',title:'Test only',location:'Gym A',duration:30,notes:'',exercises,...options});
test('emphasis survives V4 storage and JSON backup; legacy stays unspecified',()=>{
 const store=memory(),w=session(),legacy=session([{...exercise,emphasis:undefined}],{id:'legacy',date:'2026-12-29'});
 saveWorkout(w,store);saveWorkout(legacy,store);
 const records=readWorkouts(store);
 assert.equal(records[0].exercises[0].emphasis,'Side deltoid');
 assert.equal(records[1].exercises[0].emphasis,undefined);
 assert.deepEqual(parseBackup(backupJSON(records)),records);
 const restored=memory();assert.equal(mergeWorkouts(parseBackup(backupJSON(records)),restored).added,2);
 assert.equal(mergeWorkouts(records,restored).skipped,2);
});
test('extended CSV retains different emphases and avoids merging sets incorrectly',()=>{
 const header=['Date','Workout','Duration (min)','Equipment','Muscle group','Exercise','Side','Set','Type','Weight (kg)','Reps','Notes','Gym location','RPE','Muscle emphasis'];
 const a=['2026-12-30','Test',30,'Cable','Shoulders','Cable raise','Right',1,'Working',6.25,15,'','Gym A',8,'Side deltoid'];
 const b=[...a];b[14]='Front deltoid';
 const csv=[header,a,b].map(row=>row.map(v=>JSON.stringify(String(v))).join(',')).join('\n');
 const parsed=parseGymCSV(csv);assert.equal(parsed.length,1);assert.equal(parsed[0].exercises.length,2);
 assert.equal(parsed[0].exercises[0].emphasis,'Side deltoid');assert.equal(parsed[0].exercises[1].emphasis,'Front deltoid');
});
test('matching respects emphasis, side, and gym',()=>{
 const w=session(),draft=session([],{id:'draft',date:'2026-12-31'});
 assert.ok(sameV4Exercise(exercise,entry));assert.ok(!sameV4Exercise(exercise,{...entry,emphasis:'Front deltoid'}));
 assert.equal(previousPerformance([w],draft,entry).last.kg,6.25);
 assert.equal(previousPerformance([w],draft,{...entry,emphasis:'Front deltoid'}),null);
 assert.equal(previousPerformance([w],draft,{...entry,side:'Left'}),null);
 assert.equal(previousPerformance([w],{...draft,location:'Gym B'},entry),null);
});
test('coverage counts only completed working sets and explicit emphasis',()=>{
 const w=session([{...exercise,sets:[...exercise.sets,{kg:'',reps:'',type:'Working'},{kg:12,reps:10,type:'Warm-up'}]},{...exercise,id:'e2',side:'Left',emphasis:undefined}]);
 const {groups,regions}=coverageOf([w]);
 assert.equal(groups.get('Shoulders'),2);assert.equal(regions.get(JSON.stringify(['Shoulders','Side deltoid'])),1);assert.equal(regions.size,1);
});
test('best sets compare sides separately, use heaviest weight then most reps, respect emphasis and location',()=>{
 const w=session([{...exercise,sets:[...exercise.sets,{kg:7,reps:9,type:'Working'},{kg:7,reps:11,type:'Working'},{kg:30,reps:5,type:'Warm-up'}]},{...exercise,id:'e2',side:'Left'},{...exercise,id:'e3',side:'Both'},{...exercise,id:'e4',emphasis:'Front deltoid',sets:[{kg:20,reps:10,type:'Working'}]}]);
 const filtered=filterGym([w,session([{...exercise,sets:[{kg:30,reps:1,type:'Working'}]}],{id:'b',location:'Gym B'})],'Gym A');
 assert.deepEqual(bestWorking(filtered,entry,'Right'),{best:{kg:7,reps:11,date:'2026-12-30'},sets:3,days:1});
 assert.equal(bestWorking(filtered,entry,'Left').best.kg,6.25);assert.equal(bestWorking(filtered,entry,'Both').sets,1);
});
test('library filtering, template IDs, and named HTTPS sources',()=>{
 assert.equal(selectLibrary('lateral raise','Shoulders','1').length,1);
 assert.equal(selectLibrary('','All','2').length,2);
 assert.equal(selectLibrary('','All','1',true,['lateral']).length,1);
 assert.equal(new Set(v4Library.map(x=>x.id)).size,v4Library.length);
 assert.ok(v4Library.every(x=>x.url.startsWith('https://')&&x.source));
 assert.ok(fullBodyIds.every(id=>v4Library.some(e=>e.id===id&&e.pulleys===1)));
});
test('favourites persist, deduplicate on import and survive JSON export',()=>{
 const store=memory();const f={...entry,libraryId:'lateral'};
 assert.equal(cleanFavourites([f,f,{name:'broken'}]).length,1);
 writeFavourites([f],store);assert.equal(readFavourites(store).length,1);
 const backup=JSON.parse(backupJSON([session()],readFavourites(store)));
 assert.equal(backup.favourites[0].emphasis,'Side deltoid');
 assert.equal(mergeFavourites([...backup.favourites,{...f,side:'Left'}],store).length,2);
 assert.equal(readFavourites(store).length,2);
});
