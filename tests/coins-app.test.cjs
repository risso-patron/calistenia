// Public app operations against fictional storage. Never uses user profiles.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const model=require('../src/coins-economy.js'),persistence=require('../src/coins-persistence.js');
const epoch=1800000000000,date='2027-01-15';
function app(shared,missing,reader=async()=>undefined){
 const env=shared||{data:new Map(),failCoins:false,failHistory:false,tail:Promise.resolve(),messages:[]};
 const locks={request:(name,options,fn)=>{
  if(typeof options==='function'){const p=env.tail.then(options);env.tail=p.catch(()=>{});return p}
  env.leases??=new Set();
  if(options.mode==='shared'){
   const lease={};env.leases.add(lease);
   return Promise.resolve().then(()=>fn({name,mode:'shared'})).finally(()=>env.leases.delete(lease));
  }
  return Promise.resolve().then(()=>fn(env.leases.size?null:{name,mode:'exclusive'}));
 }};
 const clock=class extends Date{static now(){return epoch}};
 const c=vm.createContext({CoinsStorage:{create:()=>({read:reader})},CoinsEconomy:missing==='model'?undefined:model,CoinsPersistence:missing==='persistence'?undefined:persistence,Date:clock,navigator:{locks},localStorage:{
 getItem:k=>env.data.get(k)??null,setItem:(k,v)=>{if(k==='f15-coins-v1'&&env.failCoins||k==='f15-recs'&&env.failHistory)throw Error('fictional quota');env.data.set(k,v)}},
 DEF:{push:1},TR:{push:{lv:[{}]}},todayS:()=>date,dstr:()=>date,document:{getElementById:()=>null},$:()=>null,
 toast:t=>env.messages.push(t),render:()=>{},setTimeout,clearTimeout});
 vm.runInContext(cut('const ST=','/* ---------- Sonido ---------- */')+cut('async function exportData()','function backupPanel()'),c);
 return {env,run:code=>vm.runInContext(code,c),idle:async()=>{await env.tail;await new Promise(resolve=>setImmediate(resolve));await env.tail}};
}
const workout=(id='s1800000000010')=>({id,kind:'train',ts:epoch+10,date,day:'A',mins:5,pain:'no',ex:[]});
const med=(id='m1800000000010')=>({id,kind:'med',ts:epoch+10,date,type:'calm',mins:3});
test('confirmed app completion grants coins; generic/imported same-day records do not',async()=>{
 const c=app();await c.idle();const old=workout('s1');c.run('addRec('+JSON.stringify(old)+')');await c.idle();
 const get=()=>JSON.parse(c.env.data.get('f15-coins-v1')||'null');
 assert.equal(get()?.state.ledger.length,0,'app must activate without awarding history');
 const r=workout();c.run('recordPractice('+JSON.stringify(r)+',null,{startedAt:'+epoch+'})');await c.idle();
 assert.equal(model.getBalance(get().state).balance,15);assert.equal(JSON.parse(c.env.data.get('f15-recs')).length,2);
 const exported=JSON.parse(await c.run('exportData()'));assert.ok(exported.coins);assert.equal(exported.app,'fuerza15');assert.equal(exported.v,1);
});
test('an awaiting backup keeps its original history/economy snapshot when another session completes',async()=>{
 let finish;const c=app(undefined,undefined,()=>new Promise(resolve=>{finish=resolve}));await c.idle();
 const first=workout('s1'),second=workout();c.run('addRec('+JSON.stringify(first)+')');await c.idle();
 const pending=c.run('exportData()');
 c.run('recordPractice('+JSON.stringify(second)+',null,{startedAt:'+epoch+'})');await c.idle();
 const currentCoins=c.env.data.get('f15-coins-v1'),currentHistory=c.env.data.get('f15-recs');finish(undefined);
 const backup=JSON.parse(await pending);
 assert.deepEqual(backup.recs,[first]);assert.equal(backup.coins.state.ledger.length,0);
 assert.deepEqual(JSON.parse(currentHistory),[first,second]);
 assert.equal(model.getBalance(JSON.parse(currentCoins).state).balance,15);
 assert.equal(c.env.data.get('f15-recs'),currentHistory);assert.equal(c.env.data.get('f15-coins-v1'),currentCoins);
});
test('raw backup sources and manual intentions never credit or replace coins during history import',async()=>{
 const c=app();await c.idle();const before=c.env.data.get('f15-coins-v1'),record=med();
 const backup={app:'fuerza15',v:1,recs:[record],coinsRecoveryRaw:' original legacy bytes ',
  coinsRecoveryIDB:{v:1,raw:' unvalidated IDB bytes ',legacyRaw:' provenance '},
  coinsUnjournaled:[{record,startedAt:epoch,seconds:181}],coinsBackupIncomplete:true};
 const message=c.run('importData('+JSON.stringify(JSON.stringify(backup))+')');await c.idle();
 assert.equal(message,'Se importó 1 registro.');
 assert.deepEqual(JSON.parse(c.env.data.get('f15-recs')),[record]);
 assert.equal(c.env.data.get('f15-coins-v1'),before);
 assert.equal(model.getBalance(JSON.parse(before).state).balance,0);
});
test('history failure defers reward until existing save retry and reload deduplicates',async()=>{
 const c=app();await c.idle();c.env.failHistory=true;
 c.run('recordPractice('+JSON.stringify(workout())+',null,{startedAt:'+epoch+'})');await c.idle();
 let coins=JSON.parse(c.env.data.get('f15-coins-v1')||'null');assert.equal(coins?.pending.length,1);assert.equal(coins.state.ledger.length,0);
 c.env.failHistory=false;assert.equal(c.run('saveLocal()'),true);await c.idle();
 coins=JSON.parse(c.env.data.get('f15-coins-v1'));assert.equal(model.getBalance(coins.state).balance,15);
 const reload=app(c.env);await reload.idle();assert.equal(model.getBalance(JSON.parse(c.env.data.get('f15-coins-v1')).state).balance,15);
});
test('coin failure does not block history and gives a separate warning',async()=>{
 const c=app();await c.idle();c.env.failCoins=true;
 c.run('recordPractice('+JSON.stringify(workout())+',null,{startedAt:'+epoch+'})');await c.idle();
 assert.equal(JSON.parse(c.env.data.get('f15-recs')).length,1);assert.equal(c.run('storageIssue'),'');
 assert.match(c.run('coinIssue'),/monedas/i);assert.equal(JSON.parse(c.env.data.get('f15-coins-v1')).state.ledger.length,0);
});
test('app passes actual meditation seconds and final collision-resolved record identity',async()=>{
 const c=app();await c.idle();const r=med();c.run('addRec('+JSON.stringify(r)+')');
 c.run('recordPractice('+JSON.stringify(r)+',null,{startedAt:'+epoch+',seconds:150})');await c.idle();
 const coins=JSON.parse(c.env.data.get('f15-coins-v1')||'null');assert.equal(coins?.state.ledger.length,1);
 assert.equal(coins.state.ledger[0].seconds,150);assert.notEqual(coins.state.ledger[0].id,r.id);assert.equal(model.getBalance(coins.state).balance,0);
});

