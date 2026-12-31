// Fictitious workouts only. Run: node --test tests/final-save.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
function app(state={data:new Map(),failHistory:false,failDraft:false,writes:0}){
  const ctx=vm.createContext({localStorage:{
    getItem:k=>state.data.get(k)??null,
    setItem:(k,v)=>{if(k==='f15-recs'&&state.failHistory||k==='mi-dojo-draft-v1'&&state.failDraft)throw Error('fictional quota');state.data.set(k,v);if(k==='f15-recs')state.writes++},
    removeItem:k=>state.data.delete(k)
  },$:()=>({classList:{add(){}},focus(){}}),
  document:{getElementById:()=>null,body:{style:{}}},keepAwake:()=>{},
  toast:()=>{},render:()=>{},renderRun:()=>{},showPromotion:()=>{},
  todayS:()=> '2026-12-19',remainingMs:()=>0,activeMinutes:()=>5});
  vm.runInContext(section('const TR={','const ST=')+
    section('const ST=','/* ---------- Sonido ---------- */')+
    section('function timed(','const demo=')+
    section('function remainingMs(','function heldSeconds(')+
    section('const draftKey=','function pendingStep(')+
    section('function finishRun(){','/* ---------- Vistas ---------- */')+
    section('function restoreRun(){',"addEventListener('pagehide',checkpoint)")+
    '\nconst R=()=>ST.run;let stageView,focusView,lastBeep;',ctx);
  const run=code=>vm.runInContext(code,ctx);
  return {state,run,records:()=>JSON.parse(run('JSON.stringify(ST.recs)')),
    start:()=>run("const options={minutes:5,feeling:'normal'},steps=buildSteps('A',DEF,options);ST.run={day:'A',lv:{...DEF},options,steps,i:steps.length-1,stage:'',log:{push:[3]},pain:'no',t0:Date.now()-300000,pausedMs:0,rem:0,endAt:0};checkpoint()"),
    restore:()=>run('restoreRun()'),
    draft:()=>run('readDraft()')};
}
require('./final-save-extra.test.cjs')(app);
require('./workout-plans.cjs')(app);
test('completion resets visit choices without discarding configured rest times',()=>{
  const c=app();
  const rest={prep:20,sideTrans:10,between:50,rounds:40};
  c.run('preparation='+JSON.stringify({minutes:5,feeling:'low',restTimes:rest}));
  c.start();c.run('finishRun()');
  assert.equal(c.run('!!ST.run.done'),true);
  assert.equal(c.records().length,1);
  assert.deepEqual(JSON.parse(c.run('JSON.stringify(preparation)')),{minutes:0,feeling:'normal',restTimes:rest});
  assert.equal(c.run("buildSteps('A',DEF,preparation).find(s=>s.k==='rest').secs"),20);
});
test('final save retains recoverable workout after quota failure and reload, without duplicates',()=>{
  const c=app();c.start();const previous=c.state.data.get('f15-recs');
  c.state.failHistory=true;c.run('finishRun()');
  assert.equal(c.state.data.get('f15-recs'),previous);
  assert.equal(c.state.writes,0);
  assert.ok(c.draft(),'failed final save must preserve a recoverable draft');
  assert.equal(c.draft().pain,'no');
  assert.deepEqual(JSON.parse(JSON.stringify(c.draft().log)),{push:[3]});
  const pending=c.records()[0];
  assert.equal(c.run('!!ST.run.done'),false);
  c.run('finishRun()');assert.equal(c.records().length,1);
  const reload=app(c.state);assert.ok(reload.draft());reload.restore();
  reload.state.failHistory=false;reload.run('finishRun()');
  assert.deepEqual(reload.records(),[pending]);
  assert.equal(reload.state.writes,1);
  assert.equal(reload.draft(),undefined);
  reload.run('finishRun()');assert.equal(reload.state.writes,1);
  const again=app(reload.state);assert.deepEqual(again.records(),[pending]);assert.equal(again.draft(),undefined);
});
test('memory retry followed by reload cannot turn retained draft into another workout',()=>{
  const c=app();c.start();c.state.failHistory=true;c.run('finishRun()');
  assert.ok(c.draft());const pending=c.records()[0];
  c.state.failHistory=false;assert.equal(c.run('saveLocal()'),true);
  const reload=app(c.state);assert.equal(reload.draft(),undefined);
  assert.deepEqual(reload.records(),[pending]);assert.equal(c.state.writes,1);
});
test('successful first save preserves older workouts and clears legacy draft',()=>{
  const c=app();c.run('Date.now=()=>1800000000000');c.start();const draft=c.state.data.get('mi-dojo-draft-v1');
  assert.equal(Object.hasOwn(JSON.parse(draft),'pendingRecord'),false);
  c.run('finishRun()');const first=c.records()[0];assert.equal(c.draft(),undefined);
  const next=app(c.state);next.run('Date.now=()=>1800000000000');next.start();next.run('finishRun()');
  assert.equal(next.records().length,2);assert.deepEqual(next.records()[0],first);
  assert.notEqual(next.records()[1].id,first.id);assert.equal(next.draft(),undefined);
});
test('failed recovery checkpoint keeps legacy draft and session open without writing history',()=>{
  const c=app();c.start();const draft=c.state.data.get('mi-dojo-draft-v1');
  c.state.failDraft=true;c.run('finishRun()');
  assert.equal(c.state.data.get('mi-dojo-draft-v1'),draft);
  assert.equal(c.state.data.has('f15-recs'),false);assert.equal(c.state.writes,0);
  assert.deepEqual(c.records(),[]);assert.equal(c.run('!!ST.run.done'),false);
  c.run("ST.run.pain='dolor'");
  c.state.failDraft=false;c.run('finishRun()');
  assert.equal(c.records()[0].pain,'dolor');
  assert.equal(c.records().length,1);assert.equal(c.state.writes,1);assert.equal(c.draft(),undefined);
});
