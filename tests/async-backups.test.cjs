// Fictional export snapshots only. Never invokes migration or economy writes.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const match=/\b(?:async )?function exportData\(\)/.exec(html);
const source=html.slice(match.index,html.indexOf('function previewBackup(',match.index));
const record={id:'m1',kind:'med',ts:1,date:'2026-12-19',mins:3,type:'calm'};
const legacy=' \n{"legacy":"fictional"}\t ';
const stored={v:1,raw:' \n{"opaque":"current"} ',legacyRaw:' original source '};
function fixture({reader=async()=>stored,missing=false,unreadableLegacy=false,coins}={}){
 const state={reads:0,forbidden:0,data:new Map([['f15-recs',JSON.stringify([record])],['f15-coins-v1',legacy]])};
 const pending={record,startedAt:0,seconds:181};
 const forbidden=()=>{state.forbidden++;throw Error('export must not mutate')};
 const c=vm.createContext({ST:{recs:[record]},coinStore:coins?{exportState:()=>({ok:true,value:coins})}:null,
  coinUnjournaled:new Map([['m1',pending]]),
  localStorage:{getItem:key=>{if(unreadableLegacy&&key==='f15-coins-v1')throw Error('fictional denial');return state.data.get(key)??null},setItem:forbidden,removeItem:forbidden},
  CoinsStorage:missing?undefined:{create:()=>({read:()=>{state.reads++;return reader()},write:forbidden,migrate:forbidden})}});
 vm.runInContext(source,c);
 return {state,run:()=>vm.runInContext('exportData()',c),pending};
}
function unchanged(c,before){assert.deepEqual([...c.state.data],before);assert.equal(c.state.forbidden,0)}
test('export awaits the raw IndexedDB snapshot and preserves every readable source without mutation',async()=>{
 let finish;const c=fixture({reader:()=>new Promise(resolve=>{finish=resolve})});
 const before=[...c.state.data],result=c.run();
 assert.equal(typeof result.then,'function','export must be asynchronous');
 assert.equal(c.state.reads,1);let completed=false;result.then(()=>{completed=true});
 await Promise.resolve();assert.equal(completed,false);finish(stored);
 const value=JSON.parse(await result);
 assert.deepEqual(value.recs,[record]);assert.equal(value.coinsRecoveryRaw,legacy);
 assert.deepEqual(value.coinsRecoveryIDB,stored);assert.deepEqual(value.coinsUnjournaled,[c.pending]);
 assert.equal(value.coinsBackupIncomplete,undefined);unchanged(c,before);
});
test('missing optional economy adapters still export exact raw IndexedDB and legacy recovery bytes',async()=>{
 const c=fixture(),before=[...c.state.data];const value=JSON.parse(await c.run());
 assert.deepEqual(value.coinsRecoveryIDB,stored);assert.equal(value.coinsRecoveryRaw,legacy);
 assert.deepEqual(value.coinsUnjournaled,[c.pending]);assert.equal(value.coins,undefined);unchanged(c,before);
});
test('unavailable raw-reader module marks backup incomplete without losing history or intentions',async()=>{
 const c=fixture({missing:true}),before=[...c.state.data],value=JSON.parse(await c.run());
 assert.equal(value.coinsBackupIncomplete,true);assert.deepEqual(value.recs,[record]);
 assert.equal(value.coinsRecoveryRaw,legacy);assert.deepEqual(value.coinsUnjournaled,[c.pending]);unchanged(c,before);
});
test('a rejected IndexedDB read yields an explicitly incomplete usable legacy/history backup',async()=>{
 const c=fixture({reader:async()=>{throw Error('fictional IndexedDB denial')}}),before=[...c.state.data];
 const value=JSON.parse(await c.run());assert.equal(value.coinsBackupIncomplete,true);
 assert.deepEqual(value.recs,[record]);assert.equal(value.coinsRecoveryRaw,legacy);
 assert.deepEqual(value.coinsUnjournaled,[c.pending]);unchanged(c,before);
});
test('unreadable legacy coins are disclosed while readable IndexedDB/history remain exportable',async()=>{
 const c=fixture({unreadableLegacy:true}),before=[...c.state.data],value=JSON.parse(await c.run());
 assert.equal(value.coinsBackupIncomplete,true);assert.deepEqual(value.coinsRecoveryIDB,stored);
 assert.deepEqual(value.recs,[record]);assert.deepEqual(value.coinsUnjournaled,[c.pending]);unchanged(c,before);
});
test('existing validated economy and v1 history format survive an absent IndexedDB record',async()=>{
 const coins={v:1,activatedAt:0,state:{fictional:true},pending:[]};
 const c=fixture({reader:async()=>undefined,coins}),before=[...c.state.data],value=JSON.parse(await c.run());
 assert.equal(value.app,'fuerza15');assert.equal(value.v,1);assert.deepEqual(value.recs,[record]);
 assert.deepEqual(value.coins,coins);assert.equal(value.coinsRecoveryIDB,undefined);
 assert.equal(value.coinsBackupIncomplete,undefined);unchanged(c,before);
});
