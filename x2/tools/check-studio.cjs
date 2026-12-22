// From x2: node tools/check-studio.cjs [public-x2-directory-URL]. Needs Playwright and Chrome.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const home=process.argv[2]||require('url').pathToFileURL(process.cwd()+'/').href;
(async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try {
    const p=await b.newPage({viewport:{width:1330,height:860}}),errors=[];
    p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(20000);
    await p.addInitScript(()=>{
      // Observe triangle positions sent to the graphics driver without replacing the renderer.
      window.tubes=[];
      for(const cls of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
        if(!cls)continue;
        const proto=cls.prototype,upload=proto.bufferData;
        proto.bufferData=function(...args){
          const v=args[1];
          if(args[0]===this.ARRAY_BUFFER&&v instanceof Float32Array&&v.length>0&&v.length%288===0){
            const pts=[];
            for(let off=0;off<v.length;off+=288)
              pts.push([Array.from(v.subarray(off+18,off+21)),Array.from(v.subarray(off+27,off+30))]);
            window.tubes.push(pts);
          }
          return upload.apply(this,args);
        };
      }
    });
    await p.goto(new URL('eight.html',home).href,{waitUntil:'networkidle',timeout:60000});
    await p.locator('#angles button').nth(1).click();
    await p.waitForFunction(()=>window.tubes.length>=271);
    const results=await p.evaluate(()=>{
      let err=0,total=0;const missing=[],used=new Set();
      for(const [i,path] of SIX_PATHS.entries()){
        const segmentCount=path.length-1;
        const match=tubes.findIndex((tube,j)=>{
          if(used.has(j)||tube.length!==segmentCount)return false;
          const delta=(a,b)=>Math.max(...a.map((v,k)=>Math.abs(v-b[k])));
          const ok=tube.every(([a,b],k)=>delta(a,path[k])<.0001&&delta(b,path[k+1])<.0001);
          if(ok)for(let k=0;k<segmentCount;k++)err=Math.max(err,delta(tube[k][0],path[k]),delta(tube[k][1],path[k+1]));
          return ok;
        });
        if(match<0)missing.push(i+1);else{used.add(match);total+=segmentCount;}
      }
      return {matched:used.size,segments:total,maxDeltaMm:err,missing};
    });
    console.log('3D WebGL',results);assert.equal(results.matched,271);assert.equal(results.segments,1524);
    await p.locator('#angles button').first().click();
    await p.locator('#assembly a[href="#L3-U2%208"]').evaluate(e=>e.click());
    assert.match(await p.innerText('#wire-inspector'),/MORSE_PREV ∧ NOT_MORSE ∧ NOT_PRESS_QD/);
    const links=await p.evaluate(()=>{
      const list=document.querySelectorAll('#changes a[href^="#W"]'),ids=new Set();
      for(const a of list){
        a.click();
        if(!document.querySelector('#wire-inspector h2')?.textContent.startsWith(a.hash.slice(1)+' '))throw Error(a.hash+' link mismatch');
        ids.add(a.hash);
      }
      return ids.size;
    });
    console.log('PULSE & changed wires',links);assert.equal(links,38);
    await p.locator('[data-studio=sim]').click();
    await p.selectOption('#scenario','eight');
    const scrub=n=>p.locator('#scrub').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))},n);
    await scrub(25);
    const info=()=>p.innerText('#monitor');
    assert.match(await info(),/S6 → S6[\s\S]*100 OVERLONG[\s\S]*101/);
    assert.equal(await p.locator('#scope path[data-trace]').count(),6);
    await scrub(26);
    assert.match(await info(),/S6 → S5[\s\S]*000 WAIT[\s\S]*101/);
    await p.click('#phase-read');
    assert.match(await info(),/S6 → S5[\s\S]*100 OVERLONG[\s\S]*110[\s\S]*101/);
    await p.click('#phase-read');
    const csv=async()=>{
      const [ev]=await Promise.all([p.waitForEvent('download'),p.locator('#rail-export').evaluate(e=>e.click())]);
      return fs.readFileSync(await ev.path(),'utf8');
    };
    const original=await csv();
    assert.equal(original.trim().split(/\r?\n/).length,267);
    assert.ok(original===fs.readFileSync('LAGUS3-eight-wire-cuts.csv','utf8'),'CSV not identical');
    const skipped=await p.locator('#rail-checks input').evaluateAll(boxes=>boxes.map(el=>{el.click();return el.value}));
    assert.equal(skipped.length,17);
    const reduced=(await csv()).trim().split(/\r?\n/);
    assert.equal(reduced.length,250);
    for(const w of skipped)assert.ok(!reduced.some(line=>new RegExp('\\b'+w+'\\b').test(line)));
    await p.locator('#rail-reset').evaluate(e=>e.click());
    assert.ok(original===await csv());assert.deepEqual(errors,[]);
    console.log('PASS Studio: 8th edge, next edge, six signals, split/continuous rails and CSV 266/249/266');
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
