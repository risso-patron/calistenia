// Run: node --test tests/characterization.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const date='2026-12-19';
const med=(id='m1',ts=1,mins=3)=>({id,kind:'med',ts,date,mins,type:'calm'});
const train=(id='s2',ts=2)=>({id,kind:'train',ts,date,mins:15,day:'A',pain:'no',ex:[{tr:'push',lv:1,sets:[3,3,3]}],levels:{push:1}});
const adj=(id='a3',ts=3)=>({id,kind:'adj',ts,date,levels:{push:2}});
function context(o={}){
  const start=html.indexOf('const ST=');
  const end=html.indexOf('/* ---------- Sonido ---------- */',start);
  const a=html.indexOf('async function exportData()');
  const b=html.indexOf('/* ---------- Pantalla de entreno ---------- */',a);
  assert.ok(start>=0&&end>start&&a>=0&&b>a);
  const state=o.state||{raw:o.raw??null,failRead:false,failWrite:false,writes:0};
  const localStorage={
    getItem:k=>{if(k==='f15-recs'&&state.failRead)throw Error('blocked');return k==='f15-recs'?state.raw:null},
    setItem:(k,v)=>{if(k==='f15-recs'){if(state.failWrite)throw Error('quota');state.raw=v;state.writes++}}
  };
  const c=vm.createContext({CoinsStorage:{create:()=>({read:async()=>undefined})},localStorage,$:()=>null,render:()=>{},toast:()=>{},DEF:{push:1},TR:{push:{lv:[{},{}]}}});
  vm.runInContext(html.slice(start,end)+html.slice(a,b),c);
  const run=code=>vm.runInContext(code,c);
  return {run,state,imp:v=>run('importData('+JSON.stringify(JSON.stringify(v))+')'),records:()=>JSON.parse(run('JSON.stringify(ST.recs)'))};
}
test('sellos agrupan prácticas por fecha local sin cambiar el historial',()=>{
 const c=vm.createContext({});
 vm.runInContext(html.slice(html.indexOf('const pad='),html.indexOf('const todayS='))+
   html.slice(html.indexOf('function stampDays('),html.indexOf('function inkSeal(')),c);
 const now=new Date(2024,2,1,0,1);
 const records=[train(),train('s3'),med(),adj()].map(r=>({...r,date:'2024-02-29'}));
 const before=JSON.stringify(records);
 const days=c.stampDays(records,now);
 assert.equal(days.length,28);
 assert.equal(days[26].key,'2024-02-29');
 assert.equal(days[26].train,2);
 assert.equal(days[26].med,1);
 assert.equal(days[26].sessions.length,3);
 assert.equal(days[27].sessions.length,0);
 assert.equal(c.stampDays(records,now,28)[27].key,'2024-02-02');
 assert.equal(c.stampDays([],new Date(2025,0,1))[26].key,'2024-12-31');
 assert.equal(JSON.stringify(records),before);
});
test('empty export preserves v1 envelope',async()=>{
 const {run}=context();assert.deepEqual(JSON.parse(await run('exportData()')),{app:'fuerza15',v:1,recs:[]});
});
test('ABCD cycle counts training only',()=>{
 const {run,imp}=context();assert.equal(run('nextDay()'),'A');imp([med(),train()]);assert.equal(run('nextDay()'),'B');
});
test('repeat import of same record is idempotent across calls',()=>{
 const c=context();c.imp([med()]);c.imp([med()]);assert.equal(c.records().length,1);assert.equal(c.state.writes,1);
});
test('invalid JSON does not mutate history',()=>{
 const c=context();c.run("importData('invalid')");assert.equal(c.records().length,0);assert.equal(c.state.writes,0);
});
test('duplicate IDs within a single import are ignored',()=>{
 const c=context();assert.match(c.imp([med(),med()]),/1 duplicados/);assert.equal(c.records().length,1);
});
test('mixed import preserves first record, history and distinct sessions',()=>{
 const c=context();const records=[med('m1',2),med('m1',99,9),train('s2',1),adj()];
 assert.match(c.imp({app:'fuerza15',v:1,recs:records}),/^Importadas 3 sesiones nuevas/);
 assert.deepEqual(c.records().map(r=>[r.id,r.ts]),[['s2',1],['m1',2],['a3',3]]);
 assert.match(c.imp(records),/^Importadas 0 sesiones nuevas/);assert.equal(c.records().length,3);
});
test('valid history survives reload and export/import round trip',async()=>{
 const c=context();c.imp([train(),med(),adj()]);
 const next=context({raw:c.state.raw});
 assert.deepEqual(next.records(),c.records());
 const dest=context();dest.imp(JSON.parse(await next.run('exportData()')));assert.deepEqual(dest.records(),c.records());
});
test('invalid envelopes cannot mutate history',()=>{
 const c=context();for(const v of [{app:'other',v:1,recs:[med()]},{app:'fuerza15',v:2,recs:[med()]},null,{}])c.imp(v);
 assert.equal(c.records().length,0);assert.equal(c.state.writes,0);
});
test('malformed nested records and mismatched IDs are rejected',()=>{
 const c=context();const bad=[null,{...med(),date:'2026-02-30'},{...med(),ts:1.5},{...med(),id:'s1'},{...med(),mins:-1},{...train(),ex:{}},{...train(),ex:[{tr:'push',lv:1,sets:'bad'}]},{...adj(),levels:{push:1.5}},{...train(),levels:{x:1}}];
 assert.match(c.imp([...bad,med()]),/9 registros no válidos/);assert.deepEqual(c.records(),[med()]);
});
test('malformed local JSON is kept byte for byte and writes are blocked',()=>{
 const raw='{bad json';const c=context({raw});assert.equal(c.run('storageIssue'),'corrupt');assert.match(c.imp([med()]),/no guardadas/);
 assert.equal(c.state.raw,raw);assert.equal(c.state.writes,0);assert.equal(c.run('recoveryRaw'),raw);
});
test('mixed corrupt history preserves original and exposes only valid records',()=>{
 const raw=JSON.stringify([med(),null,med('m1',99),train()]);
 const c=context({raw});assert.equal(c.run('storageIssue'),'corrupt');assert.deepEqual(c.records(),[med(),train()]);
 c.imp([adj()]);assert.equal(c.state.raw,raw);assert.equal(c.state.writes,0);
});
test('non-array stored history is protected',()=>{
 const raw='{"recs":[]}';const c=context({raw});assert.equal(c.run('storageIssue'),'corrupt');c.imp([med()]);assert.equal(c.state.raw,raw);
});
test('storage read error blocks overwrite even if access returns later',()=>{
 const state={raw:JSON.stringify([med()]),failRead:true,writes:0};const c=context({state});
 state.failRead=false;c.imp([train()]);assert.equal(c.run('storageIssue'),'read');assert.equal(state.writes,0);
});
test('quota failure preserves existing data, reports unsaved memory and allows retry',()=>{
 const raw=JSON.stringify([med()]);const state={raw,failWrite:true,writes:0};const c=context({state});
 assert.match(c.imp([train()]),/no guardadas/);assert.equal(c.run('storageIssue'),'write');assert.equal(state.raw,raw);
 assert.equal(c.records().length,2);state.failWrite=false;assert.equal(c.run('saveLocal()'),true);
 assert.equal(c.run('storageIssue'),'');assert.deepEqual(JSON.parse(state.raw),c.records());
});
test('another tab change stops overwrite and keeps new and original copies',()=>{
 const c=context({raw:JSON.stringify([med()])});const changed=JSON.stringify([med(),adj()]);
 c.state.raw=changed;assert.match(c.imp([train()]),/no guardadas/);assert.equal(c.run('storageIssue'),'changed');
 assert.equal(c.state.raw,changed);assert.equal(c.run('recoveryRaw'),changed);assert.equal(c.state.writes,0);
});
test('rapid local records with colliding IDs remain distinct',()=>{
 const c=context();c.run('addRec('+JSON.stringify(med())+')');c.run('addRec('+JSON.stringify(med())+')');
 assert.deepEqual(c.records().map(r=>r.id),['m1','m2']);
});

test('guided and instrumental sessions survive export and restore',async()=>{
  const c=context();
  const sessions=[{...med('m11',11,15),type:'guided'},{...med('m12',12,2),type:'music'}];
  c.imp(sessions);
  const restored=context();
  restored.imp(JSON.parse(await c.run('exportData()')));
  assert.deepEqual(restored.records(),sessions);
});

