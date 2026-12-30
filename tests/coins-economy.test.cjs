const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const api=require('../src/coins-economy.js');
const date='2026-12-29';
const fresh=()=>api.createState(date).state;
const record=(id='r1',activity='movement',day=date,seconds=180)=>({id,activity,date:day,timestamp:1000,confirmed:true,...(activity==='meditation'?{seconds}:{})});
const purchase=(itemId='cinta-asanoha')=>({itemId,date,timestamp:2000});
function frozen(value){Object.freeze(value);for(const v of Object.values(value))if(v&&typeof v==='object')frozen(v);return value;}
function reject(state,call,error){
 const before=JSON.stringify(state);
 const result=call();
 assert.deepEqual(result,{ok:false,error,state});
 assert.equal(result.state,state);
 assert.equal(JSON.stringify(state),before);
}
function earn(days){let s=fresh();for(let i=0;i<days;i++)s=api.confirmActivity(s,record('r'+i,'movement',`2027-01-${String(i+1).padStart(2,'0')}`)).state;return s;}
test('ausencia de monedas antiguas comienza en cero sin consultar registros',()=>{
 assert.deepEqual(api.createState(date),{ok:true,state:{version:1,activationDate:date,ledger:[]},balance:0});
 assert.deepEqual(api.createState(date,null),api.createState(date));
 assert.deepEqual(api.getBalance(fresh()),{ok:true,balance:0});
});
test('movimiento o movilidad comparten 15 diarios; cada fuente queda registrada sin mutar',()=>{
 const s=frozen(fresh()),r=record();
 const a=api.confirmActivity(s,r);
 assert.deepEqual(a,{ok:true,state:{...s,ledger:[{type:'activity',...r}]},balance:15,awarded:15});
 assert.deepEqual(s.ledger,[]);
 const b=api.confirmActivity(a.state,record('r2','mobility'));
 assert.deepEqual(b,{ok:true,state:{...s,ledger:[{type:'activity',...r},{type:'activity',...record('r2','mobility')}]},balance:15,awarded:0});
 assert.equal(api.confirmActivity(b.state,record('r3','mobility','2026-12-30')).awarded,15);
 const reverse=api.confirmActivity(fresh(),record('m','mobility')).state;
 assert.equal(api.confirmActivity(reverse,record('t')).awarded,0);
 reject(b.state,()=>api.confirmActivity(b.state,record('r2','meditation','2026-12-30')),'DUPLICATE_SOURCE');
 const calm=api.confirmActivity(b.state,record('calm','meditation'));
 assert.deepEqual(calm,{ok:true,state:{...b.state,ledger:[...b.state.ledger,{type:'activity',...record('calm','meditation')}]},balance:23,awarded:8});
});
test('duplicados globales no alteran saldo ni acumuladores incluso con fecha o actividad distinta',()=>{
 const s=frozen(api.confirmActivity(fresh(),record('same','meditation',date,60)).state);
 for(const r of [record('same','meditation',date,120),record('same','movement','2026-12-30')])reject(s,()=>api.confirmActivity(s,r),'DUPLICATE_SOURCE');
 const next=api.confirmActivity(s,record('new','meditation',date,120));
 assert.equal(next.awarded,8);assert.equal(next.balance,8);
});
test('meditación acumula segundos confirmados hasta 180 y paga solo una vez por día',()=>{
 let s=fresh();
 for(const [id,seconds,awarded,balance] of [['a',60,0,0],['b',119,0,0],['c',1,8,8],['d',180,0,8]]){
  const r=record(id,'meditation',date,seconds),a=api.confirmActivity(s,r);
  assert.deepEqual(a,{ok:true,state:{...s,ledger:[...s.ledger,{type:'activity',...r}]},balance,awarded});s=a.state;
 }
 const next=api.confirmActivity(s,record('next','meditation','2026-12-30',179));
 assert.equal(next.awarded,0);assert.equal(next.balance,8);
 assert.equal(api.confirmActivity(next.state,record('edge','meditation','2026-12-30',1)).balance,16);
 assert.equal(api.confirmActivity(fresh(),record('large','meditation',date,900)).awarded,8);
});
test('activación no paga ni acumula registros anteriores y acepta el mismo día',()=>{
 const s=frozen(fresh());
 for(const activity of ['movement','mobility','meditation'])reject(s,()=>api.confirmActivity(s,record('old',activity,'2026-12-28')),'BEFORE_ACTIVATION');
 assert.equal(api.confirmActivity(s,record()).balance,15);
 reject(s,()=>api.buyItem(s,{...purchase(),date:'2026-12-28'}),'BEFORE_ACTIVATION');
});
test('fechas locales validadas sin convertir timestamp UTC, incluidos bisiestos',()=>{
 for(const date of ['2026-02-29','2024-02-30','2026-13-01','2026-1-01','2026-12-29T00:00:00Z','0000-01-01']){
  assert.deepEqual(api.createState(date),{ok:false,error:'INVALID_DATE'});
  const s=fresh();reject(s,()=>api.confirmActivity(s,record('x','movement',date)),'INVALID_RECORD');
 }
 const s=api.createState('2024-02-29').state;
 assert.equal(api.confirmActivity(s,record('leap','movement','2024-02-29')).balance,15);
 assert.equal(api.confirmActivity(fresh(),{...record(),timestamp:0}).balance,15);
});
test('entradas no confirmadas, cantidades arbitrarias y disparadores pendientes se rechazan sin cambios',()=>{
 const s=frozen(fresh());
 for(const r of [null,{}, {...record(),confirmed:false},{...record(),amount:999},record('x','weekly'),record('x','special'),{...record(),timestamp:NaN},{...record(),id:''},...[-1,0,1.5,Infinity].map(seconds=>record('x','meditation',date,seconds))])reject(s,()=>api.confirmActivity(s,r),'INVALID_RECORD');
 assert.equal(api.confirmActivity(s,record()).balance,15);
});
test('catálogo aprobado inmutable, compra al precio exacto y propiedad sin doble cargo',()=>{
 assert.deepEqual(api.CATALOG.map(({id,price,rarity})=>[id,price,rarity]),[
  ['cinta-asanoha',35,'común'],['peinado-viento-del-patio',80,'poco-común'],['gi-de-la-garza',150,'raro'],['aura-de-tinta',300,'épico']]);
 assert.ok(Object.isFrozen(api.CATALOG)&&api.CATALOG.every(Object.isFrozen));
 for(const item of api.CATALOG){
  const s=frozen(earn(Math.ceil(item.price/15))),p=purchase(item.id),a=api.buyItem(s,p);
  assert.deepEqual(a,{ok:true,state:{...s,ledger:[...s.ledger,{type:'purchase',...p}]},balance:Math.ceil(item.price/15)*15-item.price,spent:item.price});
  reject(a.state,()=>api.buyItem(a.state,p),'ALREADY_OWNED');
 }
});
test('saldo insuficiente, objeto desconocido y compra manipulada son no-op',()=>{
 const s=frozen(fresh());
 reject(s,()=>api.buyItem(s,purchase()),'INSUFFICIENT_FUNDS');
 reject(s,()=>api.buyItem(s,purchase('unknown')),'UNKNOWN_ITEM');
 for(const p of [null,{...purchase(),amount:0},{...purchase(),date:'bad'},{...purchase(),timestamp:-1}])reject(s,()=>api.buyItem(s,p),'INVALID_PURCHASE');
});
test('saldo derivado del ledger: rechaza estados alterados y valida reanudación sin acuñar',()=>{
 const valid=earn(3);
 const resumed=api.createState(date,valid);
 assert.deepEqual(resumed,{ok:true,state:valid,balance:45});
 assert.notEqual(resumed.state,valid);
 assert.notEqual(resumed.state.ledger,valid.ledger);
 assert.notEqual(resumed.state.ledger[0],valid.ledger[0]);
 assert.deepEqual(api.createState('2026-12-30',valid),{ok:false,error:'INVALID_STATE'});
 assert.deepEqual(api.getBalance(valid),{ok:true,balance:45});
 for(const s of [{...valid,total:900},{...valid,version:2},{...valid,ledger:[...valid.ledger,valid.ledger[0]]},{...fresh(),ledger:[{type:'purchase',...purchase()}]},{...fresh(),ledger:[{type:'activity',...record('old','movement','2026-12-28')}]},{...valid,ledger:[{type:'activity',...record(),amount:1000}]},{}]){
  reject(s,()=>api.confirmActivity(s,record('new')),'INVALID_STATE');
  reject(s,()=>api.buyItem(s,purchase()),'INVALID_STATE');
  assert.deepEqual(api.getBalance(s),{ok:false,error:'INVALID_STATE'});
  assert.deepEqual(api.createState(date,s),{ok:false,error:'INVALID_STATE'});
 }
});
test('módulo clásico de navegador exporta la misma API sin Node ni almacenamiento',()=>{
 const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(require.resolve('../src/coins-economy.js'),'utf8'),ctx);
 assert.deepEqual(Object.keys(ctx.CoinsEconomy).sort(),Object.keys(api).sort());
 assert.equal(ctx.CoinsEconomy.confirmActivity(ctx.CoinsEconomy.createState(date).state,record()).balance,15);
});
