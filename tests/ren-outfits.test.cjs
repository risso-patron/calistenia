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