test('Ren awards each rank exactly at its threshold and stops at Leyenda',()=>{
  const {run}=context();
  const ranks=['Aprendiz','Discípulo','Guerrero','Samurái','Maestro','Sensei','Leyenda'];
  [0,5,15,30,60,100,200].forEach((n,i)=>{
    assert.equal(run(`dojoRank(${n}).rank.name`),ranks[i]);
    if(!i)return;
    assert.equal(run(`dojoRank(${n-1}).rank.name`),ranks[i-1]);
    assert.equal(run(`dojoRank(${n-1}).remaining`),1);
    assert.match(run(`renFinish(${n},'no')`),new RegExp(ranks[i]));
  });
  assert.equal(run('dojoRank(250).remaining'),0);
  assert.equal(run('dojoRank(250).rank.name'),'Leyenda');
});
test('Ren uses existing workouts alone and does not change records or exercise levels',async()=>{
  const c=context();
  const workouts=Array.from({length:5},(_,i)=>train('s'+i,i+1));
  c.imp([...workouts,adj(),med()]);
  const before=await c.run('exportData()');
  assert.equal(c.run('dojoRank().rank.name'),'Discípulo');
  assert.equal(c.run('dojoRank().remaining'),10);
  assert.equal(await c.run('exportData()'),before);
  assert.match(c.run("renFinish(5,'dolor')"),/cuidarte/);
  assert.match(c.run("renGreeting(trains(),'2026-12-19','A')"),/Ya entrenaste/);
});
test('Ren prioritizes care even on rank days and resets on the next date',()=>{
  const c=context();
  assert.equal(c.run("renMood([], 'today', 'A')"),'welcome');
  assert.equal(c.run("renMood([], 'today', 'D')"),'calm');
  c.imp([{...train(),pain:'leve'},train('s3',4)]);
  assert.equal(c.run("renMood(trains(),'2026-12-19','B')"),'care');
  assert.match(c.run("renGreeting(trains(),'2026-12-19','B')"),/molestia/);
  assert.equal(c.run("renMood(trains(),'2026-12-20','B')"),'focus');
  assert.equal(c.run("renMood(trains(),'2026-12-20','D')"),'calm');
  assert.equal(c.run("renResult(5,'dolor')"),'care');
  assert.equal(c.run("renResult(5,'leve')"),'care');
  assert.equal(c.run("renResult(5,'no')"),'proud');
  assert.equal(c.run("renResult(6,'no')"),'calm');
});
test('belts use existing rank thresholds and do not replace wrist feedback',()=>{
  const {run}=context();
  [0,5,15,30,60,100,200].forEach((count,i)=>{
    const name=['blanco','amarillo','verde','azul','violeta','rojo','dorado'][i];
    assert.equal(run(`dojoRank(${count}).rank.belt`),name);
    if(count){
      assert.notEqual(run(`dojoRank(${count-1}).rank.belt`),name);
      assert.match(run(`renFinish(${count},'no')`),new RegExp(name));
      assert.doesNotMatch(run(`renFinish(${count},'dolor')`),/cinturón/);
    }
  });
});
test('each rank unlocks its wardrobe reward without altering the history',()=>{
  const c=context();
  for(const [key,items] of Object.entries(JSON.parse(c.run('JSON.stringify(CLOSET)')))){
    for(const item of items){
      const needed=c.run(`RANKS[${item.level}].min`);
      const get=n=>c.run(`resolveOutfit({${key}:'${item.id}'},${n}).${key}.id`);
      assert.equal(get(needed),item.id);
      if(needed){
        assert.equal(get(needed-1),'classic');
        assert.ok(c.run(`renFinish(${needed},'no')`).includes(item.name));
      }
    }
  }
  assert.equal(c.run("resolveOutfit({gi:'unknown'},200).gi.id"),'classic');
  assert.equal(c.run("resolveOutfit(null,0).band.id"),'classic');
  assert.equal(c.state.writes,0);
});

function movement(){
  const ctx=vm.createContext({});
  return vm.runInContext(html.slice(html.indexOf('const S={h:'),html.indexOf('let pupil='))+
    html.slice(html.indexOf('const tempos='),html.indexOf('function drawFig('))+
    html.slice(html.indexOf('function movementBox('),html.indexOf('function leaveArena('))+
    '\n;({poseAt,motionAt,POSE,FRONT,movementBox,gestureAt,expressionAt,mouthAt,trainingLoad,salutePose,closingMood,clothAt,idleAt,poseIdle})',ctx);
}

test('los gestos conservan los apoyos, el largo de los brazos y el encuadre del espejo',()=>{
  const {poseAt,poseIdle,idleAt}=movement();
  const base=poseAt('fitting',true,0);
  const length=([x,y],[a,b])=>Math.hypot(x-a,y-b);
  for(const [aki,bun] of [[false,false],[true,false],[true,true]]){
    let previous=base;
    for(let i=0;i<=15*60;i++){
      const p=poseAt('fitting',true,0);
      poseIdle(p,idleAt(i/60,aki,0),bun);
      for(const k of ['p','hl','hr','kl','kr','fl','fr'])assert.deepEqual(p[k],base[k]);
      for(const [a,b] of [['n','h'],['sl','el'],['el','wl'],['sr','er'],['er','wr']]){
        assert.ok(Math.abs(length(p[a],p[b])-length(base[a],base[b]))<1e-8);
        assert.ok(length(p[b],previous[b])<1.5);
      }
      assert.ok(p.wl[0]>50&&p.wr[0]<110&&p.wl[1]>8);
      previous=p;
    }
  }
  assert.deepEqual(poseAt('fitting',true,0),base);
});

test('Kai y Aki alternan el estiramiento y el ajuste, que solo se repite en el espejo',()=>{
  const {idleAt,poseIdle,poseAt}=movement();
  const kai=idleAt(2.3,false,20),aki=idleAt(2.3,true,20);
  assert.equal(kai.tug,1);
  assert.equal(aki.stretch,1);
  assert.equal(aki.reach,0);
  const wrist=bun=>{
    const p=poseAt('fitting',true,0);
    poseIdle(p,idleAt(6.65,true,20),bun);
    return p.wl;
  };
  assert.ok(wrist(true)[1]+4<wrist(false)[1]);
  for(const who of [false,true]){
    for(let i=9;i<=60;i+=.25){
      const {tilt,reach,fold,stretch,tug}=idleAt(i,who,45);
      assert.deepEqual([tilt,reach,fold,stretch,tug],[0,0,0,0,0]);
    }
    assert.equal(idleAt(who?21.65:15.3,who,0).tug,1);
  }
});

test('all projections stay finite and planted supports remain fixed',()=>{
  const {poseAt,POSE,FRONT}=movement();
  for(const fr of [false,true])for(const d of Object.keys(fr?FRONT:POSE)){
    const start=poseAt(d,fr,0);
    for(let i=0;i<=100;i++){
      const pose=poseAt(d,fr,i/100);
      assert.ok(Object.values(pose).flat().every(Number.isFinite),d);
      if(d.startsWith('push'))for(const k of fr?['wl','wr']:['w',d==='pushKnee'?'k':'f'])assert.deepEqual(pose[k],start[k]);
      if(d==='squat'||d.startsWith('bridge'))for(const k of fr?['fl','fr']:['f'])assert.deepEqual(pose[k],start[k]);
    }
  }
});

test('side view retains limb lengths throughout each arc',()=>{
  const {poseAt}=movement();
  const distance=(p,[a,b])=>Math.hypot(p[a][0]-p[b][0],p[a][1]-p[b][1]);
  for(const d of ['push','pushKnee','pushInc','bridge','bridge1','squat','press','pulldown','row','arms','dislocate','fold']){
    const start=poseAt(d,false,0);
    for(let i=1;i<=100;i++){
      const p=poseAt(d,false,i/100);
      for(const segment of ['ne','ew','np','pk','kf']){
        assert.ok(Math.abs(distance(p,segment)-distance(start,segment))<1e-6,d+' '+segment);
      }
      if(d.startsWith('push')&&i===100)assert.ok(Math.abs(p.e[0]-p.w[0])<5);
    }
  }
});

test('specific exercise levels respect holds and repeat smoothly',()=>{
  const {motionAt,poseAt}=movement();
  for(const [d,key,out,hold,end] of [['push','push:4',3,1,5],['squat','legs:2',2,3,6.5],
    ['press','shoulder:2',1.5,2,5.5],['row','pull:2',1.5,2,5.5],['bridge','hinge:2',1.5,3,6],
    ['stand','m:breathe',4,0,10],['squat','m:sqact',3,0,6]]){
    assert.equal(motionAt(d,key,out),1);
    assert.equal(motionAt(d,key,out+hold),1);
    assert.equal(motionAt(d,key,end),0);
  }
  for(const [d,key] of [['press','shoulder:3'],['pulldown','vertical:3']]){
    const a=poseAt(d,true,0,key),b=poseAt(d,true,1,key);
    assert.deepEqual(a.wl,b.wl);
    assert.notDeepEqual(a.wr,b.wr);
  }
});

test('Ren uses level cues and the stage keeps the selected pupil and tempo',()=>{
  const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  const ctx=vm.createContext({pupil:'aki'});
  vm.runInContext(section('const S={h:', 'let pupil=')+section('const fig=', 'function buildFig(')+
    section('const TR={','const ST=')+section('const Lof=', 'function toast(')+
    section('let animatedStep,','function renderRun('),ctx);
  const set={k:'set',tr:'push',lv:4,r:3};
  assert.match(ctx.trainingCues(set)[2],/3 s bajando/);
  assert.match(ctx.trainingCues({...set,tr:'hinge',lv:2})[2],/3 segundos/);
  const stage=ctx.trainingStage(set,true);
  assert.match(stage,/Aki · Pausa/);
  assert.equal(stage.match(/data-tempo="push:4"/g).length,2);
  const single=ctx.trainingStage({k:'t',m:'bridgeS'},false);
  assert.doesNotMatch(single,/data-a="view"/);
  assert.match(single,/data-tempo="m:bridgeS"/);
});

test('daily goals reset by local record date, not by session count',()=>{
  const c=context();
  c.imp([adj(),{...train(),day:'D'},train('s5'),med('m6',6,2),{...med('m7',7,1),date:'2026-12-20'}]);
  const read=d=>c.run("dojoMilestones(ST.recs,'"+d+"')");
  assert.equal(read(date).trained,true);
  assert.equal(read(date).minutes,2);
  assert.equal(read('2026-12-20').trained,false);
  assert.equal(read('2026-12-20').minutes,1);
  assert.equal(read(date).goals[2].earned,false);
  assert.equal(read(date).goals[4].value,2);
  assert.equal(read('2026-12-21').minutes,0);
});

test('only newly earned missions and achievements are announced',()=>{
  const c=context();
  const save=r=>c.run('recordPractice('+JSON.stringify(r)+')');
  assert.equal(save(med('m1',1,1)).length,0);
  assert.deepEqual(Array.from(save(med('m2',2,2))),[
    'Misión cumplida · Meditación','Logro desbloqueado · Primer silencio','Reto semanal cumplido · Calma','+10 XP · 10 XP en total'
  ]);
  assert.equal(save(med('m3',3,5)).length,0);
  assert.deepEqual(Array.from(save({...train(),day:'D'})),[
    'Misión cumplida · Entrenamiento','Logro desbloqueado · Cruzar el torii',
    'Logro desbloqueado · En armonía','Reto semanal cumplido · Movimiento','+20 XP · 30 XP en total'
  ]);
  assert.equal(save(train('s4',4)).length,0);
  assert.equal(c.records().length,5);
});

