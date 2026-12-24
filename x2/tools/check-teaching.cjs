// Run from x2 with Playwright. The reference is the exported trace, independently of the teaching widget.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const root=process.argv[2]||require('node:url').pathToFileURL(process.cwd()+'/index.html').href;
const dest=process.argv[3];
const [cols,...rows]=fs.readFileSync('trace.csv','utf8').trim().split(/\r?\n/).map(l=>l.split(','));
const trace=rows.map(r=>Object.fromEntries(cols.map((k,i)=>[k,+r[i]])));
const times=[2700,3100,3150];
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try {
  for(const width of [1380,390]){
    const p=await b.newPage({viewport:{width,height:910}}),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(root+'#tab-overview',{waitUntil:'networkidle'});
    const cards=p.locator('.ac-example');
    const cn=await p.evaluate(()=>chapters.map(a=>a.length));
    assert.equal(cn[0],16,'Step 1 must include the design of both counters');
    assert.equal(cn.reduce((s,n,i)=>i===9?s:s+n,0),80);
    assert.equal(await cards.count(),2);
    for(const id of ['overview','timing']){
      await p.evaluate(id=>location.hash='tab-'+id,id);
      const card=p.locator('#tab-'+id+' .ac-example');
      await card.waitFor();
      assert.equal(await card.locator('path[data-signal]').count(),5);
      for(const ns of times) {
       const expected=trace.find(r=>r.ns===ns);
       await card.locator('button[data-ns="'+ns+'"]').click();
       assert.equal(await card.locator('[aria-pressed="true"]').getAttribute('data-ns'),String(ns));
       const text=(await card.locator('output').innerText()).replaceAll(',','');
       for(const word of [String(ns),'S'+expected.Q,expected.X.toString(2).padStart(3,'0'),'NC '+expected.LED_N+expected.LED_C])assert.ok(text.includes(word),word+' missing in '+text);
       if(id==='timing'){
         const frame=p.frameLocator('#tab-timing iframe');
         await frame.locator('#info').filter({hasText:ns.toLocaleString('en-US')+' ns'}).waitFor({timeout:5000});
         assert.equal(await frame.locator('#vQ').textContent(),'S'+expected.Q);
         assert.equal(await frame.locator('#vLED_C').textContent(),String(expected.LED_C));
       }
      }
      assert.ok(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      const clipped=await card.locator('svg text').evaluateAll(list=>list.filter(t=>t.getBBox().x<0||t.getBBox().x+t.getBBox().width>684).map(t=>t.textContent));
      assert.deepEqual(clipped,[],'Graph labels must stay in view');
      if(dest)await card.screenshot({path:path.join(dest,'clear-'+id+'-'+width+'.png')});
    }
    for(const [i,expect,absent] of [[1,'PREV',''],[6,'B0','74175'],[8,'74175','PULSE ='],[9,'LED','PAUSE.QD'],[11,'3,100',''],[14,'MORSE_RAW','']]){
      await p.evaluate(i=>location.hash='v14-s'+i,i);
      await p.waitForFunction(k=>document.querySelector('#speech h2')?.textContent.startsWith('Step '+k+' '),i);
      const t=await p.locator('#speech').innerText();assert.ok(t.includes(expect),'Step '+i+' needs '+expect);
      if(absent)assert(!t.includes(absent),'Step '+i+' contains '+absent);
    }
    await p.evaluate(()=>location.hash='v14-s9');
    await p.locator('#speech a[href="#v14-s10"]').click({timeout:6000});
    await p.waitForFunction(()=>document.querySelector('#speech h2')?.textContent.startsWith('Step 10 '));
    assert.equal(await p.locator('#speech article:visible').count(),1,'Chapter 10 needs a cancellation notice');
    assert.match(await p.locator('#speech p').innerText(),/ยกเลิก/);
    const checklist=p.locator('details.recording-list');
    await checklist.locator('summary').click();
    assert.deepEqual(await checklist.locator('[data-pdf-check] a').evaluateAll(links=>links.map(a=>new URL(a.href).hash)),['#page=3','#page=11','#page=4','#page=9']);
    assert.ok(await checklist.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'Chapter checklist overflow');
    const stamps=checklist.locator('.stamp-input');
    const stamp=(k,t)=>stamps.nth(k-1).fill(t);
    assert.equal(await stamps.count(),14);
    assert.equal(await checklist.locator('a[href*="#button-test"]').count(),1);
    assert.equal(await p.locator('#copyTimes').isDisabled(),true);
    for(let i=1;i<=14;i++)if(i!==10)await stamp(i,String(i-1).padStart(2,'0')+':00');
    assert.match(await p.locator('#chapterStatus').innerText(),/10/);
    assert.equal(await p.locator('#copyTimes').isDisabled(),true);
    await stamp(10,'08:09'); assert.match(await p.locator('#chapterStatus').innerText(),/10 วินาที/);
    await stamp(10,'08:10');assert.equal(await p.locator('#copyTimes').isDisabled(),false);
    await stamp(1,'01:00');assert.equal(await p.locator('#copyTimes').isDisabled(),true);
    await stamp(1,'00:00');await stamp(14,'1:02:15');
    const lines=(await p.locator('#chapterText').inputValue()).split('\n');
    assert.equal(lines.length,14);assert.match(lines[9],/Step 10 .+ยกเลิก/);assert.match(lines[13],/^1:02:15 Step 14/);
    const downloading=p.waitForEvent('download');await p.locator('#saveTimes').click();
    const file=await downloading;
    assert.deepEqual(fs.readFileSync(await file.path(),'utf8').replace(/^\uFEFF/,'').split('\n'),lines);
    await p.reload({waitUntil:'networkidle'});
    assert.equal(await stamps.nth(9).inputValue(),'08:10','Chapter times must survive reload');
    assert.equal(await p.locator('#copyTimes').isDisabled(),false);
    assert.deepEqual(errors,[]); console.log('PASS',width,'80 cues + cancellation chapter, 14 timestamps, PDF checklist, Left/Middle/Right sequence, 3 phase NC and VCD cursors');
    await p.close();
  }
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
