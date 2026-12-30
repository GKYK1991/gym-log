import test from 'node:test';
import assert from 'node:assert/strict';
import {builtInResources,cleanResourceUrl,cleanResources,readResources,writeResources,mergeResources,youtubeExerciseSearch,tiktokExerciseSearch,exerciseGuideQuery} from '../v4-tools.js';
import {backupJSON,parseBackup} from '../local-storage.js';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))}};
const link={title:'Cable video',url:'https://www.youtube.com/watch?v=epF7bNRSa-U'};
test('resource URLs are HTTPS and reject executable or credential-bearing links',()=>{
 assert.equal(cleanResourceUrl('javascript:alert(1)'),'');
 assert.equal(cleanResourceUrl('data:text/html,test'),'');
 assert.equal(cleanResourceUrl('https://user:password@example.com'),'');
 assert.equal(cleanResourceUrl('http://example.com'),'');
 assert.equal(cleanResourceUrl(link.url),link.url);
});
test('default Muscle & Strength and YouTube resource links and duplicate removal',()=>{
 assert.ok(builtInResources.some(r=>r.url==='https://www.muscleandstrength.com/'));
 assert.ok(builtInResources.some(r=>r.url==='https://www.youtube.com/channel/UC5_i5V3xXxdqF5VKVmJWVZQ'));
 assert.deepEqual(cleanResources([link,link,builtInResources[0],{title:'bad',url:'javascript:alert(1)'}]),[link]);
});
test('personal bookmarks persist and backup works with no workouts',()=>{
 const s=memory();writeResources([link],s);
 assert.deepEqual(readResources(s),[link]);
 const backup=backupJSON([],[],readResources(s));
 assert.deepEqual(parseBackup(backup),[]);
 assert.deepEqual(JSON.parse(backup).resources,[link]);
 assert.equal(mergeResources(JSON.parse(backup).resources,s).length,1);
 assert.deepEqual(writeResources([],s),[]);
});
test('youtube search correctly escapes query without navigating to arbitrary URLs',()=>{
 const url=new URL(youtubeExerciseSearch('cable raise & rear delt'));
 assert.equal(url.hostname,'www.youtube.com');assert.equal(url.searchParams.get('search_query'),'cable raise & rear delt exercise form');
});

test('TikTok search uses an encoded, fixed-host query',()=>{
 const url=new URL(tiktokExerciseSearch('rope & cable #triceps'));
 assert.equal(url.origin,'https://www.tiktok.com');
 assert.equal(url.pathname,'/search');
 assert.equal(url.searchParams.get('q'),'rope & cable #triceps exercise form');
});
test('contextual exercise search only includes current exercise terms',()=>{
 assert.equal(exerciseGuideQuery({name:'  Rope pushdown ',group:'Triceps',equipment:'Adjustable cable',kg:11.25,reps:15,notes:'secret'}),'Rope pushdown Triceps Adjustable cable');
 assert.equal(exerciseGuideQuery({name:'Cable triceps pushdown',group:'Triceps',equipment:'Cable'}),'Cable triceps pushdown');
 assert.equal(exerciseGuideQuery({name:' ',group:'Triceps'}),'');
});