test('all six achievements survive rest and duplicate imports without extra records',async()=>{
  const c=context();
  const history=Array.from('ABCD',(day,i)=>({...train('s'+i,i),date:'2026-12-0'+(1+i),day}));
  for(let i=0;i<4;i++)history.push({...med('m'+i,10+i,15),date:'2026-12-0'+(4+i)});
  c.imp(history);
  const before=await c.run('exportData()');
  c.imp(JSON.parse(before));
  assert.equal(c.run("dojoMilestones(ST.recs,'2026-12-30').goals.every(g=>g.earned)"),true);
  assert.equal(await c.run('exportData()'),before);
  assert.equal(c.records().length,8);
  assert.equal(c.run('dojoRank().count'),4);
});

test('destinations follow belt thresholds and reject unavailable or unknown scenes',()=>{
  const {run}=context();
  assert.equal(run('PLACES.length'),7);
  for(const [i,min] of [0,5,15,30,60,100,200].entries()){
    const id=run('PLACES['+i+'].id');
    assert.equal(run('activePlace('+min+',"'+id+'").id'),id);
    if(min)assert.equal(run('activePlace('+(min-1)+',"'+id+'").id'),'patio');
    assert.ok(fs.existsSync(require('node:path').join(__dirname,'../assets',id+'.webp')));
  }
  assert.equal(run("activePlace(200,'unknown').id"),'patio');
});

test('new scenery is announced once per rank, only for training',()=>{
  const c=context();
  c.imp([med(),adj(),...[1,2,3,4].map(i=>train('s'+i,i))]);
  const save=r=>c.run('recordPractice('+JSON.stringify(r)+')');
  assert.equal(save(med('m2')).length,0);
  assert.match(save({...train('s5'),day:'D'}).join(' '),/Cascada de jade/);
  assert.equal(save(train('s6')).length,0);
  assert.equal(c.run("activePlace(5,'cascada').id"),'cascada');
  assert.equal(c.records().length,9);
});

test('every destination has a bounded, decorative scene independent of exercise figures',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('const ambientKey='),html.indexOf('function viewLabel(')),ctx);
  for(const id of context().run('[...PLACES,...SEASONS].map(p=>p.id)')){
    const markup=ctx.atmosphere(id);
    assert.match(markup,/aria-hidden="true"/);
    assert.doesNotMatch(markup,/undefined|NaN|class="fig|<button/);
    assert.ok((markup.match(/<i style=/g)||[]).length<=22);
    assert.equal(markup,ctx.atmosphere(id));
  }
  assert.match(ctx.atmosphere('cascada'),/class="stream"/);
  assert.match(ctx.atmosphere('sakura'),/lantern-glow/);
});

test('a saved effects preference suppresses scenery motion but preserves the exercise',()=>{
  const ctx=vm.createContext({pupil:'kai',localStorage:{getItem:()=> 'off'},
    demoOf:()=> 'march',keyOf:()=> 'm:march',FRONT:{},demo:()=>'<svg class="fig"></svg>'});
  vm.runInContext(html.slice(html.indexOf('let animatedStep,'),html.indexOf('function trainingCues(')),ctx);
  const markup=ctx.trainingStage({},false,'cascada');
  assert.match(markup,/aria-pressed="false"/);
  assert.match(markup,/class="fig"/);
  assert.doesNotMatch(markup,/class="ambient/);
});

test('seven silhouettes evolve while hands, feet and belt geometry remain identical',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('function silhouette('),html.indexOf('function pupilHead(')),ctx);
  const forms=context().run('RANKS.map((_,i)=>i/(RANKS.length-1))').map(t=>ctx.silhouette(t));
  for(const part of ['arm','forearm','gi','giSide','thigh','thighSide','shin']){
    const paths=forms.map(form=>form[part].match(/ d="([^"]+)"/)[1]);
    assert.equal(new Set(paths).size,7,part);
  }
  for(const form of forms){
    for(const part of ['hand','foot','neck','hips','shoulders'])assert.equal(form[part],forms[0][part]);
    assert.equal(form.gi.split('class="obi"')[1],forms[0].gi.split('class="obi"')[1]);
    assert.doesNotMatch(Object.values(form).join(''),/undefined|NaN|Infinity/);
  }
});

test('evolution and scenery are awarded together at every training threshold',()=>{
  const c=context();
  for(const [i,rank] of c.run('RANKS').entries()){
    if(!i)continue;
    const fresh=context();
    fresh.imp(Array.from({length:rank.min-1},(_,j)=>train('s'+j,j)));
    const save=n=>fresh.run('recordPractice('+JSON.stringify(train('s'+n,n))+')');
    const unlock=save(rank.min);
    assert.ok(unlock.includes('Nueva evolución · '+rank.name));
    assert.ok(unlock.some(t=>t.startsWith('Nuevo escenario')));
    assert.equal(save(rank.min+1).length,0);
  }
});

test('each promotion presents the earned belt, scene, outfit and a distinct message',()=>{
  const c=context(),words=new Set();
  for(const rank of c.run('RANKS.slice(1)')){
    const count=rank.min;
    const award=c.run("earnedPromotion("+(count-1)+","+count+",'no','')");
    assert.equal(award.rank.name,rank.name);
    assert.equal(award.place.rank.belt,rank.belt);
    assert.equal(award.gear.length,1);
    assert.ok(c.run("renFinish("+count+",'no')").includes(award.gear[0].split(' ')[1]));
    const message=c.run('promotionWords(promotionAt('+count+').rank)');
    assert.ok(message);
    words.add(message);
  }
  assert.equal(words.size,6);
  assert.equal(c.records().length,0);
});

test('promotion dialogs require a new saved threshold and preserve care priority',()=>{
  const {run}=context();
  for(const args of [[0,1,'no',''],[5,5,'no',''],[3,5,'no',''],[5,6,'no',''],
    [4,5,'leve',''],[4,5,'dolor',''],[4,5,'no','write'],[199,200,'no','read']]){
    assert.equal(run('earnedPromotion(...'+JSON.stringify(args)+')'),null);
  }
  assert.equal(run('promotionAt(0)'),null);
  assert.equal(run('promotionAt(201)'),null);
});

test('archer front view transfers weight with a straight arm and two planted fists',()=>{
  const {poseAt}=movement();
  for(let i=0;i<=100;i++){
    const t=i/100,p=poseAt('push',true,t,'push:5');
    assert.deepEqual([...p.wl],[51,99]);
    assert.deepEqual([...p.wr],[109,99]);
    for(const side of ['l','r']){
      for(const [a,b] of ['se','ew']){
        const [x,y]=p[a+side],q=p[b+side];
        assert.ok(Math.abs(Math.hypot(x-q[0],y-q[1])-15)<1e-6);
      }
    }
    assert.ok(Math.abs(Math.hypot(p.sl[0]-51,p.sl[1]-99)-30)<1e-6);
    assert.equal(poseAt('push',true,t,'push:4').n[0],80);
  }
  assert.ok(poseAt('push',true,1,'push:5').n[0]>89);
});

function workoutClock(){
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('function remainingMs('),html.indexOf('function paintClock(')),ctx);
  return ctx;
}
test('stopping a paused hold measures only the time under effort',()=>{
  const c=workoutClock(),run={t0:0,endAt:40000};
  c.pauseRun(run,12000);
  c.pauseRun(run,21000);
  assert.equal(c.heldSeconds(run,40,97000),12);
  c.resumeRun(run,102000);
  assert.equal(c.remainingMs(run,103000),27000);
  assert.equal(c.heldSeconds(run,40,104000),14);
  assert.equal(c.heldSeconds(run,40,160000),40);
});
test('rest extensions survive pauses and session minutes exclude time spent paused',()=>{
  const c=workoutClock(),run={t0:0,endAt:20000};
  c.pauseRun(run,8000);
  run.rem+=15000;
  assert.equal(c.remainingMs(run,120000),27000);
  c.resumeRun(run,128000);
  assert.equal(run.endAt,155000);
  c.pauseRun(run,130000);
  c.resumeRun(run,190000);
  assert.equal(c.activeMinutes(run,300000),2);
  assert.equal(c.remainingMs(run,300000),0);
});
test('advancing while paused starts a fresh timed step and clears the pause',()=>{
  const run={i:0,t0:0,endAt:30000,paused:true,pauseStart:5000,rem:25000,steps:[{k:'t'},{k:'rest',secs:15}]};
  const ctx=vm.createContext({immersive:false,Date:{now:()=>18000},R:()=>run,step:()=>run.steps[run.i],renderRun(){}});
  vm.runInContext(html.slice(html.indexOf('function remainingMs('),html.indexOf('function paintClock('))+
    html.slice(html.indexOf('function go(i)'),html.indexOf('const next=()=>go(')),ctx);
  ctx.go(1);
  assert.equal(run.paused,false);
  assert.equal(run.endAt,33000);
  assert.equal(run.pausedMs,13000);
});

test('Ren respeta días locales, hora, descanso y entrenamientos registrados',()=>{
  const c=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('const pad='),html.indexOf('const todayS='))+
    html.slice(html.indexOf('const reminderKey='),html.indexOf('/* Panel de Ren */')),c);
  const s={days:[0,2],time:'08:05'},now=new Date(2026,11,20,8,5);
  assert.ok(c.validSchedule(s));
  for(const bad of [{days:[]},{days:[1,1]},{days:[7]},{time:'25:00'},{time:'08:05"'}])
    assert.ok(!c.validSchedule({...s,...bad}));
  assert.ok(c.reminderDue(s,now,[]));
  assert.ok(!c.reminderDue(s,new Date(+now-1),[]));
  assert.ok(!c.reminderDue(s,new Date(2026,11,21,10),[]));
  assert.ok(!c.reminderDue(s,now,[{date:'2026-12-20'}]));
  assert.ok(!c.reminderDue({...s,dismissed:'2026-12-20'},now,[]));
  const ics=c.calendarText(s,new Date(+now+1),'https://example.org/calistenia/#hoy');
  assert.match(ics,/DTSTART:20261222T080500\r\n/);
  assert.match(ics,/RRULE:FREQ=WEEKLY;BYDAY=SU,TU\r\n/);
  assert.match(ics,/BEGIN:VALARM\r\n/);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});

