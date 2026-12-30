// Local-only training controls. Uses the same bundled React runtime as Gym Log.
import { i as react } from './assets/framework-D_rUT4EX.js';
const {createElement:h,useState,useEffect}=react();
const presets=['EnergyOne SAFRA Choa Chu Kang','EnergyOne SAFRA Punggol','EnergyOne SAFRA Tampines','Home gym'];
const custom='__gym_custom__';
export const allLocations='__all_locations__';
export const norm=v=>String(v||'').trim().replace(/\s+/g,' ').toLowerCase();
export const gymName=w=>String(w?.location||'').trim();
export const gymLabel=w=>gymName(w)||'Location not recorded';
export function gymChoices(workouts){
  const seen=new Set(),result=[];
  for(const w of workouts){const name=gymName(w);if(!seen.has(norm(name))){seen.add(norm(name));result.push(name)}}
  return result;
}
export function filterGym(workouts,location){
  return location===allLocations?workouts:workouts.filter(w=>norm(gymName(w))===norm(location));
}
export function LocationField({value='',workouts=[],onChange}){
  const [manual,setManual]=useState(false);
  const previous=gymChoices(workouts).filter(v=>v&&!presets.some(p=>norm(p)===norm(v))&&v!==custom);
  const known=[...presets,...previous];
  const isCustom=manual||!!value&&!known.includes(value);
  return h('div',{className:'gym-location-field'},[
    h('label',{key:'location'},['Gym location (optional)',h('select',{key:'select','aria-label':'Gym location',value:isCustom?custom:value,onChange:e=>{const v=e.target.value;setManual(v===custom);onChange(v===custom?'':v)}},[
      h('option',{key:'none',value:''},'Location not recorded'),
      previous.length?h('optgroup',{key:'previous',label:'Previously used'},previous.map(v=>h('option',{key:v,value:v},v))):null,
      h('optgroup',{key:'preset',label:'Gym suggestions'},presets.map(v=>h('option',{key:v,value:v},v))),
      h('option',{key:'custom',value:custom},'Other / type my own')
    ])]),
    isCustom?h('label',{key:'custom-label'},['Custom gym location',h('input',{key:'input','aria-label':'Custom gym location',maxLength:100,placeholder:'e.g. My local gym',value,onChange:e=>onChange(e.target.value)})]):null
  ]);
}
export function GymFilter({workouts,value,onChange}){
  const choices=gymChoices(workouts);
  return h('label',{className:'exercise-select'},['Gym location',h('select',{key:'select','aria-label':'Filter by gym location',value,onChange:e=>onChange(e.target.value)},[
    ...choices.map(v=>h('option',{key:v||'unknown',value:v},v||'Location not recorded')),
    h('option',{key:'all',value:allLocations},'All locations (combined)')
  ])]);
}
export function matchingExercise(w,entry){
  if(!w||!entry||!norm(entry.equipment)||!norm(entry.group)||!norm(entry.name))return null;
  return w.exercises.find(e=>norm(e.equipment)===norm(entry.equipment)&&norm(e.group)===norm(entry.group)&&norm(e.name)===norm(entry.name)&&e.side===entry.side)||null;
}
const validSet=s=>s&&s.kg!==''&&s.reps!==''&&Number.isFinite(Number(s.kg))&&Number(s.kg)>=0&&Number.isInteger(Number(s.reps))&&Number(s.reps)>0;
export function lastDraftSet(draft,entry){
  const sets=matchingExercise(draft,entry)?.sets||[];
  return [...sets].reverse().find(validSet)||null;
}
export function previousPerformance(workouts,draft,entry){
  if(!draft||!entry)return null;
  const prior=filterGym(workouts,gymName(draft)).filter(w=>w.id!==draft.id&&w.date<=draft.date).slice().sort((a,b)=>b.date.localeCompare(a.date));
  for(const w of prior){
    const exercise=matchingExercise(w,entry);
    if(!exercise)continue;
    const sets=exercise.sets.filter(validSet);
    const working=sets.filter(s=>s.type==='Working');
    const last=(working.length?working:sets).at(-1);
    if(last)return {date:w.date,location:gymLabel(w),last,count:sets.length};
  }
  return null;
}
export function LastPerformance({previous,onUse,last,onRepeat,pending}){
  if(!previous&&!last)return null;
  const summary=s=>s.reps+' reps × '+s.kg+' kg'+(s.type==='Warm-up'?' · Warm-up':'');
  return h('div',{className:'training-quick'},[
    previous?h('div',{key:'prev',className:'training-quick-row'},[
      h('div',{key:'text'},[h('span',{key:'label',className:'quick-label'},'Previous matching session'),h('strong',{key:'weight'},summary(previous.last)),h('small',{key:'date'},previous.date+' · '+previous.location+(previous.last.rpe?' · RPE '+previous.last.rpe:''))]),
      h('button',{key:'use',type:'button',className:'secondary small',disabled:pending,onClick:()=>onUse(previous.last)},'Use weight & reps')
    ]):null,
    last?h('div',{key:'last',className:'training-quick-row'},[
      h('div',{key:'text'},[h('span',{key:'label',className:'quick-label'},'Last set in this workout'),h('strong',{key:'weight'},summary(last))]),
      h('button',{key:'repeat',type:'button',className:'secondary small',disabled:pending,onClick:onRepeat},'Repeat last set')
    ]):null,
    pending&&(last||previous)?h('small',{key:'pending'},'Finish or clear your unlogged weight and reps before using a shortcut.'):null
  ]);
}
export function RpeSelect({value,onChange,label='RPE / effort (optional)',className}){
  return h('select',{'aria-label':label,value:value??'',className,onChange:e=>onChange(e.target.value===''?'':Number(e.target.value))},[
    h('option',{key:'none',value:''},'Not recorded'),
    ...Array.from({length:10},(_,i)=>10-i).map(v=>h('option',{key:v,value:v},v===10?'10 · Max effort':v===9?'9 · ~1 rep left':v===8?'8 · ~2 reps left':v===7?'7 · ~3 reps left':v===6?'6 · ~4 reps left':String(v)))
  ]);
}
export function RestTimer({seconds,deadline,onDuration,onStart,onReset}){
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{setNow(Date.now());if(!deadline)return;const timer=setInterval(()=>{const time=Date.now();setNow(time);if(time>=deadline)clearInterval(timer)},250);return()=>clearInterval(timer)},[deadline]);
  const remaining=deadline?Math.min(seconds,Math.max(0,Math.ceil((deadline-now)/1000))):seconds;
  const done=!!deadline&&remaining===0;
  const countdown=String(Math.floor(remaining/60))+':'+String(remaining%60).padStart(2,'0');
  return h('section',{className:'panel rest-panel','aria-label':'Rest timer'},[
    h('div',{key:'read',className:'rest-read'},[
      h('div',{key:'text'},[h('h2',{key:'title'},'Rest timer'),h('p',{key:'status',role:'status'},done?'Rest complete':deadline?'Counting down':'Starts after adding a set')]),
      h('strong',{key:'clock',className:'rest-clock'+(done?' rest-done':'')},countdown)
    ]),
    h('div',{key:'controls',className:'rest-controls'},[
      h('label',{key:'duration'},['Rest duration',h('select',{key:'select','aria-label':'Rest duration',value:seconds,onChange:e=>onDuration(Number(e.target.value))},[60,90,120,150,180,240,300].map(n=>h('option',{key:n,value:n},n+' sec')))]),
      h('button',{key:'start',type:'button',className:'primary small',onClick:onStart},deadline&&!done?'Restart':'Start'),
      h('button',{key:'reset',type:'button',className:'secondary small',onClick:onReset,disabled:!deadline},'Reset')
    ])
  ]);
}
