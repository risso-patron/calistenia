// Run: node --test tests/progress-empty.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function render(records){
  const original=JSON.stringify(records);
  const difficulty={push:2};
  const c=vm.createContext({ST:{recs:records,track:'push'},levels:()=>difficulty,trains:()=>records.filter(r=>r.kind==='train'),ORDER:['push'],TR:{push:{n:'Empuje',lv:[1,2,3,4,5]}},progressTabs:{resumen:'Resumen'},landscape:()=>'',streak:()=>0,renReport:()=>'',experiencePanel:()=>'<div>0 XP · Nivel 1</div>',adventureMap:()=>'',evolutionPanel:()=>'',ranksPanel:()=>'',achievementPanel:()=>'',stampBook:()=>'',backupPanel:()=>'',esc:String});
  vm.runInContext(html.slice(html.indexOf('function vProg(){'),html.indexOf('function drawChart(){')),c);
  const output=c.vProg();
  assert.equal(JSON.stringify(records),original);
  assert.deepEqual(difficulty,{push:2});
  return output;
}
test('empty history shows unevaluated movement with empty bar, not initial difficulty',()=>{
  const output=render([]);
  assert.match(output,/Sin evaluar/);
  assert.match(output,/width:0%/);
  assert.doesNotMatch(output,/>2\/5</);
  assert.match(output,/Sin entrenamientos/);
  assert.match(output,/0 XP · Nivel 1/);
});
test('meditation alone does not establish a movement level',()=>{
  const output=render([{kind:'med',mins:3,ts:1,date:'2026-01-01'}]);
  assert.match(output,/Sin evaluar/);
  assert.match(output,/width:0%/);
  assert.doesNotMatch(output,/>2\/5</);
});
test('recorded training retains existing movement level display',()=>{
  const output=render([{kind:'train',day:'A',mins:15,ts:1,date:'2026-01-01'}]);
  assert.match(output,/>2\/5</);
  assert.match(output,/width:40%/);
  assert.doesNotMatch(output,/Sin evaluar/);
});
