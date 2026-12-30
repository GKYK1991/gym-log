import { i as react } from './assets/framework-D_rUT4EX.js';
import { backupJSON, parseBackup, parseGymCSV, mergeWorkouts, readWorkouts } from './local-storage.js?v=training-3';
const {createElement:h,useRef,useState}=react();
export default function BackupPanel({workouts,onImported}) {
  const fileRef=useRef(null),[message,setMessage]=useState(''),[error,setError]=useState(false);
  function report(text,isError=false){setMessage(text);setError(isError);}
  function exportBackup(){
    try{
      const records=readWorkouts();
      const url=URL.createObjectURL(new Blob([backupJSON(records)],{type:'application/json'}));
      const a=document.createElement('a');
      a.href=url;a.download='gym-log-backup-'+new Date().toISOString().slice(0,10)+'.json';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      report('Backup downloaded. Keep it somewhere safe, such as iCloud Drive.');
    }catch(e){report(e.message,true);}
  }
  async function importBackup(event){
    const file=event.target.files?.[0];event.target.value='';
    if(!file)return;
    try{
      if(file.size>20*1024*1024)throw Error('Backup is larger than 20 MB.');
      const csv=/\.csv$/i.test(file.name);
      const records=csv?parseGymCSV(await file.text()):parseBackup(await file.text());
      if(!records.length){report('There are no workouts in this file.');return;}
      const notice=csv?' CSV cannot always distinguish workouts with identical session details. Review your history afterwards.':'';
      if(!window.confirm('Import '+records.length+' workout(s)? Existing records will be kept and duplicates skipped.'+notice))return;
      const result=mergeWorkouts(records);onImported(result.workouts);
      report(result.added+' workout(s) imported; '+result.skipped+' duplicate(s) skipped.');
    }catch(e){report(e.message||'Unable to import the backup.',true);}
  }
  return h('section',{className:'panel backup-panel'},[
    h('div',{key:'text'},[h('h2',{key:'title'},'Data & backup'),h('p',{key:'desc'},'Saved workouts stay in this browser. Download a JSON backup regularly. To move existing records from the ChatGPT Gym Log, import its exported CSV.')]),
    h('div',{key:'buttons',className:'backup-actions'},[
      h('button',{key:'export',className:'secondary',disabled:!workouts.length,onClick:exportBackup},'Export JSON backup'),
      h('button',{key:'import',className:'secondary',onClick:()=>fileRef.current?.click()},'Import JSON / CSV'),
      h('input',{key:'file',ref:fileRef,type:'file',accept:'.json,.csv,application/json,text/csv',hidden:true,onChange:importBackup,'aria-label':'Import workout backup'})
    ]),
    message?h('p',{key:'status',role:error?'alert':'status',className:error?'entry-error':'entry-message'},message):null
  ]);
}
