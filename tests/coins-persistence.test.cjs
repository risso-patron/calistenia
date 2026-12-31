// Fictional storage and explicit time only. Public adapter API.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const model=require('../src/coins-economy.js');
const fs=require('node:fs');
const path=require('node:path');
const modulePath=path.join(__dirname,'../src/coins-persistence.js');
// Missing implementation is a behavioral unavailable-adapter failure, not a loader error.
const persistence=fs.existsSync(modulePath)?require(modulePath):{create:()=>({initialize:async()=>({ok:false,error:'NOT_IMPLEMENTED'}),enqueue:async()=>({ok:false,error:'NOT_IMPLEMENTED'}),reconcile:async()=>({ok:false,error:'NOT_IMPLEMENTED'}),restore:async()=>({ok:false,error:'NOT_IMPLEMENTED'}),exportState:()=>({ok:false,error:'NOT_IMPLEMENTED'})})};
const date='2026-12-29',epoch=1800000000000,key='f15-coins-v1';
const workout=(id='s1800000000010',day='A')=>({id,kind:'train',ts:epoch+10,date,day,mins:5,ex:[],pain:'no'});
const meditation=(id='m1800000000010')=>({id,kind:'med',ts:epoch+10,date,type:'calm',mins:3});
function fixture(shared,options={}){
 const env=shared||{data:new Map(),fail:null,writes:0,tail:Promise.resolve()};
 const storage={getItem:k=>env.data.get(k)??null,setItem:(k,v)=>{if(k===key&&env.fail?.(v))throw Error('fictional quota');env.data.set(k,v);if(k===key)env.writes++}};
 const locks={request:(name,options,fn)=>{
  if(typeof options==='function'){const p=env.tail.then(options);env.tail=p.catch(()=>{});return p}
  env.leases??=new Set();
  if(options.mode==='shared'){
   const lease={};env.leases.add(lease);
   return Promise.resolve().then(()=>fn({name,mode:'shared'})).finally(()=>env.leases.delete(lease));
  }
  return Promise.resolve().then(()=>fn(env.leases.size?null:{name,mode:'exclusive'}));
 }};
 const api=persistence.create({storage,locks,model,now:()=>epoch,date:()=>date,validRecord:r=>r&&typeof r.id==='string'&&['train','med'].includes(r.kind),...options});
 const history=r=>env.data.set('f15-recs',JSON.stringify(r));
 return {api,env,storage,history,read:()=>JSON.parse(env.data.get(key))};
}
const value=v=>JSON.parse(JSON.stringify(v));
test('activation does not mint from existing same-day history; explicit new completion awards once',async()=>{
 const c=fixture(),old=workout('s1');c.history([old]);assert.deepEqual(await c.api.initialize(),{ok:true,balance:0});
 assert.equal(c.read().activatedAt,epoch);assert.equal(c.read().state.ledger.length,0);
 assert.deepEqual(await c.api.enqueue(old,null,epoch-1),{ok:true,balance:0,ignored:true});
 const r=workout();c.history([old,r]);assert.equal((await c.api.enqueue(r,null,epoch)).balance,15);
 const before=c.env.data.get(key);assert.equal((await c.api.enqueue(r,null,epoch)).balance,15);assert.equal(c.env.data.get(key),before);
});
test('pending reward waits for exact confirmed history and survives failed coin commit/reload',async()=>{
 const c=fixture(),r=workout();await c.api.initialize();
 assert.equal((await c.api.enqueue(r,null,epoch)).balance,0);assert.equal(c.read().pending.length,1);
 c.history([{...r,mins:9}]);assert.equal((await c.api.reconcile()).balance,0);assert.equal(c.read().pending.length,1);
 c.history([r]);c.env.fail=raw=>JSON.parse(raw).state.ledger.length>0;
 assert.deepEqual(await c.api.reconcile(),{ok:false,error:'WRITE_FAILED'});assert.equal(c.read().pending.length,1);assert.equal(c.read().state.ledger.length,0);
 c.env.fail=null;const next=fixture(c.env);assert.equal((await next.api.initialize()).balance,15);assert.equal(next.read().pending.length,0);
 assert.equal((await next.api.reconcile()).balance,15);assert.equal(next.read().state.ledger.length,1);
});
test('failed intent write never alters confirmed history; retry remains explicit',async()=>{
 const c=fixture(),r=workout();await c.api.initialize();c.history([r]);const before=c.env.data.get('f15-recs');
 c.env.fail=()=>true;assert.deepEqual(await c.api.enqueue(r,null,epoch),{ok:false,error:'WRITE_FAILED'});
 assert.equal(c.env.data.get('f15-recs'),before);assert.equal(c.read().state.ledger.length,0);
 c.env.fail=null;assert.equal((await c.api.enqueue(r,null,epoch)).balance,15);
});
test('meditation uses actual seconds, not rounded history minutes; daily movement cap includes mobility',async()=>{
 const c=fixture();await c.api.initialize();const a=meditation(),b=meditation('m1800000000011');c.history([a,b]);
 assert.equal((await c.api.enqueue(a,150,epoch)).balance,0);assert.equal((await c.api.enqueue(b,30,epoch)).balance,8);
 const r=workout(),m=workout('s1800000000011','D');c.history([a,b,r,m]);
 assert.equal((await c.api.enqueue(r,null,epoch)).balance,23);assert.equal((await c.api.enqueue(m,null,epoch)).balance,23);
 const snapshot=c.env.data.get(key),writes=c.env.writes;
 assert.deepEqual(await c.api.enqueue(meditation('m0'),0,epoch),{ok:false,error:'INVALID_SOURCE'});
 assert.equal(c.env.data.get(key),snapshot);assert.equal(c.env.writes,writes);
});
test('corrupt economy and absent Web Locks fail closed without overwriting',async()=>{
 const c=fixture();c.env.data.set(key,'{broken');const before=value([...c.env.data]);
 assert.deepEqual(await c.api.initialize(),{ok:false,error:'INVALID_STATE'});assert.deepEqual([...c.env.data],before);
 const api=persistence.create({storage:c.storage,locks:null,model,now:()=>epoch,date:()=>date,validRecord:()=>true});
 assert.deepEqual(await api.initialize(),{ok:false,error:'LOCKS_UNAVAILABLE'});assert.deepEqual([...c.env.data],before);
});
test('two clients serialized by one origin lock preserve both sources with a single daily reward',async()=>{
 const c=fixture(),other=fixture(c.env),a=workout(),b=workout('s1800000000011');c.history([a,b]);
 await Promise.all([c.api.initialize(),other.api.initialize()]);
 const results=await Promise.all([c.api.enqueue(a,null,epoch),other.api.enqueue(b,null,epoch)]);
 assert.ok(results.every(r=>r.ok));assert.equal(c.read().state.ledger.length,2);assert.equal(model.getBalance(c.read().state).balance,15);
});
test('backup restores only into an unused economy, never merges conflicting ledgers or awards imported history',async()=>{
 const source=fixture(),r=workout();await source.api.initialize();source.history([r]);await source.api.enqueue(r,null,epoch);
 const backup=source.api.exportState();assert.equal(backup.ok,true);
 const dest=fixture();await dest.api.initialize();assert.equal((await dest.api.restore(backup.value)).balance,15);
 const raw=dest.env.data.get(key);assert.equal((await dest.api.restore(backup.value)).balance,15);assert.equal(dest.env.data.get(key),raw);
 const alternate=fixture(),other=workout('s1800000000012','D');await alternate.api.initialize();alternate.history([other]);await alternate.api.enqueue(other,null,epoch);
 assert.deepEqual(await dest.api.restore(alternate.api.exportState().value),{ok:false,error:'BACKUP_CONFLICT'});assert.equal(dest.env.data.get(key),raw);
 const bad=value(backup.value);bad.state.ledger[0].amount=999;
 assert.deepEqual(await dest.api.restore(bad),{ok:false,error:'INVALID_BACKUP'});assert.equal(dest.env.data.get(key),raw);
 const clean=fixture();clean.history([r]);await clean.api.initialize();assert.equal(model.getBalance(clean.read().state).balance,0);
});

