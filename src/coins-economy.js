/* Modelo puro: CommonJS en Node; global CoinsEconomy como script clásico.
 * API pública: CATALOG, createState(activationDate, coinsState?),
 * getBalance(state), confirmActivity(state, record), buyItem(state, purchase).
 * Fechas locales explícitas AAAA-MM-DD; timestamps explícitos en ms.
 * No usa reloj, DOM, almacenamiento ni registros históricos de la aplicación.
 */
(function(root){
 'use strict';
 const CATALOG=Object.freeze([
  {id:'cinta-asanoha',name:'Cinta Asanoha',price:35,rarity:'común'},
  {id:'peinado-viento-del-patio',name:'Peinado Viento del Patio',price:80,rarity:'poco-común'},
  {id:'gi-de-la-garza',name:'Gi de la Garza',price:150,rarity:'raro'},
  {id:'aura-de-tinta',name:'Aura de Tinta (especial)',price:300,rarity:'épico'}
 ].map(Object.freeze));
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const shape=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(v,k));
 function localDate(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const [y,m,d]=value.split('-').map(Number);
  const leap=y%4===0&&(y%100!==0||y%400===0);
  return y>=1&&m>=1&&m<=12&&d>=1&&d<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
 }
 const timestamp=v=>Number.isSafeInteger(v)&&v>=0&&v<=8640000000000000;
 function validRecord(r){
  const keys=['id','activity','date','timestamp','confirmed'];
  if(object(r)&&r.activity==='meditation')keys.push('seconds');
  return shape(r,keys)&&typeof r.id==='string'&&r.id.trim().length>0&&
   ['movement','mobility','meditation'].includes(r.activity)&&r.confirmed===true&&
   localDate(r.date)&&timestamp(r.timestamp)&&
   (r.activity!=='meditation'||(Number.isSafeInteger(r.seconds)&&r.seconds>0));
 }
 const validPurchase=p=>shape(p,['itemId','date','timestamp'])&&typeof p.itemId==='string'&&localDate(p.date)&&timestamp(p.timestamp);
 const scratch=()=>({balance:0,sources:new Set(),owned:new Set(),days:new Map()});
 // Único punto de aplicación de eventos: tanto el ledger como las transiciones
 // nuevas cumplen las mismas reglas. Los acumuladores solo existen en esta llamada.
 function apply(t,activationDate,event){
  if(!object(event))return {error:'INVALID_EVENT'};
  const {type,...input}=event;
  if(type==='activity'){
   if(!validRecord(input))return {error:'INVALID_RECORD'};
   if(input.date<activationDate)return {error:'BEFORE_ACTIVATION'};
   if(t.sources.has(input.id))return {error:'DUPLICATE_SOURCE'};
   const day=t.days.get(input.date)||{movement:false,seconds:0};
   let awarded=0;
   if(input.activity==='meditation'){
    const seconds=Math.min(180,day.seconds+input.seconds);
    if(day.seconds<180&&seconds===180)awarded=8;
    day.seconds=seconds;
   }else{
    if(!day.movement)awarded=15;
    day.movement=true;
   }
   t.days.set(input.date,day);
   t.sources.add(input.id);
   t.balance+=awarded;
   return {awarded};
  }
  if(type==='purchase'){
   if(!validPurchase(input))return {error:'INVALID_PURCHASE'};
   if(input.date<activationDate)return {error:'BEFORE_ACTIVATION'};
   const item=CATALOG.find(i=>i.id===input.itemId);
   if(!item)return {error:'UNKNOWN_ITEM'};
   if(t.owned.has(item.id))return {error:'ALREADY_OWNED'};
   if(t.balance<item.price)return {error:'INSUFFICIENT_FUNDS'};
   t.balance-=item.price;
   t.owned.add(item.id);
   return {spent:item.price};
  }
  return {error:'INVALID_EVENT'};
 }
 function inspect(state){
  if(!shape(state,['version','activationDate','ledger'])||state.version!==1||
   !localDate(state.activationDate)||!Array.isArray(state.ledger))return null;
  const totals=scratch();
  for(const event of state.ledger)if(apply(totals,state.activationDate,event).error)return null;
  return totals;
 }
 const copy=state=>({...state,ledger:state.ledger.map(event=>({...event}))});
 function createState(activationDate,coinsState){
  if(!localDate(activationDate))return {ok:false,error:'INVALID_DATE'};
  if(coinsState==null)return {ok:true,state:{version:1,activationDate,ledger:[]},balance:0};
  const totals=inspect(coinsState);
  if(!totals||coinsState.activationDate!==activationDate)return {ok:false,error:'INVALID_STATE'};
  return {ok:true,state:copy(coinsState),balance:totals.balance};
 }
 function getBalance(state){
  const totals=inspect(state);
  return totals?{ok:true,balance:totals.balance}:{ok:false,error:'INVALID_STATE'};
 }
 function transition(state,type,input){
  const fail=error=>({ok:false,error,state});
  const totals=inspect(state);
  if(!totals)return fail('INVALID_STATE');
  if(!(type==='activity'?validRecord(input):validPurchase(input)))return fail(type==='activity'?'INVALID_RECORD':'INVALID_PURCHASE');
  const event={type,...input},result=apply(totals,state.activationDate,event);
  if(result.error)return fail(result.error);
  const next=copy(state);
  next.ledger.push(event);
  return {ok:true,state:next,balance:totals.balance,...result};
 }
 const confirmActivity=(state,record)=>transition(state,'activity',record);
 const buyItem=(state,purchase)=>transition(state,'purchase',purchase);
 const api=Object.freeze({CATALOG,createState,getBalance,confirmActivity,buyItem});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CoinsEconomy=api;
})(typeof globalThis==='object'?globalThis:this);
