// Gym Log v4: curated links, matching and device-only favourites.
export const FAVOURITES_KEY='gerald-gym-log:v1:favourites';
export const BACKUP_KEY='gerald-gym-log:v1:last-backup-requested';
export const muscleEmphases={
 Chest:['Upper chest','Middle chest','Lower chest'],
 Shoulders:['Front deltoid','Side deltoid','Rear deltoid'],
 Biceps:['Long head emphasis','Short head emphasis','General biceps'],
 Triceps:['Long head emphasis','Lateral head emphasis','Medial head emphasis','General triceps'],
 Back:['Lats','Upper back','Middle back','Lower back','Trapezius'],
 Forearms:['Brachioradialis','Wrist flexors','Wrist extensors'],
 Core:['Abdominals','Obliques','Anti-rotation'],
 Quadriceps:['General quadriceps'],Hamstrings:['General hamstrings'],
 Glutes:['Gluteus maximus','Gluteus medius','Gluteus minimus'],
 Calves:['Gastrocnemius','Soleus'],
 'Hip adductors':[],'Hip abductors':[],'Tibialis anterior':[]
};
export const v4Norm=v=>String(v??'').trim().replace(/\s+/g,' ').toLowerCase();
export const emphasisOf=e=>String(e?.emphasis||'').trim();
export const sameV4Exercise=(a,b,includeSide=true)=>['equipment','group','name','emphasis'].every(k=>v4Norm(a?.[k])===v4Norm(b?.[k]))&&setupIdentity(a?.setup)===setupIdentity(b?.setup)&&(!includeSide||a?.side===b?.side);
export const exerciseIdentity=e=>JSON.stringify([e.equipment,e.group,e.name,e.emphasis||'',e.side].map(v4Norm).concat(setupIdentity(e.setup)));
const validWorking=s=>s&&s.type==='Working'&&String(s.kg).trim()!==''&&String(s.reps).trim()!==''&&Number.isFinite(Number(s.kg))&&Number(s.kg)>=0&&Number.isInteger(Number(s.reps))&&Number(s.reps)>0;
export function coverageOf(workouts){
 const groups=new Map(),regions=new Map();
 for(const w of workouts)for(const e of w?.exercises||[]){
  const n=(e.sets||[]).filter(validWorking).length;
  if(!n)continue;
  const group=Object.keys(muscleEmphases).find(g=>v4Norm(g)===v4Norm(e.group))||e.group;
  groups.set(group,(groups.get(group)||0)+n);
  if(emphasisOf(e)){const key=JSON.stringify([group,emphasisOf(e)]);regions.set(key,(regions.get(key)||0)+n)}
 }
 return {groups,regions};
}
export function bestWorking(workouts,exercise,side){
 let best=null,sets=0,days=new Set();
 for(const w of workouts)for(const e of w.exercises||[]){
  if(!sameV4Exercise(e,exercise,false)||e.side!==side)continue;
  for(const s of e.sets||[])if(validWorking(s)){
   const kg=Number(s.kg),reps=Number(s.reps);sets++;days.add(w.date);
   if(!best||kg>best.kg||(kg===best.kg&&reps>best.reps)||(kg===best.kg&&reps===best.reps&&w.date>best.date))best={kg,reps,date:w.date};
  }
 }
 return {best,sets,days:days.size};
}
export const DAP_GUIDE='https://www.lftechsupport.com/c/document_library/get_file?folderId=1625608&name=DLFE-122821.pdf&p_l_id=1691375';
const NASM='https://www.nasm.org/resource-center/exercise-library';
const STRENGTH='https://www.strengthlog.com/exercise-directory/';
const ACE='https://www.acefitness.org/resources/everyone/exercise-library/185/triceps-pushdowns/';
const yt=id=>'https://www.youtube.com/watch?v='+id;
// The names, setup descriptions and cues are original summaries. Links open external sources;
// no third-party images or videos are copied, loaded automatically, or hosted by Gym Log.
function exercise(id,name,group,emphasis,attachment,height,pulleys,side,url,source,video=true){
 return {id,name,group,emphasis,attachment,height,pulleys,side,equipment:'Adjustable cable',url,source,video};
}
export const v4Library=[
 exercise('chest-press','Single-arm cable chest press','Chest','Middle chest','D-handle','Chest height',1,'Right',yt('w6Ar00OUUkg'),'OPEX Fitness'),
 exercise('chest-up','Single-arm low-to-high cable fly','Chest','Upper chest','D-handle','Low',1,'Right',yt('FJfDGl1Z_mk'),'OPEX Fitness'),
 exercise('chest-down','Single-arm high-to-low cable fly','Chest','Lower chest','D-handle','High',1,'Right','https://superhumanfitness.com/exercises/high-to-low-cable-fly-one-arm/','SuperHuman'),
 exercise('chest-dual','Dual cable chest press','Chest','Middle chest','Two D-handles','Chest height',2,'Both',DAP_GUIDE,'Life Fitness guide',false),
 exercise('chest-fly-dual','Dual cable chest fly','Chest','Middle chest','Two D-handles','Chest height',2,'Both',DAP_GUIDE,'Life Fitness guide',false),
 exercise('front','Single-arm cable front raise','Shoulders','Front deltoid','D-handle','Low',1,'Right','https://www.muscleandstrength.com/exercises/one-arm-cable-front-raise.html','Muscle & Strength'),
 exercise('lateral','Single-arm cable lateral raise','Shoulders','Side deltoid','D-handle','Low',1,'Right','https://www.muscleandstrength.com/exercises/one-arm-cable-lateral-raise.html','Muscle & Strength'),
 exercise('rear','Single-arm rear delt cable fly','Shoulders','Rear deltoid','D-handle','Shoulder height',1,'Right',yt('qz1OLup4W_M'),'Renaissance Periodization'),
 exercise('face','Rope face pull','Shoulders','Rear deltoid','Rope','Eye level',1,'Both',yt('eTCBSFlCJ_s'),'NASM'),
 exercise('shoulder-press','Single-arm cable shoulder press','Shoulders','Front deltoid','D-handle','Low',1,'Right',NASM,'NASM library',false),
 exercise('row','Single-arm cable row','Back','Middle back','D-handle','Waist height',1,'Right',NASM,'NASM library',false),
 exercise('lat','Single-arm cable lat pulldown','Back','Lats','D-handle','High',1,'Right',STRENGTH,'StrengthLog directory',false),
 exercise('straight-lat','Straight-arm cable pulldown','Back','Lats','Rope or bar','High',1,'Both',STRENGTH,'StrengthLog directory',false),
 exercise('curl-bar','Cable biceps curl – straight bar','Biceps','General biceps','Straight bar','Low',1,'Both','https://www.strengthlog.com/best-cable-exercises/','StrengthLog',false),
 exercise('curl-single','Single-arm cable curl','Biceps','General biceps','D-handle','Low',1,'Right',NASM,'NASM library',false),
 exercise('curl-hammer','Cable rope hammer curl','Biceps','General biceps','Rope','Low',1,'Both','https://www.strengthlog.com/best-cable-exercises/','StrengthLog',false),
 exercise('reverse-curl','Reverse cable curl','Forearms','Brachioradialis','Straight bar','Low',1,'Both',STRENGTH,'StrengthLog directory',false),
 exercise('push-rope','Triceps rope pushdown','Triceps','General triceps','Rope','High',1,'Both',ACE,'ACE',false),
 exercise('push-bar','Triceps straight bar pushdown','Triceps','General triceps','Straight bar','High',1,'Both',ACE,'ACE',false),
 exercise('push-single','Single-arm triceps pushdown','Triceps','General triceps','D-handle','High',1,'Right',ACE,'ACE (general technique)',false),
 exercise('overhead','Triceps overhead rope extension','Triceps','Long head emphasis','Rope','High or low',1,'Both','https://www.strengthlog.com/back-and-triceps-workout-routine/','StrengthLog',false),
 exercise('squat','Cable squat – straight bar','Quadriceps','General quadriceps','Straight bar','Low',1,'Both',yt('nPrz-nyFKgU'),'FlexWell'),
 exercise('rope-squat','Cable squat – rope','Quadriceps','General quadriceps','Rope','Low',1,'Both',yt('VdWQ6Dn-o2k'),'Live Lean TV'),
 exercise('lunge','Cable reverse lunge','Quadriceps','General quadriceps','Rope or D-handle','Low / waist',1,'Right','https://www.fittr.com/exercise-video/cable-reverse-lunges-258/','FITTR'),
 exercise('quad-ext','Standing cable leg extension','Quadriceps','General quadriceps','Ankle strap','Low',1,'Right',yt('8TkAbr4nchs'),'ThriveTraining'),
 exercise('quad-seated','Seated single-leg cable extension','Quadriceps','General quadriceps','Ankle strap + stable bench','Low',1,'Right',yt('EbmWNARwxA0'),'ThriveTraining'),
 exercise('rdl','Cable Romanian deadlift','Hamstrings','General hamstrings','Straight bar','Low',1,'Both',DAP_GUIDE,'Life Fitness guide',false),
 exercise('ham-curl','Standing cable leg curl','Hamstrings','General hamstrings','Ankle strap','Low',1,'Right',NASM,'NASM library',false),
 exercise('sumo','Cable sumo squat','Glutes','Gluteus maximus','Rope or straight bar','Low',1,'Both',DAP_GUIDE,'Life Fitness guide',false),
 exercise('pull-through','Cable pull-through','Glutes','Gluteus maximus','Rope','Low',1,'Both',STRENGTH,'StrengthLog directory',false),
 exercise('kickback','Cable glute kickback','Glutes','Gluteus maximus','Ankle strap','Low',1,'Right',NASM,'NASM library',false),
 exercise('adduction','Cable hip adduction','Hip adductors','','Ankle strap','Low',1,'Right',DAP_GUIDE,'Life Fitness guide',false),
 exercise('abduction','Cable hip abduction','Hip abductors','','Ankle strap','Low',1,'Right',DAP_GUIDE,'Life Fitness guide',false),
 exercise('calf','Standing cable calf raise','Calves','Gastrocnemius','D-handle / bar','Low',1,'Both',yt('Z6l_MUXvonY'),'Fitway'),
 exercise('calf-single','Single-leg cable calf raise','Calves','Gastrocnemius','D-handle','Low',1,'Right',yt('epF7bNRSa-U'),'ThriveTraining'),
 exercise('crunch','Kneeling cable crunch','Core','Abdominals','Rope','High',1,'Both',DAP_GUIDE,'Life Fitness guide',false),
 exercise('woodchop','Cable woodchop','Core','Obliques','D-handle','High / low',1,'Right',DAP_GUIDE,'Life Fitness guide',false),
 exercise('pallof','Pallof press','Core','Anti-rotation','D-handle','Chest height',1,'Both',NASM,'NASM library',false)
];
export const fullBodyIds=['squat','rdl','chest-press','row','lateral','curl-bar','push-rope','calf','crunch'];
export function selectLibrary(query='',group='All',pulley='all',favouritesOnly=false,favouriteIds=[]){
 const words=v4Norm(query).split(' ').filter(Boolean);
 return v4Library.filter(e=>(group==='All'||e.group===group)&&(pulley==='all'||String(e.pulleys)===pulley)&&(!favouritesOnly||favouriteIds.includes(e.id))&&words.every(word=>v4Norm([e.name,e.group,e.emphasis,e.attachment,e.height].join(' ')).includes(word)));
}
export function cleanFavourites(input){
 if(!Array.isArray(input))return [];
 const seen=new Set(),out=[];
 for(const f of input){
  if(out.length>=100)break;
  if(!f||typeof f.name!=='string'||typeof f.group!=='string'||typeof f.equipment!=='string'||!f.name.trim()||!f.group.trim()||!f.equipment.trim()||!['Right','Left','Both'].includes(f.side))continue;
  const item={name:f.name.trim().slice(0,100),group:f.group.trim().slice(0,80),equipment:f.equipment.trim().slice(0,100),side:f.side,emphasis:typeof f.emphasis==='string'?f.emphasis.trim().slice(0,80):'',...setupOf(f.setup),libraryId:typeof f.libraryId==='string'&&v4Library.some(x=>x.id===f.libraryId)?f.libraryId:''};
  const key=exerciseIdentity(item);if(seen.has(key))continue;seen.add(key);out.push(item);
 }
 return out;
}
export function readFavourites(storage=globalThis.localStorage){try{return cleanFavourites(JSON.parse(storage.getItem(FAVOURITES_KEY)||'[]'))}catch{return []}}
export function writeFavourites(items,storage=globalThis.localStorage){const clean=cleanFavourites(items);storage.setItem(FAVOURITES_KEY,JSON.stringify(clean));return clean}
export function mergeFavourites(items,storage=globalThis.localStorage){return writeFavourites([...readFavourites(storage),...cleanFavourites(items)],storage)}

