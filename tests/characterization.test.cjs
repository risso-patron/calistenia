// Run: node --test tests/characterization.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const date='2026-12-19';
const med=(id='m1',ts=1,mins=3)=>({id,kind:'med',ts,date,mins,type:'calm'});
const train=(id='s2',ts=2)=>({id,kind:'train',ts,date,mins:15,day:'A',pain:'no',ex:[{tr:'push',lv:1,sets:[3,3,3]}],levels:{push:1}});
const adj=(id='a3',ts=3)=>({id,kind:'adj',ts,date,levels:{push:2}});
function context(o={}){
  const start=html.indexOf('const ST=');
  const end=html.indexOf('/* ---------- Sonido ---------- */',start);
  const a=html.indexOf('function exportData()');
  const b=html.indexOf('/* ---------- Pantalla de entreno ---------- */',a);
  assert.ok(start>=0&&end>start&&a>=0&&b>a);
  const state=o.state||{raw:o.raw??null,failRead:false,failWrite:false,writes:0};
  const localStorage={
    getItem:k=>{if(k==='f15-recs'&&state.failRead)throw Error('blocked');return k==='f15-recs'?state.raw:null},
    setItem:(k,v)=>{if(k==='f15-recs'){if(state.failWrite)throw Error('quota');state.raw=v;state.writes++}}
  };
  const c=vm.createContext({localStorage,$:()=>null,render:()=>{},toast:()=>{},DEF:{push:1},TR:{push:{lv:[{},{}]}}});
  vm.runInContext(html.slice(start,end)+html.slice(a,b),c);
  const run=code=>vm.runInContext(code,c);
  return {run,state,imp:v=>run('importData('+JSON.stringify(JSON.stringify(v))+')'),records:()=>JSON.parse(run('JSON.stringify(ST.recs)'))};
}
test('empty export preserves v1 envelope',()=>{
 const {run}=context();assert.deepEqual(JSON.parse(run('exportData()')),{app:'fuerza15',v:1,recs:[]});
});
test('ABCD cycle counts training only',()=>{
 const {run,imp}=context();assert.equal(run('nextDay()'),'A');imp([med(),train()]);assert.equal(run('nextDay()'),'B');
});
test('repeat import of same record is idempotent across calls',()=>{
 const c=context();c.imp([med()]);c.imp([med()]);assert.equal(c.records().length,1);assert.equal(c.state.writes,1);
});
test('invalid JSON does not mutate history',()=>{
 const c=context();c.run("importData('invalid')");assert.equal(c.records().length,0);assert.equal(c.state.writes,0);
});
test('duplicate IDs within a single import are ignored',()=>{
 const c=context();assert.match(c.imp([med(),med()]),/1 duplicados/);assert.equal(c.records().length,1);
});
test('mixed import preserves first record, history and distinct sessions',()=>{
 const c=context();const records=[med('m1',2),med('m1',99,9),train('s2',1),adj()];
 assert.match(c.imp({app:'fuerza15',v:1,recs:records}),/^Importadas 3 sesiones nuevas/);
 assert.deepEqual(c.records().map(r=>[r.id,r.ts]),[['s2',1],['m1',2],['a3',3]]);
 assert.match(c.imp(records),/^Importadas 0 sesiones nuevas/);assert.equal(c.records().length,3);
});
test('valid history survives reload and export/import round trip',()=>{
 const c=context();c.imp([train(),med(),adj()]);
 const next=context({raw:c.state.raw});
 assert.deepEqual(next.records(),c.records());
 const dest=context();dest.imp(JSON.parse(next.run('exportData()')));assert.deepEqual(dest.records(),c.records());
});
test('invalid envelopes cannot mutate history',()=>{
 const c=context();for(const v of [{app:'other',v:1,recs:[med()]},{app:'fuerza15',v:2,recs:[med()]},null,{}])c.imp(v);
 assert.equal(c.records().length,0);assert.equal(c.state.writes,0);
});
test('malformed nested records and mismatched IDs are rejected',()=>{
 const c=context();const bad=[null,{...med(),date:'2026-02-30'},{...med(),ts:1.5},{...med(),id:'s1'},{...med(),mins:-1},{...train(),ex:{}},{...train(),ex:[{tr:'push',lv:1,sets:'bad'}]},{...adj(),levels:{push:1.5}},{...train(),levels:{x:1}}];
 assert.match(c.imp([...bad,med()]),/9 registros no válidos/);assert.deepEqual(c.records(),[med()]);
});
test('malformed local JSON is kept byte for byte and writes are blocked',()=>{
 const raw='{bad json';const c=context({raw});assert.equal(c.run('storageIssue'),'corrupt');assert.match(c.imp([med()]),/no guardadas/);
 assert.equal(c.state.raw,raw);assert.equal(c.state.writes,0);assert.equal(c.run('recoveryRaw'),raw);
});
test('mixed corrupt history preserves original and exposes only valid records',()=>{
 const raw=JSON.stringify([med(),null,med('m1',99),train()]);
 const c=context({raw});assert.equal(c.run('storageIssue'),'corrupt');assert.deepEqual(c.records(),[med(),train()]);
 c.imp([adj()]);assert.equal(c.state.raw,raw);assert.equal(c.state.writes,0);
});
test('non-array stored history is protected',()=>{
 const raw='{"recs":[]}';const c=context({raw});assert.equal(c.run('storageIssue'),'corrupt');c.imp([med()]);assert.equal(c.state.raw,raw);
});
test('storage read error blocks overwrite even if access returns later',()=>{
 const state={raw:JSON.stringify([med()]),failRead:true,writes:0};const c=context({state});
 state.failRead=false;c.imp([train()]);assert.equal(c.run('storageIssue'),'read');assert.equal(state.writes,0);
});
test('quota failure preserves existing data, reports unsaved memory and allows retry',()=>{
 const raw=JSON.stringify([med()]);const state={raw,failWrite:true,writes:0};const c=context({state});
 assert.match(c.imp([train()]),/no guardadas/);assert.equal(c.run('storageIssue'),'write');assert.equal(state.raw,raw);
 assert.equal(c.records().length,2);state.failWrite=false;assert.equal(c.run('saveLocal()'),true);
 assert.equal(c.run('storageIssue'),'');assert.deepEqual(JSON.parse(state.raw),c.records());
});
test('another tab change stops overwrite and keeps new and original copies',()=>{
 const c=context({raw:JSON.stringify([med()])});const changed=JSON.stringify([med(),adj()]);
 c.state.raw=changed;assert.match(c.imp([train()]),/no guardadas/);assert.equal(c.run('storageIssue'),'changed');
 assert.equal(c.state.raw,changed);assert.equal(c.run('recoveryRaw'),changed);assert.equal(c.state.writes,0);
});
test('rapid local records with colliding IDs remain distinct',()=>{
 const c=context();c.run('addRec('+JSON.stringify(med())+')');c.run('addRec('+JSON.stringify(med())+')');
 assert.deepEqual(c.records().map(r=>r.id),['m1','m2']);
});


