import {useState} from "react";
import {muscleEmphases,coverageOf,bestWorking,selectLibrary,exerciseIdentity,fullBodyIds,v4Library,DAP_GUIDE,v4Norm,builtInResources,cleanResourceUrl,youtubeExerciseSearch,tiktokExerciseSearch} from "../v4-tools.js";
export function CoveragePanel({workouts,title='Muscle coverage'}){
 const [expanded,setExpanded]=useState(false);
 const {groups,regions}=coverageOf(workouts);
 const major=['Chest','Back','Shoulders','Biceps','Triceps','Forearms','Core','Quadriceps','Hamstrings','Glutes','Calves','Hip adductors','Hip abductors','Tibialis anterior'];
 const done=major.filter(g=>groups.has(g)).length;
 const extras=[...groups.keys()].filter(g=>!major.includes(g));
 return <section className="panel v4-coverage"><div className="panel-head"><div><h2>{title}</h2><p>{done} of {major.length} listed groups have recorded working sets.</p></div><button type="button" className="secondary small" onClick={()=>setExpanded(x=>!x)}>{expanded?'Hide details':'Show details'}</button></div>
 <div className="v4-cover-meter"><i style={{width:done/major.length*100+'%'}}/></div>
 <div className="v4-chip-grid">{[...major,...extras].map(g=><div className={'v4-coverage-chip '+(groups.has(g)?'covered':'')} key={g}><span>{groups.has(g)?'✓':'○'} {g}</span><strong>{groups.get(g)||0}</strong></div>)}</div>
 {expanded&&<div className="v4-region-grid">{Object.entries(muscleEmphases).filter(([g])=>['Chest','Shoulders','Back','Biceps','Triceps','Core','Forearms','Calves'].includes(g)).map(([g,options])=><div key={g}><strong>{g}</strong>{options.map(m=><div key={m} className="v4-region"><span>{m}</span><span>{regions.get(JSON.stringify([g,m]))||0} sets</span></div>)}</div>)}</div>}
 <p className="muted v4-small">Only completed working sets explicitly logged to a group count. Coverage is not a training quota; secondary muscles and unrecorded emphasis are not inferred.</p>
 </section>
}
export function LibraryDialog({onClose,onUse,favourites,onFavourite,onFullBody,resources,onResources}){
 const [query,setQuery]=useState(''),[group,setGroup]=useState('All'),[pulley,setPulley]=useState('1'),[onlyFav,setOnlyFav]=useState(false);
 const ids=favourites.map(f=>f.libraryId).filter(Boolean);
 const results=selectLibrary(query,group,pulley,onlyFav,ids);
 const manual=favourites.filter(f=>!f.libraryId&&(group==='All'||f.group===group)&&v4Norm([f.name,f.group,f.equipment,f.emphasis].join(' ')).includes(v4Norm(query)));
 return <div className="overlay" onClick={onClose}><div className="modal v4-library" role="dialog" aria-modal="true" aria-label="Exercise library" onClick={e=>e.stopPropagation()}>
 <div className="modal-head"><div><h2>Exercise library</h2><p>Life Fitness DAP · Choose a guide or fill your manual entry.</p></div><button type="button" className="icon-button" aria-label="Close exercise library" onClick={onClose}>✕</button></div>
 <div className="v4-library-controls"><label>Search exercises<input aria-label="Find exercise" value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. lateral raise, rope, calves"/></label>
 <label>Muscle group<select aria-label="Library muscle group" value={group} onChange={e=>setGroup(e.target.value)}>{['All',...Object.keys(muscleEmphases)].map(g=><option key={g}>{g}</option>)}</select></label>
 <label>Equipment availability<select aria-label="Pulley availability" value={pulley} onChange={e=>setPulley(e.target.value)}><option value="1">One pulley available</option><option value="2">Two pulleys required</option><option value="all">All exercises</option></select></label></div>
 <div className="v4-library-actions"><button type="button" className={'secondary small '+(onlyFav?'v4-selected':'')} aria-pressed={onlyFav} onClick={()=>setOnlyFav(x=>!x)}>{onlyFav?'★ Favourites only':'☆ Show favourites'}</button><a href={DAP_GUIDE} target="_blank" rel="noopener noreferrer">Official Life Fitness guide ↗</a><button type="button" className="secondary small" onClick={onFullBody}>Full-body template</button></div>
 <TrainingResources resources={resources} onResources={onResources} compact/>
 <div className="v4-library-list">
 {onlyFav&&manual.length>0&&<><h3>My manual favourites</h3><p className="muted">Pulley count is not known for manually saved entries.</p>{manual.map(f=><div className="v4-lib-card" key={exerciseIdentity(f)}><div><strong>{f.name}</strong><p>{f.group}{f.emphasis?' · '+f.emphasis:''} · {f.equipment} · {f.side}</p></div><div className="v4-lib-actions"><button type="button" className="secondary small" aria-label={'Remove favourite '+f.name} onClick={()=>onFavourite(f)}>★</button><button type="button" className="primary small" onClick={()=>onUse(f)}>Use</button></div></div>)}</>}
 {results.map(e=>{const starred=ids.includes(e.id);return <article className="v4-lib-card" key={e.id}><div className="v4-lib-main"><strong>{e.name}</strong><p>{e.group}{e.emphasis?' · '+e.emphasis:''}</p><div className="v4-lib-tags"><span>{e.pulleys===1?'1 pulley':'2 pulleys'}</span><span>{e.height}</span><span>{e.attachment}</span></div><a href={e.url} target="_blank" rel="noopener noreferrer">{e.video?'▶ Video guide':'↗ Reference'} · {e.source}</a>{e.id==="calf-single"&&<a className="v41-extra-guide" href="https://www.muscleandstrength.com/exercises/one-leg-cable-calf-raise.html" target="_blank" rel="noopener noreferrer">↗ Muscle &amp; Strength guide</a>}</div><div className="v4-lib-actions"><button type="button" className={'secondary small '+(starred?'v4-selected':'')} aria-label={(starred?'Remove favourite ':'Favourite ')+e.name} aria-pressed={starred} onClick={()=>onFavourite({...e,libraryId:e.id})}>{starred?'★':'☆'}</button><button type="button" className="primary small" onClick={()=>onUse({...e,libraryId:e.id})}>Use</button></div></article>})}
 {!results.length&&(!onlyFav||!manual.length)&&<div className="empty small-empty"><strong>No matching exercises</strong><p>Try changing the filters, or close the library and type your own exercise.</p></div>}
 </div>
 <p className="v4-small muted">Guides open external websites; internet access is required. Reference links may open a general exercise directory or the manufacturer's chart. Search links send the exercise search terms to the selected video service; workout records stay local.</p>
 </div></div>
}
export function StrengthComparison({workouts,exercise,allLocations=false}){
 if(!exercise)return null;
 const right=bestWorking(workouts,exercise,'Right'),left=bestWorking(workouts,exercise,'Left'),both=bestWorking(workouts,exercise,'Both');
 const label=(r)=>r.best?<><strong>{r.best.kg.toLocaleString('en-SG')} kg × {r.best.reps} reps</strong><span>{r.best.date} · {r.sets} working sets</span></>:<span>No working sets recorded</span>;
 return <section className="panel"><div className="panel-head"><div><h2>Personal bests by side</h2><p>{exercise.name} · {exercise.equipment||'Equipment not specified'}{exercise.emphasis?' · '+exercise.emphasis:''}</p></div></div>
 <div className="v4-strength-grid">{[['Right',right],['Left',left],['Both',both]].map(([side,r])=><div className="v4-strength-card" key={side}><span>{side}</span>{label(r)}</div>)}</div>
 <p className="muted v4-small">Heaviest working set, then most reps at that weight. Both-side records stay separate. {allLocations?'Combining gyms: machine weights and pulley ratios may differ. ':''}A difference is a recorded performance difference, not a diagnosis.</p>
 </section>
}


