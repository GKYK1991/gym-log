import { localRequest } from "../local-storage.js";
import BackupPanel from "../backup-panel.js";
import {LocationField,GymFilter,gymChoices,gymName,filterGym,previousPerformance,lastDraftSet,LastPerformance,RpeSelect,RestTimer,allLocations} from "../workout-tools.js";
import {useEffect,useMemo,useState} from "react";
import {Activity, CalendarDays, ChartNoAxesCombined, Check, ChevronDown, ChevronLeft, ChevronRight, CirclePlus, Clock, Download, Dumbbell, Flame, History, LayoutDashboard, Menu, Plus, Save, Search, Target, Trash2, TrendingUp, X, Pencil, Repeat2, Weight} from "lucide-react";

type SetLog={kg:number|string,reps:number|string,type:"Working"|"Warm-up",rpe?:number|""};
type Exercise={id:string,name:string,group:string,equipment?:string,side:"Both"|"Left"|"Right",sets:SetLog[]};
type Workout={id:string,date:string,title:string,duration:number|string,notes:string,location?:string,exercises:Exercise[]};
type Tab="Dashboard"|"Log workout"|"History"|"Progress";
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
type Entry={equipment:string,group:string,name:string,side:Exercise["side"],kg:string,reps:string,sets:string,type:SetLog["type"],rpe?:number|""};
const initialEntry=():Entry=>({equipment:"",group:"",name:"",side:"Both",kg:"",reps:"",sets:"1",type:"Working",rpe:""});
const normalise=(v:string)=>v.trim().replace(/\s+/g," ").toLowerCase();
const sideLabel=(side:Exercise["side"],group:string)=>/leg|calf|calves|quad|hamstring|glute|adduct|abduct|tibialis/i.test(group)?(side==="Both"?"Both legs":side+" leg"):/bicep|tricep|shoulder|chest|back|forearm|arm/i.test(group)?(side==="Both"?"Both hands":side+" arm"):(side==="Both"?"Both sides":side+" side");
const sameExercise=(e:Exercise,n:string,g:string,eq:string,side:Exercise["side"])=>normalise(e.name)===normalise(n)&&normalise(e.group)===normalise(g)&&normalise(e.equipment||"")===normalise(eq)&&e.side===side;
function uniqueNames(values:(string|undefined)[]){const seen=new Set<string>();return values.filter((v):v is string=>{if(!v?.trim()||seen.has(normalise(v)))return false;seen.add(normalise(v));return true}).slice(0,50)}
function addManualSets(w:Workout, entry:Entry):Workout{
 const eq=entry.equipment.trim(),name=entry.name.trim(),group=entry.group.trim();
 const sets:SetLog[]=Array.from({length:Number(entry.sets)},()=>({kg:Number(entry.kg),reps:Number(entry.reps),type:entry.type,...(entry.rpe?{rpe:entry.rpe}:{})}));
 const existing=w.exercises.find(e=>sameExercise(e,name,group,eq,entry.side));
 return {...w,exercises:existing?w.exercises.map(e=>e.id===existing.id?{...e,sets:[...e.sets,...sets]}:e):[...w.exercises,{id:uid(),name,group,equipment:eq,side:entry.side,sets}]};
}
function groupedEntries(exercises:Exercise[]):{equipment:string,group:string,exercises:Exercise[]}[]{
 const list:{equipment:string,group:string,exercises:Exercise[]}[]=[];
 exercises.forEach(e=>{const equipment=e.equipment||"Equipment not specified";let section=list.find(x=>normalise(x.equipment)===normalise(equipment)&&normalise(x.group)===normalise(e.group));if(!section){section={equipment,group:e.group,exercises:[]};list.push(section)}section.exercises.push(e)});
 return list;
}
const nav=[{name:"Dashboard",icon:LayoutDashboard},{name:"Log workout",icon:CirclePlus},{name:"History",icon:History},{name:"Progress",icon:ChartNoAxesCombined}] as const;
const groupColor:Record<string,string>=Object.assign(Object.create(null),{"Biceps":"#baf36b","Triceps":"#87c9fa","Back":"#dfbbff","Chest":"#ffbb97","Shoulders":"#ffe08d","Forearms":"#e3cf91","Legs":"#75e1b9","Core":"#f89ead","Quadriceps":"#75e1b9","Hamstrings":"#7ccbe0","Glutes":"#d2a9ed","Hip adductors":"#efb38b","Hip abductors":"#b8d783","Calves":"#9dd8cb","Tibialis anterior":"#d4bd8e","Other":"#adb6bd"});
const uid=()=>typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():Date.now().toString()+Math.random();
function dateString(d=new Date()){return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
function fmtDate(date:string,opts:Intl.DateTimeFormatOptions={day:"numeric",month:"short",year:"numeric"}){return new Date(date+"T12:00:00").toLocaleDateString("en-SG",opts)}
const blankSet=():SetLog=>({kg:"",reps:"",type:"Working"});
const blankWorkout=():Workout=>({id:uid(),date:dateString(),title:"Strength training",duration:"",notes:"",location:"",exercises:[]});
const setsOf=(w:Workout)=>w.exercises.flatMap(e=>e.sets);
const num=(v:string|number)=>Number(v)||0;
const volume=(w:Workout)=>setsOf(w).reduce((s,x)=>s+num(x.kg)*num(x.reps),0);
const count=(w:Workout)=>setsOf(w).length;
const nice=(n:number)=>n.toLocaleString("en-SG",{maximumFractionDigits:2});
const exerciseLabel=(e:Exercise)=>e.name+(e.side!=="Both"?" ("+e.side+")":"")+(e.equipment?" · "+e.equipment:"");
const weekStart=(d=new Date())=>{let x=new Date(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return dateString(x)};
function addDays(d:string,n:number){let x=new Date(d+"T12:00:00");x.setDate(x.getDate()+n);return dateString(x)}
function clone<T,>(data:T):T{return JSON.parse(JSON.stringify(data))}
function downloadCSV(workouts:Workout[]){const rows=[["Date","Workout","Duration (min)","Equipment","Muscle group","Exercise","Side","Set","Type","Weight (kg)","Reps","Notes","Gym location","RPE"]];workouts.forEach(w=>w.exercises.forEach(e=>e.sets.forEach((s,i)=>rows.push([w.date,w.title,String(w.duration),e.equipment||"",e.group,e.name,e.side,String(i+1),s.type,String(s.kg),String(s.reps),w.notes,w.location||"",s.rpe==null?"":String(s.rpe)]))));const csv=rows.map(r=>r.map(x=>'"'+x.replace(/"/g,'""')+'"').join(",")).join("\n");const url=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="gym-workouts.csv";a.click();URL.revokeObjectURL(url)}

const equipmentCategories = [
  {
    "label": "Cables and pulley",
    "options": [
      "Adjustable cable",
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
 const [restSeconds,setRestSeconds]=useState(120),[restDeadline,setRestDeadline]=useState(0),[progressLocation,setProgressLocation]=useState<string|null>(null);
 function startRest(){setRestDeadline(Date.now()+restSeconds*1000)}
 useEffect(()=>{setRestDeadline(0)},[draft?.id]);
 async function refresh(){try{const res=await localRequest("/api/workouts",{cache:"no-store"});const data=await res.json() as Workout[]|{error:string};if(!res.ok)throw new Error((data as {error:string}).error);setWorkouts(data as Workout[]);setError("");}catch(e){setError(e instanceof Error?e.message:"Could not load workouts.");}finally{setLoaded(true)}}
 useEffect(()=>{refresh();try{const stored=localStorage.getItem("gerald-gym-log:v1:draft");if(stored)setDraft(JSON.parse(stored))}catch{}},[]);
 useEffect(()=>{if(!loaded)return;try{if(draft)localStorage.setItem("gerald-gym-log:v1:draft",JSON.stringify(draft));else localStorage.removeItem("gerald-gym-log:v1:draft")}catch{setError("Could not save the draft on this device. Keep this page open and check your browser storage settings.")}},[draft,loaded]);
 useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(""),4000);return()=>clearTimeout(t)}},[toast]);
 function go(t:Tab){setTab(t);setError("");setDetail(null);if(t==="Log workout")setDraft(d=>d||blankWorkout());}
 function update(p:Partial<Workout>){setDraft(d=>d?{...d,...p}:null)}
 function modify(id:string,fn:(e:Exercise)=>Exercise){setDraft(d=>d?{...d,exercises:d.exercises.map(e=>e.id===id?fn(e):e)}:d)}
 function changeEntry(p:Partial<Entry>){setEntry(e=>({...e,...p}));setEntryMessage("");setEntryError("")}
 function addExercise(name:string,g:string){setManualMuscle(false);changeEntry({group:g,name});setPicker(false);setQuery("");setCustom("")}
 function addEntry(){
  if(!draft)return;
  const name=entry.name.trim(),equipment=entry.equipment.trim(),muscleGroup=entry.group.trim();
  const kg=Number(entry.kg),reps=Number(entry.reps),n=Number(entry.sets);
  if(!equipment||!muscleGroup||!name){setEntryError("Enter your equipment, muscle group and exercise name.");return}
  if(entry.kg.trim()===""||!Number.isFinite(kg)||kg<0||kg>10000||!Number.isInteger(reps)||reps<1||reps>10000||!Number.isInteger(n)||n<1||n>100){setEntryError("Enter a weight of 0 kg or more, a positive whole number of reps, and 1–100 sets.");return}
  const existing=draft.exercises.find(e=>sameExercise(e,name,muscleGroup,equipment,entry.side));
  if(existing&&existing.sets.length+n>100){setEntryError("A single exercise can have at most 100 sets.");return}
  if(!existing&&draft.exercises.length>=100){setEntryError("This workout already contains 100 exercises.");return}
  setDraft(d=>d?addManualSets(d,entry):d);startRest();setEntryMessage(n+" "+(n===1?"set":"sets")+" added · "+sideLabel(entry.side,entry.group)+" · "+reps+" reps × "+nice(kg)+" kg");setEntryError("");
  setEntry(e=>({...e,equipment,group:muscleGroup,name,kg:"",reps:"",sets:"1",rpe:""}))
 }
 function repeatOne(){const recentSet=lastDraftSet(draft,entry);if(!draft||!recentSet||entry.kg!==""||entry.reps!=="")return;const current=draft.exercises.find(e=>sameExercise(e,entry.name,entry.group,entry.equipment,entry.side));if(!current||current.sets.length>=100){setEntryError("A single exercise can have at most 100 sets.");return}setDraft(w=>w?addManualSets(w,{...entry,kg:String(recentSet.kg),reps:String(recentSet.reps),sets:"1",type:recentSet.type,rpe:entry.rpe??""}):w);setEntry(v=>({...v,rpe:""}));startRest();setEntryMessage("Last set repeated · "+recentSet.reps+" reps × "+recentSet.kg+" kg");setEntryError("")}
 function editEntry(id:string,on:boolean){setEditing(s=>({...s,[id]:on}))}
 function useEntry(e:Exercise){setManualMuscle(false);changeEntry({equipment:e.equipment||"",group:e.group,name:e.name,side:e.side,kg:"",reps:"",sets:"1",type:"Working",rpe:""});document.getElementById("manual-entry")?.scrollIntoView({behavior:"smooth",block:"start"})}
 function repeat(w:Workout){setManualMuscle(false);setEntry(initialEntry());setEntryMessage("");setEntryError("");setEditing({});setDraft({...clone(w),id:uid(),date:dateString(),notes:"",duration:"",exercises:w.exercises.map(e=>({...e,sets:e.sets.map(({rpe,...set})=>set)}))});go("Log workout");setToast("Previous workout copied — adjust your sets before saving.")}
 function startTemplate(name:string,names:string[]){setDraft(d=>({...d||blankWorkout(),title:name,exercises:names.map(n=>({id:uid(),name:n,group:Object.keys(catalog).find(g=>catalog[g].includes(n))||"Other",side:"Both",sets:[blankSet(),blankSet(),blankSet()]}))}));go("Log workout")}
 async function save(){if(!draft)return;setError("");if(entry.kg!==""||entry.reps!==""){setEntryError("You have an unlogged entry. Add it to the workout or clear the weight and reps first.");document.getElementById("manual-entry")?.scrollIntoView({behavior:"smooth",block:"start"});return}if(!draft.title.trim()||!draft.date||!draft.exercises.length){setError("Enter a workout name, date and at least one exercise.");return}if(draft.exercises.some(e=>e.sets.length===0||e.sets.some(s=>s.kg===""||s.reps===""||num(s.kg)<0||num(s.reps)<1||!Number.isInteger(num(s.reps))))){setError("Enter the weight and reps for every set. For bodyweight exercises, use 0 kg.");return}setBusy(true);
 try{const w={...draft,title:draft.title.trim(),duration:num(draft.duration),exercises:draft.exercises.map(e=>({...e,sets:e.sets.map(s=>({...s,kg:num(s.kg),reps:num(s.reps)}))}))};const r=await localRequest("/api/workouts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(w)});const payload=await r.json() as Workout|{error:string};if(!r.ok)throw new Error((payload as {error:string}).error);const data=payload as Workout;setWorkouts(prev=>[data,...prev.filter(x=>x.id!==data.id)].sort((a,b)=>b.date.localeCompare(a.date)));setDraft(null);setManualMuscle(false);setEntry(initialEntry());setEntryMessage("");setEntryError("");setEditing({});setTab("History");setToast("Workout saved successfully.");}catch(e){setError(e instanceof Error?e.message:"Unable to save. Try again.")}finally{setBusy(false)}}
 async function erase(w:Workout){setBusy(true);try{const r=await localRequest("/api/workouts?id="+encodeURIComponent(w.id),{method:"DELETE"});if(!r.ok)throw new Error((await r.json() as {error:string}).error);setWorkouts(a=>a.filter(x=>x.id!==w.id));setConfirmDelete(null);setDetail(null);setToast("Workout deleted.");}catch(e){setError(e instanceof Error?e.message:"Unable to delete.")}finally{setBusy(false)}}
 const priorExercises=useMemo(()=>[...(draft?.exercises||[]).slice().reverse(),...workouts.flatMap(w=>w.exercises)],[draft?.exercises,workouts]);
 const equipmentSuggestions=uniqueNames(priorExercises.map(e=>e.equipment)),groupSuggestions=uniqueNames([...(!manualMuscle&&entry.group?[entry.group]:[]),...priorExercises.map(e=>e.group)]).filter(g=>!presetGroups.includes(g)&&g!==customMuscleValue),nameSuggestions=uniqueNames([...priorExercises.filter(e=>normalise(e.group)===normalise(entry.group)).map(e=>e.name),...priorExercises.map(e=>e.name)]);
 const currentWeek=weekStart();const start=addDays(currentWeek,weekOffset*7),end=addDays(start,6);
 const thisWeek=workouts.filter(w=>w.date>=start&&w.date<=end),recent=workouts.slice(0,4),weeklyVolume=thisWeek.reduce((s,w)=>s+volume(w),0);
 const prevWeek=workouts.filter(w=>w.date>=addDays(start,-7)&&w.date<start);
 const muscle=useMemo(()=>{const result=new Map<string,number>();thisWeek.forEach(w=>w.exercises.forEach(e=>result.set(e.group,(result.get(e.group)||0)+e.sets.filter(s=>s.type==="Working").length)));return [...result.entries()].sort((a,b)=>b[1]-a[1])},[thisWeek]);
 const locationOptions=gymChoices(workouts),locationChoice=progressLocation===allLocations||locationOptions.includes(progressLocation)?progressLocation:(locationOptions[0]||"");
 const filteredWorkouts:Workout[]=filterGym(workouts,locationChoice);
 const allExercises=Array.from(new Set(filteredWorkouts.flatMap(w=>w.exercises.map(exerciseLabel)))).sort();
 const activeExercise=allExercises.includes(selected)?selected:allExercises[0]||"";
 const points=useMemo(()=>{const map=new Map<string,{date:string,max:number,volume:number,sets:number}>();filteredWorkouts.forEach(w=>w.exercises.filter(e=>exerciseLabel(e)===activeExercise).forEach(e=>{const p=map.get(w.date)||{date:w.date,max:0,volume:0,sets:0};e.sets.filter(s=>s.type==="Working").forEach(s=>{p.max=Math.max(p.max,num(s.kg));p.volume+=num(s.kg)*num(s.reps);p.sets++});map.set(w.date,p)}));return [...map.values()].filter(p=>p.sets>0).sort((a,b)=>a.date.localeCompare(b.date))},[filteredWorkouts,activeExercise]);
 const history=workouts.filter(w=>(w.title+" "+w.date+" "+gymName(w)+" "+w.exercises.map(exerciseLabel).join(" ")).toLowerCase().includes(filter.toLowerCase()));
 const exerciseCount=workouts.reduce((n,w)=>n+w.exercises.length,0);
 const today=new Date();
 const dateLabel=today.toLocaleDateString("en-SG",{weekday:"long",day:"numeric",month:"long"});
 const listItem=(w:Workout)=><button className="workout-row" key={w.id} onClick={()=>setDetail(w)}><div className="row-date"><strong>{fmtDate(w.date,{day:"numeric"})}</strong><span>{fmtDate(w.date,{month:"short"})}</span></div><div className="row-main"><strong>{w.title}</strong><span>{w.exercises.length} exercises · {count(w)} sets{num(w.duration)>0?" · "+w.duration+" min":""}{w.location?" · "+w.location:""}</span></div><div className="row-volume"><strong>{nice(volume(w))}</strong><span>kg volume</span></div><ChevronRight size={18}/></button>
 return <div className="shell">
 <aside className="sidebar"><div className="brand"><div className="brand-icon"><Dumbbell size={25}/></div><div>GYM<span>LOG</span><small>TRAINING JOURNAL</small></div></div><div className="nav-label">WORKSPACE</div><nav>{nav.map(({name,icon:Icon})=><button key={name} className={tab===name?"nav-item selected":"nav-item"} onClick={()=>go(name)}><Icon size={20}/>{name}</button>)}</nav><div className="sidebar-bottom"><div className="goal-card"><Target size={22}/><strong>Weekly goal</strong><span>3 workouts a week</span><div className="small-progress"><i style={{width:Math.min(100,workouts.filter(w=>w.date>=currentWeek&&w.date<=addDays(currentWeek,6)).length/3*100)+"%"}}/></div></div><div className="profile"><div className="avatar">G</div><div><strong>My training</strong><small>Stored on this device</small></div></div></div></aside>
 <main>
 <header className="topbar"><div className="mobile-brand"><div className="brand-icon"><Dumbbell size={22}/></div><b>GYM<span>LOG</span></b></div><div className="breadcrumb">My training <ChevronRight size={14}/> <strong>{tab}</strong></div><span className="topdate"><CalendarDays size={17}/>{dateLabel}</span><button className="primary small" onClick={()=>go("Log workout")}><Plus size={18}/><span>Log workout</span></button></header>
 <div className="content">
 {toast&&<div className="toast" role="status"><Check size={18}/>{toast}</div>}
 {error&&<div className="alert" role="alert">{error}<button onClick={()=>{setError("");if(tab!=="Log workout")refresh()}}>{tab==="Log workout"?"Dismiss":"Retry"}</button></div>}
 {tab==="Dashboard"&&<>
 <section className="hero"><div className="hero-content"><p className="eyebrow"><span className="dot"/> YOUR TRAINING SPACE</p><h1>Build strength.<br/><em>Track every rep.</em></h1><p>Keep your training consistent, one workout at a time.</p><button className="primary" onClick={()=>go("Log workout")}><Plus size={20}/>{draft?"Continue workout":"Start workout"}</button></div><div className="hero-art" aria-hidden="true"><div className="ring ring1"/><div className="ring ring2"/><Dumbbell strokeWidth={1.25}/></div></section>
 <BackupPanel workouts={workouts} onImported={setWorkouts}/>
 <div className="section-line"><h2>This week</h2><div className="week-switch"><button aria-label="Previous week" onClick={()=>setWeekOffset(x=>x-1)}><ChevronLeft size={18}/></button><span>{fmtDate(start,{day:"numeric",month:"short"})} – {fmtDate(end,{day:"numeric",month:"short"})}</span><button aria-label="Next week" disabled={weekOffset===0} onClick={()=>setWeekOffset(x=>Math.min(x+1,0))}><ChevronRight size={18}/></button></div></div>
 <div className="stats"><div className="stat"><div className="stat-label"><Dumbbell size={19}/> Workouts</div><div className="stat-value">{thisWeek.length}<span> / 3</span></div><div className="meter"><i style={{width:Math.min(thisWeek.length/3*100,100)+"%"}}/></div><small>{Math.max(0,3-thisWeek.length)} remaining to your goal</small></div><div className="stat"><div className="stat-label"><Weight size={19}/> Training volume</div><div className="stat-value">{nice(weeklyVolume)}<span> kg</span></div><small>Weight × reps across all sets</small></div><div className="stat"><div className="stat-label"><Activity size={19}/> Sets completed</div><div className="stat-value">{thisWeek.reduce((s,w)=>s+count(w),0)}</div><small>{thisWeek.reduce((s,w)=>s+setsOf(w).reduce((a,x)=>a+num(x.reps),0),0)} total reps</small></div><div className="stat"><div className="stat-label"><Clock size={19}/> Time trained</div><div className="stat-value">{thisWeek.reduce((s,w)=>s+num(w.duration),0)}<span> min</span></div><small>Recorded workout duration</small></div></div>
 <div className="dashboard-grid"><section className="panel"><div className="panel-head"><div><h2>Workout activity</h2><p>Sessions across the week</p></div><CalendarDays size={20}/></div><div className="week-chart">{Array.from({length:7},(_,i)=>{const day=addDays(start,i),n=thisWeek.filter(w=>w.date===day).length;return <div className="day-column" key={day}><span className="bar-number">{n||"–"}</span><div className="bar-track"><div className={n?"bar active":"bar"} style={{height:n?Math.max(20,n/Math.max(1,...Array.from({length:7},(_,j)=>thisWeek.filter(w=>w.date===addDays(start,j)).length))*100)+"%":"4px"}}/></div><span className={day===dateString()?"today":""}>{fmtDate(day,{weekday:"short"})}</span></div>})}</div><div className="chart-footer"><span><i/> Workout day</span><span>{thisWeek.length} sessions recorded</span></div></section>
 <section className="panel"><div className="panel-head"><div><h2>Muscle groups</h2><p>Working sets logged this week</p></div><Target size={20}/></div>{muscle.length?<div className="muscle-list">{muscle.map(([g,n])=><div className="muscle-row" key={g}><div><span>{g}</span><strong>{n} sets</strong></div><div className="muscle-track"><i style={{background:groupColor[g]||"#cafa66",width:(n/Math.max(...muscle.map(m=>m[1]))*100)+"%"}}/></div></div>)}</div>:<div className="empty small-empty"><Activity size={29}/><strong>No sets yet</strong><p>Log a workout to see your training split.</p></div>}</section></div>
 <section className="panel recent"><div className="panel-head"><div><h2>Recent workouts</h2><p>Your latest training sessions</p></div><button className="text-button" onClick={()=>go("History")}>View all <ChevronRight size={17}/></button></div>{!loaded?<p className="muted">Loading workouts…</p>:recent.length?recent.map(listItem):<div className="empty"><Dumbbell size={32}/><strong>Ready when you are</strong><p>Your first workout will appear here after you save it.</p><button className="secondary" onClick={()=>go("Log workout")}>Log your first workout</button></div>}</section>
 </>}
 {tab==="Log workout"&&draft&&<>
 <div className="page-heading"><div><p className="eyebrow">WORKOUT JOURNAL</p><h1>Log workout</h1><p>Enter the equipment, exercise, weight, reps and number of sets.</p></div><button className="secondary" disabled={busy} onClick={()=>{if(!draft.exercises.length||window.confirm("Discard this unsaved workout?")){setDraft(blankWorkout());setManualMuscle(false);setEntry(initialEntry());setEntryMessage("");setEntryError("");setEditing({});setToast("New workout started.")}}}><Plus size={18}/> New</button></div>
 <section className="panel session-details"><h2>Session details</h2><div className="field-grid"><label>Workout name<input maxLength={100} value={draft.title} onChange={e=>update({title:e.target.value})} placeholder="e.g. Arms and legs"/></label><label>Date<input type="date" value={draft.date} onChange={e=>update({date:e.target.value})}/></label><label>Duration (min)<input type="number" min="0" max="1440" inputMode="numeric" value={draft.duration} onChange={e=>update({duration:e.target.value})} placeholder="90"/></label><LocationField key={draft.id} value={draft.location||""} workouts={workouts} onChange={value=>update({location:value})}/></div></section>
 <section className="panel manual-panel" id="manual-entry">
 <div className="panel-head"><div><h2>Log sets</h2><p>Choose equipment and a muscle group, type your exercise, then enter weight, reps and sets.</p></div><button className="text-button" onClick={()=>setPicker(true)}>Exercise library <Search size={17}/></button></div>
 <form onSubmit={ev=>{ev.preventDefault();addEntry()}}>
 <div className="manual-grid">
  <EquipmentField key={draft.id} value={entry.equipment} suggestions={equipmentSuggestions} onChange={equipment=>changeEntry({equipment})}/>
  <label>Muscle group<select aria-label="Muscle group" required value={manualMuscle?customMuscleValue:entry.group} onChange={ev=>{const value=ev.target.value;setManualMuscle(value===customMuscleValue);changeEntry({group:value===customMuscleValue?"":value})}}><option value="" disabled>Select muscle group</option>{muscleCategories.map(section=><optgroup key={section.label} label={section.label}>{section.options.map(([value,label])=><option key={value} value={value}>{label}</option>)}</optgroup>)}{groupSuggestions.length>0&&<optgroup label="Previously used">{groupSuggestions.map(g=><option key={g} value={g}>{g}</option>)}</optgroup>}<option value={customMuscleValue}>Other / type my own</option></select></label>
  {manualMuscle&&<label className="manual-wide">Custom muscle group<input aria-label="Custom muscle group" required type="text" maxLength={80} autoComplete="off" placeholder="e.g. Brachioradialis" value={entry.group} onChange={ev=>changeEntry({group:ev.target.value})}/></label>}
  <label className="manual-wide">Training / exercise<input aria-label="Training / exercise" required type="text" maxLength={100} list={nameSuggestions.length?"exercise-suggestions":undefined} autoComplete="off" placeholder="e.g. Single-arm cable pushdown" value={entry.name} onChange={ev=>changeEntry({name:ev.target.value})}/><datalist id="exercise-suggestions">{nameSuggestions.map(v=><option key={v} value={v}/>)}</datalist></label>
 </div>
 <div className="manual-side"><label>Training side</label><div className="manual-side-options">{(["Right","Left","Both"] as const).map(side=><button type="button" key={side} aria-pressed={entry.side===side} className={entry.side===side?"active":""} onClick={()=>changeEntry({side})}>{sideLabel(side,entry.group)}</button>)}</div></div>
 <LastPerformance previous={previousPerformance(workouts,draft,entry)} last={lastDraftSet(draft,entry)} pending={entry.kg!==""||entry.reps!==""} onUse={set=>changeEntry({kg:String(set.kg),reps:String(set.reps),sets:"1",type:set.type,rpe:""})} onRepeat={repeatOne}/>
 <div className="numeric-grid">
  <label>Weight (kg)<input aria-label="Manual weight (kg)" required type="number" inputMode="decimal" min="0" max="10000" step="0.01" placeholder="11" value={entry.kg} onChange={ev=>changeEntry({kg:ev.target.value})}/></label>
  <label>Reps per set<input aria-label="Manual reps per set" required type="number" inputMode="numeric" min="1" max="10000" step="1" placeholder="15" value={entry.reps} onChange={ev=>changeEntry({reps:ev.target.value})}/></label>
  <label>Number of sets<input aria-label="Manual number of sets" required type="number" inputMode="numeric" min="1" max="100" step="1" value={entry.sets} onChange={ev=>changeEntry({sets:ev.target.value})}/></label>
 </div>
 <label className="entry-rpe">RPE / effort (optional)<RpeSelect value={entry.rpe} onChange={value=>changeEntry({rpe:value})}/></label>
 <div className="manual-actions"><div className="entry-type"><label htmlFor="entry-type">Set type</label><select id="entry-type" value={entry.type} onChange={ev=>changeEntry({type:ev.target.value as SetLog["type"]})}><option>Working</option><option>Warm-up</option></select></div><button type="button" className="secondary" onClick={()=>changeEntry({kg:"",reps:"",sets:"1",rpe:""})}>Clear</button><button type="submit" className="primary"><Plus size={19}/> Add {Number(entry.sets)>0?entry.sets:""} {Number(entry.sets)===1?"set":"sets"}</button></div>
 {entryError&&<p className="entry-error" role="alert">{entryError}</p>}{entryMessage&&<p className="entry-message" role="status"><Check size={17}/>{entryMessage}</p>}
 </form></section>
 <RestTimer seconds={restSeconds} deadline={restDeadline} onDuration={seconds=>{setRestSeconds(seconds);setRestDeadline(0)}} onStart={startRest} onReset={()=>setRestDeadline(0)}/>
 <div className="section-line"><h2>Logged exercises <span className="count-label">{count(draft)} sets</span></h2>{workouts.length>0&&!draft.exercises.length&&<button className="secondary small" onClick={()=>repeat(workouts[0])}><Repeat2 size={16}/> Repeat last</button>}</div>
 {!draft.exercises.length&&<div className="panel empty manual-empty"><Dumbbell size={29}/><strong>No sets logged yet</strong><p>Add your completed sets using the form above.</p><details className="routine-options"><summary>Or use a workout template</summary><div className="templates"><button className="secondary" onClick={()=>startTemplate("Arms",["Cable biceps curl – straight bar","Cable biceps curl – rope","Triceps rope pushdown","Triceps overhead rope extension"])}>Arms</button><button className="secondary" onClick={()=>startTemplate("Upper body",["Lat pulldown","Chest press","Shoulder press","Seated cable row"])}>Upper body</button><button className="secondary" onClick={()=>startTemplate("Legs",["Squat","Leg press","Leg extension","Calf raise"])}>Legs</button></div></details></div>}
 {groupedEntries(draft.exercises).map(section=><section className="panel equipment-section" key={JSON.stringify([section.equipment,section.group])}>
  <div className="equipment-heading"><div className="exercise-icon" style={{color:groupColor[section.group]||"#cafa66",background:(groupColor[section.group]||"#cafa66")+"18"}}><Dumbbell size={22}/></div><div><h2>{section.equipment}</h2><p>{section.group} · {section.exercises.reduce((n,e)=>n+e.sets.length,0)} sets</p></div></div>
  {section.exercises.map(e=>{const expanded=editing[e.id]||e.sets.some(s=>s.kg===""||s.reps==="");return <div className="manual-card" key={e.id}>
   <div className="exercise-head"><div className="exercise-title"><h3>{e.name}</h3><span className="side-pill">{sideLabel(e.side,e.group)}</span></div><button className="icon-button" aria-label={"Add more sets for "+e.name+" "+sideLabel(e.side,e.group)} title="Add more sets" onClick={()=>useEntry(e)}><Plus size={20}/></button><button className="icon-button" aria-label={(expanded?"Finish editing ":"Edit sets for ")+e.name+" "+sideLabel(e.side,e.group)} title={expanded?"Done":"Edit sets"} onClick={()=>editEntry(e.id,!expanded)}>{expanded?<Check size={19}/>:<Pencil size={18}/>}</button><button aria-label={"Remove "+e.name+" "+sideLabel(e.side,e.group)} className="icon-button danger" onClick={()=>{if(window.confirm("Remove this exercise and its sets from the workout?"))update({exercises:draft.exercises.filter(x=>x.id!==e.id)})}}><Trash2 size={18}/></button></div>
   {!expanded?<div className="logged-sets">{e.sets.map((s,i)=><div className="logged-set" key={i}><span>Set {i+1}{s.type==="Warm-up"?" · Warm-up":""}{s.rpe?" · RPE "+s.rpe:""}</span><strong>{s.reps} reps × {nice(num(s.kg))} kg</strong><Check size={15}/></div>)}</div>:<>
    <div className="side-select"><span>Side</span>{(["Right","Left","Both"] as const).map(side=><button key={side} className={e.side===side?"side-active":""} onClick={()=>modify(e.id,x=>({...x,side}))}>{side}</button>)}</div>
    <div className="set-table"><div className="set-row table-label"><span>Set</span><span>Type</span><span>Weight (kg)</span><span>Reps</span><span className="rpe-header">RPE</span><span/></div>{e.sets.map((s,i)=><div className="set-row" key={i}><span className="set-index">{i+1}</span><select aria-label={"Set "+(i+1)+" type"} value={s.type} onChange={ev=>modify(e.id,x=>({...x,sets:x.sets.map((ss,j)=>j===i?{...ss,type:ev.target.value as SetLog["type"]}:ss)}))}><option>Working</option><option>Warm-up</option></select><input type="number" step="0.01" min="0" inputMode="decimal" aria-label={"Set "+(i+1)+" weight in kg"} value={s.kg} onChange={ev=>modify(e.id,x=>({...x,sets:x.sets.map((ss,j)=>j===i?{...ss,kg:ev.target.value}:ss)}))}/><input type="number" min="1" step="1" inputMode="numeric" aria-label={"Set "+(i+1)+" reps"} value={s.reps} onChange={ev=>modify(e.id,x=>({...x,sets:x.sets.map((ss,j)=>j===i?{...ss,reps:ev.target.value}:ss)}))}/><RpeSelect value={s.rpe} label={"Set "+(i+1)+" RPE"} className="rpe-edit" onChange={value=>modify(e.id,ex=>({...ex,sets:ex.sets.map((set,j)=>j===i?{...set,rpe:value}:set)}))}/><button className="icon-button remove-set" aria-label={"Remove set "+(i+1)} disabled={e.sets.length===1} onClick={()=>modify(e.id,x=>({...x,sets:x.sets.filter((_,j)=>i!==j)}))}><X size={17}/></button></div>)}</div>
    <button className="add-set" onClick={()=>modify(e.id,x=>({...x,sets:[...x.sets,x.sets.length?{...x.sets[x.sets.length-1]}:blankSet()]}))}><Plus size={18}/> Add set</button></>}
  </div>})}
 </section>)}
 <section className="panel"><h2>Workout notes</h2><textarea aria-label="Workout notes" maxLength={3000} value={draft.notes} onChange={e=>update({notes:e.target.value})} placeholder="How did the workout feel? Form, effort, personal bests…" rows={4}/></section>
 <div className="save-footer"><div><strong>{draft.exercises.length} exercises · {count(draft)} sets</strong><span>{nice(volume(draft))} kg total volume</span></div><button className="primary" disabled={busy} onClick={save}><Save size={19}/>{busy?"Saving…":"Save workout"}</button></div>
 </>}
 {tab==="History"&&<><div className="page-heading"><div><p className="eyebrow">YOUR TRAINING RECORD</p><h1>Workout history</h1><p>Review past sessions and repeat a workout.</p></div><button className="secondary" disabled={!workouts.length} onClick={()=>downloadCSV(workouts)}><Download size={18}/> Export CSV</button></div><BackupPanel workouts={workouts} onImported={setWorkouts}/><div className="stats three"><div className="stat"><div className="stat-label"><Dumbbell size={19}/> Total workouts</div><div className="stat-value">{workouts.length}</div></div><div className="stat"><div className="stat-label"><Activity size={19}/> Exercises logged</div><div className="stat-value">{exerciseCount}</div></div><div className="stat"><div className="stat-label"><Weight size={19}/> Lifetime volume</div><div className="stat-value">{nice(workouts.reduce((n,w)=>n+volume(w),0))}<span> kg</span></div></div></div><section className="panel"><div className="panel-head"><h2>All workouts</h2><div className="search"><Search size={18}/><input aria-label="Search workouts" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search workouts"/></div></div>{!loaded?<p className="muted">Loading…</p>:history.length?history.map(listItem):<div className="empty"><History size={32}/><strong>{filter?"No matching workouts":"No workouts logged"}</strong><p>{filter?"Try a different search.":"Start recording your training sessions today."}</p>{!filter&&<button className="primary" onClick={()=>go("Log workout")}><Plus size={18}/> Log workout</button>}</div>}</section></>}
 {tab==="Progress"&&<><div className="page-heading"><div><p className="eyebrow">TRAINING ANALYTICS</p><h1>Progress</h1><p>Track how your strength changes over time.</p></div></div>{allExercises.length?<><section className="panel progress-filters"><GymFilter workouts={workouts} value={locationChoice} onChange={value=>{setProgressLocation(value);setSelected("")}}/><label className="exercise-select">Choose exercise<select value={activeExercise} onChange={e=>setSelected(e.target.value)}>{allExercises.map(e=><option key={e}>{e}</option>)}</select></label></section><div className="stats three"><div className="stat"><div className="stat-label"><TrendingUp size={19}/> Best working weight</div><div className="stat-value">{nice(Math.max(0,...points.map(x=>x.max)))}<span> kg</span></div></div><div className="stat"><div className="stat-label"><CalendarDays size={19}/> Training days</div><div className="stat-value">{points.length}</div></div><div className="stat"><div className="stat-label"><Weight size={19}/> Total volume</div><div className="stat-value">{nice(points.reduce((n,x)=>n+x.volume,0))}<span> kg</span></div></div></div><section className="panel"><div className="panel-head"><div><h2>Working weight over time</h2><p>Heaviest working set per training day</p></div><TrendingUp size={22}/></div>{points.length?<ProgressGraph points={points}/>:<div className="empty"><p>No working sets logged for this exercise yet.</p></div>}</section><section className="panel"><h2>Session records</h2><div className="progress-table"><div className="progress-tr table-label"><span>Date</span><span>Max weight</span><span>Sets</span><span>Volume</span></div>{[...points].reverse().map(p=><div className="progress-tr" key={p.date}><span>{fmtDate(p.date)}</span><strong>{nice(p.max)} kg</strong><span>{p.sets}</span><span>{nice(p.volume)} kg</span></div>)}</div></section></>:<section className="panel empty"><TrendingUp size={38}/><strong>Your strength journey starts here</strong><p>After you log your first exercise, progress charts and personal bests will appear.</p><button className="primary" onClick={()=>go("Log workout")}><Plus size={18}/> Log workout</button></section>}</>}
 <footer>GYMLOG <span>•</span> Saved on this device <span>•</span> All weights in kg</footer>
 </div></main>
 <nav className="mobile-nav">{nav.map(({name,icon:Icon})=><button key={name} className={tab===name?"active":""} onClick={()=>go(name)}><Icon size={22}/><span>{name==="Log workout"?"Log":name}</span></button>)}</nav>
 {picker&&<div className="overlay" onClick={()=>setPicker(false)}><div className="modal" role="dialog" aria-modal="true" aria-label="Choose exercise" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h2>Add exercise</h2><p>Choose a training type to fill in the entry form.</p></div><button className="icon-button" aria-label="Close" onClick={()=>setPicker(false)}><X size={24}/></button></div><div className="search full"><Search size={18}/><input autoFocus aria-label="Find exercise" placeholder="Search exercise…" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="chips">{["All",...Object.keys(catalog)].map(g=><button key={g} className={g===group?"active":""} onClick={()=>setGroup(g)}>{g}</button>)}</div><div className="exercise-options">{Object.entries(catalog).filter(([g])=>group==="All"||group===g).flatMap(([g,names])=>names.filter(n=>n!=="Custom exercise"&&n.toLowerCase().includes(query.toLowerCase())).map(n=><button className="option" key={n} onClick={()=>addExercise(n,g)}><div className="exercise-icon" style={{color:groupColor[g],background:groupColor[g]+"18"}}><Dumbbell size={18}/></div><div><strong>{n}</strong><span>{g}</span></div><Plus size={20}/></button>))}</div><div className="custom"><strong>Custom exercise</strong><div><input value={custom} maxLength={100} onChange={e=>setCustom(e.target.value)} placeholder="Exercise name"/><select aria-label="Muscle group" value={customGroup} onChange={e=>setCustomGroup(e.target.value)}>{Object.keys(catalog).map(g=><option key={g}>{g}</option>)}</select><button className="primary small" disabled={!custom.trim()} onClick={()=>addExercise(custom.trim(),customGroup)}><Plus size={18}/> Add</button></div></div></div></div>}
 {detail&&<div className="overlay" onClick={()=>setDetail(null)}><div className="modal detail" role="dialog" aria-modal="true" aria-label="Workout details" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h2>{detail.title}</h2><p>{fmtDate(detail.date)} · {num(detail.duration)} min · {nice(volume(detail))} kg volume{detail.location?" · "+detail.location:""}</p></div><button className="icon-button" aria-label="Close" onClick={()=>setDetail(null)}><X size={24}/></button></div><div className="detail-body">{detail.exercises.map(e=><div className="detail-ex" key={e.id}><h3>{e.name} · {sideLabel(e.side,e.group)}</h3><p>{e.equipment?e.equipment+" · ":""}{e.group}</p>{e.sets.map((s,i)=><div className="detail-set" key={i}><span>Set {i+1}{s.type==="Warm-up"?" · Warm-up":""}{s.rpe?" · RPE "+s.rpe:""}</span><strong>{s.reps} reps × {s.kg} kg</strong></div>)}</div>)}{detail.notes&&<div className="detail-ex"><h3>Notes</h3><p style={{whiteSpace:"pre-wrap"}}>{detail.notes}</p></div>}</div><div className="modal-actions"><button className="secondary" onClick={()=>{setConfirmDelete(detail);setDetail(null)}}><Trash2 size={17}/> Delete</button><button className="secondary" onClick={()=>{setManualMuscle(false);setEntry(initialEntry());setEntryMessage("");setEntryError("");setEditing({});setDraft(clone(detail));go("Log workout")}}><Pencil size={17}/> Edit</button><button className="primary" onClick={()=>repeat(detail)}><Repeat2 size={17}/> Repeat</button></div></div></div>}
 {confirmDelete&&<div className="overlay"><div className="modal confirm" role="dialog" aria-modal="true" aria-label="Delete workout"><h2>Delete workout?</h2><p>{confirmDelete.title} on {fmtDate(confirmDelete.date)} will be permanently removed.</p><div className="modal-actions"><button className="secondary" onClick={()=>setConfirmDelete(null)}>Cancel</button><button className="delete-btn" disabled={busy} onClick={()=>erase(confirmDelete)}>{busy?"Deleting…":"Delete workout"}</button></div></div></div>}
 </div>}
function ProgressGraph({points}:{points:{date:string,max:number,volume:number,sets:number}[]}){
 const max=Math.max(1,...points.map(x=>x.max))*1.15;const width=720,height=240,left=48,right=24,top=16,bottom=38;const x=(i:number)=>points.length===1?(left+width-right)/2:left+i*(width-left-right)/(points.length-1);const y=(n:number)=>height-bottom-n/max*(height-top-bottom);const line=points.map((p,i)=>x(i)+","+y(p.max)).join(" ");return <div className="graph-scroll"><svg viewBox={"0 0 "+width+" "+height} className="graph" role="img" aria-label="Maximum working weight by date">{[0,1,2,3,4].map(i=>{const val=max*i/4;return <g key={i}><line x1={left} x2={width-right} y1={y(val)} y2={y(val)} stroke="#303b35" strokeDasharray="4 4"/><text x={left-9} y={y(val)+4} textAnchor="end" fill="#9ca9a1" fontSize="12">{nice(val)}</text></g>})}<polyline points={line} fill="none" stroke="#cafa66" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>{points.map((p,i)=><g key={p.date}><circle cx={x(i)} cy={y(p.max)} r="5" fill="#cafa66" stroke="#151b17" strokeWidth="2"/>{(points.length<=12||i===points.length-1||i%Math.ceil(points.length/8)===0)&&<text x={x(i)} y={height-12} fill="#a9b7ad" textAnchor="middle" fontSize="12">{fmtDate(p.date,{day:"numeric",month:"short"})}</text>}<title>{fmtDate(p.date)}: {p.max} kg</title></g>)}</svg></div>}
export default App;
