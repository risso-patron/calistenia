// Run: node --test tests/script-syntax.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
test('every application script parses before browser startup',()=>{
  const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length>0,'application scripts must be found');
  for(const [index,match] of scripts.entries()){
    const src=/\bsrc=["']([^"']+)["']/.exec(match[1]);
    const filename=src?src[1]:`index.html:inline-${index}`;
    const code=src?fs.readFileSync(path.join(root,src[1]),'utf8'):match[2];
    assert.doesNotThrow(()=>new vm.Script(code,{filename}),filename);
  }
});
