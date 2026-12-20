// Run: node --test tests/characterization.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function context(){
  const start=html.indexOf('const ST=');
  const end=html.indexOf('/* ---------- Sonido ---------- */',start);
  const a=html.indexOf('function exportData()');
  const b=html.indexOf('/* ---------- Pantalla de entreno ---------- */',a);
  assert.ok(start>=0&&end>start&&a>=0&&b>a);
  const c=vm.createContext({localStorage:{getItem:()=>null,setItem:()=>{}},render:()=>{},DEF:{push:1},TR:{push:{lv:[{},{}]}}});
  vm.runInContext(html.slice(start,end)+html.slice(a,b),c);
  return code=>vm.runInContext(code,c);
}
test('empty export preserves v1 envelope',()=>{
 const run=context();assert.deepEqual(JSON.parse(run('exportData()')),{app:'fuerza15',v:1,recs:[]});
});
test('ABCD cycle counts training only',()=>{
 const run=context();assert.equal(run('nextDay()'),'A');
 run("ST.recs.push({kind:'med'},{kind:'train'})");assert.equal(run('nextDay()'),'B');
});
test('repeat import of same record is idempotent across calls',()=>{
 const run=context();const input=JSON.stringify([{id:'m1',kind:'med',ts:1,date:'2026-12-19',mins:3}]);
 run('importData('+JSON.stringify(input)+')');run('importData('+JSON.stringify(input)+')');
 assert.equal(run('ST.recs.length'),1);
});
test('invalid JSON does not mutate history',()=>{
 const run=context();run("importData('invalid')");assert.equal(run('ST.recs.length'),0);
});
test('duplicate IDs within a single import are ignored',()=>{
 const run=context();run("importData('[{\"id\":\"m1\",\"kind\":\"med\",\"ts\":1},{\"id\":\"m1\",\"kind\":\"med\",\"ts\":1}]')");assert.equal(run('ST.recs.length'),1);
});
test('mixed import preserves first record, existing history and distinct sessions',()=>{
 const run=context();
 const records=[{id:'m1',kind:'med',ts:2,mins:3},{id:'m1',kind:'med',ts:99,mins:9},{id:'s2',kind:'train',ts:1},{id:'a3',kind:'adj',ts:3}];
 const input=JSON.stringify({app:'fuerza15',v:1,recs:records});
 assert.equal(run('importData('+JSON.stringify(input)+')'),'Importadas 3 sesiones nuevas.');
 assert.deepEqual(JSON.parse(run('JSON.stringify(ST.recs.map(r=>[r.id,r.ts]))')),[['s2',1],['m1',2],['a3',3]]);
 assert.equal(run('importData('+JSON.stringify(input)+')'),'Importadas 0 sesiones nuevas.');
 assert.equal(run('ST.recs.length'),3);
});