test('date before activation never writes an unreadable reward intent',async()=>{
 const c=app();await c.idle();const before=c.env.data.get('f15-coins-v1');c.env.failHistory=true;
 const r={...med(),date:'2027-01-14'};
 c.run('recordPractice('+JSON.stringify(r)+',null,{startedAt:'+epoch+',seconds:180})');await c.idle();
 assert.equal(c.env.data.get('f15-coins-v1'),before);
 c.env.failHistory=false;assert.equal(c.run('saveLocal()'),true);await c.idle();
 assert.deepEqual(JSON.parse(c.env.data.get('f15-recs')),[r]);
 const exported=JSON.parse(await c.run('exportData()'));assert.equal(exported.coins.state.ledger.length,0);
 assert.equal(c.env.data.get('f15-coins-v1'),before);assert.equal(c.run('coinIssue'),'');
});
test('unavailable coin modules retain exact meditation intention in recovery export',async()=>{
 for(const missing of ['model','persistence']){
  const c=app(undefined,missing);await c.idle();const r=med();
  c.run('recordPractice('+JSON.stringify(r)+',null,{startedAt:'+epoch+',seconds:181})');await c.idle();
  assert.deepEqual(JSON.parse(c.env.data.get('f15-recs')),[r]);assert.equal(c.run('storageIssue'),'');
  const backup=JSON.parse(await c.run('exportData()'));
  assert.deepEqual(backup.coinsUnjournaled,[{record:r,startedAt:epoch,seconds:181}]);
  assert.equal(c.env.data.has('f15-coins-v1'),false);assert.match(c.run('coinIssue'),/monedas/i);
 }
});