function muscles(){
  const c=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('function silhouette('),html.indexOf('function pupilHead('))+
    html.slice(html.indexOf('function jointBend('),html.indexOf('function trainingLoad(')),c);
  return c;
}
test('la flexión normalizada es continua, simétrica y segura en escorzo',()=>{
  const {jointBend}=muscles();
  const bend=w=>jointBend([0,0],[0,10],w);
  assert.equal(bend([0,20]),0);
  assert.equal(bend([10,10]),.5);
  assert.equal(bend([0,0]),1);
  assert.equal(bend([0,10]),0);
  assert.equal(bend([-10,10]),bend([10,10]));
  assert.equal(bend(undefined),0);
});
test('remo, empuje y press acentúan regiones distintas y mantienen el lado inactivo',()=>{
  const {armPose,legPose}=muscles();
  assert.equal(armPose('row','pull:1','',1,1).curl,1);
  assert.equal(armPose('row','pull:1','',0,0).curl,0);
  assert.equal(armPose('press','shoulder:1','',0,1).push,1);
  assert.ok(armPose('push','push:5','r',.9,1).push>armPose('push','push:5','l',.1,1).push);
  for(const [d,key] of [['press','shoulder:3'],['pulldown','vertical:3']]){
    assert.deepEqual({...armPose(d,key,'l',.9,1)},{curl:0,push:0,grip:0});
    assert.ok(armPose(d,key,'r',.9,1).grip>0);
  }
  assert.equal(legPose('bridge1','2',.5,1).lift,0);
  assert.equal(legPose('bridge1','',.5,1).lift,1);
  assert.equal(legPose('squat','r',.8,1).quad,.8);
  assert.equal(legPose('stand','',.8,1).quad,0);
});
test('los contornos se contraen y vuelven al reposo sin ensanchar el hombro ni el codo',()=>{
  const {silhouette}=muscles();
  for(const who of ['kai','aki'])for(const rank of [0,.5,1])for(const frame of [-.75,0,1]){
    const shape=silhouette(rank,frame,'rank',who);
    const relaxed=shape.armOutline(0,0);
    const bent=shape.armOutline(1,0),extended=shape.armOutline(0,1);
    assert.notEqual(bent,relaxed);
    assert.notEqual(extended,bent);
    assert.notEqual(extended,relaxed);
    for(const d of [bent,extended]){
      assert.equal(d.split('6.2C')[0],relaxed.split('6.2C')[0]);
      assert.equal(d.split(' 2.85 17')[1].split('C')[0],relaxed.split(' 2.85 17')[1].split('C')[0]);
    }
    assert.equal(shape.armOutline(0,0),relaxed);
    assert.notEqual(shape.thighOutline(0),shape.thighOutline(1));
    assert.notEqual(shape.hipOutline(0,1),shape.hipOutline(0,0));
    assert.doesNotMatch([bent,extended,shape.thighOutline(1),shape.hipOutline(1,.45)].join(''),/NaN|Infinity|undefined/);
  }
});

test('el álbum fecha cada insignia al cumplir su objetivo sin ordenar ni modificar la copia',async()=>{
 const c=context();
 const history=Array.from('ABCD',(day,i)=>({...train('s'+i,i),date:'2026-12-0'+(1+i),day}));
 for(let i=0;i<4;i++)history.push({...med('m'+i,i+5,15),date:'2026-12-0'+(4+i)});
 c.imp(history.reverse());
 const before=await c.run('exportData()');
 const dates=c.run("dojoMilestones([...ST.recs].reverse(),'2026-12-20',true).goals.map(g=>g.earnedOn)");
 assert.deepEqual(Array.from(dates),[1,4,4,4,7,7].map(n=>'2026-12-0'+n));
 assert.equal(await c.run('exportData()'),before);
 assert.equal(c.run("dojoMilestones([], '2026-12-20',true).goals.every(g=>!g.earnedOn)"),true);
});

test('retos de lunes a domingo entre años, con reinicio sin perder logros',async()=>{
  const c=context();
  c.imp([{...train(),date:'2027-01-03'},{...med(),date:'2027-01-03'}]);
  const before=await c.run('exportData()');
  const sunday=c.run("weeklyChallenges(ST.recs,'2027-01-03')");
  assert.equal(sunday.monday,'2026-12-28');
  assert.equal(sunday.sunday,'2027-01-03');
  assert.ok(sunday.goals.every(g=>g.done&&g.current[6]));
  const monday=c.run("weeklyChallenges(ST.recs,'2027-01-04')");
  assert.ok(monday.goals.every(g=>g.target===2&&!g.done&&g.value===0));
  assert.equal(await c.run('exportData()'),before);
});

test('metas independientes, máximo tres y un solo sello por actividad y fecha',()=>{
  const c=context();
  c.imp([1,2,3,4,5,5,8,10,11].map((n,i)=>({...train('s'+i),date:'2026-12-'+String(n).padStart(2,'0')})));
  c.imp([med('m1',1,1),med('m2',2,2),med('m3',3,10)].map(r=>({...r,date:'2026-12-09'})));
  const [move,calm]=c.run("weeklyChallenges(ST.recs,'2026-12-10').goals");
  assert.equal(move.prior,5);
  assert.equal(move.target,3);
  assert.equal(move.value,2);
  assert.equal(calm.target,1);
  assert.equal(calm.value,1);
  assert.equal(c.run("weeklyChallenges(ST.recs,'2026-12-11').goals[0].target"),3);
  assert.ok(c.run("weeklyChallenges(ST.recs,'2026-12-28').goals.every(g=>g.target===1)"));
});

test('XP por fecha y actividad, sin duplicar al importar y sin cambiar el cinturón',async()=>{
  const c=context();
  c.imp([adj(),med('m1',1,1),med('m2',2,2),med('m3',3,15),train('s4'),train('s5')]);
  const before=await c.run('exportData()');
  c.imp(JSON.parse(before));
  const xp=c.run('experience(ST.recs)');
  assert.equal(xp.total,30);
  assert.equal(xp.calm,10);
  assert.equal(xp.movement,20);
  assert.equal(xp.level,1);
  assert.equal(c.run('dojoRank().count'),2);
  assert.equal(await c.run('exportData()'),before);
});

test('cada recompensa exige su umbral y solo se anuncia una vez',()=>{
  const c=context();
  for(let i=1;i<=20;i++){
    const r={...train('s'+i,i),date:'2026-11-'+String(i).padStart(2,'0')};
    const result=c.run('recordPractice('+JSON.stringify(r)+')');
    const xp=c.run('experience(ST.recs)');
    assert.equal(xp.level,1+Math.floor(i/5));
    assert.equal(xp.progress,i*20%100);
    const unlocked=result.filter(t=>t.startsWith('Vestuario desbloqueado'));
    assert.equal(unlocked.length,i%5===0?1:0);
    if(i%5)continue;
    const item=c.run('xpGear['+(i/5-1)+']');
    assert.ok(unlocked[0].includes(item.name));
    const outfit=points=>c.run(`resolveOutfit({${item.slot}:'${item.id}'},200,${points}).${item.slot}.id`);
    assert.equal(outfit(item.xp-1),'classic');
    assert.equal(outfit(item.xp),item.id);
    const again=c.run('recordPractice('+JSON.stringify({...r,id:'s'+(100+i)})+')');
    assert.ok(!again.some(t=>/XP|Vestuario desbloqueado|Nivel de experiencia/.test(t)));
  }
});

test('los cuatro paisajes libres se pueden usar desde el primer día y se incluyen sin conexión',()=>{
  const {run}=context();
  const sw=fs.readFileSync(require('node:path').join(__dirname,'../sw.js'),'utf8');
  for(const id of ['lluvia','nevada','ocaso','luna']){
    assert.equal(run(`activePlace(0,'${id}').id`),id);
    assert.ok(sw.includes(`'assets/${id}.webp'`));
    assert.ok(fs.existsSync(require('node:path').join(__dirname,'../assets',id+'.webp')));
  }
  assert.equal(run("activePlace(0,'fuji').id"),'patio');
});

test('todos los ambientes generan audio finito, suave y sin salto en la unión',()=>{
  const c=vm.createContext({Math});
  vm.runInContext(html.slice(html.indexOf('const soundscapes='),html.indexOf('const volumeKey=')),c);
  for(const id of context().run('[...PLACES,...SEASONS].map(p=>p.id)')){
    const samples=c.synthLandscape(id);
    assert.equal(samples.length,24*22050);
    assert.equal(Math.abs(samples[0]),0);
    assert.equal(Math.abs(samples.at(-1)),0);
    let energy=0,peak=0;
    for(const n of samples){energy+=n*n;peak=Math.max(peak,Math.abs(n))}
    const rms=Math.sqrt(energy/samples.length);
    assert.ok(peak<=.221&&rms>.03&&rms<.041,id);
  }
});

test('el encuadre inmersivo contiene las articulaciones en todo el movimiento',()=>{
  const {poseAt,POSE,FRONT,movementBox}=movement();
  for(const fr of [false,true])for(const d of Object.keys(fr?FRONT:POSE)){
    const [x,y,w,h]=movementBox({dataset:{d,v:fr?'f':''}}).split(' ').map(Number);
    assert.ok(w>0&&h>0,d);
    for(let i=0;i<=50;i++)for(const [px,py] of Object.values(poseAt(d,fr,i/50))){
      assert.ok(px>=x&&px<=x+w&&py>=y&&py<=y+h,d);
    }
  }
});