// V4.1: device-only training resource bookmarks. Links open only on request.
export const RESOURCES_KEY='gerald-gym-log:v1:resources';
export const builtInResources=[
 {title:'Muscle & Strength website',url:'https://www.muscleandstrength.com/',description:'Workouts, exercise guides and training resources'},
 {title:'Muscle & Strength exercise library',url:'https://www.muscleandstrength.com/exercises',description:'Browse exercise videos by muscle group or equipment'},
 {title:'Muscle & Strength on YouTube',url:'https://www.youtube.com/channel/UC5_i5V3xXxdqF5VKVmJWVZQ',description:'Official video channel'},
 {title:'One-leg cable calf raise',url:'https://www.muscleandstrength.com/exercises/one-leg-cable-calf-raise.html',description:'Detailed calf-raise guide'},
 {title:'Life Fitness dual adjustable pulley guide',url:DAP_GUIDE,description:'Manufacturer exercise chart'}
];
export function cleanResourceUrl(raw){
 if(typeof raw!=='string'||raw.length>2048)return '';
 try{const u=new URL(raw.trim());if(u.protocol!=='https:'||!u.hostname||u.username||u.password)return '';return u.href}catch{return ''}
}
export function cleanResources(input){
 if(!Array.isArray(input))return [];
 const out=[],seen=new Set(builtInResources.map(r=>r.url));
 for(const r of input){
  if(out.length>=100)break;
  if(!r||typeof r.title!=='string')continue;
  const title=r.title.trim().slice(0,120),url=cleanResourceUrl(r.url);
  if(!title||!url||seen.has(url))continue;
  seen.add(url);out.push({title,url});
 }
 return out;
}
export function readResources(storage=globalThis.localStorage){try{return cleanResources(JSON.parse(storage.getItem(RESOURCES_KEY)||'[]'))}catch{return []}}
export function writeResources(items,storage=globalThis.localStorage){const clean=cleanResources(items);storage.setItem(RESOURCES_KEY,JSON.stringify(clean));return clean}
export function mergeResources(items,storage=globalThis.localStorage){return writeResources([...readResources(storage),...cleanResources(items)],storage)}
// Only exercise terms are used; no weight, reps, notes or workout history.
export function exerciseGuideQuery(entry={}){
 const name=String(entry.name||'').trim().replace(/\s+/g,' ');
 if(!name)return '';
 let query=name;
 for(const value of [entry.group,entry.equipment]){
  const term=String(value||'').trim().replace(/\s+/g,' ');
  if(term&&!query.toLowerCase().includes(term.toLowerCase()))query+=' '+term;
 }
 return query;
}
export const tiktokExerciseSearch=query=>'https://www.tiktok.com/search?q='+encodeURIComponent(String(query||'').trim()+' exercise form');
export const youtubeExerciseSearch=query=>'https://www.youtube.com/results?search_query='+encodeURIComponent(String(query||'').trim()+' exercise form');