test('S5: restore checks volatile intentions after acquiring its lock',async()=>{
 let unjournaled=false;const c=fixture(null,{hasUnjournaled:()=>unjournaled});
 await c.api.initialize();const incoming=c.api.exportState().value;
 incoming.activatedAt-=1;const before=c.env.data.get(key),writes=c.env.writes;
 let release;c.env.tail=new Promise(resolve=>{release=resolve});
 const restoring=c.api.restore(incoming);unjournaled=true;release();
 assert.deepEqual(await restoring,{ok:false,error:'BACKUP_CONFLICT'});
 assert.equal(c.env.data.get(key),before);assert.equal(c.env.writes,writes);
});

async function fundedShop(){
 const c=fixture();
 await c.api.initialize();
 const sessions=[];
 for(let n=0;n<3;n++){
  const r={...workout('s'+n),date:'2026-12-'+(29+n)};
  sessions.push(r);
  c.history(sessions);
  await c.api.enqueue(r,null,epoch);
 }
 return c;
}
test('dos pestañas que compran el mismo accesorio solo descuentan una vez',async()=>{
 const c=await fundedShop(),other=fixture(c.env);
 const item=model.CATALOG[0];
 const results=await Promise.all([c.api.purchase(item.id),other.api.purchase(item.id)]);
 assert.equal(results.filter(r=>r.ok).length,1);
 assert.equal(results.find(r=>!r.ok).error,'ALREADY_OWNED');
 const envelope=other.api.exportState().value;
 assert.equal(model.getBalance(envelope.state).balance,45-item.price);
 assert.equal(envelope.state.ledger.filter(e=>e.type==='purchase').length,1);
 const fresh=fixture();
 assert.equal((await fresh.api.restore(envelope)).ok,true);
 assert.deepEqual(fresh.read(),envelope);
});
test('una compra sin espacio no cambia el saldo ni pierde pendientes',async()=>{
 const c=await fundedShop();
 await c.api.enqueue(workout('s9'),null,epoch);
 const before=c.read();
 assert.equal(before.pending.length,1);
 c.env.fail=()=>true;
 assert.deepEqual(await c.api.purchase(model.CATALOG[0].id),{ok:false,error:'WRITE_FAILED'});
 assert.deepEqual(c.read(),before);
});