test('la marcha alterna el apoyo y el brazo contrario en ambas vistas',()=>{
  const {poseAt}=movement();
  for(const front of [true,false]){
    const [left,right]=front?['l','r']:['','2'];
    for(let i=0;i<=100;i++){
      const p=poseAt('march',front,i/100);
      assert.equal(Math.max(p['f'+left][1],p['f'+right][1]),100);
      for(const side of [left,right]){
        if(p['f'+side][1]===100)continue;
        const other=side===left?right:left;
        assert.ok(p['w'+other][1]<p['w'+side][1]);
      }
    }
  }
});

test('respiración 4-6, parpadeo y esfuerzo siguen el reloj del ejercicio',()=>{
  const {gestureAt,motionAt}=movement();
  const breath=s=>gestureAt('stand','m:breathe',motionAt('stand','m:breathe',s),s,false);
  assert.equal(breath(0).breath,0);
  assert.equal(breath(4).breath,1);
  assert.equal(breath(10).breath,0);
  assert.equal(breath(4).effort,0);
  assert.equal(gestureAt('push','push:4',1,3,false).effort,1);
  assert.equal(gestureAt('push','push:4',0,0,false).effort,0);
  for(const aki of [false,true]){
    const frames=Array.from({length:1300},(_,i)=>gestureAt('march','m:march',0,i/100,aki));
    assert.ok(frames.some(f=>f.blink===1));
    assert.ok(frames.filter(f=>f.blink>0).length<65);
    assert.ok(frames.every(f=>Object.values(f).every(Number.isFinite)));
  }
});

test('el pecho acompaña la repetición y la exhalación respeta la dirección del esfuerzo',()=>{
  const {gestureAt,motionAt}=movement();
  for(const [d,key,out,hold,back,inhale] of [
    ['push','push:4',3,1,1,true],['squat','legs:2',2,3,1.5,true],
    ['row','pull:2',1.5,2,2,false],['press','shoulder:2',1.5,2,2,false],
    ['bridge','hinge:2',1.5,3,1.5,false],['stand','m:breathe',4,0,6,true]
  ]){
    const at=s=>gestureAt(d,key,motionAt(d,key,s),s,false);
    assert.equal(at(0).breath,inhale?0:1);
    assert.equal(at(out).breath,inhale?1:0);
    assert.equal(at(out+hold).air,0);
    assert.equal(at(out+hold+back).breath,at(0).breath);
    const outward=at(out/2),returning=at(out+hold+back/2);
    assert.ok(Math.abs(outward.breath-returning.breath)<1e-8);
    assert.equal(outward.air>0,!inhale);
    assert.equal(returning.air>0,inhale);
  }
});

test('las isometrías respiran en cada posición y el cansancio no se traslada a la biblioteca',()=>{
  const {gestureAt}=movement();
  for(const d of ['plank','hollow','hollowTuck']){
    const at=(s,load)=>gestureAt(d,'core:1',.5,s,true,load);
    assert.equal(at(0).breath,0);
    assert.equal(at(1.9).breath,1);
    assert.ok(at(2.85).air>0);
    assert.ok(at(0,.75).fatigue<at(10,.75).fatigue);
    assert.ok(at(10,.75).warmth<at(18,.75).warmth);
    assert.equal(at(18,.75).fatigue,.75);
    assert.equal(at(0).warmth,at(40).warmth);
    assert.ok(at(18,0).warmth>at(18).warmth);
  }
});

test('la recuperación desacelera la respiración, relaja el gesto y permite volver al mismo instante',()=>{
  const {gestureAt,mouthAt}=movement();
  const rest=s=>gestureAt('fitting','',0,s,false,1,20);
  const a=rest(1),b=rest(10),c=rest(20);
  assert.ok(a.tension>b.tension&&b.tension>c.tension);
  assert.ok(a.warmth>b.warmth&&b.warmth>c.warmth);
  assert.equal(c.warmth,0);
  assert.equal(c.relief,1);
  assert.deepEqual(rest(1),a);
  const peaks=[];
  for(let i=1;i<2000;i++){
    const now=rest(i/100).breath;
    if(now>rest((i-1)/100).breath&&now>rest((i+1)/100).breath)peaks.push(i);
  }
  assert.ok(peaks.length>=5);
  assert.ok(peaks[1]-peaks[0]<peaks.at(-1)-peaks.at(-2));
  for(const front of [true,false]){
    const lips=x=>mouthAt(front,4.6,x.tension,x.air,x.relief);
    assert.notEqual(lips(a).outline,lips(c).outline);
    assert.notEqual(lips(b).light,lips({...b,air:1}).light);
    assert.doesNotMatch(JSON.stringify([lips(a),lips(b),lips(c)]),/NaN|undefined|Infinity/);
  }
});

test('el esfuerzo visual cuenta solo series positivas y se disipa durante el descanso',()=>{
  const {gestureAt,trainingLoad}=movement();
  assert.equal(trainingLoad({}),0);
  assert.equal(trainingLoad({push:[0,null],row:[8]}),.125);
  const load=trainingLoad({push:[8,9,10],row:[6,7,8],plank:[30,35,40]});
  assert.equal(load,1);
  for(const aki of [false,true]){
    for(const duration of [8,20,45]){
      const at=t=>gestureAt('stand','',0,t,aki,load,duration);
      assert.equal(at(0).fatigue,1);
      assert.equal(at(duration/2).fatigue,.5);
      assert.ok(at(0).effort>at(duration/2).effort);
      assert.equal(at(duration).effort,0);
      assert.equal(at(duration+15).fatigue,0);
    }
    assert.equal(gestureAt('push','push:1',1,30,aki,load).fatigue,1);
    assert.equal(gestureAt('push','push:1',1,30,aki).fatigue,0);
  }
});

test('el cinturón sigue la dirección, se asienta durante la pausa y permite rebobinar',()=>{
  const {clothAt,motionAt}=movement();
  const at=s=>clothAt('push','push:4',motionAt('push','push:4',s),s);
  assert.ok(at(1.5).tip>0&&at(4.5).tip<0);
  assert.ok(Math.abs(at(1.5).near)<Math.abs(at(4.5).near));
  assert.deepEqual({...at(3.5)},{near:0,tip:0});
  assert.deepEqual(at(0),at(5));
  const before=at(1.5);
  at(4.75);
  assert.deepEqual(at(1.5),before);
  for(const [d,key] of [['arms','m:arms'],['march','m:march'],['row','pull:1'],['stand','m:breathe']]){
    for(let i=0;i<500;i++){
      const t=motionAt(d,key,i/50);
      const {near,tip}=clothAt(d,key,t,i/50);
      assert.ok(Math.abs(near)<.45&&Math.abs(tip)<.48);
    }
  }
});

test('las tarjetas parcialmente visibles descansan sin limitar la animación de la rutina',()=>{
  const draws=[];
  const ctx=vm.createContext({
    ST:{},document:{hidden:false,addEventListener(){},querySelector(){return null}},
    matchMedia:()=>({matches:false,addEventListener(){}}),
    requestAnimationFrame:()=>1,
    IntersectionObserver:class {constructor(callback,options={}){this.thresholds=options.threshold}},
    motionAt:(d,key,t)=>t,drawFig:(svg,t)=>draws.push([svg,t])
  });
  const {loop,onVisible,io}=vm.runInContext(html.slice(html.indexOf('const vis=new Set()'),html.indexOf('/* ---------- Programa'))
    +'\n;({loop,onVisible,io})',ctx);
  const card={isConnected:true,_card:true,_b:1,_start:0,dataset:{}};
  const session={...card,_card:false,_training:true};
  const visible=(target,intersectionRatio)=>({target,isIntersecting:true,intersectionRatio});
  assert.deepEqual(Array.from(io.thresholds),[0,.25]);
  onVisible([visible(card,.1),visible(session,.1)]);
  loop(1000);
  assert.equal(draws.length,1);
  assert.equal(draws[0][0],session);
  draws.length=0;
  onVisible([visible(card,.25)]);
  for(let i=1;i<=120;i++)loop(1000+i*1000/120);
  const at=svg=>draws.filter(([s])=>s===svg).map(([,t])=>t);
  assert.equal(at(session).length,120);
  assert.ok(at(card).length>=29&&at(card).length<=31);
  assert.ok(at(card).every(t=>at(session).includes(t)));
  onVisible([visible(card,.24)]);
  draws.length=0;
  loop(2100);
  assert.equal(at(card).length,0);
  assert.equal(at(session).length,1);
});

test('cada cámara escribe solo los atributos SVG que cambian',()=>{
  const {setTransform,setCoord}=vm.runInNewContext(html.slice(html.indexOf('function setTransform('),html.indexOf('function drawDefinition('))+
    '\n;({setTransform,setCoord})');
  const writes=[];
  const node=()=>({setAttribute:(name,value)=>writes.push([name,value])});
  const a=node(),b=node();
  for(const target of [a,a,b]){
    setTransform(target,'rotate(37)');
    setCoord(target,'x1',1.101);
    setCoord(target,'x2',2);
  }
  assert.equal(writes.length,6);
  writes.length=0;
  setCoord(a,'x1',1.109);
  setCoord(b,'x2',2.06);
  setTransform(a,'rotate(38)');
  assert.deepEqual(writes,[['x2','2.1'],['transform','rotate(38)']]);
});

