import { i as react } from './assets/framework-D_rUT4EX.js';
import { backupJSON, parseBackup, parseGymCSV, mergeWorkouts, readWorkouts } from './local-storage.js';
import {readFavourites,mergeFavourites,BACKUP_KEY,readResources,mergeResources,cleanResources,readProfiles,mergeProfiles,cleanProfiles,readRoutines,mergeRoutines,cleanRoutines,readPreferences,writePreferences} from './v4-tools.js';
const {createElement:h,useRef,useState}=react();
export default function BackupPanel({workouts,onImported,onFavourites,onResources,onProfiles,onRoutines,onPreferences}) {
  const fileRef=useRef(null),[message,setMessage]=useState(''),[error,setError]=useState(false),[lastBackup,setLastBackup]=useState(()=>{try{return localStorage.getItem(BACKUP_KEY)||''}catch{return ''}});
  function report(text,isError=false){setMessage(text);setError(isError);}
  function exportBackup(){
    try{
      const records=readWorkouts();
      const url=URL.createObjectURL(new Blob([backupJSON(records,readFavourites(),readResources(),{profiles:readProfiles(),routines:readRoutines(),preferences:readPreferences()})],{type:'application/json'}));
      const a=document.createElement('a');
      a.href=url;a.download='gym-log-backup-'+new Date().toISOString().slice(0,10)+'.json';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      const now=new Date().toISOString();try{localStorage.setItem(BACKUP_KEY,now);setLastBackup(now)}catch{};report('Backup download requested. Check your Downloads or Files app and keep the JSON somewhere safe.');
    }catch(e){report(e.message,true);}
  }
  async function importBackup(event){
    const file=event.target.files?.[0];event.target.value='';
    if(!file)return;
    try{
      if(file.size>20*1024*1024)throw Error('Backup is larger than 20 MB.');
      const csv=/\.csv$/i.test(file.name);
      const raw=await file.text();const records=csv?parseGymCSV(raw):parseBackup(raw);
      const data=csv?{}:JSON.parse(raw);
      const favouriteItems=Array.isArray(data.favourites)?data.favourites:[];
      const resourceItems=cleanResources(data.resources),profileItems=cleanProfiles(data.profiles),routineItems=cleanRoutines(data.routines),hasPrefs=!!data.preferences&&typeof data.preferences==='object'&&!Array.isArray(data.preferences);
      if(!records.length&&!favouriteItems.length&&!resourceItems.length&&!profileItems.length&&!routineItems.length&&!hasPrefs){report('There are no workouts, favourites, resources, profiles or routines in this file.');return;}
      const notice=csv&&!records.hasStableIds?' Older CSV files without workout IDs cannot always distinguish workouts with identical session details. Review your history afterwards.':'';
      if(!window.confirm('Import '+records.length+' workout(s)? Existing records will be kept and duplicates skipped. Personal libraries and routines will be merged.'+notice))return;
      const result=mergeWorkouts(records,localStorage,{dedupeContent:csv&&!records.hasStableIds});onImported(result.workouts);if(Array.isArray(favouriteItems)&&favouriteItems.length){onFavourites?.(mergeFavourites(favouriteItems));}if(resourceItems.length){onResources?.(mergeResources(resourceItems));}if(profileItems.length)onProfiles?.(mergeProfiles(profileItems));if(routineItems.length)onRoutines?.(mergeRoutines(routineItems));if(hasPrefs&&window.confirm('Apply the weekly goal, rest timer and keep-values preferences from this backup?'))onPreferences?.(writePreferences(data.preferences));
      report(result.added+' workout(s) imported; '+result.skipped+' duplicate(s) skipped. Personal data merged when included.');
    }catch(e){report(e.message||'Unable to import the backup.',true);}
  }
  return h('section',{className:'panel backup-panel'},[
    h('div',{key:'text'},[h('h2',{key:'title'},'Data & backup'),h('p',{key:'desc'},'Saved workouts stay in this browser. Download a JSON backup regularly. JSON includes saved workout history, favourites, links, personal exercises, routines and preferences. CSV imports are supported.'),h('small',{key:'date'},lastBackup?'Last backup requested: '+new Date(lastBackup).toLocaleString('en-SG')+(Date.now()-Date.parse(lastBackup)>7*86400000?' · Consider a fresh backup.':''):'No backup requested yet on this device.')]),
    h('div',{key:'buttons',className:'backup-actions'},[
      h('button',{key:'export',className:'secondary',onClick:exportBackup},'Export JSON backup'),
      h('button',{key:'import',className:'secondary',onClick:()=>fileRef.current?.click()},'Import JSON / CSV'),
      h('input',{key:'file',ref:fileRef,type:'file',accept:'.json,.csv,application/json,text/csv',hidden:true,onChange:importBackup,'aria-label':'Import workout backup'})
    ]),
    message?h('p',{key:'status',role:error?'alert':'status',className:error?'entry-error':'entry-message'},message):null
  ]);
}
