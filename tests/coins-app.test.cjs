// Public app operations against fictional storage. Never uses user profiles.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const model=require('../src/coins-economy.js'),persistence=require('../src/coins-persistence.js');
const epoch=1800000000000,date='2027-01-15';
function app(shared){
 const env=shared||{data:new Map(),failCoins:false,failHistory:false,tail:Promise.resolve(),messages:[]};
 const locks={request:(_n,fn)=>{const p=env.tail.then(fn);env.tail=p.catch(()=>{});return p}};
 const clock=class extends Date{static now(){return epoch}};
 const c=vm.createContext({CoinsEconomy:model,CoinsPersistence:persistence,Date:clock,navigator:{locks},localStorage:{
 getItem:k=>env.data.get(k)??null,setItem:(k,v)=>{if(k==='f15-coins-v1'&&env.failCoins||k==='f15-recs'&&env.failHistory)throw Error('fictional quota');env.data.set(k,v)}},
 DEF:{push:1},TR:{push:{lv:[{}]}},todayS:()=>date,dstr:()=>date,document:{getElementById:()=>null},$:()=>null,
 toast:t=>env.messages.push(t),render:()=>{},setTimeout,clearTimeout});
 vm.runInContext(cut('const ST=','/* ---------- Sonido ---------- */')+cut('function exportData()','function backupPanel()'),c);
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
 const exported=JSON.parse(c.run('exportData()'));assert.ok(exported.coins);assert.equal(exported.app,'fuerza15');assert.equal(exported.v,1);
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
