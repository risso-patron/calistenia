const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync('index.html','utf8');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const {renArchive,renPrint}=vm.runInNewContext(
  part('const RANKS=','const PLACES=')+part('function dojoRank(','function promotionAt(')+
  part('const renOutfits=','function ranksPanel(')+';({renArchive,renPrint})');
test('los seis ascensos desbloquean los retratos de Ren sin adelantar el siguiente',()=>{
  const positions=new Set();
  [0,5,15,30,60,100,200].forEach((n,i)=>{
    for(const count of [n,n+1]){
      const html=renArchive(count);
      assert.equal((html.match(/ disabled/g)||[]).length,6-i);
      assert.ok(html.includes('value="'+i+'" selected'));
    }
    if(!i)return;
    assert.equal((renArchive(n-1).match(/ disabled/g)||[]).length,7-i);
    positions.add(renPrint(i).match(/--tile:([^"]+)/)[1]);
  });
  assert.equal(positions.size,6);
});

const {renBond,renBondPanel}=vm.runInNewContext(
  part('const renChapters=','function ranksPanel(')+';({renBond,renBondPanel})',{portrait:()=>''});
const practice=n=>({kind:'train',day:'D',date:'2026-01-'+String(n).padStart(2,'0')});
test('el vínculo cuenta días distintos, sin racha ni cambios en los registros',()=>{
  const history=[practice(1),{...practice(1),day:'A'},practice(5),practice(30),
    {...practice(3),kind:'med'},{...practice(4),kind:'adj'}];
  const before=JSON.stringify(history);
  assert.equal(renBond(history,'2026-01-29').days,2);
  assert.equal(renBond(history,'2026-01-30').days,3);
  assert.equal(renBond(history,'2027-02-10').days,3);
  assert.equal(JSON.stringify(history),before);
});
test('cada capítulo llega a su umbral y se pueden releer los anteriores',()=>{
  for(let n=0;n<=31;n++){
    const history=Array.from({length:n},(_,i)=>practice(i+1));
    const html=renBondPanel(history,'2026-02-01');
    const total=[0,3,7,15,30].filter(t=>t<=n).length;
    assert.equal((html.match(/<article>/g)||[]).length,total);
    assert.equal((html.match(/Releer ·/g)||[]).length,total-1);
    assert.equal(html.includes('Las llaves del dojo'),n>=30);
    assert.equal(html.includes('Colección completa'),n>=30);
    assert.match(html,/La segunda taza/);
  }
});

test('cada historia muestra su ilustración y el epílogo espera al día 30',()=>{
  for(const n of [0,3,7,15,29,30]){
    const html=renBondPanel(Array.from({length:n},(_,i)=>practice(i+1)),'2026-02-01');
    const ids=[...html.matchAll(/src="assets\/ren-historia-(\d).webp"/g)].map(m=>Number(m[1]));
    const expected=[0,3,7,15,30,30].filter(t=>t<=n).map((_,i)=>i+1);
    assert.deepEqual(ids.sort(),expected);
    for(const id of ids)assert.ok(require('node:fs').existsSync('assets/ren-historia-'+id+'.webp'));
    assert.equal(html.includes('Epílogo'),n===30);
  }
});
