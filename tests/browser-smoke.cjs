// Real-browser smoke test. Run with a local HTTP server and installed Playwright/Chrome.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.F15_URL||'http://127.0.0.1:8765/';
(async()=>{
const browser=await chromium.launch({executablePath:process.env.F15_CHROME||undefined,headless:true,args:['--no-sandbox']});
try{
for(const viewport of [{width:1080,height:1000},{width:390,height:844}]){
 const context=await browser.newContext({viewport});
 await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await context.addInitScript(()=>{window.__f15Oscillators=0;const C=window.AudioContext||window.webkitAudioContext;if(C){const orig=C.prototype.createOscillator;C.prototype.createOscillator=function(){window.__f15Oscillators++;return orig.call(this)}}});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(10000);
 await page.goto(base+'#hoy',{waitUntil:'domcontentloaded'});
 await page.locator('[data-day="D"]').click();await page.locator('[data-a="start"]').click();
 await page.waitForFunction(()=>window.__f15Oscillators>0);
 await page.locator('#run [data-a="snd"]').click();assert.match(await page.locator('#run [data-a="snd"]').innerText(),/Sonido no/);
 const before=await page.evaluate(()=>window.__f15Oscillators);await page.locator('#run [data-a="snd"]').click();await page.waitForFunction(n=>window.__f15Oscillators>n,before);
 await page.locator('#run [data-a="skip"]').click();
 const draft=await page.evaluate(()=>JSON.parse(localStorage.getItem('f15-run-v1')));assert.equal(draft.i,1);
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('[data-a="resumeRun"]').waitFor();
 await page.locator('[data-a="resumeRun"]').click();
 assert.equal(await page.locator('#run [data-a="pause"]').innerText(),'Seguir');
 await page.locator('#run [data-a="pause"]').click();
 await page.locator('#run [data-a="exit"]').click();await page.waitForTimeout(1200);
 assert.equal(await page.locator('[data-a="saveExit"]').isVisible(),true);
 await page.locator('[data-a="exitNo"]').click();assert.equal(await page.locator('#run [data-a="pause"]').innerText(),'Seguir');
 await page.locator('#run [data-a="exit"]').click();await page.locator('[data-a="saveExit"]').click();
 await page.locator('[data-a="start"]').click();await page.locator('[data-a="resumeRun"]').click();
 for(let i=0;i<40;i++){if(!await page.locator('#run [data-a="skip"]').isVisible())break;await page.locator('#run [data-a="skip"]').click()}
 await page.locator('[data-pain="no"]').click();await page.locator('[data-a="finish"]').click();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('f15-recs')).length),1);
 assert.equal(await page.evaluate(()=>localStorage.getItem('f15-run-v1')),null);
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('[data-a="start"]').waitFor();
 assert.equal(await page.locator('[data-a="resumeRun"]').count(),0);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('f15-recs')).length),1);
 await page.locator('[data-a="start"]').click();await page.locator('#run [data-a="exit"]').click();await page.locator('[data-a="exitYes"]').click();assert.equal(await page.locator('#run').isVisible(),false);
 assert.equal(await page.evaluate(()=>localStorage.getItem('f15-run-v1')),null);
 await page.locator('nav a[href="#meditar"]').click();assert.equal(await page.locator('[data-mt="beginner"]').getAttribute('aria-pressed'),'true');
 const oscBefore=await page.evaluate(()=>window.__f15Oscillators);await page.locator('[data-a="medGo"]').click();
 await page.waitForFunction(n=>window.__f15Oscillators>=n+3,oscBefore);
 await page.locator('[data-a="medVoiceToggle"]').click();assert.equal(await page.locator('[data-a="medVoiceToggle"]').getAttribute('aria-pressed'),'false');
 await page.locator('[data-a="medMusicToggle"]').click();assert.equal(await page.locator('[data-a="medMusicToggle"]').getAttribute('aria-pressed'),'false');
 await page.locator('[data-a="medStop"]').click();assert.equal(await page.locator('[data-a="medGo"]').isVisible(),true);
 assert.deepEqual(errors,[]);
 console.log('PASS browser viewport '+viewport.width+'x'+viewport.height+' - resume, save/exit, discard, history, idempotence, sound activation, meditation controls');
 await context.close();
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