test('las tarjetas se preparan al acercarse, duermen bajo un diálogo y se liberan al salir',()=>{
  const draws=[],events={},frames=[];
  let modal=null;
  const ctx=vm.createContext({
    ST:{},document:{hidden:false,addEventListener:(type,cb)=>{events[type]=cb},querySelector:()=>modal},
    matchMedia:()=>({matches:false,addEventListener(){}}),
    requestAnimationFrame:cb=>frames.push(cb),
    IntersectionObserver:class {
      constructor(onChange){this.notify=entries=>onChange(entries,this);this.seen=new Set()}
      observe(s){this.seen.add(s)}
      unobserve(s){this.seen.delete(s)}
      disconnect(){this.seen.clear()}
    },
    motionAt:(d,key,t)=>t,drawFig:(s,t)=>{s._b=true;draws.push(t)}
  });
  const {io,nearby,hookFigs,releaseFigs,vis}=vm.runInContext(
    html.slice(html.indexOf('const vis=new Set()'),html.indexOf('/* ---------- Programa'))+
    '\n;({io,nearby,hookFigs,releaseFigs,vis})',ctx);
  const card=()=>{
    const box={isConnected:true,classList:{contains:()=>false}};
    const figure={isConnected:true,dataset:{},closest:()=>box};
    box.querySelectorAll=()=>[figure];
    return {box,figure};
  };
  const first=card(),second=card(),last=card();
  const root={id:'main',querySelector:()=>first.box,querySelectorAll:()=>[first.figure,second.figure,last.figure]};
  const entry=target=>({target,isIntersecting:true,intersectionRatio:1});
  hookFigs(root);
  assert.equal(nearby.seen.size,2);
  assert.deepEqual(draws,[0]);
  assert.ok(io.seen.has(first.figure));
  nearby.notify([entry(second.box)]);
  assert.equal(io.seen.size,2);
  assert.equal(nearby.seen.size,1);
  assert.deepEqual(draws,[0,0]);
  draws.length=0;
  assert.equal(frames.length,0);
  io.notify([entry(first.figure)]);
  frames.shift()(100);
  modal={};
  frames.shift()(110);
  assert.equal(frames.length,0);
  modal=null;
  events.close();
  frames.shift()(410);
  frames.shift()(460);
  assert.deepEqual(draws,[0,.05]);
  releaseFigs(root);
  assert.equal(nearby.seen.size+io.seen.size+vis.size,0);
  last.box.isConnected=false;
  nearby.notify([entry(last.box)]);
  frames.shift()(500);
  assert.equal(draws.length,2);
  assert.equal(frames.length,0);
});

test('Kai y Aki concentran la mirada y expresan el esfuerzo sin cambiar la respiración',()=>{
  const {gestureAt,expressionAt,motionAt}=movement();
  const frame=(aki,s)=>{
    const t=motionAt('push','push:4',s);
    const g=gestureAt('push','push:4',t,s,aki,0);
    return {g,face:expressionAt(aki,Object.freeze(g))};
  };
  const a=frame(false,0),b=frame(true,0);
  assert.equal(a.g.focus,1);
  assert.ok(a.face.pupilSize<b.face.pupilSize);
  const kai=frame(false,3),aki=frame(true,3);
  assert.equal(kai.face.grit,1);
  assert.ok(kai.face.opening<aki.face.opening);
  assert.ok(kai.face.turn<aki.face.turn);
  for(let i=0;i<=100;i++){
    const k=frame(false,i/20),a=frame(true,i/20);
    assert.equal(k.g.breath,a.g.breath);
    assert.equal(k.g.air,a.g.air);
    for(const {face} of [k,a]){
      assert.ok(Object.values(face).every(Number.isFinite));
      for(const key of ['opening','lid','pride','grit','jaw','exhale'])assert.ok(face[key]>=0&&face[key]<=1,key);
    }
  }
  assert.deepEqual(frame(false,3),kai);
  assert.deepEqual(frame(true,3),aki);
});

test('el gesto se suaviza en el descanso y el cierre respeta el motivo de la reverencia',()=>{
  const {gestureAt,expressionAt,closingMood}=movement();
  for(const aki of [true,false]){
    const at=s=>expressionAt(aki,gestureAt('fitting','',0,s,aki,1,20));
    assert.ok(at(1).tired>at(10).tired&&at(10).tired>at(20).tired);
    assert.equal(at(0).pride,0);
    assert.equal(at(20).pride,1);
    assert.equal(at(20).tired,0);
    assert.equal(at(20).happy,aki?1:0);
    assert.deepEqual(at(20),at(35));
    const still=gestureAt('stand','',0,4,aki);
    assert.equal(expressionAt(aki,still,closingMood('bow',4)).pride,0);
    assert.equal(expressionAt(aki,still,closingMood('badge',4)).pride,1);
    assert.equal(expressionAt(aki,still,closingMood('rank',4)).happy,1);
    const warmup=expressionAt(aki,gestureAt('march','m:march',1,10,aki));
    assert.equal(warmup.grit+warmup.tired+warmup.pride,0);
  }
});

test('la reverencia, la insignia y el ascenso tienen expresiones finales distintas',()=>{
  const {closingMood}=movement();
  for(const kind of ['bow','badge','rank']){
    assert.equal(closingMood(kind,1.2).bow,1);
    const end=closingMood(kind,4);
    assert.equal(end.bow,0);
    assert.equal(end.smile,kind==='bow'?0:1);
    assert.equal(end.joy,kind==='rank'?1:0);
    assert.deepEqual(end,closingMood(kind,12));
  }
});

test('reverencia con apoyo fijo, puño al pecho por logro y en alto por ascenso',()=>{
  const {salutePose}=movement();
  for(const kind of ['bow','badge','rank']){
    const start=salutePose(kind,0);
    assert.ok(salutePose(kind,1.2).h[0]>start.h[0]+18);
    for(let i=0;i<=100;i++){
      const p=salutePose(kind,i/25);
      assert.deepEqual(p.f,start.f);
      assert.deepEqual(p.k,start.k);
      for(const [a,b,length] of [[p.p,p.n,30],[p.n,p.h,10],[p.n,p.e,15],[p.e,p.w,14]]){
        assert.ok(Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1])-length)<1e-6);
      }
    }
    const end=salutePose(kind,4);
    assert.deepEqual(end,salutePose(kind,60));
    assert.deepEqual(end.h,start.h);
    if(kind==='bow')assert.deepEqual(end.w,start.w);
    if(kind==='badge')assert.ok(Math.abs(end.w[1]-end.n[1])<4);
    if(kind==='rank')assert.ok(end.w[1]<end.h[1]);
  }
});

function journalContext(){
  const c=context();
  c.run(html.slice(html.indexOf('function journalIndex('),html.indexOf('function stampDetails(')));
  return c;
}
test('el diario reconstruye logros, minutos y ascensos sin alterar el orden de importación',()=>{
  const c=journalContext();
  const list=[med(),train('s8',8),adj(),...Array.from({length:4},(_,i)=>({
    ...train('s'+(i+1),i+1),date:'2026-12-02'
  })),{...train('s9',9),date:'2027-01-01'}];
  c.imp(list);
  const before=c.records(),writes=c.state.writes;
  const days=c.run("journalIndex(ST.recs,'2026-12-19')");
  assert.equal(days.size,2);
  const first=days.get('2026-12-02'),last=days.get(date);
  assert.equal(first.count,4);
  assert.equal(first.minutes,60);
  assert.deepEqual(Array.from(first.highlights,h=>h.title),['Cruzar el torii']);
  assert.equal(last.count,5);
  assert.equal(last.minutes,18);
  assert.deepEqual(Array.from(last.highlights,h=>h.title),['Ascenso a Discípulo','Primer silencio','En armonía']);
  assert.deepEqual(c.records(),before);
  assert.equal(c.state.writes,writes);
});
test('el salto del diario respeta los bloques de 28 días y el año bisiesto',()=>{
  const {run}=journalContext();
  assert.equal(run("journalOffset('2024-03-28','2024-03-01')"),0);
  assert.equal(run("journalOffset('2024-03-28','2024-02-29')"),28);
  assert.equal(run("journalOffset('2024-01-01','2023-11-06')"),56);
  assert.equal(run("journalOptions(journalIndex([], '2024-01-01'))"),'');
});
test('el diario distingue repeticiones, segundos por lado y molestias',()=>{
  const {run}=journalContext();
  run("TR.push.lv=[{n:'Flexión'},{n:'Plancha lateral',u:'s',s:1}];const DAYS={A:{n:'Entreno'}};function inkSeal(){return ''}");
  const r={...train(),pain:'leve',ex:[...train().ex,{tr:'push',lv:2,sets:[15,18]}]};
  const detail=run('journalSession('+JSON.stringify(r)+')');
  assert.match(detail,/3 · 3 · 3 rep\./);
  assert.match(detail,/15 · 18 s por lado/);
  assert.match(detail,/Molestia leve/);
});

test('informe de Ren separa sesiones, días activos, repeticiones y segundos al cambiar de año',()=>{
  const c=context();
  c.run("TR.push.lv[1].u='s'");
  const records=[train(),{...train('s4'),ex:[{tr:'push',lv:2,sets:[15,20]}]},med(),adj()]
    .map(r=>({...r,date:'2026-12-31'}));
  records.push({...med('m7'),date:'2027-01-03'},{...train('s8'),date:'2027-01-04'});
  c.imp(records);
  const writes=c.state.writes;
  const r=c.run("renWeek(ST.recs,'2027-01-04',true)");
  assert.deepEqual([r.start,r.end,r.elapsed],['2026-12-28','2027-01-03',7]);
  assert.deepEqual([r.active,r.trained,r.unlogged,r.sessions],[2,1,6,2]);
  assert.deepEqual([r.minutes,r.meditation,r.reps,r.seconds],[30,6,9,35]);
  assert.deepEqual([r.goal.title,r.goal.value,r.goal.target],['Movimiento',1,2]);
  assert.equal(c.state.writes,writes);
});
test('el informe parcial excluye el futuro y no considera hoy como día sin entreno',()=>{
  const c=context();
  c.imp([{...train(),date:'2026-12-21'},{...train('s4'),date:'2026-12-23',pain:'dolor'}]);
  const r=c.run("renWeek(ST.recs,'2026-12-22')");
  assert.deepEqual([r.sessions,r.elapsed,r.unlogged,r.goal.title,r.mood],[1,2,0,'Calma','focus']);
  assert.equal(r.missionStart,'2026-12-28');
  assert.equal(r.goal.value,0);
  const empty=c.run("renWeek([], '2026-12-21')");
  assert.deepEqual([empty.unlogged,empty.active,empty.mood,empty.goal.target],[0,0,'welcome',1]);
});
test('Ren prioriza la calma con molestias y mantiene el objetivo de Hoy',()=>{
  const c=context();
  c.imp([{...train(),pain:'leve'},med(),{...med('m5'),date:'2026-12-21'}]);
  const preview=c.run("renWeek(ST.recs,'2026-12-20')");
  const closed=c.run("renWeek(ST.recs,'2026-12-21',true)");
  assert.equal(preview.goal.title,'Calma');
  assert.equal(preview.mood,'care');
  assert.equal(closed.goal.target,preview.goal.target);
  assert.equal(closed.goal.value,1);
  const recent=c.run("renWeek([{...ST.recs.find(r=>r.kind==='train'),date:'2026-12-21'}],'2026-12-21',true)");
  assert.equal(recent.goal.title,'Calma');
});