for(const missing of ['model','persistence'])
test('missing '+missing+' module exports existing coin bytes for manual recovery',async()=>{
 const seed=app();await seed.idle();
 seed.run('recordPractice('+JSON.stringify(workout())+',null,{startedAt:'+epoch+'})');await seed.idle();
 const raw=' \n'+seed.env.data.get('f15-coins-v1')+'\n ';
 seed.env.data.set('f15-coins-v1',raw);
 const c=app(seed.env,missing);await c.idle();
 const backup=JSON.parse(await c.run('exportData()'));
 assert.equal(backup.coinsRecoveryRaw,raw);assert.equal(backup.coins,undefined);
 assert.equal(c.env.data.get('f15-coins-v1'),raw);assert.equal(backup.recs.length,1);
});

for(const missing of [undefined,'model','persistence'])
test('S5: second-tab conflict with '+(missing||'loaded')+' coin modules',async()=>{
 const a=app(undefined,missing);await a.idle();const b=app(a.env);await b.idle();a.env.failCoins=true;
 const local=workout();a.run('recordPractice('+JSON.stringify(local)+',null,{startedAt:'+epoch+'})');await a.idle();
 a.env.failCoins=false;const previous='2027-01-14',ts=epoch-86400000;
 const r={...workout('s1799913600010'),date:previous,ts:ts+10};
 const event={id:r.id,activity:'movement',date:previous,timestamp:r.ts,confirmed:true};
 const foreign={v:1,activatedAt:ts,state:model.confirmActivity(model.createState(previous).state,event).state,pending:[]};
 const txt=JSON.stringify({app:'fuerza15',v:1,recs:[r],coins:foreign}),before=a.env.data.get('f15-coins-v1');
 b.run('importData('+JSON.stringify(txt)+')');await b.idle();
 assert.equal(a.env.data.get('f15-coins-v1'),before);assert.equal(b.run('coinRecovery'),txt);
 assert.ok(JSON.parse(a.env.data.get('f15-recs')).some(r=>r.id===local.id));
 if(missing){assert.equal(JSON.parse(await a.run('exportData()')).coinsUnjournaled[0].record.id,local.id);return}
 a.run('retryCoins()');await a.idle();
 const balance=JSON.parse(a.env.data.get('f15-coins-v1'));
 assert.equal(model.getBalance(balance.state).balance,15);assert.deepEqual(balance.state.ledger.map(e=>e.id),[local.id]);
});

test('S5: unjournaled local reward prevents backup replacement',async()=>{
 const c=app();await c.idle();c.env.failCoins=true;
 c.run('recordPractice('+JSON.stringify(workout())+',null,{startedAt:'+epoch+'})');await c.idle();
 assert.equal(JSON.parse(c.env.data.get('f15-recs')).length,1);c.env.failCoins=false;
 const previous='2027-01-14',ts=epoch-86400000;
 const source={...workout('s1799913600010'),date:previous,ts:ts+10};
 const event={id:source.id,activity:'movement',date:previous,timestamp:source.ts,confirmed:true};
 const foreign={v:1,activatedAt:ts,state:model.confirmActivity(model.createState(previous).state,event).state,pending:[]};
 const txt=JSON.stringify({app:'fuerza15',v:1,recs:[source],coins:foreign});
 const before=c.env.data.get('f15-coins-v1');
 c.run('importData('+JSON.stringify(txt)+')');await c.idle();
 assert.equal(c.env.data.get('f15-coins-v1'),before);assert.equal(c.run('coinRecovery'),txt);
 c.run('retryCoins()');await c.idle();
 const local=JSON.parse(c.env.data.get('f15-coins-v1'));
 assert.equal(local.state.ledger.length,1);assert.equal(local.state.ledger[0].id,workout().id);
 assert.equal(model.getBalance(local.state).balance,15);
});