export function ExerciseSearchLinks({query}){
 const ready=Boolean(query.trim());
 return <div className="v41-search-links">
 {ready?<a className="secondary small v41-search-btn" href={youtubeExerciseSearch(query)} target="_blank" rel="noopener noreferrer">YouTube ↗</a>:<button type="button" className="secondary small" disabled>YouTube</button>}
 {ready?<a className="secondary small v41-search-btn" href={tiktokExerciseSearch(query)} target="_blank" rel="noopener noreferrer">TikTok ↗</a>:<button type="button" className="secondary small" disabled>TikTok</button>}
 </div>
}
export function TrainingResources({resources=[],onResources,compact=false,initialExpanded=true}){
 const [expanded,setExpanded]=useState(initialExpanded&&!compact),[add,setAdd]=useState(false),[title,setTitle]=useState(''),[url,setUrl]=useState(''),[query,setQuery]=useState(''),[message,setMessage]=useState(''),[invalid,setInvalid]=useState(false);
 function saveLink(){
  const link=cleanResourceUrl(url),name=title.trim();
  if(!name||!link){setInvalid(true);setMessage('Enter a title and a valid https:// website or video URL.');return}
  if([...builtInResources,...resources].some(r=>r.url===link)){setInvalid(true);setMessage('This link is already saved.');return}
  if(resources.length>=100){setInvalid(true);setMessage('You can save up to 100 links.');return}
  try{onResources([...resources,{title:name,url:link}]);setTitle('');setUrl('');setAdd(false);setInvalid(false);setMessage('Link saved on this device.')}catch{setInvalid(true);setMessage('Unable to save this link. Check browser storage.')}
 }
 function removeLink(link){
  try{onResources(resources.filter(r=>r.url!==link));setInvalid(false);setMessage('Personal link removed.')}catch{setInvalid(true);setMessage('Unable to remove this link.')}
 }
 return <section className={compact?"v41-resources compact":"panel v41-resources"}>
  <div className="panel-head"><div><h2>Training resources</h2><p>Exercise guides, websites and video searches.</p></div><button type="button" className="secondary small" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Hide resources':'Show resources'}</button></div>
  {expanded&&<><div className="v41-resource-grid">{builtInResources.map(r=><a key={r.url} className="v41-resource-card" href={r.url} target="_blank" rel="noopener noreferrer"><strong>{r.title} ↗</strong><span>{r.description}</span></a>)}</div>
  <div className="v41-search"><label>Search exercise videos<input aria-label="Search exercise videos" value={query} maxLength={120} onChange={e=>setQuery(e.target.value)} placeholder="e.g. single-arm cable chest press"/></label><ExerciseSearchLinks query={query}/></div>
  <div className="v41-personal-head"><h3>My saved links</h3><button type="button" className="secondary small" onClick={()=>{setAdd(v=>!v);setMessage('')}}>{add?'Cancel':'+ Add link'}</button></div>
  {add&&<div className="v41-add-form"><label>Link title<input aria-label="Link title" value={title} maxLength={120} placeholder="e.g. Cable squat video" onChange={e=>setTitle(e.target.value)}/></label><label>Website or video URL<input aria-label="Website or video URL" value={url} maxLength={2048} placeholder="https://..." inputMode="url" onChange={e=>setUrl(e.target.value)}/></label><button type="button" className="primary small" onClick={saveLink}>Save link</button></div>}
  {resources.length?<div className="v41-saved-list">{resources.map(r=><div key={r.url} className="v41-saved-row"><a href={r.url} target="_blank" rel="noopener noreferrer">{r.title} ↗<small>{new URL(r.url).hostname}</small></a><button type="button" className="secondary small" aria-label={'Remove saved link '+r.title} onClick={()=>removeLink(r.url)}>Remove</button></div>)}</div>:<p className="muted v4-small">Save your own websites and videos for future workouts.</p>}
  {message&&<p className={invalid?'entry-error':'entry-message'} role={invalid?'alert':'status'}>{message}</p>}
  <p className="muted v4-small">External links open separately. Internet access is needed to view the guides. Personal links stay on this device and are included in JSON backups.</p></>}
 </section>
}