function adaptiveContext(){
  const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  const ctx=vm.createContext({localStorage:{getItem:()=>ctx.draft}});
  vm.runInContext(section('const TR={','const ST=')+
    section('const isObject=','function validRecord(')+section('function timed(','const demo=')+
    section('const draftKey=','function clearDraft(')+
    '\nthis.plan=(day,minutes,feeling,lv=DEF)=>buildSteps(day,lv,{minutes,feeling});this.levels=DEF;this.estimate=estMin',ctx);
  return ctx;
}
test('el plan de fuerza respeta tiempo, rondas, calentamiento y vuelta a la calma',()=>{
  const c=adaptiveContext();
  for(const day of 'ABC')for(const minutes of [5,10,15]){
    const steps=c.plan(day,minutes,'normal');
    assert.equal(steps[0].ph,'Calentamiento');
    assert.equal(steps.at(-2).m,'breathe');
    assert.equal(steps.at(-1).k,'end');
    assert.equal(steps.filter(s=>s.k==='set').length,3*minutes/5);
    assert.ok(Math.abs(c.estimate(steps)-minutes)<=1);
    const low=c.plan(day,minutes,'low');
    assert.equal(low.filter(s=>s.k==='set').length,3*Math.max(1,minutes/5-1));
    assert.ok(low.some(s=>s.k==='rest'&&s.secs===30));
  }
  const sides=c.plan('B',5,'normal',{...c.levels,plank:2}).filter(s=>s.side&&s.k==='set');
  assert.deepEqual(Array.from(sides,s=>s.side),['Lado izquierdo','Lado derecho']);
});
test('movilidad adaptada sin bandas mantiene ambos lados y cada bloque dura cinco minutos',()=>{
  const c=adaptiveContext();
  for(const minutes of [5,10,15]){
    const moves=c.plan('A',minutes,'wrists').slice(0,-1);
    assert.ok(moves.every(s=>s.k==='t'&&s.m!=='disloc'));
    assert.equal(moves.reduce((total,s)=>total+s.secs,0),minutes*60);
    assert.equal(moves.filter(s=>s.side==='Lado derecho').length,2*minutes/5);
    assert.deepEqual(moves,c.plan('D',minutes,'normal').slice(0,-1));
  }
  assert.equal(c.estimate(c.plan('D',15,'low')),5);
});
test('borradores anteriores y adaptados conservan la rutina y rechazan opciones incompatibles',()=>{
  const c=adaptiveContext();
  const read=(options,log={})=>{
    c.draft=JSON.stringify({day:'A',lv:c.levels,i:5,elapsed:1000,rem:0,pain:'',stage:'do',reps:'',log,options});
    return c.readDraft();
  };
  assert.equal(read().steps.filter(s=>s.k==='set').length,9);
  const low={minutes:10,feeling:'low'};
  assert.equal(read(low).steps.filter(s=>s.k==='set').length,3);
  assert.equal(read(low,{push:[10,12]}),undefined);
  assert.equal(read({minutes:7,feeling:'normal'}),undefined);
  assert.equal(read({minutes:10,feeling:'wrists'}),undefined);
});

test('guardar y salir exige recuperar el mismo borrador con sus repeticiones y tiempo activo',()=>{
  const c=adaptiveContext();
  const run={day:'A',lv:c.levels,options:{minutes:5,feeling:'normal'},i:5,stage:'log',log:{},pain:'',
    paused:true,t0:1000,pauseStart:22000,pausedMs:1000,rem:0};
  c.R=()=>run;
  c.$=()=>({value:'13'});
  c.toast=()=>{};
  c.remainingMs=()=>0;
  c.localStorage.setItem=(_,v)=>{c.draft=v};
  assert.equal(c.saveForLater(),true);
  const saved=c.readDraft();
  assert.equal(saved.elapsed,20000);
  assert.equal(saved.reps,'13');
  assert.equal(saved.steps.filter(s=>s.k==='set').length,3);
  c.$=()=>({value:'9'});
  c.localStorage.setItem=()=>{};
  assert.equal(c.saveForLater(),false);
  c.localStorage.setItem=()=>{throw Error('quota')};
  assert.equal(c.saveForLater(),false);
  assert.equal(c.readDraft().reps,'13');
});

test('la vista previa separa registros nuevos, inválidos y duplicados sin escribir',()=>{
  const c=context();
  c.imp([train()]);
  const raw=c.state.raw,writes=c.state.writes;
  const text=JSON.stringify({app:'fuerza15',v:1,recs:[train(),med(),med(),null,adj()]});
  const result=c.run('previewBackup('+JSON.stringify(text)+')');
  assert.deepEqual(Array.from(result.added,r=>r.id),['m1','a3']);
  assert.equal(result.invalid,1);
  assert.equal(result.duplicates,2);
  assert.equal(c.state.writes,writes);
  assert.equal(c.state.raw,raw);
  assert.deepEqual(c.records(),[train()]);
  c.run('importData('+JSON.stringify(text)+')');
  assert.equal(c.records().length,3);
  assert.equal(c.state.writes,writes+1);
});

test('el perfil visual admite vestuarios anteriores y descarta valores desconocidos',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('const own='),html.indexOf(';',html.indexOf('const own='))+1)
    +html.slice(html.indexOf('const lookFields='),html.indexOf('function activeLook(')),ctx);
  const defaults={age:'young',build:'regular',tone:'rank',style:'classic',mood:'focus',
    beard:'auto',skin:'auto',hair:'auto',eyes:'auto'};
  for(const input of [null,undefined,{gi:'snow'},{age:'constructor',build:'__proto__',tone:['soft'],style:'unknown',mood:3},
    {skin:'__proto__',eyes:'#f00',beard:'constructor',hair:['ink']}]){
    assert.deepEqual({...ctx.cleanLook(input)},defaults);
  }
  assert.deepEqual({...ctx.cleanLook({age:'senior',tone:'defined',build:'broad',xp:999})},
    {...defaults,age:'senior',tone:'defined',build:'broad'});
});
test('las 63 combinaciones de cada personaje conservan sus apoyos y su silueta propia',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('function silhouette('),html.indexOf('function pupilHead(')),ctx);
  const base=ctx.silhouette(0);
  const shapes=['arm','forearm','thigh','thighSide','shin','gi','giSide'];
  const outline=svg=>svg.match(/ d="([^"]+)"/)[1];
  for(const frame of [-.75,0,1])for(const tone of ['soft','rank','defined']){
    const arms={kai:new Set(),aki:new Set()};
    for(let i=0;i<7;i++){
      const kai=ctx.silhouette(i/6,frame,tone,'kai');
      const aki=ctx.silhouette(i/6,frame,tone,'aki');
      for(const part of shapes)assert.notEqual(outline(kai[part]),outline(aki[part]),part);
      for(const [who,form] of Object.entries({kai,aki})){
        arms[who].add(outline(form.arm));
        for(const k of ['hand','foot','sideBelt'])assert.equal(form[k],base[k]);
        assert.doesNotMatch(Object.values(form).join(''),/undefined|NaN|Infinity/);
      }
    }
    assert.equal(arms.kai.size,7);
    assert.equal(arms.aki.size,7);
  }
});
test('en sentadilla los codos quedan por fuera de los puños con los pies apoyados',()=>{
  const {poseAt}=movement();
  const start=poseAt('squat',true,0);
  for(const t of [0,.25,.5,.75,1]){
    const p=poseAt('squat',true,t);
    assert.ok(p.el[0]<p.sl[0]&&p.sl[0]<p.wl[0]);
    assert.ok(p.er[0]>p.sr[0]&&p.sr[0]>p.wr[0]);
    assert.deepEqual(p.fl,start.fl);
    assert.deepEqual(p.fr,start.fr);
  }
});
test('Kai y Aki conservan sus tres edades en las dos vistas',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('function pupilHead('),html.indexOf('const fig=')),ctx);
  for(const who of ['kai','aki'])for(const front of [false,true]){
    ctx.pupil=who;
    const heads=['young','mature','senior'].map(age=>ctx.pupilHead(front,age));
    assert.equal(new Set(heads).size,3);
    assert.match(heads[2],/#757c91/);
  }
});
test('el reverso mantiene el uniforme, la complexión y los colores de cada personaje',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('function silhouette('),html.indexOf('const fig=')),ctx);
  for(const who of ['kai','aki']){
    ctx.pupil=who;
    for(const rank of [0,.5,1])for(const build of [-.75,0,1]){
      const pieces=ctx.silhouette(rank,build,'rank',who),rear=pieces.rear();
      const outline=g=>g.match(/ d="([^"]+)"/)[1];
      assert.equal(outline(rear.gi),outline(pieces.gi));
      assert.match(rear.gi,/dojo-crest/);
      assert.match(rear.gi,/var\(--belt\)/);
      assert.doesNotMatch(rear.gi,/belt-end/);
      assert.doesNotMatch(Object.values(rear).join(''),/NaN|undefined|Infinity/);
    }
    const colors={hair:['#412736','#ff8765','#ffbb44','#975339']};
    for(const style of ['classic','crop','swept'])for(const age of ['young','mature','senior']){
      const back=ctx.pupilHead(true,age,style,'smile',colors,true);
      assert.match(back,/#412736/);
      assert.match(back,/var\(--outfit-tie\)/);
      assert.doesNotMatch(back,/iris|lips|eye-open|data-beard|NaN|undefined/);
      assert.match(ctx.pupilHead(true,age,style,'smile',colors),/class="smile"/);
    }
  }
});

