/* Persistencia de monedas separada del historial. Las escrituras usan Web Locks.
 * API: create({storage, locks, model, now, date, validRecord}) devuelve
 * initialize/reconcile/enqueue/purchase/restore (async) y exportState (lectura síncrona).
 * Nunca escribe el historial ni deriva recompensas de importaciones.
 */
(function(root){
 'use strict';
 const KEY='f15-coins-v1',LOCK='mi-dojo-coins-v1';
 const copy=value=>JSON.parse(JSON.stringify(value));
 const shape=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 const equal=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
 function create({storage,locks,model,now,date,validRecord,hasUnjournaled=()=>false}){
  const cutoff=now(),PRESENCE='mi-dojo-coins-clients-v1';
  let releasePresence,presenceEnd,queue=Promise.resolve();
  function acquirePresence(){
   return new Promise((resolve,reject)=>{
    if(!locks||typeof locks.request!=='function'){reject(Error('LOCKS_UNAVAILABLE'));return}
    try{
     presenceEnd=locks.request(PRESENCE,{mode:'shared'},()=>new Promise(release=>{
      releasePresence=release;resolve();
     }));
     presenceEnd.catch(reject);
    }catch(e){reject(e)}
   });
  }
  // A shared lifetime lease makes other live clients observable without timers.
  let presence=acquirePresence();presence.catch(()=>{});
  function source(record,seconds){
   if(!validRecord(record)||!['train','med'].includes(record.kind))return null;
   const input={id:record.id,activity:record.kind==='med'?'meditation':record.day==='D'?'mobility':'movement',date:record.date,timestamp:record.ts,confirmed:true};
   if(record.kind==='med')input.seconds=seconds;
   const fresh=model.createState(record.date);
   return fresh.ok&&model.confirmActivity(fresh.state,input).ok?input:null;
  }
  function valid(value){
   if(!shape(value,['v','activatedAt','state','pending'])||value.v!==1||!Number.isSafeInteger(value.activatedAt)||value.activatedAt<0||!Array.isArray(value.pending)||!model.getBalance(value.state).ok)return false;
   const ids=new Set();
   return value.pending.every(p=>{
    if(!shape(p,['record','seconds','startedAt'])||!source(p.record,p.seconds)||!Number.isSafeInteger(p.startedAt)||p.startedAt<value.activatedAt||p.record.ts<value.activatedAt||p.record.date<value.state.activationDate||ids.has(p.record.id))return false;
    ids.add(p.record.id);return true;
   });
  }
  function read(){
   let raw;try{raw=storage.getItem(KEY)}catch{throw Error('READ_FAILED')}
   if(raw===null)return null;
   let value;try{value=JSON.parse(raw)}catch{throw Error('INVALID_STATE')}
   if(!valid(value))throw Error('INVALID_STATE');
   return value;
  }
  function write(value){
   try{storage.setItem(KEY,JSON.stringify(value))}catch{throw Error('WRITE_FAILED')}
  }
  function load(){
   let value=read();
   if(!value){
    const state=model.createState(date(cutoff));
    if(!state.ok)throw Error('INVALID_DATE');
    value={v:1,activatedAt:cutoff,state:state.state,pending:[]};write(value);
   }
   return value;
  }
  function balance(value){return model.getBalance(value.state).balance}
  function settle(value){
   let history;
   try{history=JSON.parse(storage.getItem('f15-recs')||'[]')}catch{throw Error('HISTORY_UNAVAILABLE')}
   if(!Array.isArray(history)||history.some(r=>!validRecord(r)))throw Error('HISTORY_UNAVAILABLE');
   const next=copy(value);let changed=false;
   next.pending=next.pending.filter(p=>{
    if(!history.some(r=>equal(r,p.record)))return true;
    const transition=model.confirmActivity(next.state,source(p.record,p.seconds));
    if(transition.ok)next.state=transition.state;
    else if(transition.error!=='DUPLICATE_SOURCE')throw Error('INVALID_STATE');
    changed=true;return false;
   });
   if(changed)write(next);
   return {ok:true,balance:balance(next)};
  }
  function locked(fn){
   const task=queue.then(async()=>{
    try{await presence;return await locks.request(LOCK,()=>fn())}
    catch(e){return {ok:false,error:e.message||'COINS_UNAVAILABLE'}}
   });
   queue=task;return task;
  }
  const initialize=()=>locked(()=>settle(load()));
  const reconcile=()=>locked(()=>settle(load()));
  function enqueue(record,seconds,startedAt){
   // Snapshot before the asynchronous lock so caller changes cannot alter intent.
   let pending;try{pending={record:copy(record),seconds:seconds??null,startedAt}}catch{return Promise.resolve({ok:false,error:'INVALID_SOURCE'})}
   return locked(()=>{
    if(!source(pending.record,pending.seconds)||!Number.isSafeInteger(startedAt))return {ok:false,error:'INVALID_SOURCE'};
    const value=load();
    if(startedAt<value.activatedAt||pending.record.ts<value.activatedAt||pending.record.date<value.state.activationDate)return {ok:true,balance:balance(value),ignored:true};
    const prior=value.pending.find(p=>p.record.id===pending.record.id);
    const event=value.state.ledger.find(e=>e.type==='activity'&&e.id===pending.record.id);
    if(prior&&!equal(prior,pending)||event&&!equal(event,{type:'activity',...source(pending.record,pending.seconds)}))return {ok:false,error:'SOURCE_CONFLICT'};
    if(!prior&&!event){value.pending.push(pending);write(value)}
    return settle(value);
   });
  }
  function purchase(itemId){
   return locked(()=>{
    const value=load(),timestamp=now();
    const result=model.buyItem(value.state,{itemId,date:date(timestamp),timestamp});
    if(!result.ok)return {ok:false,error:result.error};
    write({...value,state:result.state});
    return {ok:true,balance:result.balance};
   });
  }
  function exportState(){
   try{const value=read();return {ok:true,value:value?copy(value):null}}catch(e){return {ok:false,error:e.message}}
  }
  function restore(incoming){
   let snapshot;try{snapshot=copy(incoming)}catch{return Promise.resolve({ok:false,error:'INVALID_BACKUP'})}
   return locked(async()=>{
    if(!valid(snapshot))return {ok:false,error:'INVALID_BACKUP'};
    if(hasUnjournaled())return {ok:false,error:'BACKUP_CONFLICT'};
    releasePresence();await presenceEnd;
    try{
     return await locks.request(PRESENCE,{mode:'exclusive',ifAvailable:true},lease=>{
      // Another tab (even idle) can hold rewards invisible to this client.
      if(!lease||hasUnjournaled())return {ok:false,error:'BACKUP_CONFLICT'};
      const current=read();
      if(current&&equal(current,snapshot))return {ok:true,balance:balance(current)};
      if(current&&(current.state.ledger.length||current.pending.length))return {ok:false,error:'BACKUP_CONFLICT'};
      write(snapshot);return {ok:true,balance:balance(snapshot)};
     });
    }finally{
     // Do not await reacquisition while holding the mutation lock. The local
     // operation queue waits for this lease before accepting another mutation.
     presence=acquirePresence();presence.catch(()=>{});
    }
   });
  }
  return Object.freeze({initialize,reconcile,enqueue,purchase,exportState,restore});
 }
 const api=Object.freeze({create});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.CoinsPersistence=api;
})(typeof globalThis==='object'?globalThis:this);
