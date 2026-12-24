// Check each rendered target and follow the distinct DIP links to the eight-board model.
const fs=require('fs'),{chromium}=require('playwright'),assert=require('node:assert/strict');
async function board(b,site,refs){
 const p=await b.newPage({viewport:{width:1360,height:900}}),errs=[];
 p.on('pageerror',e=>errs.push(e.message));
 p.on('response',r=>{if(r.status()>=400)errs.push(r.status()+' '+r.url())});
 const pins=fs.readFileSync(require('path').join(__dirname,'../QD-pins.csv'),'utf8').trim().split(/\r?\n/).slice(1).map(line=>line.split(','));
 await p.goto(new URL('eight.html#L3-U1%2011',site).href,{waitUntil:'networkidle'});
 await p.waitForFunction(()=>document.getElementById('wire-inspector')?.innerText.includes('L3-U1'));
 const check=await p.evaluate(async({refs,pins})=>{
   const bad=[],seen=new Set();
   for(const ref of refs){
     const [chip,pin]=ref.split(' ');
     const [,,n,hole,signal,name]=pins.find(a=>a[0]===chip&&a[2]===pin);
     let promise=null;
     if(decodeURIComponent(location.hash.slice(1))!==ref){
      promise=new Promise(resolve=>addEventListener('hashchange',resolve,{once:true}));
      location.hash=encodeURIComponent(ref);await promise;
     }
     const title=document.querySelector('#wire-inspector h2')?.innerText;
     const sub=document.querySelector('#wire-inspector h3')?.innerText;
     const net=document.querySelector('#wire-inspector b')?.innerText;
     if(!title?.startsWith(chip)||sub!=='ขา '+n+' '+signal+' · '+hole||net!==name)bad.push([ref,title,sub,hole,signal,net,name]);
     seen.add(chip);
   }
   return {bad,chips:seen.size}
 },{refs,pins});
 console.log('links',refs.length,'chips',check.chips,'failed',check.bad.length,'errors',errs,'examples',check.bad.slice(0,3));
 assert.equal(check.chips,24);assert.deepEqual(check.bad,[]);assert.deepEqual(errs,[]);
 await p.close();

}
(async()=>{const base=process.argv[2] || require('url').pathToFileURL(require('path').join(__dirname,'../index.html')).href,out=process.argv[3];
 if(out)fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  for(const width of [1440,390]){
   const p=await b.newPage({viewport:{width,height:910},hasTouch:width<600,isMobile:width<600});
   const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
   await p.goto(base+'#tab-woner',{waitUntil:'networkidle'});
   await p.locator('#diagramWindow').evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
   const result=await p.evaluate(()=>{
    const $=id=>document.getElementById(id),svg=$('diagramImg');
    const parts=[...LAGUS3_DATA.symbols,...LAGUS3_DATA.pins],fail=[],totals={};
    function test(x,y,target,kind){
     const pt=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM()),t=document.elementFromPoint(pt.x,pt.y);
     const evt=new PointerEvent('pointermove',{bubbles:true,clientX:pt.x,clientY:pt.y,pointerType:'mouse',pointerId:1});
     t.dispatchEvent(evt);
     const got=$('qTip').hidden?'empty':$('qTip').querySelector('b').textContent.trim();
     const valid=kind==='crossing'?target.every(n=>got.split(' ').includes(n)):target.some(n=>got.split(' ').includes(n));
     if(!valid)fail.push([kind,x,y,target[0],got,t.tagName,t.id,t.getAttribute('data-object'),t.closest('g[data-object]')?.dataset.object]);
     totals[kind]=(totals[kind]||0)+1;
    }
    function part(s){$('gateSelect').value=parts.indexOf(s);$('gateSelect').dispatchEvent(new Event('change'))}
    const refs=new Set();
    for(const s of parts){
      const id=s.inst||s.name;part(s);
      const [x,y,r,d]=s.rect;
      test((x+r)/2,(y+d)/2,[id],'body');
      for(const [k,[a,b]]of Object.entries(QuartusDrawing.ports[id]))test(a,b,[k?id+'.'+k:id],'pin');
      for(const a of document.querySelectorAll('#gateInfo a[href^="eight.html"]'))refs.add(decodeURIComponent(a.hash.slice(1)));
      for(const [k,a,b]of QuartusDrawing.labels[id])if(k in QuartusDrawing.ports[id])test(a,b,[id+'.'+k],'label');
    }
    // Centre the test camera over each segment and crossing without altering a single wire.
    for(const n of BDF_NETS){
      for(const i of n.segments){
        const [x,y,r,d]=LAGUS3_DATA.connectors[i];
        const dx=(x+r)/2,dy=(y+d)/2;
        focus(dx,dy);
        const allowed=[n.name,n.driver,...n.sinks];
        test(dx,dy,allowed,'segment');
      }
    }
    const map=[];for(const n of BDF_NETS)for(const j of n.segments)map[j]=n.name;
    function focus(dx,dy){const c=$('diagramWindow').getBoundingClientRect();svg.setAttribute('viewBox',[dx-c.width/8,dy-c.height/8,c.width/4,c.height/4].join(' '))}
    for(let [i,[x,y,u,v]] of LAGUS3_DATA.connectors.entries())if(y===v)for(let [j,[a,b,c,d]] of LAGUS3_DATA.connectors.entries())if(a===c&&Math.min(x,u)<a&&Math.max(x,u)>a&&Math.min(b,d)<y&&Math.max(b,d)>y&&map[i]!==map[j]){
     focus(a,y);test(a,y,[map[i],map[j]],'crossing')
    }
    for(const [a,b]of LAGUS3_DATA.junctions){focus(a,b);const s=LAGUS3_DATA.connectors.findIndex(([x,y,r,d])=>x===a&&y===b||r===a&&d===b);test(a,b,[map[s]],'junction')}
    return {fail,totals,refs:[...refs]};
   });
   console.log(width,result.totals, 'bad',result.fail.length,'links',result.refs.length,'errors',errors);
   if(result.fail.length)console.log(JSON.stringify(result.fail.slice(0,5)));
   assert.deepEqual(result.totals,{body:71,pin:243,label:68,segment:379,crossing:275,junction:81});
   assert.equal(result.refs.length,222);
   if(out)fs.writeFileSync(out+'/'+width+'-hits.json',JSON.stringify(result,null,2));
   if(errors.length||result.fail.length)process.exitCode=1;
   await p.close();
   if(width===1440)await board(b,base,result.refs);
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
