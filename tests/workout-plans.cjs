// Reuse the same in-memory history, clock and recovery code as the final save tests.
const {test}=require('node:test');
const assert=require('node:assert/strict');

module.exports=app=>{
  function setup(c,code,day='A',session=0,week=1){
    c.run(`
      userProfile.program='${code}';
      preparation.minutes=5;
      const options=workoutOptions('${day}',new Date(2026,11,${28+session}));
      if(options.circuit)options.circuit.week=${week};
      const steps=buildSteps('${day}',DEF,options);
      ST.run={day:'${day}',lv:{...DEF},options,steps,i:0,stage:'',log:{},pain:'no',
        t0:Date.now()-60000,pausedMs:0,rem:0,endAt:0};
    `);
  }
  const complete=c=>c.run(`
    for(const step of ST.run.steps)if(step.k==='set')ST.run.log[step.tr]=[Lof(step).t[1]];
    ST.run.i=ST.run.steps.length-1;
    finishRun()
  `);
  for(const code of 'ABCDE'){
    test('perfil '+code+': las dos sesiones tienen series ejecutables, historial y movilidad',()=>{
      for(const session of [0,1]){
        const c=app();setup(c,code,'A',session);
        assert.equal(c.run('steps.find(s=>s.k!=="t"&&s.k!=="rest").k'),'set');
        assert.equal(c.run('steps.every(s=>["t","rest","set","end"].includes(s.k))'),true);
        assert.equal(c.run('steps.filter(s=>s.k==="end").length'),1);
        assert.equal(c.run('steps.at(-1).k'),'end');
        assert.equal(c.run('steps.filter(s=>s.k==="set").every(s=>!!Lof(s).n&&Lof(s).t.every(Number.isFinite))'),true);
        assert.equal(c.run('new Set(steps.filter(s=>s.k==="set").map(s=>s.tr)).size'),4);
        assert.equal(c.run('buildSteps("D",DEF,workoutOptions("D")).slice(0,-1).every(s=>s.k==="t")'),true);
        assert.equal(c.run('preparation.feeling="wrists";buildSteps("A",DEF,workoutOptions("A")).slice(0,-1).every(s=>s.k==="t"&&s.m!=="disloc")'),true);
        assert.equal(complete(c),true);
        const [entry]=app(c.state).records();
        assert.equal(entry.programSession.code,code);
        assert.equal(entry.programSession.session,session);
        assert.equal(entry.programSession.series.length,4);
        assert.deepEqual(entry.ex,[]);
        assert.ok(entry.programSession.series.every(e=>e.sets.length===1));
      }
    });
  }
  test('una pausa conserva el circuito y los descansos a través de medianoche y otro perfil',()=>{
    const c=app();setup(c,'B');
    c.run('ST.run.i=steps.findIndex(s=>s.k==="set");ST.run.stage="log";preparation.restTimes.prep=105;checkpoint()');
    const reload=app(c.state);
    reload.run('userProfile.program="E";preparation.restTimes.prep=40');
    const saved=reload.draft();
    assert.equal(saved.steps[saved.i].tr,'sentadilla-banda');
    assert.equal(saved.steps.find(s=>s.k==='rest').secs,15);
    assert.equal(saved.options.circuit.session,0);
    assert.equal(saved.options.circuit.code,'B');
    assert.equal(saved.stage,'log');
  });
  test('un borrador clásico no se convierte en un circuito del perfil nuevo',()=>{
    const c=app();c.start();c.state.failHistory=true;c.run('finishRun()');
    const d=app(c.state);d.run('userProfile.program="C"');
    assert.ok(d.draft()?.pendingRecord);
    d.restore();d.state.failHistory=false;
    assert.equal(d.run('finishRun()'),true);
    assert.deepEqual(d.records(),c.records());
  });
  test('un fallo al guardar un programa permite recuperar todas las series una sola vez',()=>{
    const c=app();setup(c,'D','B',1,4);c.state.failHistory=true;
    assert.equal(complete(c),false);
    const original=c.draft().pendingRecord;
    const d=app(c.state);d.state.failHistory=false;d.restore();
    assert.equal(d.run('retryHistory()'),true);
    d.run('finishRun()');
    assert.deepEqual(app(c.state).records(),[JSON.parse(JSON.stringify(original))]);
    assert.equal(d.draft(),undefined);
  });
  test('un paso intermedio nunca confirma ni premia una sesión',()=>{
    const c=app();setup(c,'C');c.run('finishRun()');
    assert.equal(c.records().length,0);
    assert.equal(c.state.writes,0);
  });
  test('la semana de descarga conserva segundos y reduce el rango sin mutar el programa',()=>{
    const c=app();setup(c,'B','A',0,4);
    const hold=c.run('Lof(steps.find(s=>s.tr==="plancha"))');
    assert.equal(hold.u,'s');assert.deepEqual([...hold.t],[10,22]);
    assert.equal(c.run('Programs.B.sessions[0].blocks[3].reps'),'20-45s');
  });
  test('las versiones de plan y los descansos corruptos no se ejecutan',()=>{
    const c=app();setup(c,'A');
    for(const invalid of ['options.planVersion=2','options.circuit.session=8','options.circuit.code="X"',
      'options.circuit.week=13','options.restTimes.prep=121','options.restTimes.between="30"']){
      c.run('{const options=ST.run.options;const original=JSON.stringify(options);'+invalid+';checkpoint();ST.run.options=JSON.parse(original)}');
      assert.equal(c.draft(),undefined);
    }
  });
  test('el guardado no depende del aviso opcional del último entrenamiento',()=>{
    const c=app();c.start();
    c.run('const set=localStorage.setItem;localStorage.setItem=(k,v)=>{if(k==="mi-dojo-last-train")throw Error("quota");set(k,v)}');
    assert.equal(c.run('finishRun()'),true);assert.equal(c.state.writes,1);
    assert.ok(c.run('ST.run.done'));assert.equal(c.draft(),undefined);
  });
};
