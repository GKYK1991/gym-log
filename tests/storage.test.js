import test from 'node:test';
import assert from 'node:assert/strict';
import {readWorkouts,saveWorkout,deleteWorkout,backupJSON,parseBackup,parseGymCSV,mergeWorkouts,STORAGE_KEY} from '../local-storage.js';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))}};
const record={id:'w-1',date:'2025-01-01',title:'Synthetic QA workout',duration:90,notes:'Test only',exercises:[
  {id:'e-right',equipment:'Adjustable cable',group:'Triceps',name:'Single-arm pushdown',side:'Right',sets:[{kg:10.5,reps:12,type:'Working'},{kg:10.5,reps:12,type:'Working'}]},
  {id:'e-left',equipment:'Adjustable cable',group:'Triceps',name:'Single-arm pushdown',side:'Left',sets:[{kg:10.5,reps:12,type:'Working'},{kg:10.5,reps:12,type:'Working'}]},
  {id:'e-both',equipment:'Adjustable cable',group:'Triceps',name:'Pushdown',side:'Both',sets:[{kg:14,reps:8,type:'Working'}]},
  {id:'e-overhead',equipment:'Adjustable cable',group:'Triceps',name:'Overhead',side:'Both',sets:[{kg:5,reps:10,type:'Working'},{kg:5,reps:10,type:'Working'},{kg:5,reps:10,type:'Working'}]}
]};
test('save, reload, edit saved record, delete',()=>{
 const s=memory();assert.deepEqual(readWorkouts(s),[]);
 saveWorkout(record,s);assert.deepEqual(readWorkouts(s),[record]);
 assert.equal(readWorkouts(s)[0].exercises.reduce((n,e)=>n+e.sets.length,0),8);
 saveWorkout({...record,title:'Updated session'},s);
 assert.equal(readWorkouts(s).length,1);assert.equal(readWorkouts(s)[0].title,'Updated session');
 deleteWorkout(record.id,s);assert.deepEqual(readWorkouts(s),[]);
});
test('JSON backup, restore and deduplication',()=>{
 const s=memory();const parsed=parseBackup(backupJSON([record]));
 assert.deepEqual(parsed,[record]);assert.equal(mergeWorkouts(parsed,s).added,1);
 assert.equal(mergeWorkouts(parsed,s).skipped,1);
 assert.deepEqual(readWorkouts(s),[record]);
});
test('reject bad records, duplicate workout IDs and invalid dates',()=>{
 assert.throws(()=>saveWorkout({...record,date:'2026-02-31'},memory()));
 assert.throws(()=>parseBackup(backupJSON([record,record])));
 const bad=structuredClone(record);bad.exercises[0].sets[0].reps=-1;
 assert.throws(()=>saveWorkout(bad,memory()));
});
test('corrupted or full storage does not erase existing data',()=>{
 const store=memory();store.setItem(STORAGE_KEY,'broken');assert.throws(()=>saveWorkout(record,store));assert.equal(store.getItem(STORAGE_KEY),'broken');
 const s=memory();saveWorkout(record,s);s.setItem=()=>{throw Error('quota')};
 assert.throws(()=>saveWorkout({...record,title:'Other'},s));assert.equal(readWorkouts(s)[0].title,record.title);
});
test('CSV migration keeps weights, sides, decimal values and quoted notes',()=>{
 const header=['Date','Workout','Duration (min)','Equipment','Muscle group','Exercise','Side','Set','Type','Weight (kg)','Reps','Notes'];
 const rows=[header];
 for(const e of record.exercises)e.sets.forEach((s,i)=>rows.push([record.date,record.title,record.duration,e.equipment,e.group,e.name,e.side,i+1,s.type,s.kg,s.reps,'Notes, with "quotes"\nand a newline']));
 const csv='\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
 const parsed=parseGymCSV(csv);
 assert.equal(parsed.length,1);assert.equal(parsed[0].exercises.length,4);
 assert.equal(parsed[0].exercises[0].sets.length,2);assert.equal(parsed[0].exercises[2].sets[0].kg,14);
 assert.equal(parsed[0].notes,'Notes, with "quotes"\nand a newline');
 const s=memory();assert.equal(mergeWorkouts(parsed,s).added,1);assert.equal(mergeWorkouts(parseGymCSV(csv),s).added,0);
});

test('new optional location and RPE survive local storage and JSON backup',()=>{
 const s=memory();const newWorkout=structuredClone(record);
 newWorkout.location='Example Gym A';newWorkout.exercises[0].sets[0].rpe=8;
 saveWorkout(newWorkout,s);
 assert.equal(readWorkouts(s)[0].location,'Example Gym A');
 assert.equal(readWorkouts(s)[0].exercises[0].sets[0].rpe,8);
 const backup=parseBackup(backupJSON(readWorkouts(s)));
 assert.deepEqual(backup,[newWorkout]);
 const invalid=structuredClone(newWorkout);invalid.exercises[0].sets[0].rpe=11;
 assert.throws(()=>saveWorkout(invalid,s));
});
test('extended CSV supports location and RPE and old backups remain compatible',()=>{
 const header=['Date','Workout','Duration (min)','Equipment','Muscle group','Exercise','Side','Set','Type','Weight (kg)','Reps','Notes','Gym location','RPE'];
 const rows=[header,[record.date,'Synthetic',90,'Cable','Triceps','Rope','Right',1,'Working',11,12,'','Example Gym A',8]];
 const csv=rows.map(row=>row.map(v=>'"'+v+'"').join(',')).join('\n');
 const parsed=parseGymCSV(csv);assert.equal(parsed[0].location,'Example Gym A');assert.equal(parsed[0].exercises[0].sets[0].rpe,8);
 assert.equal(parseBackup(backupJSON([record]))[0].location,undefined);
});
