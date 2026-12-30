import { localRequest } from "../local-storage.js";
import BackupPanel from "../backup-panel.js";
import {LocationField,GymFilter,gymChoices,gymName,filterGym,previousPerformance,lastDraftSet,LastPerformance,RpeSelect,RestTimer,allLocations} from "../workout-tools.js";
import {useEffect,useMemo,useState} from "react";
import {muscleEmphases,emphasisOf,exerciseIdentity,readFavourites,writeFavourites,v4Library,fullBodyIds,sameV4Exercise,readResources,writeResources,setupOf,setupSummary,cleanSetup,setupChoices,readProfiles,writeProfiles,readRoutines,writeRoutines,readPreferences,writePreferences,cleanProfile,routineFromWorkout,routineExercises,inspectDraft,fillPlannedSets,workingStats,exerciseGuideQuery} from "../v4-tools.js";
import {SetupEditor,ProfileDialog,PersonalLibrary,RoutineDialog,SessionCompare,TrainingCalendar,MuscleMap,SideTrendPanel,Preferences} from "./v5-ui.tsx";
import {CoveragePanel,LibraryDialog,StrengthComparison,TrainingResources,ExerciseSearchLinks} from "./v4-ui.tsx";
import {Activity, CalendarDays, ChartNoAxesCombined, Check, ChevronDown, ChevronLeft, ChevronRight, CirclePlus, Clock, Download, Dumbbell, Flame, History, LayoutDashboard, Menu, Plus, Save, Search, Target, Trash2, TrendingUp, X, Pencil, Repeat2, Weight} from "lucide-react";

