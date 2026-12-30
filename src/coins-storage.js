/* Native coin storage; not wired into app startup in this work unit.
 * read/write are async raw I/O. The economy adapter owns envelope validation
 * and the mutation lock around ordinary read/modify/write operations.
 * migrate owns mutation/exclusive-presence locking; call before the client's
 * shared lifetime lease. See docs/COIN_STORAGE.md for cleanup and failure rules.
 */
(function(root){
 'use strict';
 const DATABASE='mi-dojo-coins',STORE='economy',KEY='current';
 const LEGACY='f15-coins-v1',MUTATION='mi-dojo-coins-v1',PRESENCE='mi-dojo-coins-clients-v1';
 const equal=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&
  Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
 const validRecord=v=>v&&typeof v==='object'&&!Array.isArray(v)&&v.v===1&&
  Object.keys(v).length===3&&typeof v.raw==='string'&&(v.legacyRaw===null||typeof v.legacyRaw==='string');
 function create({indexedDB=root.indexedDB,locks=root.navigator?.locks}={}){
  function open(){
   return new Promise((resolve,reject)=>{
    let request,finished=false;
    const fail=code=>{if(!finished){finished=true;reject(Error(code))}};
    try{request=indexedDB.open(DATABASE,1)}catch{fail('OPEN_FAILED');return}
    request.onerror=()=>fail('OPEN_FAILED');
    request.onblocked=()=>fail('OPEN_BLOCKED');
    request.onupgradeneeded=()=>{
     try{request.result.createObjectStore(STORE)}catch{request.transaction.abort()}
    };
    request.onsuccess=()=>{
     if(finished){request.result.close();return}
     finished=true;resolve(request.result);
    };
   });
  }
  async function transaction(mode,value){
   const db=await open(),code=mode==='readonly'?'READ_FAILED':'WRITE_FAILED';
   try{
    return await new Promise((resolve,reject)=>{
     let tx,result;
     try{
      tx=db.transaction(STORE,mode,mode==='readwrite'?{durability:'strict'}:undefined);
      if(mode==='readwrite'&&tx.durability!=='strict')throw Error('STRICT_DURABILITY_UNAVAILABLE');
      tx.onabort=()=>reject(Error(code));
      // Request success alone does not establish a committed write.
      tx.oncomplete=()=>resolve(result);
      const store=tx.objectStore(STORE);
      const request=mode==='readonly'?store.get(KEY):store.put(value,KEY);
      request.onsuccess=()=>{result=request.result};
     }catch{
      if(tx)try{tx.abort()}catch{}
      reject(Error(code));
     }
    });
   }finally{db.close()}
  }
  const read=()=>transaction('readonly');
  async function write(value){
   if(!validRecord(value))throw Error('INVALID_STATE');
   const snapshot={v:1,raw:value.raw,legacyRaw:value.legacyRaw};
   await transaction('readwrite',snapshot);
   let verified;try{verified=await read()}catch{throw Error('VERIFY_FAILED')}
   if(!equal(verified,snapshot))throw Error('VERIFY_FAILED');
  }
  async function migrate({storage,validate}){
   if(!locks||typeof locks.request!=='function')throw Error('LOCKS_UNAVAILABLE');
   const legacy=()=>{
    try{return storage.getItem(LEGACY)}catch{throw Error('LEGACY_READ_FAILED')}
   };
   const parse=raw=>{
    let value;try{value=JSON.parse(raw);if(validate(value)!==true)throw Error()}catch{throw Error('INVALID_STATE')}
    return value;
   };
   return locks.request(MUTATION,async()=>{
    const raw=legacy(),current=await read();
    let currentValue;
    if(current!==undefined){
     if(!validRecord(current))throw Error('INVALID_STATE');
     currentValue=parse(current.raw);
    }
    if(raw===null)return current;
    const source=parse(raw);
    // Recorded provenance permits cleanup after a prior committed migration;
    // an advanced current ledger must never be replaced with its old source.
    if(current&&current.legacyRaw!==null&&current.legacyRaw!==raw)throw Error('MIGRATION_CONFLICT');
    if(current&&current.legacyRaw===null&&!equal(currentValue,source))throw Error('MIGRATION_CONFLICT');
    return locks.request(PRESENCE,{mode:'exclusive',ifAvailable:true},async lease=>{
     if(!lease)throw Error('MIGRATION_BUSY');
     if(legacy()!==raw)throw Error('MIGRATION_CONFLICT');
     const next={v:1,raw:current?current.raw:raw,legacyRaw:raw};
     // Even a resumed copy needs a strict checkpoint before deleting its source.
     await write(next);
     if(legacy()!==raw)throw Error('MIGRATION_CONFLICT');
     try{storage.removeItem(LEGACY)}catch{throw Error('CLEANUP_FAILED')}
     if(legacy()!==null)throw Error('CLEANUP_FAILED');
     return next;
    });
   });
  }
  return Object.freeze({read,write,migrate});
 }
 const api=Object.freeze({create});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.CoinsStorage=api;
})(typeof globalThis==='object'?globalThis:this);