// V5 optional exercise setup is captured in the saved record, not a mutable
// profile reference. Unknown fields stay unknown; no cable-ratio conversion.
export const setupFields=['machine','attachment','height','pulleys','ratio','weightBasis'];
export function cleanSetup(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return {};
 const out={};
 for(const k of setupFields){
  const v=typeof value[k]==='string'?value[k].trim().slice(0,100):'';
  if(!v)continue;
  if(k==='pulleys'&&!['1','2'].includes(v))continue;
  if(k==='weightBasis'&&!['Displayed load','Per pulley','Per dumbbell','Total load','Added load'].includes(v))continue;
  out[k]=v;
 }
 return out;
}
export const setupIdentity=value=>JSON.stringify(setupFields.map(k=>v4Norm(cleanSetup(value)[k])));
export const setupSummary=value=>{
 const s=cleanSetup(value);return [s.machine,s.attachment,s.height?'Height: '+s.height:'',s.pulleys?s.pulleys+' pulley'+(s.pulleys==='2'?'s':''):'',s.ratio?'Ratio '+s.ratio:'',s.weightBasis].filter(Boolean).join(' · ');
};
export const hasSetup=value=>Object.keys(cleanSetup(value)).length>0;
export const setupOf=value=>hasSetup(value)?{setup:cleanSetup(value)}:{};
export const PERSONAL_KEY='gerald-gym-log:v1:personal-library';
export const ROUTINES_KEY='gerald-gym-log:v1:routines';
export const PREFERENCES_KEY='gerald-gym-log:v1:preferences';
export const newId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const str=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
export function cleanProfile(f){
 if(!f||typeof f!=='object')return null;
 const name=str(f.name,100),group=str(f.group,80),equipment=str(f.equipment,100),side=f.side;
 if(!name||!group||!equipment||!['Right','Left','Both'].includes(side))return null;
 return {id:str(f.id,100)||newId(),name,group,equipment,side,emphasis:str(f.emphasis,80),...setupOf(f.setup),guide:cleanResourceUrl(f.guide),notes:str(f.notes,1000)};
}
export function cleanProfiles(items){
 if(!Array.isArray(items))return [];
 const out=[],keys=new Set(),ids=new Set();
 for(const item of items){
  const p=cleanProfile(item);if(!p||out.length>=200)continue;
  const key=exerciseIdentity(p);if(keys.has(key)||ids.has(p.id))continue;
  keys.add(key);ids.add(p.id);out.push(p)
 }
 return out;
}
export function cleanRoutines(items){
 if(!Array.isArray(items))return [];
 const out=[],ids=new Set(),keys=new Set();
 for(const item of items){
  if(!item||out.length>=100||!Array.isArray(item.exercises))continue;
  const name=str(item.name,100),id=str(item.id,100)||newId();
  if(!name||ids.has(id)||keys.has(v4Norm(name)))continue;
  const exercises=item.exercises.slice(0,100).flatMap(e=>{
   const p=cleanProfile(e); if(!p)return [];
   const plan=Array.isArray(e.plan)?e.plan.filter(t=>['Working','Warm-up'].includes(t)).slice(0,100):[];
   const {name,group,equipment,side,emphasis,setup}=p;
   return [{name,group,equipment,side,emphasis,...setupOf(setup),plan:plan.length?plan:['Working']}];
  });
  if(!exercises.length)continue;
  ids.add(id);keys.add(v4Norm(name));out.push({id,name,exercises});
 }
 return out;
}
export function routineFromWorkout(w,name=w?.title||'My routine'){
 return cleanRoutines([{id:newId(),name,exercises:(w?.exercises||[]).map(e=>({...e,equipment:e.equipment||"Equipment not specified",plan:(e.sets||[]).map(s=>s.type)}))}])[0]||null;
}
export function routineExercises(r){
 return (cleanRoutines([r])[0]?.exercises||[]).map(({plan,...e})=>({...e,id:newId(),sets:plan.map(type=>({kg:'',reps:'',type}))}));
}
export function cleanPreferences(p={}){
 return {weeklyGoal:Number.isInteger(p?.weeklyGoal)&&p.weeklyGoal>=1&&p.weeklyGoal<=7?p.weeklyGoal:3,restSeconds:[60,90,120,150,180,240,300].includes(p?.restSeconds)?p.restSeconds:120,keepValues:p?.keepValues===true};
}
const readList=(key,clean,storage)=>{try{return clean(JSON.parse(storage.getItem(key)||'null'))}catch{return clean(null)}};
const writeList=(key,clean,items,storage)=>{const next=clean(items);storage.setItem(key,JSON.stringify(next));return next};
export const readProfiles=(s=globalThis.localStorage)=>readList(PERSONAL_KEY,cleanProfiles,s);
export const writeProfiles=(items,s=globalThis.localStorage)=>writeList(PERSONAL_KEY,cleanProfiles,items,s);
export const mergeProfiles=(items,s=globalThis.localStorage)=>writeProfiles([...readProfiles(s),...cleanProfiles(items)],s);
export const readRoutines=(s=globalThis.localStorage)=>readList(ROUTINES_KEY,cleanRoutines,s);
export const writeRoutines=(items,s=globalThis.localStorage)=>writeList(ROUTINES_KEY,cleanRoutines,items,s);
export const mergeRoutines=(items,s=globalThis.localStorage)=>writeRoutines([...readRoutines(s),...cleanRoutines(items)],s);
export const readPreferences=(s=globalThis.localStorage)=>readList(PREFERENCES_KEY,cleanPreferences,s);
export const writePreferences=(p,s=globalThis.localStorage)=>writeList(PREFERENCES_KEY,cleanPreferences,p,s);
export function setupChoices(workouts,profiles,equipment,gym){
 const seen=new Set(),out=[];
 for(const e of [...workouts.filter(w=>v4Norm(w.location)===v4Norm(gym)).flatMap(w=>w.exercises||[]),...profiles]){
  if(v4Norm(e.equipment)!==v4Norm(equipment)||!hasSetup(e.setup))continue;
  const key=setupIdentity(e.setup);if(seen.has(key))continue;seen.add(key);out.push(cleanSetup(e.setup));if(out.length===40)break;
 }
 return out;
}
export function workingStats(sets){
 const valid=(sets||[]).filter(validWorking);
 return {sets:valid.length,reps:valid.reduce((n,s)=>n+Number(s.reps),0),volume:valid.reduce((n,s)=>n+Number(s.kg)*Number(s.reps),0),max:valid.length?Math.max(...valid.map(s=>Number(s.kg))):null,items:valid};
}
export function compareSessions(workouts,draft,entry){
 if(!draft||!entry?.name||!entry?.group||!entry?.equipment)return null;
 const get=w=>(w.exercises||[]).filter(e=>sameV4Exercise(e,entry)).flatMap(e=>e.sets||[]);
 const previous=[...workouts].filter(w=>w.id!==draft.id&&w.date<=draft.date&&v4Norm(w.location)===v4Norm(draft.location)).sort((a,b)=>b.date.localeCompare(a.date)).map(w=>({date:w.date,...workingStats(get(w))})).find(w=>w.sets>0)||null;
 const current=workingStats(get(draft));
 return {previous,current};
}
export function sideTrends(workouts,exercise,metric='max',weight=null){
 if(!exercise)return [];
 const map=new Map();
 for(const w of workouts)for(const e of w.exercises||[]){
  if(!sameV4Exercise(e,exercise,false))continue;
  const sets=(e.sets||[]).filter(validWorking).filter(s=>metric!=='atWeight'||(weight!==null&&Number(s.kg)===Number(weight)));
  if(!sets.length)continue;
  const p=map.get(w.date)||{date:w.date,Right:[],Left:[],Both:[]};
  if(p[e.side])p[e.side].push(...sets);map.set(w.date,p);
 }
 return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(p=>({date:p.date,...Object.fromEntries(['Right','Left','Both'].map(side=>{
  const sets=p[side],stats=workingStats(sets);
  return [side,!sets.length?null:metric==='atWeight'?Math.max(...sets.map(s=>Number(s.reps))):stats[metric]];
 }))}));
}
export function matchWeights(workouts,exercise){
 if(!exercise)return [];
 return [...new Set(workouts.flatMap(w=>(w.exercises||[]).filter(e=>sameV4Exercise(e,exercise,false)).flatMap(e=>(e.sets||[]).filter(validWorking).map(s=>Number(s.kg)))))].sort((a,b)=>b-a);
}
// Empty plan placeholders are not completed sets. Partially filled rows must
// be fixed; fully empty ones can only be skipped after explicit confirmation.
export function inspectDraft(workout){
 let empty=0,partial=0,invalid=0;
 const exercises=(workout?.exercises||[]).flatMap(e=>{
  const sets=(e.sets||[]).filter(s=>{
   const a=s.kg===''||s.kg==null,b=s.reps===''||s.reps==null;
   if(a&&b){empty++;return false}if(a||b){partial++;return false}
   if(!Number.isFinite(Number(s.kg))||Number(s.kg)<0||Number(s.kg)>10000||!Number.isInteger(Number(s.reps))||Number(s.reps)<1||Number(s.reps)>10000){invalid++;return false}
   return true;
  });
  return sets.length?[{...e,sets}]:[];
 });
 return {empty,partial,invalid,exercises};
}
export function calendarMonth(year,month,workouts){
 const start=new Date(year,month,1),days=new Date(year,month+1,0).getDate(),offset=(start.getDay()+6)%7;
 const counts=new Map();for(const w of workouts)counts.set(w.date,(counts.get(w.date)||0)+1);
 return {offset,days,dates:Array.from({length:days},(_,i)=>{const date=year+'-'+String(month+1).padStart(2,'0')+'-'+String(i+1).padStart(2,'0');return {date,day:i+1,count:counts.get(date)||0}})};
}

export function fillPlannedSets(existing,incoming){
 const remaining=[...incoming];
 const result=(existing||[]).map(s=>{
  if(s.kg!==''||s.reps!=='')return s;
  const i=remaining.findIndex(n=>n.type===s.type);
  return i<0?s:remaining.splice(i,1)[0];
 });
 return [...result,...remaining];
}
