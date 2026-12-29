// Extra regressions registered by final-save.test.cjs with its isolated app harness.
const {test}=require('node:test');
const assert=require('node:assert/strict');
module.exports=app=>{
  test('reachable retry completes the open run and removes its draft only after persistence',()=>{
    const c=app();c.start();c.state.failHistory=true;
    c.run('this.promotions=0;showPromotion=()=>{promotions++};finishRun()');
    assert.equal(c.run('!!ST.run.done'),false);assert.equal(c.run('ST.run.saveFailed'),true);
    assert.equal(c.run('promotions'),0);assert.ok(c.draft());
    const pending=c.records()[0];
    c.state.failHistory=false;assert.equal(c.run('retryHistory()'),true);
    assert.equal(c.run('ST.run.saveFailed'),false);assert.equal(c.run('!!ST.run.done'),true);
    assert.equal(c.state.data.has('mi-dojo-draft-v1'),false);
    assert.deepEqual(c.records(),[pending]);assert.equal(c.state.writes,1);
  });
  test('concurrent history stays guarded during retry and leaves the recovery draft intact',()=>{
    const c=app();c.start();c.state.failHistory=true;c.run('finishRun()');
    const changed='[]';c.state.data.set('f15-recs',changed);c.state.failHistory=false;
    assert.equal(c.run('retryHistory()'),false);
    assert.equal(c.run('storageIssue'),'changed');assert.equal(c.run('!!ST.run.done'),false);
    assert.equal(c.state.writes,0);assert.equal(c.state.data.get('f15-recs'),changed);assert.ok(c.draft());
  });
  test('final save after more than 25 hours preserves valid history duration',()=>{
    const c=app();c.start();c.run('ST.run.t0-=25*60*60*1000');c.run('finishRun()');
    assert.equal(c.state.writes,1);assert.equal(c.records()[0].mins,1505);
    assert.equal(c.draft(),undefined);
  });
  test('long-open final save survives quota failure and reload with original duration',()=>{
    const c=app();c.start();c.run('ST.run.t0-=25*60*60*1000');
    c.state.failHistory=true;c.run('finishRun()');
    assert.equal(c.records().length,1);assert.equal(c.state.writes,0);assert.ok(c.draft());
    const pending=c.records()[0];assert.equal(pending.mins,1505);
    const reload=app(c.state);reload.restore();reload.state.failHistory=false;reload.run('finishRun()');
    assert.deepEqual(reload.records(),[pending]);assert.equal(reload.state.writes,1);
  });
  test('stale pending ID cannot hide or replace a different legitimate workout',()=>{
    const c=app();c.start();c.state.failHistory=true;c.run('finishRun()');
    const pending=c.records()[0],other={...pending,pain:'dolor',mins:9};
    c.state.data.set('f15-recs',JSON.stringify([other]));
    c.state.failHistory=false;
    const reload=app(c.state);assert.ok(reload.draft(),'different same-ID record is not completion');
    reload.restore();reload.run('finishRun()');
    assert.equal(reload.records().length,2);assert.deepEqual(reload.records()[0],other);
    assert.equal(reload.records()[1].pain,pending.pain);
    assert.notEqual(reload.records()[1].id,other.id);
    assert.equal(reload.state.writes,1);assert.equal(reload.draft(),undefined);
  });
};