type SetLog={kg:number|string,reps:number|string,type:"Working"|"Warm-up",rpe?:number|""};
type Setup=Record<string,string>;
type Exercise={setup?:Setup;id:string,name:string,group:string,emphasis?:string,equipment?:string,side:"Both"|"Left"|"Right",sets:SetLog[]};
type Workout={id:string,date:string,title:string,duration:number|string,notes:string,location?:string,exercises:Exercise[]};
type Tab="Dashboard"|"Log workout"|"History"|"Progress"|"Library";
const catalog:Record<string,string[]>={
 "Biceps":["Cable biceps curl – straight bar","Cable biceps curl – rope","Dumbbell biceps curl","Hammer curl","Reverse cable curl","Single-arm cable curl"],
 "Triceps":["Triceps pushdown","Triceps overhead extension","Triceps rope pushdown","Triceps overhead rope extension","Single-arm triceps pushdown","Triceps straight bar pushdown"],
 "Back":["Lat pulldown","Lat pulldown – rope","Seated cable row","Low row","Face pull"],
 "Chest":["Chest press","Cable chest fly","Push-up"],
 "Shoulders":["Shoulder press","Lateral raise","Front raise","Reverse fly"],
 "Legs":["Squat","Sumo squat","Leg press","Leg extension","Leg curl","Hip adduction","Calf raise"],
 "Core":["Cable crunch","Plank","Ab crunch","Leg raise"],
 "Other":["Treadmill","Cycling","Custom exercise"]
};
const muscleCategories=[
 {label:"Upper body",options:[["Chest","Chest"],["Back","Back"],["Shoulders","Shoulders"],["Biceps","Biceps"],["Triceps","Triceps"],["Forearms","Forearms"]]},
 {label:"Core",options:[["Core","Core / Abdominals"]]},
 {label:"Lower body",options:[["Quadriceps","Quadriceps (front thigh)"],["Hamstrings","Hamstrings (back thigh)"],["Glutes","Glutes (buttocks)"],["Hip adductors","Hip adductors (inner thigh)"],["Hip abductors","Hip abductors (outer hip)"],["Calves","Calves"],["Tibialis anterior","Tibialis anterior (shin)"]]}
];
const presetGroups=muscleCategories.flatMap(section=>section.options.map(([value])=>value));
const customMuscleValue="__custom_muscle_entry__";
type Entry={setup?:Setup;equipment:string,group:string,name:string,emphasis?:string,side:Exercise["side"],kg:string,reps:string,sets:string,type:SetLog["type"],rpe?:number|""};
const initialEntry=():Entry=>({equipment:"",group:"",name:"",emphasis:"",setup:{},side:"Both",kg:"",reps:"",sets:"1",type:"Working",rpe:""});
const normalise=(v:string)=>v.trim().replace(/\s+/g," ").toLowerCase();
const sideLabel=(side:Exercise["side"],group:string)=>/leg|calf|calves|quad|hamstring|glute|adduct|abduct|tibialis/i.test(group)?(side==="Both"?"Both legs":side+" leg"):/bicep|tricep|shoulder|chest|back|forearm|arm/i.test(group)?(side==="Both"?"Both hands":side+" arm"):(side==="Both"?"Both sides":side+" side");
const sameExercise=(e:Exercise,n:string,g:string,eq:string,side:Exercise["side"],emphasis="",setup={})=>sameV4Exercise(e,{name:n,group:g,equipment:eq,side,emphasis,setup});
function uniqueNames(values:(string|undefined)[]){const seen=new Set<string>();return values.filter((v):v is string=>{if(!v?.trim()||seen.has(normalise(v)))return false;seen.add(normalise(v));return true}).slice(0,50)}
function addManualSets(w:Workout, entry:Entry):Workout{
 const eq=entry.equipment.trim(),name=entry.name.trim(),group=entry.group.trim();
 const sets:SetLog[]=Array.from({length:Number(entry.sets)},()=>({kg:Number(entry.kg),reps:Number(entry.reps),type:entry.type,...(entry.rpe?{rpe:entry.rpe}:{})}));
 const existing=w.exercises.find(e=>sameExercise(e,name,group,eq,entry.side,entry.emphasis,entry.setup));
 return {...w,exercises:existing?w.exercises.map(e=>e.id===existing.id?{...e,sets:fillPlannedSets(e.sets,sets)}:e):[...w.exercises,{id:uid(),name,group,equipment:eq,side:entry.side,...(entry.emphasis?.trim()?{emphasis:entry.emphasis.trim()}:{}),...setupOf(entry.setup),sets}]};
}
function groupedEntries(exercises:Exercise[]):{equipment:string,group:string,exercises:Exercise[]}[]{
 const list:{equipment:string,group:string,exercises:Exercise[]}[]=[];
 exercises.forEach(e=>{const equipment=e.equipment||"Equipment not specified";let section=list.find(x=>normalise(x.equipment)===normalise(equipment)&&normalise(x.group)===normalise(e.group));if(!section){section={equipment,group:e.group,exercises:[]};list.push(section)}section.exercises.push(e)});
 return list;
}
const nav=[{name:"Dashboard",icon:LayoutDashboard},{name:"Log workout",icon:CirclePlus},{name:"History",icon:History},{name:"Progress",icon:ChartNoAxesCombined},{name:"Library",icon:Search}] as const;
const groupColor:Record<string,string>=Object.assign(Object.create(null),{"Biceps":"#baf36b","Triceps":"#87c9fa","Back":"#dfbbff","Chest":"#ffbb97","Shoulders":"#ffe08d","Forearms":"#e3cf91","Legs":"#75e1b9","Core":"#f89ead","Quadriceps":"#75e1b9","Hamstrings":"#7ccbe0","Glutes":"#d2a9ed","Hip adductors":"#efb38b","Hip abductors":"#b8d783","Calves":"#9dd8cb","Tibialis anterior":"#d4bd8e","Other":"#adb6bd"});
const uid=()=>typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():Date.now().toString()+Math.random();
function dateString(d=new Date()){return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
function fmtDate(date:string,opts:Intl.DateTimeFormatOptions={day:"numeric",month:"short",year:"numeric"}){return new Date(date+"T12:00:00").toLocaleDateString("en-SG",opts)}
const blankSet=():SetLog=>({kg:"",reps:"",type:"Working"});
const blankWorkout=():Workout=>({id:uid(),date:dateString(),title:"Strength training",duration:"",notes:"",location:"",exercises:[]});
const setsOf=(w:Workout)=>w.exercises.flatMap(e=>e.sets);
const num=(v:string|number)=>Number(v)||0;
const volume=(w:Workout)=>setsOf(w).reduce((s,x)=>s+num(x.kg)*num(x.reps),0);
const count=(w:Workout)=>setsOf(w).filter(s=>s.kg!==""&&s.reps!==""&&s.kg!=null&&s.reps!=null&&Number.isFinite(Number(s.kg))&&num(s.kg)>=0&&Number.isInteger(Number(s.reps))&&num(s.reps)>0).length;
const nice=(n:number)=>n.toLocaleString("en-SG",{maximumFractionDigits:2});
const exerciseLabel=(e:Exercise)=>e.name+" ("+e.side+")"+(e.equipment?" · "+e.equipment:"")+" · "+e.group+(e.emphasis?" / "+e.emphasis:"")+" · "+(setupSummary(e.setup)||"Setup not recorded");
const weekStart=(d=new Date())=>{let x=new Date(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return dateString(x)};
function addDays(d:string,n:number){let x=new Date(d+"T12:00:00");x.setDate(x.getDate()+n);return dateString(x)}
function clone<T,>(data:T):T{return JSON.parse(JSON.stringify(data))}
function downloadCSV(workouts:Workout[]){const rows=[["Date","Workout","Duration (min)","Equipment","Muscle group","Exercise","Side","Set","Type","Weight (kg)","Reps","Notes","Gym location","RPE","Muscle emphasis","Machine / model","Attachment","Pulley height","Pulleys used","Pulley ratio","Weight basis","Workout ID","Exercise ID"]];workouts.forEach(w=>w.exercises.forEach(e=>e.sets.forEach((s,i)=>rows.push([w.date,w.title,String(w.duration),e.equipment||"",e.group,e.name,e.side,String(i+1),s.type,String(s.kg),String(s.reps),w.notes,w.location||"",s.rpe==null?"":String(s.rpe),e.emphasis||"",e.setup?.machine||"",e.setup?.attachment||"",e.setup?.height||"",e.setup?.pulleys||"",e.setup?.ratio||"",e.setup?.weightBasis||"",w.id,e.id]))));const csv=rows.map(r=>r.map(x=>'"'+x.replace(/"/g,'""')+'"').join(",")).join("\n");const url=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="gym-workouts.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}

const equipmentCategories = [
  {
    "label": "Cables and pulley",
    "options": [
      "Adjustable cable",
      "Life Fitness Dual Adjustable Pulley",
      "Cable crossover",
      "Functional trainer",
      "Lat pulldown",
      "Seated cable row",
      "Assisted pull-up / dip machine"
    ]
  },
  {
    "label": "Free weights",
    "options": [
      "Dumbbells",
      "Barbell",
      "EZ curl bar",
      "Kettlebell",
      "Weight plates",
      "Bench",
      "Squat rack",
      "Power rack",
      "Smith machine"
    ]
  },
  {
    "label": "Upper-body machines",
    "options": [
      "Chest press machine",
      "Incline chest press",
      "Pec deck / chest fly",
      "Shoulder press machine",
      "Lateral raise machine",
      "Reverse fly machine",
      "Seated row machine",
      "Biceps curl machine",
      "Triceps extension machine"
    ]
  },
  {
    "label": "Lower-body machines",
    "options": [
      "Leg press",
      "Hack squat machine",
      "Leg extension",
      "Seated leg curl",
      "Lying leg curl",
      "Hip adduction machine",
      "Hip abduction machine",
      "Standing calf raise",
      "Seated calf raise",
      "Glute drive / hip thrust machine",
      "Glute kickback machine"
    ]
  },
  {
    "label": "Core and bodyweight",
    "options": [
      "Abdominal crunch machine",
      "Back extension machine",
      "Ab wheel",
      "Pull-up bar",
      "Dip station",
      "Resistance bands",
      "Bodyweight"
    ]
  }
];
const equipmentPresets = equipmentCategories.flatMap(section=>section.options);
const customEquipmentValue = "__custom_equipment_entry__";
function EquipmentField({value,suggestions,onChange}:{value:string;suggestions:string[];onChange:(value:string)=>void}) {
 const [manual,setManual]=useState(false);
 const previous=[...new Set(suggestions)].filter(item=>item&&item!==customEquipmentValue&&!equipmentPresets.includes(item));
 const known=[...equipmentPresets,...previous];
 const isCustom=manual|| (!!value&&!known.includes(value));
 return <>
  <label>Equipment<select aria-label="Equipment" required value={isCustom?customEquipmentValue:value}
    onChange={event=>{const selected=event.target.value;setManual(selected===customEquipmentValue);onChange(selected===customEquipmentValue?"":selected)}}>
    <option value="" disabled>Select equipment</option>
    {previous.length>0&&<optgroup label="Previously used">{previous.map(item=><option key={item} value={item}>{item}</option>)}</optgroup>}
    {equipmentCategories.map(section=><optgroup key={section.label} label={section.label}>{section.options.map(item=><option key={item} value={item}>{item}</option>)}</optgroup>)}
    <option value={customEquipmentValue}>Other / type my own</option>
  </select></label>
  {isCustom&&<label className="manual-wide">Custom equipment<input aria-label="Custom equipment" required type="text" maxLength={100} autoComplete="off" placeholder="e.g. Life Fitness adjustable cable" value={value} onChange={event=>onChange(event.target.value)}/></label>}
 </>;
}
function App(){

 const [manualMuscle,setManualMuscle]=useState(false),[entry,setEntry]=useState<Entry>(initialEntry),[entryMessage,setEntryMessage]=useState(""),[entryError,setEntryError]=useState(""),[editing,setEditing]=useState<Record<string,boolean>>({});
 const [tab,setTab]=useState<Tab>("Dashboard"),[workouts,setWorkouts]=useState<Workout[]>([]),[draft,setDraft]=useState<Workout|null>(null),[loaded,setLoaded]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false),[toast,setToast]=useState(""),[picker,setPicker]=useState(false),[group,setGroup]=useState("All"),[query,setQuery]=useState(""),[custom,setCustom]=useState(""),[customGroup,setCustomGroup]=useState("Other"),[filter,setFilter]=useState(""),[selected,setSelected]=useState(""),[detail,setDetail]=useState<Workout|null>(null),[confirmDelete,setConfirmDelete]=useState<Workout|null>(null),[weekOffset,setWeekOffset]=useState(0);
 const [preferences,setPreferences]=useState(()=>readPreferences());
 const [profiles,setProfiles]=useState(()=>readProfiles()),[routines,setRoutines]=useState(()=>readRoutines()),[profileDraft,setProfileDraft]=useState(null),[routineDraft,setRoutineDraft]=useState(null),[historyDay,setHistoryDay]=useState(""),[progressPeriod,setProgressPeriod]=useState("all");
 const [favourites,setFavourites]=useState(()=>readFavourites()),[keepValues,setKeepValues]=useState(()=>readPreferences().keepValues),[entryDirty,setEntryDirty]=useState(false),[equipmentEpoch,setEquipmentEpoch]=useState(0);
 const [resources,setResources]=useState(()=>readResources());
 function updateResources(items){setResources(writeResources(items))}
 function updatePreferences(value){try{const p=writePreferences(value);setPreferences(p);setKeepValues(p.keepValues);if(p.restSeconds!==restSeconds){setRestSeconds(p.restSeconds);setRestDeadline(0)}}catch{setError("Could not save preferences.")}}
 function importPreferences(value){setPreferences(value);setKeepValues(value.keepValues);setRestSeconds(value.restSeconds);setRestDeadline(0)}
 function saveProfile(p){if(profiles.length>=200&&!profiles.some(x=>x.id===p.id))throw Error("Library is full.");setProfiles(writeProfiles([p,...profiles.filter(x=>x.id!==p.id)]));setProfileDraft(null);setToast("Personal exercise saved.")}
 function removeProfile(p){if(window.confirm("Remove this personal exercise? Saved workouts are unchanged.")){try{setProfiles(writeProfiles(profiles.filter(x=>x.id!==p.id)));setToast("Personal exercise removed.")}catch{setError("Could not save personal library.")}}}
 function saveRoutine(r){if(routines.length>=100&&!routines.some(x=>x.id===r.id))throw Error("Routine library is full.");setRoutines(writeRoutines([r,...routines.filter(x=>x.id!==r.id)]));setRoutineDraft(null);setToast("Routine saved.")}
 function removeRoutine(r){if(window.confirm("Remove this routine? Saved workouts are unchanged.")){try{setRoutines(writeRoutines(routines.filter(x=>x.id!==r.id)));setToast("Routine removed.")}catch{setError("Could not save routines.")}}}
 function makeRoutine(w){const r=routineFromWorkout(w);if(!r){setError("Add at least one named exercise before saving a routine.");return}setRoutineDraft({...r,id:undefined})}
 function safeToReplace(){return !(draft?.exercises.length||draft?.notes||pendingEntry)||window.confirm("Replace the current unsaved workout? Saved workouts will not change.")}
 function loadRoutine(r){if(!safeToReplace())return;setDraft({...blankWorkout(),title:r.name,location:draft?.location||"",exercises:routineExercises(r)});setTab("Log workout");setDetail(null);setEntry(initialEntry());setEntryDirty(false);setManualMuscle(false);setEquipmentEpoch(x=>x+1);setEditing({});setEntryError("");setEntryMessage("");setToast("Routine loaded with blank planned sets.")}
 function currentProfile(){const candidate=profiles.find(p=>exerciseIdentity(p)===exerciseIdentity(entry));return candidate||{equipment:entry.equipment,group:entry.group,name:entry.name,emphasis:entry.emphasis,side:entry.side,setup:entry.setup||{},guide:"",notes:""}}
 const pendingEntry=(entry.kg!==""||entry.reps!=="")&&entryDirty;
 function toggleFavourite(f){try{const key=exerciseIdentity(f);const libraryId=f.libraryId||"";const already=favourites.some(x=>libraryId?x.libraryId===libraryId:exerciseIdentity(x)===key);const next=already?favourites.filter(x=>libraryId?x.libraryId!==libraryId:exerciseIdentity(x)!==key):[{...f,libraryId},...favourites.filter(x=>exerciseIdentity(x)!==key)];setFavourites(writeFavourites(next));setToast(already?"Favourite removed.":"Favourite saved on this device.")}catch{setError("Could not save favourites on this device.")}}
 function useFavourite(f){if(pendingEntry&&!window.confirm("Replace your unlogged weight and reps with this exercise?"))return;setDraft(d=>d||blankWorkout());setTab("Log workout");setDetail(null);setManualMuscle(false);setEquipmentEpoch(x=>x+1);setEntry({...initialEntry(),equipment:f.equipment,group:f.group,name:f.name,emphasis:f.emphasis||"",setup:cleanSetup(f.setup),side:f.side});setEntryDirty(false);setEntryError("");setEntryMessage("");setPicker(false)}
 function fullBodyTemplate(){if(!safeToReplace())return;setDraft({...blankWorkout(),location:draft?.location||"",title:"Full body · single pulley",exercises:fullBodyIds.flatMap(id=>{const e=v4Library.find(x=>x.id===id);return (e.side==="Right"?["Right","Left"]:["Both"]).map(side=>({id:uid(),name:e.name,group:e.group,equipment:e.equipment,emphasis:e.emphasis,side,setup:cleanSetup({attachment:e.attachment,height:e.height,pulleys:String(e.pulleys)}),sets:[blankSet()]}))})});setTab("Log workout");setPicker(false);setEntry(initialEntry());setEntryDirty(false);setManualMuscle(false);setEditing({});setEntryMessage("");setEntryError("");setToast("Template loaded with blank sets — enter only the exercises you complete.");}
 const [restSeconds,setRestSeconds]=useState(()=>readPreferences().restSeconds),[restDeadline,setRestDeadline]=useState(0),[progressLocation,setProgressLocation]=useState<string|null>(null);
 function startRest(){setRestDeadline(Date.now()+restSeconds*1000)}
 useEffect(()=>{setRestDeadline(0)},[draft?.id]);
 async function refresh(){try{const res=await localRequest("/api/workouts",{cache:"no-store"});const data=await res.json() as Workout[]|{error:string};if(!res.ok)throw new Error((data as {error:string}).error);setWorkouts(data as Workout[]);setError("");}catch(e){setError(e instanceof Error?e.message:"Could not load workouts.");}finally{setLoaded(true)}}
 useEffect(()=>{refresh();try{const stored=localStorage.getItem("gerald-gym-log:v1:draft");if(stored){const w=JSON.parse(stored);setDraft(w);const e=JSON.parse(localStorage.getItem("gerald-gym-log:v1:pending-entry")||"null");if(e?.draftId===w.id&&e.entry){setEntry({...initialEntry(),...e.entry});setEntryDirty(!!e.dirty);}}}catch{}},[]);
 useEffect(()=>{if(!loaded)return;try{if(draft)localStorage.setItem("gerald-gym-log:v1:draft",JSON.stringify(draft));else localStorage.removeItem("gerald-gym-log:v1:draft")}catch{setError("Could not save the draft on this device. Keep this page open and check your browser storage settings.")}},[draft,loaded]);
 useEffect(()=>{if(!loaded)return;try{if(draft)localStorage.setItem("gerald-gym-log:v1:pending-entry",JSON.stringify({draftId:draft.id,entry,dirty:entryDirty}));else localStorage.removeItem("gerald-gym-log:v1:pending-entry")}catch{setError("Could not autosave the current entry on this device.")}},[loaded,draft?.id,entry,entryDirty]);
 useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(""),4000);return()=>clearTimeout(t)}},[toast]);
 function go(t:Tab){setTab(t);setError("");setDetail(null);if(t==="Log workout")setDraft(d=>d||blankWorkout());}
 function update(p:Partial<Workout>){setDraft(d=>d?{...d,...p}:null)}
 function modify(id:string,fn:(e:Exercise)=>Exercise){setDraft(d=>d?{...d,exercises:d.exercises.map(e=>e.id===id?fn(e):e)}:d)}
 function changeEntry(p:Partial<Entry>){if(Object.hasOwn(p,"kg")||Object.hasOwn(p,"reps"))setEntryDirty((p.kg??entry.kg)!==""||(p.reps??entry.reps)!=="");setEntry(e=>({...e,...p}));setEntryMessage("");setEntryError("")}
 function addExercise(name:string,g:string){setManualMuscle(false);changeEntry({group:g,name,emphasis:""});setPicker(false);setQuery("");setCustom("")}
 function addEntry(){
  if(!draft)return;
  const name=entry.name.trim(),equipment=entry.equipment.trim(),muscleGroup=entry.group.trim();
  const kg=Number(entry.kg),reps=Number(entry.reps),n=Number(entry.sets);
  if(!equipment||!muscleGroup||!name){setEntryError("Enter your equipment, muscle group and exercise name.");return}
  if(entry.kg.trim()===""||!Number.isFinite(kg)||kg<0||kg>10000||!Number.isInteger(reps)||reps<1||reps>10000||!Number.isInteger(n)||n<1||n>100){setEntryError("Enter a weight of 0 kg or more, a positive whole number of reps, and 1–100 sets.");return}
  const existing=draft.exercises.find(e=>sameExercise(e,name,muscleGroup,equipment,entry.side,entry.emphasis,entry.setup));
  if(existing&&existing.sets.length+n-Math.min(n,existing.sets.filter(s=>s.kg===""&&s.reps===""&&s.type===entry.type).length)>100){setEntryError("A single exercise can have at most 100 sets.");return}
  if(!existing&&draft.exercises.length>=100){setEntryError("This workout already contains 100 exercises.");return}
  setDraft(d=>d?addManualSets(d,entry):d);startRest();setEntryMessage(n+" "+(n===1?"set":"sets")+" added · "+sideLabel(entry.side,entry.group)+" · "+reps+" reps × "+nice(kg)+" kg");setEntryError("");
  setEntry(e=>({...e,equipment,group:muscleGroup,name,kg:keepValues?String(kg):"",reps:keepValues?String(reps):"",sets:"1",rpe:""}));setEntryDirty(false)
 }
 function repeatOne(){const recentSet=lastDraftSet(draft,entry);if(!draft||!recentSet||pendingEntry)return;const current=draft.exercises.find(e=>sameExercise(e,entry.name,entry.group,entry.equipment,entry.side,entry.emphasis,entry.setup));if(!current||(current.sets.length>=100&&!current.sets.some(s=>s.kg===""&&s.reps===""&&s.type===recentSet.type))){setEntryError("A single exercise can have at most 100 sets.");return}setDraft(w=>w?addManualSets(w,{...entry,kg:String(recentSet.kg),reps:String(recentSet.reps),sets:"1",type:recentSet.type,rpe:entry.rpe??""}):w);setEntry(v=>({...v,rpe:"",...(keepValues?{kg:String(recentSet.kg),reps:String(recentSet.reps)}:{})}));setEntryDirty(false);startRest();setEntryMessage("Last set repeated · "+recentSet.reps+" reps × "+recentSet.kg+" kg");setEntryError("")}
 function editEntry(id:string,on:boolean){setEditing(s=>({...s,[id]:on}))}
 function useEntry(e:Exercise){if(pendingEntry&&!window.confirm("Replace the unlogged weight and reps with this exercise?"))return;setManualMuscle(false);changeEntry({equipment:e.equipment||"",group:e.group,name:e.name,emphasis:e.emphasis||"",setup:cleanSetup(e.setup),side:e.side,kg:"",reps:"",sets:"1",type:"Working",rpe:""});document.getElementById("manual-entry")?.scrollIntoView({behavior:"smooth",block:"start"})}
 function repeat(w:Workout){const r=routineFromWorkout(w);if(!r||!safeToReplace())return;setDraft({...blankWorkout(),title:w.title,location:w.location||"",exercises:routineExercises(r)});setTab("Log workout");setDetail(null);setManualMuscle(false);setEntry(initialEntry());setEntryDirty(false);setEditing({});setEntryMessage("");setEntryError("");setToast("Previous workout loaded as a blank plan. Enter only completed sets.")}
 function startTemplate(name:string,names:string[]){setDraft(d=>({...d||blankWorkout(),title:name,exercises:names.map(n=>({id:uid(),name:n,group:Object.keys(catalog).find(g=>catalog[g].includes(n))||"Other",side:"Both",sets:[blankSet(),blankSet(),blankSet()]}))}));go("Log workout")}
 async function save(){if(!draft)return;setError("");if(pendingEntry){setEntryError("You have an unlogged entry. Add it to the workout or clear the weight and reps first.");document.getElementById("manual-entry")?.scrollIntoView({behavior:"smooth",block:"start"});return}if(!draft.title.trim()||!draft.date||!draft.exercises.length){setError("Enter a workout name, date and at least one exercise.");return}const report=inspectDraft(draft);if(report.partial||report.invalid){setError("Fix incomplete or invalid set rows before saving. For bodyweight exercises, enter 0 kg.");return}if(!report.exercises.length){setError("Log at least one completed set before saving.");return}if(report.empty&&!window.confirm("Skip "+report.empty+" entirely blank planned set(s) and save only completed sets?"))return;setBusy(true);
 try{const w={...draft,title:draft.title.trim(),duration:num(draft.duration),exercises:report.exercises.map(e=>({...e,sets:e.sets.map(s=>({...s,kg:num(s.kg),reps:num(s.reps)}))}))};const r=await localRequest("/api/workouts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(w)});const payload=await r.json() as Workout|{error:string};if(!r.ok)throw new Error((payload as {error:string}).error);const data=payload as Workout;setWorkouts(prev=>[data,...prev.filter(x=>x.id!==data.id)].sort((a,b)=>b.date.localeCompare(a.date)));setDraft(null);setManualMuscle(false);setEntry(initialEntry());setEntryDirty(false);setEntryMessage("");setEntryError("");setEditing({});setTab("History");setToast("Workout saved successfully.");}catch(e){setError(e instanceof Error?e.message:"Unable to save. Try again.")}finally{setBusy(false)}}
 async function erase(w:Workout){setBusy(true);try{const r=await localRequest("/api/workouts?id="+encodeURIComponent(w.id),{method:"DELETE"});if(!r.ok)throw new Error((await r.json() as {error:string}).error);setWorkouts(a=>a.filter(x=>x.id!==w.id));setConfirmDelete(null);setDetail(null);setToast("Workout deleted.");}catch(e){setError(e instanceof Error?e.message:"Unable to delete.")}finally{setBusy(false)}}
 const priorExercises=useMemo(()=>[...(draft?.exercises||[]).slice().reverse(),...workouts.flatMap(w=>w.exercises)],[draft?.exercises,workouts]);
 const equipmentSuggestions=uniqueNames(priorExercises.map(e=>e.equipment)),groupSuggestions=uniqueNames([...(!manualMuscle&&entry.group?[entry.group]:[]),...priorExercises.map(e=>e.group)]).filter(g=>!presetGroups.includes(g)&&g!==customMuscleValue),nameSuggestions=uniqueNames([...priorExercises.filter(e=>normalise(e.group)===normalise(entry.group)).map(e=>e.name),...priorExercises.map(e=>e.name)]);
 const currentWeek=weekStart();const start=addDays(currentWeek,weekOffset*7),end=addDays(start,6);
 const thisWeek=workouts.filter(w=>w.date>=start&&w.date<=end),recent=workouts.slice(0,4),weeklyVolume=thisWeek.reduce((s,w)=>s+volume(w),0);
 const prevWeek=workouts.filter(w=>w.date>=addDays(start,-7)&&w.date<start);
 const muscle=useMemo(()=>{const result=new Map<string,number>();thisWeek.forEach(w=>w.exercises.forEach(e=>result.set(e.group,(result.get(e.group)||0)+e.sets.filter(s=>s.type==="Working").length)));return [...result.entries()].sort((a,b)=>b[1]-a[1])},[thisWeek]);
 const locationOptions=gymChoices(workouts),locationChoice=progressLocation===allLocations||locationOptions.includes(progressLocation)?progressLocation:(locationOptions[0]||"");
 const progressDays=Number(progressPeriod),progressFrom=progressPeriod==="all"?"":addDays(dateString(),-progressDays+1);
 const filteredWorkouts:Workout[]=filterGym(workouts,locationChoice).filter(w=>!progressFrom||w.date>=progressFrom);
 const allExercises=Array.from(new Set(filteredWorkouts.flatMap(w=>w.exercises.map(exerciseLabel)))).sort();
 const activeExercise=allExercises.includes(selected)?selected:allExercises[0]||"";
 const activeRecord=filteredWorkouts.flatMap(w=>w.exercises).find(e=>exerciseLabel(e)===activeExercise);
 const points=useMemo(()=>{const map=new Map<string,{date:string,max:number,volume:number,sets:number}>();filteredWorkouts.forEach(w=>w.exercises.filter(e=>exerciseLabel(e)===activeExercise).forEach(e=>{const p=map.get(w.date)||{date:w.date,max:0,volume:0,sets:0};e.sets.filter(s=>s.type==="Working").forEach(s=>{p.max=Math.max(p.max,num(s.kg));p.volume+=num(s.kg)*num(s.reps);p.sets++});map.set(w.date,p)}));return [...map.values()].filter(p=>p.sets>0).sort((a,b)=>a.date.localeCompare(b.date))},[filteredWorkouts,activeExercise]);
 const history=workouts.filter(w=>(!historyDay||w.date===historyDay)&&(w.title+" "+w.date+" "+gymName(w)+" "+w.exercises.map(exerciseLabel).join(" ")).toLowerCase().includes(filter.toLowerCase()));
 const exerciseCount=workouts.reduce((n,w)=>n+w.exercises.length,0);
 const today=new Date();
 const dateLabel=today.toLocaleDateString("en-SG",{weekday:"long",day:"numeric",month:"long"});
 const listItem=(w:Workout)=><button className="workout-row" key={w.id} onClick={()=>setDetail(w)}><div className="row-date"><strong>{fmtDate(w.date,{day:"numeric"})}</strong><span>{fmtDate(w.date,{month:"short"})}</span></div><div className="row-main"><strong>{w.title}</strong><span>{w.exercises.length} exercises · {count(w)} sets{num(w.duration)>0?" · "+w.duration+" min":""}{w.location?" · "+w.location:""}</span></div><div className="row-volume"><strong>{nice(volume(w))}</strong><span>kg volume</span></div><ChevronRight size={18}/></button>
 return <div className="shell">
 <aside className="sidebar"><div className="brand"><div className="brand-icon"><Dumbbell size={25}/></div><div>GYM<span>LOG</span><small>TRAINING JOURNAL · V5</small></div></div><div className="nav-label">WORKSPACE</div><nav>{nav.map(({name,icon:Icon})=><button key={name} className={tab===name?"nav-item selected":"nav-item"} onClick={()=>go(name)}><Icon size={20}/>{name}</button>)}</nav><div className="sidebar-bottom"><div className="goal-card"><Target size={22}/><strong>Weekly goal</strong><span>{preferences.weeklyGoal} workouts a week</span><div className="small-progress"><i style={{width:Math.min(100,workouts.filter(w=>w.date>=currentWeek&&w.date<=addDays(currentWeek,6)).length/preferences.weeklyGoal*100)+"%"}}/></div></div><div className="profile"><div className="avatar">G</div><div><strong>My training</strong><small>Stored on this device</small></div></div></div></aside>
 <main>
 <header className="topbar"><div className="mobile-brand"><div className="brand-icon"><Dumbbell size={22}/></div><b>GYM<span>LOG</span><span className="v4-version">V5</span></b></div><div className="breadcrumb">My training <ChevronRight size={14}/> <strong>{tab}</strong></div><span className="topdate"><CalendarDays size={17}/>{dateLabel}</span><button className="primary small" onClick={()=>go("Log workout")}><Plus size={18}/><span>Log workout</span></button></header>
 <div className="content">
 {toast&&<div className="toast" role="status"><Check size={18}/>{toast}</div>}
 {error&&<div className="alert" role="alert">{error}<button onClick={()=>{setError("");if(tab!=="Log workout")refresh()}}>{tab==="Log workout"?"Dismiss":"Retry"}</button></div>}
 {tab==="Dashboard"&&<>
 <section className="hero"><div className="hero-content"><p className="eyebrow"><span className="dot"/> YOUR TRAINING SPACE</p><h1>Build strength.<br/><em>Track every rep.</em></h1><p>Keep your training consistent, one workout at a time.</p><button className="primary" onClick={()=>go("Log workout")}><Plus size={20}/>{draft?"Continue workout":"Start workout"}</button></div><div className="hero-art" aria-hidden="true"><div className="ring ring1"/><div className="ring ring2"/><Dumbbell strokeWidth={1.25}/></div></section>
 <BackupPanel workouts={workouts} onImported={setWorkouts} onFavourites={setFavourites} onResources={setResources} onProfiles={setProfiles} onRoutines={setRoutines} onPreferences={importPreferences}/>
 <section className="panel v4-quick-fav"><div><h2>Exercise library</h2><p>Single-pulley guides, favourites and workout template.</p></div><button type="button" className="secondary" onClick={()=>setPicker(true)}><Search size={17}/> Browse exercises</button><button type="button" className="secondary" onClick={()=>go("Library")}>My exercises &amp; routines</button></section>
 <TrainingResources resources={resources} onResources={updateResources} initialExpanded={false}/>
 <div className="section-line"><h2>This week</h2><div className="week-switch"><button aria-label="Previous week" onClick={()=>setWeekOffset(x=>x-1)}><ChevronLeft size={18}/></button><span>{fmtDate(start,{day:"numeric",month:"short"})} – {fmtDate(end,{day:"numeric",month:"short"})}</span><button aria-label="Next week" disabled={weekOffset===0} onClick={()=>setWeekOffset(x=>Math.min(x+1,0))}><ChevronRight size={18}/></button></div></div>
 <div className="stats"><div className="stat"><div className="stat-label"><Dumbbell size={19}/> Workouts</div><div className="stat-value">{thisWeek.length}<span> / {preferences.weeklyGoal}</span></div><div className="meter"><i style={{width:Math.min(thisWeek.length/preferences.weeklyGoal*100,100)+"%"}}/></div><small>{Math.max(0,preferences.weeklyGoal-thisWeek.length)} remaining to your goal</small></div><div className="stat"><div className="stat-label"><Weight size={19}/> Training volume</div><div className="stat-value">{nice(weeklyVolume)}<span> kg</span></div><small>Weight × reps across all sets</small></div><div className="stat"><div className="stat-label"><Activity size={19}/> Sets completed</div><div className="stat-value">{thisWeek.reduce((s,w)=>s+count(w),0)}</div><small>{thisWeek.reduce((s,w)=>s+setsOf(w).reduce((a,x)=>a+num(x.reps),0),0)} total reps</small></div><div className="stat"><div className="stat-label"><Clock size={19}/> Time trained</div><div className="stat-value">{thisWeek.reduce((s,w)=>s+num(w.duration),0)}<span> min</span></div><small>Recorded workout duration</small></div></div>
 <div className="dashboard-grid"><section className="panel"><div className="panel-head"><div><h2>Workout activity</h2><p>Sessions across the week</p></div><CalendarDays size={20}/></div><div className="week-chart">{Array.from({length:7},(_,i)=>{const day=addDays(start,i),n=thisWeek.filter(w=>w.date===day).length;return <div className="day-column" key={day}><span className="bar-number">{n||"–"}</span><div className="bar-track"><div className={n?"bar active":"bar"} style={{height:n?Math.max(20,n/Math.max(1,...Array.from({length:7},(_,j)=>thisWeek.filter(w=>w.date===addDays(start,j)).length))*100)+"%":"4px"}}/></div><span className={day===dateString()?"today":""}>{fmtDate(day,{weekday:"short"})}</span></div>})}</div><div className="chart-footer"><span><i/> Workout day</span><span>{thisWeek.length} sessions recorded</span></div></section>
 <section className="panel"><div className="panel-head"><div><h2>Muscle groups</h2><p>Working sets logged this week</p></div><Target size={20}/></div>{muscle.length?<div className="muscle-list">{muscle.map(([g,n])=><div className="muscle-row" key={g}><div><span>{g}</span><strong>{n} sets</strong></div><div className="muscle-track"><i style={{background:groupColor[g]||"#cafa66",width:(n/Math.max(...muscle.map(m=>m[1]))*100)+"%"}}/></div></div>)}</div>:<div className="empty small-empty"><Activity size={29}/><strong>No sets yet</strong><p>Log a workout to see your training split.</p></div>}</section></div>
 <CoveragePanel workouts={thisWeek} title="Weekly muscle coverage"/>
 <MuscleMap workouts={workouts}/><TrainingCalendar workouts={workouts} onDate={date=>{setFilter("");setHistoryDay(date);go("History")}}/>
 <section className="panel recent"><div className="panel-head"><div><h2>Recent workouts</h2><p>Your latest training sessions</p></div><button className="text-button" onClick={()=>go("History")}>View all <ChevronRight size={17}/></button></div>{!loaded?<p className="muted">Loading workouts…</p>:recent.length?recent.map(listItem):<div className="empty"><Dumbbell size={32}/><strong>Ready when you are</strong><p>Your first workout will appear here after you save it.</p><button className="secondary" onClick={()=>go("Log workout")}>Log your first workout</button></div>}</section>
 </>}
 {tab==="Log workout"&&draft&&<>
 <div className="page-heading"><div><p className="eyebrow">WORKOUT JOURNAL</p><h1>Log workout</h1><p>Enter the equipment, exercise, weight, reps and number of sets.</p></div><button className="secondary" disabled={busy} onClick={()=>{if(safeToReplace()){setDraft(blankWorkout());setManualMuscle(false);setEntry(initialEntry());setEntryDirty(false);setEntryMessage("");setEntryError("");setEditing({});setToast("New workout started.")}}}><Plus size={18}/> New</button></div>
 <section className="panel session-details"><h2>Session details</h2><div className="field-grid"><label>Workout name<input maxLength={100} value={draft.title} onChange={e=>update({title:e.target.value})} placeholder="e.g. Arms and legs"/></label><label>Date<input type="date" value={draft.date} onChange={e=>update({date:e.target.value})}/></label><label>Duration (min)<input type="number" min="0" max="1440" inputMode="numeric" value={draft.duration} onChange={e=>update({duration:e.target.value})} placeholder="90"/></label><LocationField key={draft.id} value={draft.location||""} workouts={workouts} onChange={value=>update({location:value})}/></div></section>
 <section className="panel v5-session-shortcuts"><div><h2>Routines</h2><p>Load a plan or save the current exercise list.</p></div><button type="button" className="secondary small" onClick={()=>go("Library")}>My routines</button>{draft.exercises.length>0&&<button type="button" className="secondary small" onClick={()=>makeRoutine(draft)}>Save as routine</button>}</section>
 <section className="panel manual-panel" id="manual-entry">
 <div className="panel-head"><div><h2>Log sets</h2><p>Choose equipment and a muscle group, type your exercise, then enter weight, reps and sets.</p></div><button className="text-button" onClick={()=>setPicker(true)}>Exercise library <Search size={17}/></button></div>
 <form onSubmit={ev=>{ev.preventDefault();addEntry()}}>
 <div className="manual-grid">
  <EquipmentField key={draft.id+":"+equipmentEpoch} value={entry.equipment} suggestions={equipmentSuggestions} onChange={equipment=>changeEntry({equipment,setup:{}})}/>
  <label>Muscle group<select aria-label="Muscle group" required value={manualMuscle?customMuscleValue:entry.group} onChange={ev=>{const value=ev.target.value;setManualMuscle(value===customMuscleValue);changeEntry({group:value===customMuscleValue?"":value,emphasis:""})}}><option value="" disabled>Select muscle group</option>{muscleCategories.map(section=><optgroup key={section.label} label={section.label}>{section.options.map(([value,label])=><option key={value} value={value}>{label}</option>)}</optgroup>)}{groupSuggestions.length>0&&<optgroup label="Previously used">{groupSuggestions.map(g=><option key={g} value={g}>{g}</option>)}</optgroup>}<option value={customMuscleValue}>Other / type my own</option></select></label>
  {manualMuscle&&<label className="manual-wide">Custom muscle group<input aria-label="Custom muscle group" required type="text" maxLength={80} autoComplete="off" placeholder="e.g. Brachioradialis" value={entry.group} onChange={ev=>changeEntry({group:ev.target.value,emphasis:""})}/></label>}
  {((muscleEmphases[entry.group]||[]).length>0||entry.emphasis)&&<label className="manual-wide">Muscle emphasis (optional)<select aria-label="Muscle emphasis" value={entry.emphasis||""} onChange={ev=>changeEntry({emphasis:ev.target.value})}><option value="">Not specified</option>{[...new Set([...(muscleEmphases[entry.group]||[]),...(entry.emphasis?[entry.emphasis]:[])])].map(m=><option key={m}>{m}</option>)}</select></label>}
  <label className="manual-wide">Training / exercise<input aria-label="Training / exercise" required type="text" maxLength={100} list={nameSuggestions.length?"exercise-suggestions":undefined} autoComplete="off" placeholder="e.g. Single-arm cable pushdown" value={entry.name} onChange={ev=>changeEntry({name:ev.target.value})}/><datalist id="exercise-suggestions">{nameSuggestions.map(v=><option key={v} value={v}/>)}</datalist></label>
 </div>
 <div className="v51-quick-search" aria-label="Search exercise technique"><div><strong>Exercise video search</strong><p className="muted">{entry.name.trim()?exerciseGuideQuery(entry):"Type an exercise to enable search"}</p></div><ExerciseSearchLinks query={exerciseGuideQuery(entry)}/></div>
 <SetupEditor value={entry.setup||{}} onChange={setup=>changeEntry({setup})} suggestions={setupChoices(workouts,profiles,entry.equipment,draft.location)}/>
 <div className="v4-quick-fav"><button type="button" className="secondary small" disabled={!entry.equipment.trim()||!entry.group.trim()||!entry.name.trim()} onClick={()=>setProfileDraft(currentProfile())}>Save personal exercise</button>{profiles.length>0&&<select aria-label="Choose personal exercise" value="" onChange={e=>{if(e.target.value!=="")useFavourite(profiles[Number(e.target.value)])}}><option value="">Load personal exercise…</option>{profiles.map((p,i)=><option key={p.id} value={i}>{p.name} · {p.side} {setupSummary(p.setup)}</option>)}</select>}<button type="button" className="secondary small" disabled={!entry.equipment.trim()||!entry.group.trim()||!entry.name.trim()} onClick={()=>toggleFavourite(entry)}>{favourites.some(f=>exerciseIdentity(f)===exerciseIdentity(entry))?"★ Remove favourite":"☆ Save as favourite"}</button>{favourites.length>0&&<select aria-label="Choose favourite exercise" value="" onChange={e=>{if(e.target.value!=="")useFavourite(favourites[Number(e.target.value)])}}><option value="">Load favourite…</option>{favourites.map((f,i)=><option key={exerciseIdentity(f)} value={i}>{f.name} · {f.side}{f.emphasis?" · "+f.emphasis:""}</option>)}</select>}</div>
 <div className="manual-side"><label>Training side</label><div className="manual-side-options">{(["Right","Left","Both"] as const).map(side=><button type="button" key={side} aria-pressed={entry.side===side} className={entry.side===side?"active":""} onClick={()=>changeEntry({side})}>{sideLabel(side,entry.group)}</button>)}</div></div>
 {profiles.filter(p=>exerciseIdentity(p)===exerciseIdentity(entry)).map(p=><div className="v5-profile-guide" key={p.id}>{p.guide&&<a href={p.guide} target="_blank" rel="noopener noreferrer">↗ Personal exercise guide</a>}{p.notes&&<p>{p.notes}</p>}</div>)}
 <SessionCompare workouts={workouts} draft={draft} entry={entry}/>
 <LastPerformance previous={previousPerformance(workouts,draft,entry)} last={lastDraftSet(draft,entry)} pending={pendingEntry} onUse={set=>changeEntry({kg:String(set.kg),reps:String(set.reps),sets:"1",type:set.type,rpe:""})} onRepeat={repeatOne}/>
 <div className="numeric-grid">
  <label>Weight (kg)<input aria-label="Manual weight (kg)" required type="number" inputMode="decimal" min="0" max="10000" step="0.01" placeholder="11" value={entry.kg} onChange={ev=>changeEntry({kg:ev.target.value})}/></label>
  <label>Reps per set<input aria-label="Manual reps per set" required type="number" inputMode="numeric" min="1" max="10000" step="1" placeholder="15" value={entry.reps} onChange={ev=>changeEntry({reps:ev.target.value})}/></label>
  <label>Number of sets<input aria-label="Manual number of sets" required type="number" inputMode="numeric" min="1" max="100" step="1" value={entry.sets} onChange={ev=>changeEntry({sets:ev.target.value})}/></label>
 </div>
 <div className="v4-lockline"><label><input type="checkbox" checked={keepValues} onChange={ev=>{updatePreferences({...preferences,keepValues:ev.target.checked});if(!ev.target.checked&&!pendingEntry)setEntry(e=>({...e,kg:"",reps:""}))}}/> Keep weight &amp; reps after adding a set</label>{keepValues&&<span className="muted v4-small">Values stay editable. Only Add logs a set.</span>}</div>
 <label className="entry-rpe">RPE / effort (optional)<RpeSelect value={entry.rpe} onChange={value=>changeEntry({rpe:value})}/></label>
 <div className="manual-actions"><div className="entry-type"><label htmlFor="entry-type">Set type</label><select id="entry-type" value={entry.type} onChange={ev=>changeEntry({type:ev.target.value as SetLog["type"]})}><option>Working</option><option>Warm-up</option></select></div><button type="button" className="secondary" onClick={()=>{changeEntry({kg:"",reps:"",sets:"1",rpe:""});setEntryDirty(false)}}>Clear</button><button type="submit" className="primary"><Plus size={19}/> Add {Number(entry.sets)>0?entry.sets:""} {Number(entry.sets)===1?"set":"sets"}</button></div>
 {entryError&&<p className="entry-error" role="alert">{entryError}</p>}{entryMessage&&<p className="entry-message" role="status"><Check size={17}/>{entryMessage}</p>}
 </form></section>
 <RestTimer seconds={restSeconds} deadline={restDeadline} onDuration={seconds=>{updatePreferences({...preferences,restSeconds:seconds});setRestDeadline(0)}} onStart={startRest} onReset={()=>setRestDeadline(0)}/>
 <CoveragePanel workouts={[draft]} title="Current workout coverage"/>
 <div className="section-line"><h2>Logged exercises <span className="count-label">{count(draft)} sets</span></h2>{workouts.length>0&&!draft.exercises.length&&<button className="secondary small" onClick={()=>repeat(workouts[0])}><Repeat2 size={16}/> Repeat last</button>}</div>
 {!draft.exercises.length&&<div className="panel empty manual-empty"><Dumbbell size={29}/><strong>No sets logged yet</strong><p>Add your completed sets using the form above.</p><div className="templates"><button type="button" className="primary small" onClick={fullBodyTemplate}>Full body · one pulley</button><button type="button" className="secondary small" onClick={()=>go("Library")}>My routines</button></div></div>}
 {groupedEntries(draft.exercises).map(section=><section className="panel equipment-section" key={JSON.stringify([section.equipment,section.group])}>
  <div className="equipment-heading"><div className="exercise-icon" style={{color:groupColor[section.group]||"#cafa66",background:(groupColor[section.group]||"#cafa66")+"18"}}><Dumbbell size={22}/></div><div><h2>{section.equipment}</h2><p>{section.group} · {section.exercises.reduce((n,e)=>n+e.sets.filter(s=>s.kg!==""&&s.reps!=="").length,0)} completed sets</p></div></div>
  {section.exercises.map(e=>{const expanded=editing[e.id]||e.sets.some(s=>s.kg===""||s.reps==="");return <div className="manual-card" key={e.id}>
   <div className="exercise-head"><div className="exercise-title"><h3>{e.name}</h3>{e.emphasis&&<p className="v4-emphasis-text">{e.emphasis}</p>}{setupSummary(e.setup)&&<p className="v5-setup-summary">{setupSummary(e.setup)}</p>}<span className="side-pill">{sideLabel(e.side,e.group)}</span></div><button className="icon-button" aria-label={"Add more sets for "+e.name+" "+sideLabel(e.side,e.group)} title="Add more sets" onClick={()=>useEntry(e)}><Plus size={20}/></button><button className="icon-button" aria-label={(expanded?"Finish editing ":"Edit sets for ")+e.name+" "+sideLabel(e.side,e.group)} title={expanded?"Done":"Edit sets"} onClick={()=>editEntry(e.id,!expanded)}>{expanded?<Check size={19}/>:<Pencil size={18}/>}</button><button aria-label={"Remove "+e.name+" "+sideLabel(e.side,e.group)} className="icon-button danger" onClick={()=>{if(window.confirm("Remove this exercise and its sets from the workout?"))update({exercises:draft.exercises.filter(x=>x.id!==e.id)})}}><Trash2 size={18}/></button></div>
   {!expanded?<div className="logged-sets">{e.sets.map((s,i)=><div className="logged-set" key={i}><span>Set {i+1}{s.type==="Warm-up"?" · Warm-up":""}{s.rpe?" · RPE "+s.rpe:""}</span><strong>{s.reps} reps × {nice(num(s.kg))} kg</strong><Check size={15}/></div>)}</div>:<>
    <details className="v5-edit-details"><summary>Edit exercise details</summary><div className="v5-fields"><label>Equipment<input maxLength={100} value={e.equipment||""} onChange={ev=>modify(e.id,x=>({...x,equipment:ev.target.value}))}/></label><label>Muscle group<input maxLength={80} value={e.group} onChange={ev=>modify(e.id,x=>({...x,group:ev.target.value}))}/></label><label>Exercise<input maxLength={100} value={e.name} onChange={ev=>modify(e.id,x=>({...x,name:ev.target.value}))}/></label><label>Emphasis<input maxLength={80} value={e.emphasis||""} onChange={ev=>modify(e.id,x=>({...x,emphasis:ev.target.value}))}/></label></div><SetupEditor initialOpen value={e.setup||{}} onChange={setup=>modify(e.id,x=>({...x,setup}))}/></details>
 <div className="side-select"><span>Side</span>{(["Right","Left","Both"] as const).map(side=><button key={side} className={e.side===side?"side-active":""} onClick={()=>modify(e.id,x=>({...x,side}))}>{side}</button>)}</div>
    <div className="set-table"><div className="set-row table-label"><span>Set</span><span>Type</span><span>Weight (kg)</span><span>Reps</span><span className="rpe-header">RPE</span><span/></div>{e.sets.map((s,i)=><div className="set-row" key={i}><span className="set-index">{i+1}</span><select aria-label={"Set "+(i+1)+" type"} value={s.type} onChange={ev=>modify(e.id,x=>({...x,sets:x.sets.map((ss,j)=>j===i?{...ss,type:ev.target.value as SetLog["type"]}:ss)}))}><option>Working</option><option>Warm-up</option></select><input type="number" step="0.01" min="0" inputMode="decimal" aria-label={"Set "+(i+1)+" weight in kg"} value={s.kg} onChange={ev=>modify(e.id,x=>({...x,sets:x.sets.map((ss,j)=>j===i?{...ss,kg:ev.target.value}:ss)}))}/><input type="number" min="1" step="1" inputMode="numeric" aria-label={"Set "+(i+1)+" reps"} value={s.reps} onChange={ev=>modify(e.id,x=>({...x,sets:x.sets.map((ss,j)=>j===i?{...ss,reps:ev.target.value}:ss)}))}/><RpeSelect value={s.rpe} label={"Set "+(i+1)+" RPE"} className="rpe-edit" onChange={value=>modify(e.id,ex=>({...ex,sets:ex.sets.map((set,j)=>j===i?{...set,rpe:value}:set)}))}/><button className="icon-button remove-set" aria-label={"Remove set "+(i+1)} disabled={e.sets.length===1} onClick={()=>modify(e.id,x=>({...x,sets:x.sets.filter((_,j)=>i!==j)}))}><X size={17}/></button></div>)}</div>
    <button className="add-set" disabled={e.sets.length>=100} onClick={()=>modify(e.id,x=>({...x,sets:[...x.sets,x.sets.length?{kg:"",reps:"",type:x.sets[x.sets.length-1].type}:blankSet()]}))}><Plus size={18}/> Add set</button></>}
  </div>})}
 </section>)}
 <section className="panel"><h2>Workout notes</h2><textarea aria-label="Workout notes" maxLength={3000} value={draft.notes} onChange={e=>update({notes:e.target.value})} placeholder="How did the workout feel? Form, effort, personal bests…" rows={4}/></section>
 <div className="save-footer"><div><strong>{draft.exercises.length} exercises · {count(draft)} completed sets</strong><span>{nice(volume(draft))} kg total volume</span></div><button className="primary" disabled={busy} onClick={save}><Save size={19}/>{busy?"Saving…":"Save workout"}</button></div>
 </>}
 {tab==="History"&&<><div className="page-heading"><div><p className="eyebrow">YOUR TRAINING RECORD</p><h1>Workout history</h1><p>Review past sessions and repeat a workout.</p></div><button className="secondary" disabled={!workouts.length} onClick={()=>downloadCSV(workouts)}><Download size={18}/> Export CSV</button></div><BackupPanel workouts={workouts} onImported={setWorkouts} onFavourites={setFavourites} onResources={setResources} onProfiles={setProfiles} onRoutines={setRoutines} onPreferences={importPreferences}/><div className="stats three"><div className="stat"><div className="stat-label"><Dumbbell size={19}/> Total workouts</div><div className="stat-value">{workouts.length}</div></div><div className="stat"><div className="stat-label"><Activity size={19}/> Exercises logged</div><div className="stat-value">{exerciseCount}</div></div><div className="stat"><div className="stat-label"><Weight size={19}/> Lifetime volume</div><div className="stat-value">{nice(workouts.reduce((n,w)=>n+volume(w),0))}<span> kg</span></div></div></div><TrainingCalendar workouts={workouts} onDate={date=>{setHistoryDay(date);setFilter("")}}/><section className="panel"><div className="panel-head"><h2>{historyDay?"Workouts on "+fmtDate(historyDay):"All workouts"}</h2>{historyDay&&<button type="button" className="secondary small" onClick={()=>setHistoryDay("")}>Show all dates</button>}<div className="search"><Search size={18}/><input aria-label="Search workouts" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search workouts"/></div></div>{!loaded?<p className="muted">Loading…</p>:history.length?history.map(listItem):<div className="empty"><History size={32}/><strong>{filter?"No matching workouts":"No workouts logged"}</strong><p>{filter?"Try a different search.":"Start recording your training sessions today."}</p>{!filter&&<button className="primary" onClick={()=>go("Log workout")}><Plus size={18}/> Log workout</button>}</div>}</section></>}
 {tab==="Progress"&&<><div className="page-heading"><div><p className="eyebrow">TRAINING ANALYTICS</p><h1>Progress</h1><p>Track how your strength changes over time.</p></div></div><section className="panel progress-filters"><GymFilter workouts={workouts} value={locationChoice} onChange={value=>{setProgressLocation(value);setSelected("")}}/><label>Period<select aria-label="Progress period" value={progressPeriod} onChange={e=>setProgressPeriod(e.target.value)}><option value="all">All time</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option></select></label><label className="exercise-select">Choose exercise<select value={activeExercise} onChange={e=>setSelected(e.target.value)}>{!allExercises.length&&<option value="">No records in this period</option>}{allExercises.map(e=><option key={e}>{e}</option>)}</select></label></section>{allExercises.length?<><div className="stats three"><div className="stat"><div className="stat-label"><TrendingUp size={19}/> Best working weight</div><div className="stat-value">{nice(Math.max(0,...points.map(x=>x.max)))}<span> kg</span></div></div><div className="stat"><div className="stat-label"><CalendarDays size={19}/> Training days</div><div className="stat-value">{points.length}</div></div><div className="stat"><div className="stat-label"><Weight size={19}/> Total volume</div><div className="stat-value">{nice(points.reduce((n,x)=>n+x.volume,0))}<span> kg</span></div></div></div><section className="panel"><div className="panel-head"><div><h2>Working weight over time</h2><p>Heaviest working set per training day</p></div><TrendingUp size={22}/></div>{points.length?<ProgressGraph points={points}/>:<div className="empty"><p>No working sets logged for this exercise yet.</p></div>}</section><SideTrendPanel key={activeExercise} workouts={filteredWorkouts} exercise={activeRecord} allLocations={locationChoice===allLocations}/><StrengthComparison workouts={filteredWorkouts} exercise={activeRecord} allLocations={locationChoice===allLocations}/><section className="panel"><h2>Session records</h2><div className="progress-table"><div className="progress-tr table-label"><span>Date</span><span>Max weight</span><span>Sets</span><span>Volume</span></div>{[...points].reverse().map(p=><div className="progress-tr" key={p.date}><span>{fmtDate(p.date)}</span><strong>{nice(p.max)} kg</strong><span>{p.sets}</span><span>{nice(p.volume)} kg</span></div>)}</div></section></>:<section className="panel empty"><TrendingUp size={38}/><strong>Your strength journey starts here</strong><p>After you log your first exercise, progress charts and personal bests will appear.</p><button className="primary" onClick={()=>go("Log workout")}><Plus size={18}/> Log workout</button></section>}</>}
 {tab==="Library"&&<><div className="page-heading"><div><h1>Training library</h1><p>Manage your exercises, workout routines and references.</p></div><button type="button" className="secondary" onClick={()=>setPicker(true)}>Browse cable exercises</button></div><PersonalLibrary profiles={profiles} routines={routines} onUseProfile={useFavourite} onEditProfile={setProfileDraft} onDeleteProfile={removeProfile} onNewProfile={()=>setProfileDraft({side:"Both",setup:{}})} onLoadRoutine={loadRoutine} onEditRoutine={setRoutineDraft} onDeleteRoutine={removeRoutine} onNewRoutine={()=>setRoutineDraft({name:"",exercises:[]})}/><TrainingResources resources={resources} onResources={updateResources}/><Preferences preferences={preferences} onChange={updatePreferences}/></>}
 <footer>GYMLOG V5.1 <span>•</span> Saved on this device <span>•</span> All weights in kg</footer>
 </div></main>
 <nav className="mobile-nav">{nav.map(({name,icon:Icon})=><button key={name} className={tab===name?"active":""} onClick={()=>go(name)}><Icon size={22}/><span>{name==="Log workout"?"Log":name}</span></button>)}</nav>
 {picker&&<LibraryDialog onClose={()=>setPicker(false)} onUse={useFavourite} favourites={favourites} onFavourite={toggleFavourite} onFullBody={fullBodyTemplate} resources={resources} onResources={updateResources}/>}
 {detail&&<div className="overlay" onClick={()=>setDetail(null)}><div className="modal detail" role="dialog" aria-modal="true" aria-label="Workout details" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h2>{detail.title}</h2><p>{fmtDate(detail.date)} · {num(detail.duration)} min · {nice(volume(detail))} kg volume{detail.location?" · "+detail.location:""}</p></div><button className="icon-button" aria-label="Close" onClick={()=>setDetail(null)}><X size={24}/></button></div><div className="detail-body">{detail.exercises.map(e=><div className="detail-ex" key={e.id}><h3>{e.name} · {sideLabel(e.side,e.group)}</h3>{setupSummary(e.setup)&&<p className="v5-setup-summary">{setupSummary(e.setup)}</p>}<p>{e.equipment?e.equipment+" · ":""}{e.group}{e.emphasis?" · "+e.emphasis:""}</p>{e.sets.map((s,i)=><div className="detail-set" key={i}><span>Set {i+1}{s.type==="Warm-up"?" · Warm-up":""}{s.rpe?" · RPE "+s.rpe:""}</span><strong>{s.reps} reps × {s.kg} kg</strong></div>)}</div>)}{detail.notes&&<div className="detail-ex"><h3>Notes</h3><p style={{whiteSpace:"pre-wrap"}}>{detail.notes}</p></div>}</div><div className="modal-actions v5-history-actions"><button className="secondary" onClick={()=>{makeRoutine(detail);setDetail(null)}}>Save as routine</button><button className="secondary" onClick={()=>{setConfirmDelete(detail);setDetail(null)}}><Trash2 size={17}/> Delete</button><button className="secondary" onClick={()=>{if(!safeToReplace())return;setManualMuscle(false);setEntry(initialEntry());setEntryDirty(false);setEntryMessage("");setEntryError("");setEditing({});setDraft(clone(detail));go("Log workout")}}><Pencil size={17}/> Edit</button><button className="primary" onClick={()=>repeat(detail)}><Repeat2 size={17}/> Repeat</button></div></div></div>}
 {profileDraft&&<ProfileDialog initial={profileDraft} profiles={profiles} onClose={()=>setProfileDraft(null)} onSave={saveProfile}/>}
 {routineDraft&&<RoutineDialog initial={routineDraft} profiles={profiles} routines={routines} onClose={()=>setRoutineDraft(null)} onSave={saveRoutine}/>}
 {confirmDelete&&<div className="overlay"><div className="modal confirm" role="dialog" aria-modal="true" aria-label="Delete workout"><h2>Delete workout?</h2><p>{confirmDelete.title} on {fmtDate(confirmDelete.date)} will be permanently removed.</p><div className="modal-actions"><button className="secondary" onClick={()=>setConfirmDelete(null)}>Cancel</button><button className="delete-btn" disabled={busy} onClick={()=>erase(confirmDelete)}>{busy?"Deleting…":"Delete workout"}</button></div></div></div>}
 </div>}
function ProgressGraph({points}:{points:{date:string,max:number,volume:number,sets:number}[]}){
 const max=Math.max(1,...points.map(x=>x.max))*1.15;const width=720,height=240,left=48,right=24,top=16,bottom=38;const x=(i:number)=>points.length===1?(left+width-right)/2:left+i*(width-left-right)/(points.length-1);const y=(n:number)=>height-bottom-n/max*(height-top-bottom);const line=points.map((p,i)=>x(i)+","+y(p.max)).join(" ");return <div className="graph-scroll"><svg viewBox={"0 0 "+width+" "+height} className="graph" role="img" aria-label="Maximum working weight by date">{[0,1,2,3,4].map(i=>{const val=max*i/4;return <g key={i}><line x1={left} x2={width-right} y1={y(val)} y2={y(val)} stroke="#303b35" strokeDasharray="4 4"/><text x={left-9} y={y(val)+4} textAnchor="end" fill="#9ca9a1" fontSize="12">{nice(val)}</text></g>})}<polyline points={line} fill="none" stroke="#cafa66" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>{points.map((p,i)=><g key={p.date}><circle cx={x(i)} cy={y(p.max)} r="5" fill="#cafa66" stroke="#151b17" strokeWidth="2"/>{(points.length<=12||i===points.length-1||i%Math.ceil(points.length/8)===0)&&<text x={x(i)} y={height-12} fill="#a9b7ad" textAnchor="middle" fontSize="12">{fmtDate(p.date,{day:"numeric",month:"short"})}</text>}<title>{fmtDate(p.date)}: {p.max} kg</title></g>)}</svg></div>}
export default App;
