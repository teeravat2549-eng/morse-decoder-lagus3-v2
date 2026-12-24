// Run from x2/ with Playwright + Chrome. Optional first arg is a public X2 root URL.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const home=process.argv[2] || require('node:url').pathToFileURL(process.cwd()+'/').href;
const captures=process.argv[3];
if(captures)fs.mkdirSync(captures,{recursive:true});
const ref=['0510','1250','2536','3450','4557','5550','6516','7517'];
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  for(const width of [1440,390]){
   const p=await b.newPage({viewport:{width,height:970}});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
   p.setDefaultTimeout(15000);
   const log=(...a)=>console.log(width,...a);
   async function snap(name,selector){
     if(!captures)return;
     const target=selector?p.locator(selector):p;
     await target.screenshot({path:captures+'/'+width+'-'+name+'.png'});
   }
   async function fit(){
    const report=await p.evaluate(()=>({page:location.hash,body:document.documentElement.scrollWidth,inner:innerWidth}));
    assert.ok(report.body<=report.inner+1,JSON.stringify(report));
   }
   async function tab(t){
    await p.locator('nav>a[href="#tab-'+t+'"]').click();
    await p.locator('#tab-'+t).waitFor({state:'visible'});await fit();
   }
   await p.goto(home+'#tab-overview',{waitUntil:'networkidle'});
   await p.waitForSelector('#gateProof',{state:'attached'});
   await fit();
   await tab('sim');
   await p.click('#tab-sim .lesson summary');
   const separated=await p.locator('#tab-sim .lesson tbody tr').allTextContents();
   assert.equal(new Set(separated.map(s=>s.slice(2))).size,6);
   await tab('kmap');
   await p.click('[data-cell="20"]');
   assert.equal(await p.locator('[data-place]').count(),4);
   await p.click('[data-place="23"]');
   await p.waitForSelector('[data-minterm="23"].inspect');
   await p.click('#fromMap');
   await p.waitForSelector('[data-cell="23"].selected');
   await p.click('#blank');
   await p.evaluate(()=>{for(let i=0;i<64;i++)document.getElementById('fill').click()});
   assert.equal(await p.locator('button[data-cell]').count(),64);
   assert.equal(await p.locator('#fill').isDisabled(),true);
   const printed=await p.locator('button[data-cell]').allTextContents();
   const expected=Array.from({length:64},(_,m)=>parseInt((m&4)?'5':ref[m>>3][m&3],10).toString(2).padStart(3,'0'));
   assert.deepEqual(printed.map(s=>s.replace(/\s/g,'')),expected);
   await p.click('#all');
   const mapped=await p.evaluate(ref=>{
     const buttons=s=>[...document.querySelectorAll(s)];
     let terms=0,values=0;
     for(const output of buttons('[data-output]')){
       const j=+output.dataset.output;
       output.click();
       const len=buttons('[data-implicant]').length;
       for(let k=0;k<len;k++){
         buttons('[data-implicant]')[k].click();terms++;
         const seen=new Set();
         const mask=KMAP_GROUPS[j].groups[k];
         for(const cell of buttons('[data-minterm]')){
           const n=+cell.dataset.minterm,q=n>>3,x=n&7;
           const d=x>3?5:+ref[q][x];
           const v=j<3?(d>>j)&1:+(q===j+3);
           if(k===0)values++;
           if(+cell.lastChild.textContent!==v)throw Error('map bit '+j+' '+n);
           const covered=[...mask].every((z,a)=>z==='-'|| +z===((n>>(5-a))&1));
           if(covered!==cell.parentElement.classList.contains('hit'))throw Error('map group '+n);
           if(k===0){
             cell.click();
             if(!cell.classList.contains('inspect')||document.querySelector('#mapTrace b').textContent!=='m'+n)throw Error('cell click');
           }
           seen.add(n);
         }
         if(seen.size!==64)throw Error('not enough cells');
       }
     }
     return {terms,values};
   },ref);
   assert.deepEqual(mapped,{terms:23,values:320});
   await p.click('#pairDemo');
   assert.deepEqual(await p.locator('.study-map td.hit [data-minterm]').evaluateAll(a=>a.map(b=>+b.dataset.minterm).sort()),[18,19]);
   await snap('maps','#sopStudy');
   await p.click('#overDemo');assert.equal(await p.locator('.study-map td.hit').count(),32);
   await p.click('#ledDemo');assert.equal(await p.locator('.study-map td.hit').count(),8);
   await p.click('#pairDemo');await p.click('#fromMapProbe');
   await p.waitForSelector('#tab-hw:not([hidden])');
   assert.equal(await p.inputValue('#probeQ'),'2');assert.equal(await p.inputValue('#probeX'),'3');
   await fit();log('State Table 64/64, K-map 320/320, 23 groups, cross-links OK');
   for(const i of [2,0,1]){
     await p.click('[data-factor="'+i+'"]');
     assert.ok((await p.innerText('#factorWork')).includes('D'+i+'.OUT'));
     if(i===1)await snap('factor','#factor');
     await p.click('#toOver');await p.click('#flipX2');assert.equal(await p.inputValue('#probeX'),'0');
     await p.click('#toWire');await p.waitForFunction(i=>document.querySelector('#wirePicker').value==='B'+i+'.OUT',i);
     assert.ok((await p.innerText('#wirePath')).includes('D'+i+'.IN2'));
     await fit();await tab('hw');
   }
   const bad=await p.evaluate(ref=>{
     const query=s=>document.querySelector(s);
     const change=(s,v)=>{query(s).value=String(v);query(s).dispatchEvent(new Event('change'))};
     const cnt=[];
     for(let f=0;f<3;f++){
       change('#fault',f);let mismatch=0;
       for(let q=0;q<8;q++)for(let x=0;x<8;x++){
         change('#probeQ',q);change('#probeX',x);
         const d=x>3?5:+ref[q][x];
         const calc=Lab.decoder(q,x,f);
         if(d!==calc)mismatch++;
         const txt=query('#probeResult').textContent;
         if(!txt.includes(d.toString(2).padStart(3,'0'))||!txt.includes(calc.toString(2).padStart(3,'0')))throw Error('D display');
       }
       cnt.push(mismatch);
     }return cnt;
   },ref);
   assert.deepEqual(bad,[0,2,8]);await tab('woner');
   const wireCount=await p.evaluate(()=>{
     const e=document.querySelector('#wirePicker');
     const valid=BDF_NETS.filter(n=>n.segments.length);
     for(const n of valid){
       e.value=n.name;e.dispatchEvent(new Event('change'));
       const a=document.querySelector('#wirePath').textContent;
       if(![n.driver,...n.sinks].every(s=>a.includes(s)))throw Error('wire link '+n.name);
       if(document.querySelectorAll('#netOverlay path').length!==2*n.segments.length)throw Error('wire overlay');
     }return valid.length;
   });
   assert.equal(wireCount,72);log('B0/B1/B2, 192 probes, 72 wire overlays passed');
   await tab('timing');
   const frame=p.frameLocator('#tab-timing iframe');
   await frame.locator('#info').waitFor();
   const times=await p.evaluate(()=>VCD_EDGES);
   for(let i=0;i<times.length;i++){
     const [t,,,pre,post]=times[i];
     await p.click('[data-edge="'+i+'"]');
     for(const [stamp,row] of [[t-1,pre],[t,post]]){
       await p.click('[data-wave-ns="'+stamp+'"]');
       await frame.locator('#info').filter({hasText:stamp.toLocaleString('en-US')+' ns'}).waitFor();
       assert.equal(await frame.locator('#vX').textContent(),row[1].toString(2).padStart(3,'0'));
       assert.equal(await frame.locator('#vQ').textContent(),'S'+row[0]);
       assert.equal(await frame.locator('#vPULSE').textContent(),String(row[2]));
       const nc=(await frame.locator('#vLED_N').textContent())+(await frame.locator('#vLED_C').textContent());
       assert.equal(nc,row[3]);
     }
   }
   await p.click('[data-edge="8"]');await snap('edges','#edgePanel');
   log('VCD 12 edges × 2 cursor positions verified');
   const az=await p.evaluate(()=>{
     const sel=id=>document.getElementById(id);
     sel('azEvery').click();
     let edges=0;
     for(const item of AZ_DATA){
       sel('azMode').value=item.mode;sel('azLetter').value=item.letter;sel('azLetter').dispatchEvent(new Event('change'));
       const data=[...document.querySelectorAll('#azTrace tbody tr')];
       if(data.length!==item.edges.length)throw Error('incomplete trace');
       data.forEach((tr,i)=>{
        if(!item.edges[i].every((v,j)=>tr.cells[j].textContent.replaceAll(',','')===String(v)))throw Error('wrong row');
        edges++;
       });
     }
     return edges;
   });
   assert.equal(az,1224);
   await p.click('#azCD');assert.ok((await p.innerText('#azSummary')).includes('15,757'));
   await p.click('#azNO');assert.ok((await p.innerText('#azSummary')).includes('15,999'));
   log('A-Z single and stream, all 1,224 displayed edges checked');
   await snap('az','#azStudy');await tab('present');await p.click('#reviewMore summary');
   await tab('breadboard');
   await p.frameLocator('#tab-breadboard iframe').locator('.studio-bar').first().waitFor({timeout:40000});
   await tab('video14');
   for(let i=1;i<=14;i++){
     await p.click('#tab-video14 a[href="#v14-s'+i+'"]');
     await p.waitForFunction(n=>document.querySelector('#speech h2').textContent.startsWith('Step '+n+' '),i);
     await fit();
     if(i===10){assert.equal(await p.locator('#speech article:visible').count(),1);assert.match(await p.locator('#speech p').innerText(),/ยกเลิก/);continue}
     const count=await p.locator('#speech article').count();
     await p.click('#oneCue');
     for(let k=0;k<count;k++){
       if(k)await p.click('#forwardCue');
       assert.equal(await p.locator('#speech article:visible').count(),1);
       assert.equal(await p.locator('#speech article:visible').getAttribute('data-cue'),String(k));
     }
     await p.click('#backCue');await p.click('#cueOnly');
     assert.equal(await p.locator('#speech article p:visible').count(),0);
     await p.click('#cueOnly');
     if(i===4)await snap('rehearse','#speech');
     await p.click('#oneCue');
     assert.equal(await p.locator('#speech article:visible').count(),count);
   }
   await fit();assert.deepEqual(errors,[]);log('9 tabs and 14 steps; no page or HTTP errors');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
