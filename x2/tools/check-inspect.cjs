// Interactive acceptance tests for the eight-board X2 page. Run from x2/.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require('playwright');
const base=process.argv[2]||require('node:url').pathToFileURL(process.cwd()+'/').href;
const destination=process.argv[3];
const pinRows=fs.readFileSync('QD-pins.csv','utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(','));
async function frames(p){await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))))}
async function save(p,name){
  if(!destination)return;
  fs.mkdirSync(destination,{recursive:true});
  await p.screenshot({path:path.join(destination,name+'.png')});
}
async function aim(p,mode){
  await frames(p);
  // Preserve the active camera, derive coordinates independently from the unselected top drawing.
  const a=await p.evaluate(()=>{
    const node=document.querySelector('[data-el=scene]'),box=node.getBoundingClientRect();
    const paths=[...node.querySelectorAll('[data-drawing] path[data-w=W168]')];
    const closest=paths.map(l=>[l,l.getTotalLength()]).sort((a,b)=>b[1]-a[1])[0];
    const q=closest[0].getPointAtLength(closest[1]*.44);
    return [q.x,q.y,box.width/2,box.height/2,box.x,box.y,closest[1]/30.48];
  });
  if(mode==='top')return {x:a[0]+a[4],y:a[1]+a[5]};
  // Take a real unselected SVG projection (fallback path) or derive the orthographic camera.
  await p.click('[data-mode=orbit]');await frames(p);
  return p.evaluate(()=>{
    const g=document.querySelector('[data-el=scene]').getBoundingClientRect();
    const ext=[...SIX_PATHS.flat(),...[...SIX_MODEL.parts,...SIX_MODEL.obstacles.filter(p=>String(p.id).startsWith('socket-'))].flatMap(p=>[[p.x1,p.standoff||.3,p.z1],[p.x2,(p.height??4)+(p.standoff||0),p.z2]]),...SIX_MODEL.boards.flatMap(b=>[[b.x,-4,b.z],[b.x+165,0,b.z+55]])];
    const min=[0,1,2].map(i=>Math.min(...ext.map(q=>q[i]))),max=[0,1,2].map(i=>Math.max(...ext.map(q=>q[i])));
    const mid=min.map((u,i)=>(u+max[i])/2),dif=min.map((u,i)=>max[i]-u);
    const c=Math.cos(-.39),s=Math.sin(-.39),u=Math.cos(1.18),v=Math.sin(1.18);
    const x=[c,0,s],y=[-s*v,-u,c*v],span=a=>a.reduce((t,w,i)=>t+Math.abs(w)*dif[i],0);
    const scale=Math.min((g.width-34)/span(x),(g.height-40)/span(y));
    const pos=SIX_PATHS[167][7].map((val,j)=>val*.56+SIX_PATHS[167][8][j]*.44);
    const dot=a=>a.reduce((t,w,i)=>t+w*(pos[i]-mid[i]),0);
    return {x:g.x+g.width/2+dot(x)*scale,y:g.y+g.height/2+dot(y)*scale};
  });
}
(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 for(const width of [1440,390]){
  const phone=width===390,p=await b.newPage({viewport:{width,height:phone?874:945},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  p.setDefaultTimeout(12000);
  await p.goto(new URL('eight.html',base).href);
  await p.waitForSelector('[data-drawing]');
  assert.equal(await p.locator('#wire-peek').count(),1,'Hover preview missing');
  await save(p,'overview-'+width);
  const lookup=async id=>{
    await p.fill('#lookup',id);await p.press('#lookup','Enter');await frames(p);
  };
  for(const mode of ['top','orbit']){
    await p.click('[data-mode=top]');await p.click('[data-act=reset]');
    const {x,y}=await aim(p,mode);
    if(!phone){
      await p.mouse.move(x,y);await frames(p);
      const tip=await p.innerText('#wire-peek');
      for(const val of ['W168','X2','L3 j14','L2 h30','L3-U1','QD','L2-U2','6A']) assert.ok(tip.includes(val),mode+': '+val+' in '+tip);
      await save(p,'hover-'+mode);await p.mouse.click(x,y);
    }else await p.touchscreen.tap(x,y);
    await frames(p);
    const id=await p.textContent('#wire-inspector h2');
    if(!id.includes('W168') && phone)await p.locator('#near-wires [data-wirelink=W168]').evaluate(e=>e.click());
    assert.ok((await p.textContent('#wire-inspector h2')).includes('W168'),JSON.stringify({mode,width,id,x,y}));
    assert.equal(await p.getAttribute('[data-mode='+mode+']','aria-pressed'),'true');
    assert.equal(await p.isVisible('#wire-peek'),false);
    await save(p,'guide-'+mode+width);
    if(phone)await p.click('#unlock-wire');else await p.keyboard.press('Escape');
    await frames(p);
    assert.equal(await p.getAttribute('#six-planner','data-space'),'overview');
  }
  assert.equal(await p.locator('#x2-overlap tbody tr').count(),4);
  if(!phone){
    await p.click('[data-mode=top]');await p.click('[data-act=reset]');await frames(p);
    // Target the middle of each surviving overlap and the new crossing at R4 (pitch units).
    // W173/W185 used to coincide in R2. Their old hit coordinate is empty in this layout.
    const samples=[[101.5,79,245,163],[79,84,230,235],[83,82.5,253,250],[77,80,243,239],[78,79,242,238]];
    for(const [x,z,front,back] of samples){
      await p.click('[data-act=reset]');await frames(p);
      const c=await p.evaluate(([x,z])=>{
        const scene=document.querySelector('[data-el=scene]'),rect=scene.getBoundingClientRect();
        const m=[...scene.querySelectorAll('[data-drawing] use')].map(u=>u.transform.baseVal.getItem(0).matrix).sort((a,b)=>a.e+a.f-b.e-b.f)[0];
        return [rect.left+m.e+x*2.54*m.a,rect.top+m.f+z*2.54*m.d];
      },[x,z]);
      await p.mouse.move(...c);await frames(p);
      assert.equal(await p.getAttribute('#wire-peek','data-id'),'W'+front,'front wire W'+front+' at overlap with W'+back);
      await p.mouse.click(...c);await frames(p);
      const more=p.locator('#near-wires details:not([open]) summary');
      if(await more.count())await more.click();
      await p.click('#near-wires [data-wirelink=W'+back+']');await frames(p);
      assert.ok((await p.textContent('#wire-inspector h2')).startsWith('W'+back+' '));
      assert.equal(await p.locator('#near-wires [data-wirelink=W'+front+']').count(),1);
      await p.keyboard.press('Escape');await frames(p);
    }
    console.log('PASS top-view picking on four overlaps and the W230/W235 crossing, including lower wires');
  }
  await p.click('[data-studio=sim]');await p.selectOption('#scenario','eight');
  await p.locator('#scrub').evaluate(el=>{el.value=25;el.dispatchEvent(new Event('input'))});
  await p.click('[data-mode=top]');await p.click('[data-act=reset]');await frames(p);
  const watched=await p.innerText('#monitor');
  const where=await aim(p,'top');
  // Reusing a camera during playback must not keep a hidden wire selectable.
  const filterBy=async value=>{
    await p.locator('[data-el=search]').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},value);
    await frames(p);
  };
  if(!phone){
    await p.mouse.move(where.x,where.y);await frames(p);
    assert.equal(await p.getAttribute('#wire-peek','data-id'),'W168');
    assert.ok(await p.locator('path.sx-flow').count()>0);
    await filterBy('W271');
    assert.ok(await p.locator('[data-drawing] path[data-w=W271]').count()>0);
    await p.mouse.move(where.x+1,where.y);await p.mouse.move(where.x,where.y);await frames(p);
    assert.equal(await p.locator('#wire-peek:visible').count(),0,'stale hover on filtered wire');
    assert.equal(await p.locator('path.sx-flow').count(),0,'simulation highlights outside filter');
    await p.mouse.click(where.x,where.y);await frames(p);
    assert.equal(await p.getAttribute('#six-planner','data-space'),'sim','click on a hidden lead changed view');
    await filterBy('');
  }
  if(!phone)await p.mouse.click(where.x,where.y);else await p.touchscreen.tap(where.x,where.y);
  await frames(p);
  assert.equal(await p.getAttribute('#six-planner','data-space'),'wire','tap to inspect during simulation');
  await p.click('#unlock-wire');await frames(p);
  assert.equal(await p.getAttribute('#six-planner','data-space'),'sim','return to same simulation');
  assert.equal(await p.innerText('#monitor'),watched);
  await p.click('[data-studio=overview]');await frames(p);
  await lookup('W222');assert.match(await p.innerText('#wire-inspector'),/C-IN[\s\S]*3 มม/);
  await lookup('W138');assert.match(await p.innerText('#wire-inspector'),/PA8/);
  assert.equal(await p.locator('#bend').count(),0);
  await lookup('W271');assert.match(await p.innerText('#wire-inspector'),/74LS11/);
  await p.click('#unlock-wire');await p.click('[data-mode=top]');await frames(p);
  const r=await p.locator('[data-el=scene]').boundingBox();
  await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();
  await p.mouse.move(r.x+r.width/2+55,r.y+r.height/2+60,{steps:3});await p.mouse.up();await frames(p);
  assert.equal(await p.getAttribute('#six-planner','data-space'),'overview','panning must not open guide');
  assert.equal(await p.locator('#x2-delta tbody tr').count(),96);
  const jobs=[['W250',177],['W253',178],['W235',216],['W230',217],['W224',226]];
  assert.deepEqual(await p.locator('#r4-jobs b').allTextContents(),jobs.map(j=>j[0]));
  await p.click('#bend-checks a[href="#r4a"]');
  for(const [id,step] of jobs){
    await frames(p);
    assert.equal(await p.inputValue('#group'),'r4a');
    assert.equal(await p.getAttribute('.wire-profile','data-wire'),id);
    assert.ok((await p.innerText('.lock-row')).includes('ลำดับ '+step));
    await p.click('#forward');
  }
  assert.equal(await p.getAttribute('.wire-profile','data-wire'),'W250');
  await p.selectOption('#group','');await p.click('#unlock-wire');
  await p.click('[data-mode=top]');await lookup('W168');await frames(p);
  assert.equal(await p.locator('[data-terminal-tag]').count(),2);
  assert.equal(await p.locator('[data-terminal-strip]').count(),2);
  const marked=await p.locator('#total').textContent();
  await filterBy('W271');
  assert.equal(await p.locator('#done').count(),0,'a filtered-out lead must not remain markable');
  assert.equal(await p.locator('[data-el=wire]').inputValue(),'');
  assert.equal(await p.locator('[data-terminal-tag]').count(),0);
  await p.locator('[data-el=wire]').evaluate(e=>{e.value='W271';e.dispatchEvent(new Event('change'))});
  await frames(p);
  assert.match(await p.innerText('#wire-inspector h2'),/^W271 /);
  await p.locator('[data-el=wire]').evaluate(e=>{e.value='';e.dispatchEvent(new Event('change'))});
  await frames(p);
  assert.equal(await p.locator('#done').count(),0);
  assert.equal(await p.locator('#total').textContent(),marked);
  await filterBy('');await lookup('W168');
  await p.click('#unlock-wire');await frames(p);
  assert.equal(await p.locator('#power-check tbody [data-package]').count(),24);
  assert.equal(await p.locator('#signal-check tbody tr').count()>=12,true);
  assert.equal(await p.locator('#render-set [data-render]').count(),9);
  await p.locator('#render-set').scrollIntoViewIfNeeded();
  for(const id of ['angle','top','detail','side','inputs','bridge','decoder','right-four','power']){
    await p.click('[data-render="'+id+'"]');
    await p.locator('#render-set figure img').evaluate(a=>a.decode());
    assert.equal(await p.locator('#render-set figure img').evaluate(a=>a.naturalWidth>1000),true);
  }
  await save(p,'gallery-'+width);
  await p.click('#render-zoom');assert.ok(await p.isVisible('#render-lightbox[open]'));await p.click('#render-close');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(!phone){
    const summary=await p.evaluate(rows=>{
      let contacts=0,loose=0,links=0;
      const select=document.querySelector('[data-el=wire]'),guide=document.querySelector('#wire-inspector');
      for(const w of SIX_MODEL.wires){
        select.value=w.id;select.dispatchEvent(new Event('change'));
        const points=guide.querySelectorAll('button.point');
        if(points.length!==2||!guide.querySelector('h2').textContent.startsWith(w.id+' '))throw Error('guide '+w.id);
        for(const [k,key] of ['from','to'].entries()){
          const text=points[k].textContent,strip=w[key+'Strip'];
          if(!text.includes(w[key+'Label']))throw Error('contact '+w.id);
          for(const [id,,number,,fn,net] of rows){
            const pin=SIX_MODEL.parts.find(p=>p.id===id).pins.find(v=>v.label===number);
            if(strip===pin.strip){
              if(net!==w.net||!text.includes(id+' ขา '+number+' '+fn))throw Error(w.id+' '+strip+' '+id+' '+text);
              links++;
            }
          }
          contacts++;
        }
        if(w.loose){loose++;if(guide.querySelector('#bend'))throw Error('cut a loose wire')}
      }
      return {contacts,loose,links};
    },pinRows);
    assert.equal(summary.contacts,542);assert.equal(summary.loose,5);assert.ok(summary.links>=300);
    console.log('Endpoints, loose leads and chip-pin annotations',summary);
    await p.evaluate(()=>{localStorage.removeItem('lagus3-eight-x2r2-r4a');localStorage.setItem('lagus3-eight-x2r2-2412',JSON.stringify(SIX_MODEL.wires.map(w=>w.id)))});
    await p.reload();await p.waitForSelector('[data-drawing]');
    const missing=await p.evaluate(()=>[...document.querySelectorAll('[data-id] input:not(:checked)')].map(e=>e.closest('[data-id]').dataset.id).sort());
    assert.deepEqual(missing,await p.evaluate(()=>[...X2_RECHECK].sort()));assert.equal(missing.length,96);
    for(const key of ['lagus3-eight-x2r2','lagus3-eight-wire22-8f','lagus3-eight-x2r2-3112','lagus3-eight-x2r2-r4a']){
      await p.evaluate(key=>{localStorage.clear();localStorage.setItem(key,JSON.stringify(SIX_MODEL.wires.map(w=>w.id)))},key);
      await p.reload();await p.waitForSelector('[data-drawing]');
      const gaps=await p.evaluate(()=>[...document.querySelectorAll('[data-id] input:not(:checked)')].map(e=>e.closest('[data-id]').dataset.id).sort());
      if(key==='lagus3-eight-x2r2-3112'){
        await p.click('[data-studio=wire]');
        await p.click('#notice a[href="#r4-refit"]');
        assert.equal(await p.locator('#r4-refit').evaluate(e=>e.open),true);
        assert.match(await p.innerText('#r4-refit'),/W171.*218.*W269.*266/s);
      }
      assert.deepEqual(gaps,await p.evaluate(key=>key==='lagus3-eight-x2r2'?[...new Set([...X2_RECHECK_2412,...X2_RECHECK])].sort():key==='lagus3-eight-wire22-8f'?[...SIX_REVISED_WIRES].sort():key==='lagus3-eight-x2r2-3112'?['W224','W230','W235','W250','W253']:[],key));
    }
  }
  assert.deepEqual(errors,[]);console.log('PASS',width,'2D + 3D, gestures, guides, migration (desktop), 9 renders, power and probes');await p.close();
 }
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