test('Kai y Aki conservan ojos, boca y movimiento del pelo en las 108 variantes del rostro',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('function pupilHead('),html.indexOf('const fig=')),ctx);
  for(const who of ['kai','aki'])for(const front of [false,true])for(const age of ['young','mature','senior']){
    ctx.pupil=who;
    const variants=new Set();
    for(const style of ['classic','swept','crop'])for(const mood of ['focus','calm','smile']){
      const svg=ctx.pupilHead(front,age,style,mood);
      assert.equal(svg.match(/class="eye-open"/g).length,front?2:1);
      assert.equal(svg.match(/class="warmth"/g).length,1);
      assert.equal(svg.match(/class="lip-light"/g).length,1);
      assert.equal(svg.match(/class="hair-motion"/g).length,1);
      assert.match(svg,/class="lips" data-curve="[0-9.]+"/);
      assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
      variants.add(svg.replace(/data-(style|mood)="[^"]*"/g,''));
    }
    assert.equal(variants.size,9);
  }
});

test('los colores y la barba respetan la edad por defecto y las dos vistas del personaje',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('const own='),html.indexOf(';',html.indexOf('const own='))+1)
    +html.slice(html.indexOf('const lookFields='),html.indexOf('function activeLook('))
    +html.slice(html.indexOf('function pupilHead('),html.indexOf('const fig=')),ctx);
  const palettes=vm.runInContext('palettes',ctx);
  const channels=vm.runInContext('skinChannels.length',ctx);
  const selection=(values)=>ctx.characterColors(ctx.cleanLook(values));
  for(const who of ['kai','aki'])for(const front of [true,false]){
    ctx.pupil=who;
    for(const age of ['young','mature','senior']){
      const head=colors=>ctx.pupilHead(front,age,'classic','focus',colors);
      assert.equal(head(selection({age})),head());
      assert.equal(head().includes('data-beard="full"'),who==='kai'&&age!=='young');
      for(const beard of ['none','stubble','goatee','full']){
        const svg=head(selection({age,beard,hair:'copper'}));
        const trim=svg.match(/data-beard="(.*?)"/)?.[1];
        assert.equal(trim,who==='kai'&&beard!=='none'?beard:undefined);
        if(trim)assert.ok(svg.includes('#843824'));
      }
    }
    for(const [key,[,options]] of Object.entries(palettes)){
      for(const [id,[,color]] of Object.entries(options)){
        const colors=selection({[key]:id});
        if(id==='auto'){
          assert.equal(colors[key],null);
          continue;
        }
        assert.equal(colors[key][0],color);
        if(key==='skin')assert.equal(colors.skin.length,channels);
        else{
          const svg=ctx.pupilHead(front,'young','classic','focus',colors);
          assert.ok(svg.includes(key==='eyes'?'class="iris" fill="'+color+'"':'fill="'+color+'"'));
          assert.doesNotMatch(svg,/undefined|NaN|Infinity/);
        }
      }
    }
  }
});

test('los cuatro gestos chibi respetan la personalización de Kai y Aki sin modificarla',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('const own='),html.indexOf(';',html.indexOf('const own='))+1)
    +html.slice(html.indexOf('const lookFields='),html.indexOf('function activeLook('))
    +html.slice(html.indexOf('function pupilHead('),html.indexOf('const fig=')),ctx);
  for(const who of ['kai','aki'])for(const style of ['classic','crop','swept']){
    ctx.pupil=who;
    const look=Object.freeze(ctx.cleanLook({style,mood:'smile',beard:'goatee',skin:'bronze',eyes:'blue',hair:'copper'}));
    for(const [pose,eyes] of Object.entries({ready:2,tea:0,medal:1,victory:0})){
      const svg=ctx.chibi(pose,look);
      assert.ok(svg.includes('data-chibi="'+pose+'" data-who="'+who+'"'));
      assert.doesNotMatch(svg,/NaN|Infinity|undefined|class="smile"/);
      assert.match(svg,/--skin:#c88156/);
      assert.match(svg,/#993e26/);
      assert.match(svg,/var\(--belt\)/);
      assert.equal(svg.includes('data-beard="goatee"'),who==='kai');
      assert.equal(svg.includes('class="cup"'),pose==='tea');
      assert.equal((svg.match(/class="iris" fill="#1958ab"/g)||[]).length,eyes);
    }
  }
});

test('Kai y Aki tienen poses y reacciones propias incluso con los mismos rasgos y colores',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('const own='),html.indexOf(';',html.indexOf('const own='))+1)
    +html.slice(html.indexOf('const lookFields='),html.indexOf('function activeLook('))
    +html.slice(html.indexOf('function pupilHead('),html.indexOf('const fig=')),ctx);
  const look=ctx.cleanLook({skin:'sand',hair:'plum',eyes:'jade',style:'crop'});
  const scenes=vm.runInContext('chibiScenes',ctx);
  function draw(who,pose){
    ctx.pupil=who;
    const svg=ctx.chibi(pose,look);
    assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
    assert.equal((svg.match(/class="chibi-arm /g)||[]).length,2);
    assert.equal((svg.match(/class="prize"/g)||[]).length,Number(pose==='medal'));
    assert.equal((svg.match(/class="cup"/g)||[]).length,Number(pose==='tea'));
    assert.ok(!svg.includes(scenes[who][pose].line));
    return svg;
  }
  for(const pose of ['ready','tea','medal','victory']){
    const kai=draw('kai',pose),aki=draw('aki',pose);
    assert.notEqual(scenes.kai[pose].line,scenes.aki[pose].line);
    assert.notDeepEqual(scenes.kai[pose].legs,scenes.aki[pose].legs);
    assert.equal(kai.includes('class="hot-drop"'),pose==='tea');
    assert.equal(aki.includes('class="sakura-petal"'),pose!=='tea');
    assert.doesNotMatch(aki,/hot-drop/);
    assert.doesNotMatch(kai,/sakura-petal/);
    if(pose==='tea')continue;
    assert.notDeepEqual(scenes.kai[pose].arms,scenes.aki[pose].arms);
  }
});

test('el gesto de ánimo sigue al reloj incluso al pausar o añadir tiempo',()=>{
  let soon;
  const ctx=vm.createContext({ambientOn:true,fmt:String,
    trainingLoad:()=>1,fig:()=>'<svg class="recovery"></svg>',chibi:pose=>pose,
    document:{querySelectorAll:()=>[],querySelector:()=>({classList:{toggle:(name,value)=>{
      assert.equal(name,'soon');
      soon=value;
    }}})}});
  vm.runInContext(html.slice(html.indexOf('function endingRest('),html.indexOf('function renderRun('))
    +html.slice(html.indexOf('function paintClock('),html.indexOf('const draftKey=')),ctx);
  const run={steps:[{k:'rest'}],i:0,rem:5001,paused:false};
  for(const rem of [5001,5000,2500,17500]){
    run.rem=rem;
    run.paused=rem===2500||rem===17500;
    ctx.paintClock(run);
    assert.equal(soon,rem<=5000);
    const markup=ctx.restCompanion(run);
    assert.equal(markup.includes(' soon'),soon);
    assert.equal(markup.includes(' animate'),!run.paused);
    assert.match(markup,/recovery.*ready/);
  }
});

test('Ren cuenta fechas de práctica de la semana y da prioridad al cuidado',()=>{
  const {run}=context();
  const coach=(dates,feeling='normal',day='A',pain='no')=>{
    const records=dates.map(date=>({...train(),date,pain}));
    return run(`renCoach(${JSON.stringify(records)},'2026-12-19','${day}','${feeling}')`);
  };
  const days=['2026-12-13','2026-12-14','2026-12-14','2026-12-18'];
  assert.match(coach(days)[0],/2 días/);
  assert.match(coach([...days,date])[0],/3 días/);
  assert.equal(coach(days,'normal','D')[1],'calm');
  assert.match(coach(days,'low')[0],/descansar hoy/);
  assert.match(coach(days,'wrists')[0],/muñecas/);
  assert.match(coach([date],'low','A','leve')[0],/molestia/);
  assert.match(coach(['2026-12-12'])[0],/verte de nuevo/);
  assert.match(coach(['2026-12-13'])[0],/primer paso/);
  assert.match(run("renFinish(2,'no','low')"),/ritmo más suave/);
  assert.match(run("renFinish(5,'dolor','low')"),/cuidarte/);
});

test('Ren mantiene las indicaciones de pausa y cambio de lado con poca energía',()=>{
  const c=vm.createContext({});
  vm.runInContext(html.slice(html.indexOf('function trainingAdvice('),html.indexOf('function trainingGuide(')),c);
  const rest=(lab,feeling,paused=false)=>c.trainingAdvice({k:'rest',lab},{options:{feeling},paused})[0];
  assert.match(rest('Descanso','low',true),/Seguir/);
  assert.match(rest('Cambia de lado','low'),/otro lado/);
  assert.match(rest('Descanso','low'),/pausar/);
  assert.match(rest('Descanso entre rondas','normal'),/Ronda completa/);
});