// Exercise the real catalog, checkpoint and run transitions in a fresh JS context.
function runContext(state={data:new Map(),failDraft:false,failHistory:false}){
  const el={classList:{add(){},remove(){}},style:{}};
  const c=vm.createContext({localStorage:{
    getItem:k=>state.data.get(k)??null,
    setItem(k,v){if(k==='f15-run-v1'&&state.failDraft||k==='f15-recs'&&state.failHistory)throw Error('quota');state.data.set(k,v)},
    removeItem:k=>state.data.delete(k)
  },$:s=>s==='#run'?el:null,document:{body:{style:{}},visibilityState:'visible'},todayS:()=>date,
    beep:()=>{},testSound:()=>{},keepAwake:()=>{},render:()=>{},setInterval:()=>0,clearInterval:()=>{},toast:()=>{}});
  const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j)};
  vm.runInContext(cut('const TR={','/* ---------- Estado y guardado ---------- */')+
    cut('const ST=','/* ---------- Sonido ---------- */')+
    cut('function timed(list,ph)','const demo=(d,key,cls)')+
    cut('/* ---------- Borrador de entrenamiento ---------- */','/* ---------- Vistas ---------- */'),c);
  vm.runInContext('renderRun=()=>{}',c);
  const run=code=>vm.runInContext(code,c);
  return {state,run,checkpoint:()=>JSON.parse(state.data.get('f15-run-v1')),history:()=>JSON.parse(state.data.get('f15-recs')||'[]')};
}
test('draft round trip restores actual catalog, position and paused timer',()=>{
 const c=runContext();c.run('startRun();ST.run.rem=12000;ST.run.paused=true;saveDraft()');
 const d=c.checkpoint();assert.equal(d.rem,12000);
 const next=runContext(c.state);next.run('ST.run=loadDraft()');
 assert.equal(next.run('ST.run.id'),d.id);assert.equal(next.run('ST.run.i'),0);
 assert.equal(next.run('ST.run.paused'),true);assert.equal(next.run('ST.run.recovering'),true);
 assert.equal(next.run('ST.run.rem'),12000);
 next.run('tick()');assert.equal(next.run('ST.run.i'),0);
});
test('draft preserves logged series and repetition entry',()=>{
 const c=runContext();c.run("startRun();go(ST.run.steps.findIndex(s=>s.k==='set'));logVal(step(),7);next();go(ST.run.steps.findIndex(s=>s.k==='set'&&s.tr==='shoulder'));ST.run.stage='log';ST.run.reps=11;saveDraft()");
 const n=runContext(c.state);n.run('ST.run=loadDraft()');assert.equal(n.run('ST.run.log.push[0]'),7);assert.equal(n.run('ST.run.reps'),11);
});
test('rest time does not count down while closed',()=>{
 const c=runContext();c.run("startRun();go(ST.run.steps.findIndex(s=>s.k==='rest'));ST.run.paused=true;ST.run.rem=9000;saveDraft()");
 const d=c.checkpoint();const n=runContext(c.state);n.run('ST.run=decodeDraft('+JSON.stringify(d)+',Date.now()+3600000)');
 assert.equal(n.run('ST.run.rem'),9000);assert.equal(n.run('ST.run.paused'),true);
});
test('bad draft is preserved and cannot overwrite until discarded',()=>{
 const state={data:new Map([['f15-run-v1','{corrupt']])};const c=runContext(state);
 assert.equal(c.run('loadDraft()'),null);assert.equal(c.run('draftProblem'),'invalid');c.run('startRun()');assert.equal(state.data.get('f15-run-v1'),'{corrupt');
 assert.equal(c.run('discardInvalidDraft()'),true);assert.equal(state.data.has('f15-run-v1'),false);
});
test('incompatible draft fields are rejected',()=>{
 const c=runContext();c.run('startRun()');const d=c.checkpoint();
 for(const bad of [{...d,v:2},{...d,i:999},{...d,lv:{push:99}},{...d,stage:'hold'},{...d,rem:-1},{...d,log:{push:[5]}},{...d,pain:'unknown'}]){
   assert.equal(c.run('decodeDraft('+JSON.stringify(bad)+')'),null);
 }
});
test('other tab draft changes are not overwritten or cleared',()=>{
 const c=runContext();c.run('startRun()');const changed=JSON.stringify({...c.checkpoint(),rem:1234});c.state.data.set('f15-run-v1',changed);
 assert.equal(c.run('saveDraft()'),false);assert.equal(c.run('draftProblem'),'changed');assert.equal(c.run('clearDraft()'),false);assert.equal(c.state.data.get('f15-run-v1'),changed);
});
test('draft write failures retain previous checkpoint and can retry',()=>{
 const c=runContext();c.run('startRun()');const old=c.state.data.get('f15-run-v1');c.state.failDraft=true;
 c.run('next()');assert.equal(c.run('draftProblem'),'write');assert.equal(c.state.data.get('f15-run-v1'),old);
 c.state.failDraft=false;assert.equal(c.run('saveDraft()'),true);assert.equal(c.checkpoint().i,1);
});
test('completed workout clears draft and cannot create a second record',()=>{
 const c=runContext();c.run("startRun();go(ST.run.steps.length-1);ST.run.pain='no';saveDraft()");const stale=c.state.data.get('f15-run-v1');const id=c.checkpoint().id;
 c.run('finishRun();finishRun()');assert.equal(c.history().length,1);assert.equal(c.history()[0].id,id);assert.equal(c.state.data.has('f15-run-v1'),false);
 c.state.data.set('f15-run-v1',stale);const next=runContext(c.state);assert.equal(next.run('loadDraft()'),null);assert.equal(next.history().length,1);assert.equal(c.state.data.has('f15-run-v1'),false);
});
test('failed history write retains draft for recovery',()=>{
 const c=runContext();c.run("startRun();go(ST.run.steps.length-1);ST.run.pain='no';saveDraft()");c.state.failHistory=true;c.run('finishRun()');
 assert.equal(c.history().length,0);assert.ok(c.checkpoint());assert.equal(c.run('draftPendingHistory'),true);
 c.state.failHistory=false;const n=runContext(c.state);n.run('ST.run=loadDraft();ST.run.recovering=false;finishRun()');
 assert.equal(n.history().length,1);assert.equal(c.state.data.has('f15-run-v1'),false);
});
test('hiding an active timer freezes remaining time and persists it',()=>{
 const c=runContext();c.run('startRun();ST.run.endAt=Date.now()+8000;freezeDraft()');
 assert.equal(c.run('ST.run.paused'),true);assert.ok(c.checkpoint().rem>7000&&c.checkpoint().rem<=8000);
});

test('exit prompt blocks timer advancement even after elapsed deadline',()=>{
 const c=runContext();c.run('startRun();ST.run.exitPrompt=true;ST.run.endAt=Date.now()-1000;tick()');
 assert.equal(c.run('ST.run.i'),0);c.run('freezeDraft()');assert.equal(c.run('ST.run.paused'),true);
});
test('beginner meditation record is valid and survives import',()=>{
 const c=context();const record={...med(),type:'beginner'};assert.match(c.imp([record]),/^Importadas 1/);assert.deepEqual(c.records(),[record]);
});
