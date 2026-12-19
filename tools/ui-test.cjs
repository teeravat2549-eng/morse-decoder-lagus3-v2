// Run from the repository root with Playwright and Chrome available.
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1440,height:930}}),errors=[];
 p.setDefaultTimeout(6000);
 p.on('pageerror',e=>errors.push(e.message));
 const go=f=>p.goto(process.env.TARGET?process.env.TARGET+f:pathToFileURL(process.cwd()+'/'+f).href,{waitUntil:'domcontentloaded'});
 const tab=i=>p.evaluate(i=>switchTab(document.querySelectorAll('.tab-panel')[i-1].id),i);
 const click=s=>p.locator(s).first().evaluate(b=>b.click());
 try{
 await go('index.html');
 assert.equal(await p.locator('.study-tool').count(),7);
 assert.equal(await p.locator('.chapter-kit').count(),14);
 assert.ok(!(await p.locator('body').textContent()).includes('S0 → S1 → END กลับ S0 (Auto-Clear)'));
 await click('#demoC');await click('#demoStop');await click('[data-edge="27"]');
 assert.match(await p.innerText('#blocks'),/C สว่าง/);
 await tab(2);
 for(const i of [2,1,3])await click('[data-symbol="'+i+'"]');
 assert.equal(await p.evaluate(()=>curState),6);
 await click('#undo-edge');assert.equal(await p.evaluate(()=>curState),2);
 await click('#restart-edge');await p.evaluate(()=>simShortTapMiss());
 assert.match(await p.innerText('#sim-log'),/ไฟคงค่าเดิม/);
 await tab(3);
 assert.equal(await p.locator('#truth-table [data-min]').count(),32);
 await click('#truth-table [data-min="11"]');
 assert.match(await p.innerText('#chosen-row'),/S6/);
 await click('#hide-values');assert.equal(await p.locator('#gray-pair .one').count(),0);
 await tab(4);
 for(const [i,pat] of [[1,/010.*000/],[2,/001.*000/]]){
   await p.selectOption('#fault',String(i));assert.match(await p.innerText('#fault-result'),pat)
 }
 await click('[data-gate="D0_OR"]');
 assert.match(await p.innerText('#woner-inspector-body'),/IN3[\s\S]*IN_10/);
 assert.equal(await p.locator('line[stroke="#fcd34d"][stroke-width="5"]').count(),5);
 assert.ok(await p.locator('#woner-inspector-body a[href$="#W193"]').count());
 await p.selectOption('#fault','0');
 await click('[data-gate="IN_10_GATE"]');
 assert.match(await p.innerText('#woner-inspector-body'),/D0_OR.IN3/);
 await tab(5);assert.match(await p.innerText('#compare-score'),/32 \/ 32/);
 await tab(6);
 for(const [t,expect] of [[2450,'S4'],[2550,'S7'],[3150,'S1'],[4250,'S6'],[5050,'S5'],[10050,'S0'],[12050,'S5'],[15000,'S0'],[20170,'S6']]){
  await click('[data-ns="'+t+'"]');
  assert.ok((await p.innerText('#vcd-explain')).includes(expect),String(t));
 }
 await tab(7);await click('#follow-up');assert.equal(await p.inputValue('#level'),'1');
 await tab(8);
 await p.frameLocator('#bb-iframe-host iframe').locator('[data-studio=wire]').waitFor();
 const board=p.frameLocator('#bb-iframe-host iframe');
 for(const [n,src,dst] of [[192,"L2-U3 ขา 8","R2-U1 ขา 10"],[191,"R2-U1 ขา 10","R2-U2 ขา 10"],[193,"R2-U2 ขา 10","R1-U3 ขา 9"],
   [153,"R1-U3 ขา 8","R1-U3 ขา 13"],[152,"R1-U3 ขา 6","R1-U3 ขา 12"],[139,"R1-U3 ขา 11","L1-U3 ขา 4"]]){
   const link=board.locator('#dash-d0 a[href="#W'+n+'"]');
   await link.evaluate(a=>a.click());
   const ends=await board.locator('button.point').allInnerTexts();
   const holes=(await link.innerText()).split(' · ')[1].split(' → ');
   for(const [i,part] of [src,dst].entries())assert.ok(ends.some(s=>s.includes(holes[i])&&s.includes(part)),'W'+n+' '+part);
 }
 await tab(9);
 for(let q=0;q<8;q++){
   await click('[data-probe="'+q+'"]');
   const output=await p.innerText('#q-output');
   assert.ok(output.includes('Y6N / Y7N = '+Number(q!==6)+' / '+Number(q!==7)));
   assert.ok(output.includes('LED_N / LED_C = '+Number(q===6)+' / '+Number(q===7)));
 }
 for(let i=1;i<=14;i++){
   await click('#v14-s'+i+' .read-out');
   const talk=await p.innerText('#reader article');
   const count=await p.locator('#reader .talk-beat').count();
   assert.ok(count>0 && talk.length>14);
   if(i===1){assert.match(talk,/MORSE_PREV/);assert.ok(!/S[0-7]/.test(talk));assert.match(talk,/Auto-Clear/)}
   if(i===1||i===9)for(const term of ['Part 1','Right Box','74138'])assert.ok(talk.includes(term),term);
   if(i===9)for(const term of ['Y6N','Y7N','4,250','MORSE_PREV'])assert.ok(talk.includes(term),term);
   if(i===2)for(const term of ['1xx','0x','32 กรณี','S5','74175'])assert.ok(talk.includes(term));
   if(i===10)assert.match(talk,/อาจารย์ยกเลิก/);
   await click('#reader-cues');
   assert.equal(await p.locator('#reader .talk-cue:visible').count(),0);
   await click('#reader-cues');
   if(count>1){
     await click('#next-beat');assert.equal(await p.locator('#reader .talk-beat').count(),1);
     await click('#next-beat');await click('#prev-beat');assert.equal(await p.inputValue('#reader-part'),'1');
     await p.selectOption('#reader-part',String(count));assert.ok(await p.isDisabled('#next-beat'));
   }
   await p.selectOption('#reader-mode','quiz');
   await click('#reader summary');assert.ok(await p.locator('#reader details[open] p').first().isVisible());
   await p.selectOption('#reader-mode','notes');assert.equal(await p.locator('#reader .v14-workplace').count(),1);
   await p.selectOption('#reader-mode','speech');
   if(count>1) await p.selectOption('#reader-part','0');
   else {assert.equal(i,10);assert.ok(await p.isHidden('#reader-part'))}
   assert.equal(await p.innerText('#reader article'),talk);
   await click('#close-reader');
 }
 await click('#alternate-speech');assert.match(await p.innerText('#reader article'),/ส่ง N ก่อน/);assert.doesNotMatch(await p.innerText('#reader article'),/5,050/);await click('#close-reader');
 await click('#vcd-speech');assert.match(await p.innerText('#reader article'),/5,050/);await click('#close-reader');
 console.log('Tabs, two fault cases, 32 equations, 9 VCD bookmarks and 14 chapters OK');
 await go('eight.html');
 assert.equal(await p.locator('[data-studio]').count(),3);
 await p.click('[data-studio=wire]');
 assert.match(await p.innerText('#wire-inspector'),/j9[\s\S]*top\+9[\s\S]*21.22/);
 await click('#done');await p.reload({waitUntil:'domcontentloaded'});await click('[data-studio=wire]');
 assert.match(await p.innerText('#total'),/1 \/ 270/);
 await click('#done');
 await p.fill('#lookup','L3-U2 pin 8');await p.press('#lookup','Enter');
 assert.match(await p.innerText('#wire-inspector'),/PULSE/);
 await click('[data-wirelink=W218]');assert.match(await p.innerText('#wire-inspector'),/b22[\s\S]*b25/);
 await click('#bend-step');assert.match(await p.innerText('#bend-text'),/ท่อน 1/);
 await p.click('[data-studio=sim]');
 assert.match(await p.innerText('#monitor'),/S2\s*→\s*S6/);
 await click('#prev-edge');assert.match(await p.innerText('#monitor'),/สร้าง END/);
 await click('#next-edge');await click('#phase-read');assert.match(await p.innerText('#monitor'),/010/);
 await click('#phase-read');
 for(const [v,state] of [['N',6],['C',7],['AZ',0],['CN',6],['NC',7],['E',0],['K',0],['+',0],['tap',6],['reset',1]]){
  await p.selectOption('#scenario',v);
  await p.evaluate(()=>{const b=document.querySelector('#scrub');b.value=b.max;b.dispatchEvent(new Event('input'))});
  assert.ok((await p.innerText('#monitor')).includes('→ S'+state),v);
 }
 console.log('Pin search, cuts, progress persistence, all ten scenarios OK');
 await p.setViewportSize({width:390,height:844});
 for(const mode of ['overview','wire','sim']){
  await click('[data-studio='+mode+']');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),mode)
 }
 await go('index.html');
 for(let i=1;i<=9;i++){
  await tab(i);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow in tab '+i);
 }
 await click('#v14-s2 .read-out');await click('#next-beat');
 assert.ok(await p.locator('#reader .talk-cue b').evaluate(b=>b.clientHeight<parseFloat(getComputedStyle(b).fontSize)*1.6));
 assert.ok(await p.locator('#reader').evaluate(d=>d.scrollWidth<=d.clientWidth));
 await click('#close-reader');
 console.log('Mobile widths OK');assert.deepEqual(errors,[]);
 }finally{console.log('Runtime errors',errors);await browser.close()}
})();
