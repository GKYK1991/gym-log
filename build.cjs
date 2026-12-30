const fs=require('fs');
const {babelTransform}=require('playwright/lib/transform/babelBundle');
const read=f=>fs.readFileSync(f,'utf8');
function compile(f){
 const src=read(f).replace(/^import .*?;\s*$/gm,'');
 let code=babelTransform(src,require('path').resolve(f),true,[],[]).code;
 const m=code.match(/^import \{([^}]+)\} from ".*?jsx-runtime";/m);
 if(!m)throw Error('Missing JSX runtime import '+f);
 code=code.replace(m[0],'const {'+m[1].replace(/\bas\b/g,':')+'}=jsxRuntime;');
 return code.replace(/^\/\/# sourceMappingURL=.*$/gm,'').replace(/^export default App;$/m,'').replace(/^export /gm,'');
}
function strip(f){
 return read(f).replace(/^import .*?;\s*$/gm,'').replace(/^export default /gm,'').replace(/^export /gm,'');
}
const runtime=read('assets/rolldown-runtime-C60lm6uB.js').replace(/export\{s as n,l as r,o as t\};\s*$/,'return {n:s,r:l,t:o};');
const framework=read('assets/framework-D_rUT4EX.js').replace(/^import\{t as e\}from".*?";/,'const e=runtime.t;').replace(/export\{n as i,o as n,i as r,u as t\};\s*$/,'return {i:n,n:o,r:i,t:u};');
const icons=read('assets/icons-runtime.js');
const mappings={Activity:'m',CalendarDays:'h',ChartNoAxesCombined:'g',Check:'_',ChevronLeft:'ee',ChevronRight:'v',CirclePlus:'y',Clock:'te',Download:'ne',Dumbbell:'b',History:'ae',LayoutDashboard:'x',Pencil:'re',Plus:'S',Repeat2:'ie',Save:'oe',Search:'se',Target:'ce',Trash2:'le',TrendingUp:'ue',Weight:'de',X:'fe'};
let script=
'const runtime=(()=>{'+runtime+'})();\nconst framework=(()=>{'+framework+'})();\nconst react=framework.i;const jsxRuntime=framework.r();\n'+
'const Icons=(()=>{const e=runtime.r,t=react,n=framework.r;'+icons+'return {'+Object.entries(mappings).map(([k,v])=>k+':'+v).join(',')+'};})();\n'+
'const V4=(()=>{'+strip('v4-tools.js')+'\nreturn {muscleEmphases,emphasisOf,exerciseIdentity,readFavourites,writeFavourites,mergeFavourites,BACKUP_KEY,v4Library,fullBodyIds,sameV4Exercise,coverageOf,bestWorking,selectLibrary,DAP_GUIDE,v4Norm,builtInResources,cleanResourceUrl,cleanResources,readResources,writeResources,mergeResources,youtubeExerciseSearch,tiktokExerciseSearch,exerciseGuideQuery,setupFields,cleanSetup,setupIdentity,setupSummary,hasSetup,setupOf,newId,cleanProfile,cleanProfiles,cleanRoutines,routineFromWorkout,routineExercises,readProfiles,writeProfiles,mergeProfiles,readRoutines,writeRoutines,mergeRoutines,cleanPreferences,readPreferences,writePreferences,setupChoices,workingStats,compareSessions,sideTrends,matchWeights,inspectDraft,calendarMonth,fillPlannedSets};})();\n'+
'const Storage=(()=>{const {cleanSetup,setupOf,setupIdentity}=V4;'+strip('local-storage.js')+'\nreturn {localRequest,backupJSON,parseBackup,parseGymCSV,mergeWorkouts,readWorkouts};})();\n'+
'const Training=(()=>{const {sameV4Exercise}=V4;'+strip('workout-tools.js')+'\nreturn {LocationField,GymFilter,gymChoices,gymName,filterGym,previousPerformance,lastDraftSet,LastPerformance,RpeSelect,RestTimer,allLocations};})();\n'+
'const BackupPanel=(()=>{const {backupJSON,parseBackup,parseGymCSV,mergeWorkouts,readWorkouts}=Storage;const {readFavourites,mergeFavourites,BACKUP_KEY,readResources,mergeResources,cleanResources,readProfiles,mergeProfiles,cleanProfiles,readRoutines,mergeRoutines,cleanRoutines,readPreferences,writePreferences}=V4;'+strip('backup-panel.js')+'\nreturn BackupPanel;})();\n'+
'const UI=(()=>{const {useState}=react();const {muscleEmphases,coverageOf,bestWorking,selectLibrary,exerciseIdentity,fullBodyIds,v4Library,DAP_GUIDE,v4Norm,builtInResources,cleanResourceUrl,youtubeExerciseSearch,tiktokExerciseSearch}=V4;'+compile('source/v4-ui.tsx')+'\nreturn {CoveragePanel,LibraryDialog,StrengthComparison,TrainingResources,ExerciseSearchLinks};})();\n'+
'const UI5=(()=>{const {useState}=react();const {cleanSetup,setupSummary,setupIdentity,setupOf,cleanProfile,cleanResourceUrl,cleanRoutines,newId,v4Library,coverageOf,compareSessions,sideTrends,matchWeights,calendarMonth,exerciseIdentity,setupFields}=V4;'+compile('source/v5-ui.tsx')+'\nreturn {SetupEditor,ProfileDialog,PersonalLibrary,RoutineDialog,SessionCompare,TrainingCalendar,MuscleMap,SideTrendPanel,Preferences};})();\n'+
'const App=(()=>{const {useEffect,useMemo,useState}=react();const {localRequest}=Storage;const {LocationField,GymFilter,gymChoices,gymName,filterGym,previousPerformance,lastDraftSet,LastPerformance,RpeSelect,RestTimer,allLocations}=Training;const {muscleEmphases,emphasisOf,exerciseIdentity,readFavourites,writeFavourites,v4Library,fullBodyIds,sameV4Exercise,readResources,writeResources,setupOf,setupSummary,cleanSetup,setupChoices,readProfiles,writeProfiles,readRoutines,writeRoutines,readPreferences,writePreferences,cleanProfile,routineFromWorkout,routineExercises,inspectDraft,fillPlannedSets,workingStats,exerciseGuideQuery}=V4;const {CoveragePanel,LibraryDialog,StrengthComparison,TrainingResources,ExerciseSearchLinks}=UI;const {SetupEditor,ProfileDialog,PersonalLibrary,RoutineDialog,SessionCompare,TrainingCalendar,MuscleMap,SideTrendPanel,Preferences}=UI5;const {'+Object.keys(mappings).join(',')+'}=Icons;'+compile('source/App.tsx')+'\nreturn App;})();\n'+
'framework.t().createRoot(document.getElementById("root")).render(react().createElement(App));';
script=script.replace(/<\/script/gi,'<\\/script');
const css=read('style.css').replace(/<\/style/gi,'<\\/style');
const licences=['REACT.txt','LUCIDE.txt'].map(f=>read('licenses/'+f)).join('\n\n').replace(/-->/g,'-- >');
const html='<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#111613"><meta name="description" content="Gym Log V5.1 — local workout journal"><title>Gym Log V5.1</title><style>'+css+'</style></head><body>\n<!-- Third-party notices, bundled React and Lucide:\n'+licences+'\n-->\n<div id="root"><p style="padding:24px">Loading Gym Log V5.1…</p></div><noscript>Enable JavaScript to use Gym Log.</noscript><script type="module">\n'+script+'\n</script></body></html>\n';
fs.writeFileSync('index.html',html);fs.writeFileSync('main.js',script);
console.log('Built',Buffer.byteLength(html),'bytes, no external code or CSS.');
