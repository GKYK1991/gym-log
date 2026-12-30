import {cleanSetup,setupOf,setupIdentity} from './v4-tools.js';
// All personal workout records remain in this browser's local storage.
// No API, network request, account, Firebase or other service is required.
export const STORAGE_KEY = 'gerald-gym-log:v1:workouts';
export const DRAFT_KEY = 'gerald-gym-log:v1:draft';
export const FORMAT = 'gerald-gym-log';
const LIMIT = 10000;
const id = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const fail = message => { throw new Error(message); };
const isText = (v,max,min=0) => typeof v==='string' && v.length<=max && v.trim().length>=min;
const isNum = (v,min,max,integer=false) => typeof v==='number' && Number.isFinite(v) && v>=min && v<=max && (!integer||Number.isInteger(v));
const validDate = v => typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
const sides = ['Right','Left','Both'];
const types = ['Working','Warm-up'];

export function validateWorkout(w) {
  if (!w || !isText(w.id,100,1) || !validDate(w.date) || !isText(w.title,100,1) ||
      !isNum(w.duration,0,1440,true) || !isText(w.notes,3000) || (w.location!=null&&!isText(w.location,100)) ||
      !Array.isArray(w.exercises) || !w.exercises.length || w.exercises.length>100)
    fail('Invalid workout: check the date, title, duration and exercises.');
  const exerciseIds = new Set();
  const exercises = w.exercises.map(e=>{
    if (!e || !isText(e.id,100,1) || exerciseIds.has(e.id) || !isText(e.name,100,1) ||
        !isText(e.group,80,1) || (e.emphasis!=null&&!isText(e.emphasis,80)) || (e.equipment!=null&&!isText(e.equipment,100)) ||
        !sides.includes(e.side) || !Array.isArray(e.sets) || !e.sets.length || e.sets.length>100)
      fail('Invalid exercise: check its name, muscle group, side and sets.');
    exerciseIds.add(e.id);
    const sets=e.sets.map(s=>{
      if (!s||!isNum(s.kg,0,10000)||!isNum(s.reps,1,10000,true)||!types.includes(s.type)||(s.rpe!=null&&s.rpe!==""&&!isNum(s.rpe,1,10,true)))
        fail('Invalid set: weight must be 0–10,000 kg and reps must be a positive whole number.');
      return {kg:s.kg,reps:s.reps,type:s.type,...(s.rpe!=null&&s.rpe!==""?{rpe:s.rpe}:{})};
    });
    return {id:e.id,name:e.name,group:e.group,equipment:e.equipment||'',side:e.side,...(e.emphasis?.trim()?{emphasis:e.emphasis.trim()}:{}),...setupOf(e.setup),sets};
  });
  return {id:w.id,date:w.date,title:w.title,duration:w.duration,notes:w.notes,...(w.location?.trim()?{location:w.location.trim()}:{}),exercises};
}
export function validateWorkouts(records) {
  if (!Array.isArray(records)||records.length>LIMIT) fail('Invalid workout backup.');
  const seen = new Set();
  return records.map(w=>{
    const clean=validateWorkout(w);
    if(seen.has(clean.id)) fail('This backup contains duplicate workout IDs.');
    seen.add(clean.id); return clean;
  });
}
const ordered = records => records.sort((a,b)=>b.date.localeCompare(a.date));
export function readWorkouts(storage=globalThis.localStorage) {
  try {
    const raw=storage.getItem(STORAGE_KEY);
    return raw===null?[]:ordered(validateWorkouts(JSON.parse(raw)));
  } catch { fail('Could not read saved workouts. Browser storage may be blocked or damaged. Do not clear browser data unless you have a backup.'); }
}
export function writeWorkouts(records,storage=globalThis.localStorage) {
  const clean=ordered(validateWorkouts(records));
  try {storage.setItem(STORAGE_KEY,JSON.stringify(clean));}
  catch {fail('Could not save to this device. Storage may be blocked or full. Your previous saved workouts have not been replaced.');}
  return clean;
}
export function saveWorkout(workout,storage=globalThis.localStorage) {
  const w=validateWorkout(workout);
  writeWorkouts([w,...readWorkouts(storage).filter(x=>x.id!==w.id)],storage);
  return w;
}
export function deleteWorkout(workoutId,storage=globalThis.localStorage) {
  writeWorkouts(readWorkouts(storage).filter(w=>w.id!==workoutId),storage);
}
// Compatibility adapter for the original UI. This function does NOT call fetch.
export async function localRequest(path,options={}) {
  try {
    const method=options.method||'GET';
    if(method==='GET') return {ok:true,json:async()=>readWorkouts()};
    if(method==='POST') {const result=saveWorkout(JSON.parse(options.body));return {ok:true,json:async()=>result};}
    if(method==='DELETE') {deleteWorkout(new URL(path,'https://local.invalid').searchParams.get('id'));return {ok:true,json:async()=>({ok:true})};}
    fail('Unsupported local operation.');
  } catch(e) {return {ok:false,json:async()=>({error:e.message||'Storage error.'})};}
}
export function backupJSON(records,favourites,resources,extras={}) {
  return JSON.stringify({format:FORMAT,version:1,exportedAt:new Date().toISOString(),workouts:validateWorkouts(records),...(Array.isArray(favourites)?{favourites}:{} ),...(Array.isArray(resources)?{resources}:{}),...(Array.isArray(extras.profiles)?{profiles:extras.profiles}:{}),...(Array.isArray(extras.routines)?{routines:extras.routines}:{}),...(extras.preferences?{preferences:extras.preferences}:{})},null,2);
}
export function parseBackup(text) {
  let data;
  try {data=JSON.parse(text);} catch {fail('Not a valid JSON backup file.');}
  if(data?.format!==FORMAT||data?.version!==1) fail('This is not a supported Gym Log backup.');
  return validateWorkouts(data.workouts);
}
// CSV migration from the ChatGPT-hosted Gym Log. Supports quoted fields,
// embedded commas, newlines, escaped quotes, CRLF, and the optional UTF-8 BOM.
export function parseCSV(text) {
  const rows=[]; let row=[],field='',quoted=false,afterQuote=false;
  const pushField=()=>{row.push(field);field='';afterQuote=false;};
  const pushRow=()=>{pushField();if(row.some(v=>v!==''))rows.push(row);row=[];};
  text=text.replace(/^\uFEFF/,'');
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;afterQuote=true;}}else field+=c;continue;}
    if(c===','){pushField();continue;}
    if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();continue;}
    if(afterQuote)fail('Invalid CSV: unexpected text after a quoted field.');
    if(c==='"'){if(field!=='')fail('Invalid CSV quotation.');quoted=true;continue;}
    field+=c;
  }
  if(quoted)fail('Invalid CSV: unclosed quote.');
  if(field!==''||row.length||afterQuote)pushRow();
  return rows;
}
export function parseGymCSV(text) {
  const rows=parseCSV(text);
  const expected=['Date','Workout','Duration (min)','Equipment','Muscle group','Exercise','Side','Set','Type','Weight (kg)','Reps','Notes'];
  const extended=[14,15,21,23].includes(rows[0]?.length)&&rows[0][12]==='Gym location'&&rows[0][13]==='RPE';
  const withEmphasis=extended&&rows[0].length>=15&&rows[0][14]==='Muscle emphasis';
  const setupHeaders=['Machine / model','Attachment','Pulley height','Pulleys used','Pulley ratio','Weight basis'];
  const withSetup=withEmphasis&&[21,23].includes(rows[0].length)&&setupHeaders.every((v,i)=>v===rows[0][15+i]);
  const withIds=withSetup&&rows[0].length===23&&rows[0][21]==='Workout ID'&&rows[0][22]==='Exercise ID';
  if(rows[0]?.length===23&&!withIds)fail('Invalid workout or exercise ID columns.');
  if([21,23].includes(rows[0]?.length)&&!withSetup)fail('Invalid equipment setup columns.');
  if(rows[0]?.length===15&&!withEmphasis)fail('Invalid muscle emphasis column.');
  if(!rows.length || expected.some((v,i)=>rows[0][i]!==v) || (!extended&&rows[0].length!==expected.length))
    fail('Use a CSV exported by Gym Log (original or extended columns).');
  const workouts=[];let workout,exercise,sessionKey,exerciseKey;
  for(const row of rows.slice(1)){
    if(row.length!==(withIds?23:withSetup?21:withEmphasis?15:extended?14:12))fail('Invalid CSV row: unexpected column count.');
    const [date,title,duration,equipment,group,name,side,setNumber,type,kg,reps,notes,location="",rpe="",emphasis="",machine="",attachment="",height="",pulleys="",ratio="",weightBasis="",workoutId="",exerciseId=""]=row;
    if(withIds&&(!isText(workoutId,100,1)||!isText(exerciseId,100,1)))fail("CSV has missing or invalid record IDs.");
    const setup=cleanSetup({machine,attachment,height,pulleys,ratio,weightBasis});
    const wk=JSON.stringify([date,title,duration,notes,location]),ek=JSON.stringify([equipment,group,name,side,emphasis,setupIdentity(setup)]);
    const n=Number(setNumber);
    if(!setNumber.trim()||!kg.trim()||!reps.trim()||!Number.isInteger(n)||n<1)fail('CSV contains an invalid set.');
    if(withIds&&workout?.id===workoutId&&sessionKey!==wk)fail("CSV session details conflict for the same workout ID.");
    if(!workout||(withIds?workout.id!==workoutId:sessionKey!==wk||(n===1&&workout.exercises.some(e=>JSON.stringify([e.equipment,e.group,e.name,e.side,e.emphasis||"",setupIdentity(e.setup)])===ek)))){
      workout={id:withIds?workoutId:id(),date,title,duration:duration===''?0:Number(duration),notes,...(location?{location}:{}),exercises:[]};
      workouts.push(workout);sessionKey=wk;exercise=null;exerciseKey=null;
    }
    if(withIds&&exercise?.id===exerciseId&&exerciseKey!==ek)fail("CSV exercise details conflict for the same exercise ID.");
    if(!exercise||(withIds?exercise.id!==exerciseId:exerciseKey!==ek||n===1)){
      if(n!==1)fail('CSV set numbering must start at 1 for each exercise.');
      exercise={id:withIds?exerciseId:id(),equipment,group,name,side,...(emphasis?{emphasis}:{}),...setupOf(setup),sets:[]};workout.exercises.push(exercise);exerciseKey=ek;
    }
    if(n!==exercise.sets.length+1)fail('CSV contains a missing or duplicate set number.');
    exercise.sets.push({type,kg:Number(kg),reps:Number(reps),...(rpe.trim()?{rpe:Number(rpe)}:{})});
  }
  const result=validateWorkouts(workouts);Object.defineProperty(result,"hasStableIds",{value:withIds});return result;
}
function signature(w){
  return JSON.stringify([w.date,w.title,w.duration,w.notes,w.location||"",w.exercises.map(e=>[e.equipment||'',e.group,e.name,e.side,e.emphasis||'',setupIdentity(e.setup),e.sets.map(s=>[s.kg,s.reps,s.type,s.rpe??null])])]);
}
// Merge without replacing existing workouts: duplicate IDs or identical content
// are skipped, so an accidental repeated import doesn't duplicate records.
export function mergeWorkouts(incoming,storage=globalThis.localStorage,options={}) {
  const prior=readWorkouts(storage);const next=[...prior];let added=0,skipped=0;
  const ids=new Set(prior.map(w=>w.id));const sigs=new Set(prior.map(signature));
  for(const w of validateWorkouts(incoming)){
    const sig=signature(w);
    if(ids.has(w.id)||(options.dedupeContent!==false&&sigs.has(sig))){skipped++;continue;}
    ids.add(w.id);sigs.add(sig);next.push(w);added++;
  }
  if(added)writeWorkouts(next,storage);
  return {added,skipped,workouts:ordered(next)};
}
