/* Mouse interactions on unselected conductors, including perspective changes.
   Usage from x2: node tools/check-wire-picking.cjs [directory URL] [--touch]
   No browser hooks. Uses the same physical polylines as the static CSV check. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),url=require('node:url');
const phone=process.argv.includes('--touch');
const base=process.argv.slice(2).find(a=>a!=='--touch')||url.pathToFileURL(process.cwd()+'/').href;
const pause=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))));
async function locations(p,mode){
 return p.evaluate(mode=>{
  const g=document.querySelector('[data-el=scene]').getBoundingClientRect();
  const ext=[...SIX_PATHS.flat(),...[...SIX_MODEL.parts,...SIX_MODEL.obstacles.filter(p=>p.id.startsWith('socket-'))].flatMap(p=>[[p.x1,p.standoff||.3,p.z1],[p.x2,(p.height??4)+(p.standoff||0),p.z2]]),...SIX_MODEL.boards.flatMap(b=>[[b.x,-4,b.z],[b.x+165,0,b.z+55]])];
  const min=[0,1,2].map(i=>Math.min(...ext.map(q=>q[i]))),max=[0,1,2].map(i=>Math.max(...ext.map(q=>q[i])));
  const mid=min.map((u,i)=>(u+max[i])/2),dif=min.map((u,i)=>max[i]-u);
  const c=mode==='top'?1:Math.cos(-.39),s=mode==='top'?0:Math.sin(-.39),u=mode==='top'?0:Math.cos(1.18),v=mode==='top'?1:Math.sin(1.18);
  const x=[c,0,s],y=[-s*v,-u,c*v],span=a=>a.reduce((t,w,i)=>t+Math.abs(w)*dif[i],0);
  const scale=Math.min((g.width-34)/span(x),(g.height-40)/span(y));
  const dot=(a,pos)=>a.reduce((t,w,i)=>t+w*(pos[i]-mid[i]),0);
  const lines=SIX_PATHS.flatMap((ps,i)=>ps.slice(1).map((b,j)=>{
   const a=ps[j],ax=g.x+g.width/2+dot(x,a)*scale,ay=g.y+g.height/2+dot(y,a)*scale;
   const dx=(dot(x,b)-dot(x,a))*scale,dy=(dot(y,b)-dot(y,a))*scale,len=Math.hypot(dx,dy);
   return {ax,ay,dx,dy,len,i,j};
  }));
  return SIX_MODEL.wires.map((w,i)=>{
   const points=[];
   for(const a of lines)if(a.i===i&&a.len>1.7){
    for(const t of [.5,.24,.76,.4,.6,.12,.88]){
     const x=a.ax+a.dx*t,y=a.ay+a.dy*t;
     if(x<1||y<1||x>innerWidth-1||y>innerHeight-1)continue;
     let clearance=Math.min(16,a.len*t,a.len*(1-t));
     for(const b of lines){
      if(b.i===i)continue;
      const u=x-b.ax,v=y-b.ay;
      if(Math.abs(u)>Math.abs(b.dx)+clearance||Math.abs(v)>Math.abs(b.dy)+clearance)continue;
      const d=b.len?Math.max(0,Math.min(1,(u*b.dx+v*b.dy)/(b.len*b.len))):0;
      clearance=Math.min(clearance,Math.hypot(u-d*b.dx,v-d*b.dy));
     }
     points.push({x,y,clearance});
    }
   }
   return {id:w.id,expect:[w.id,w.net,w.fromLabel,w.toLabel],loose:!!w.loose,order:QD_ORDER.order.indexOf(i+1)+1,
     hints:points.sort((a,b)=>b.clearance-a.clearance).slice(0,8)};
  });
 },mode);
}
async function run(b,mode){
 const p=await b.newPage({viewport:phone?{width:390,height:874}:{width:1920,height:1300},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'}),errors=[];
 p.setDefaultTimeout(6500);
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(new URL('eight.html',base).href);
 await p.waitForSelector('[data-drawing]');
 await p.click('[data-mode='+mode+']');await p.click('[data-act=reset]');await pause(p);
 await p.locator('[data-el=scene]').evaluate(e=>e.scrollIntoView({block:'center'}));await pause(p);
 const all=await locations(p,mode);
 assert.equal(all.length,271);
 const misses=[],narrow=[];
 let hits=0,locks=0,alerts=0;
 for(const r of all){
  let ok=false,got=[];
  for(const a of r.hints){
   if(phone){
    await p.touchscreen.tap(a.x,a.y);await pause(p);
    const state=await p.evaluate(()=>[document.querySelector('#six-planner').dataset.space,document.querySelector('#wire-inspector h2')?.textContent?.split(' ')[0]]);
    if(state[0]!=='wire'||state[1]!==r.id){
     got.push(state);
     const other=p.locator('#near-wires [data-wirelink='+r.id+']');
     if(state[0]==='wire'&&await other.isVisible()){
      await other.tap();await pause(p);narrow.push(r.id);
     }else{
      if(state[0]!=='overview'){await p.keyboard.press('Escape');await pause(p)}
      continue
     }
    }
   }else{
    await p.mouse.move(a.x,a.y);await pause(p);
    const tip=await p.evaluate(()=>{const x=document.querySelector('#wire-peek');return x.hidden?'':x.innerText});
    if(!r.expect.every(s=>tip.includes(s))||tip.trim().split(/\s+/)[0]!==r.id){got.push(tip.slice(0,7));continue}
    if(a.clearance<1.8)narrow.push(r.id);
    await p.mouse.click(a.x,a.y);await pause(p);
   }
   hits++;
   const view=await p.evaluate(()=>{
    const sel=s=>document.querySelector('#wire-inspector '+s);
    return [sel('h2')?.textContent,sel('[data-end="0"]')?.innerText,sel('[data-end="1"]')?.innerText,sel('.wire-profile')?.dataset.wire,sel('.lock-row')?.textContent,sel('.short-bend')?.textContent];
   });
   assert.ok(view[0]?.startsWith(r.id+' ')&&view[0].includes(r.expect[1])&&view[1].includes(r.expect[2])&&view[2].includes(r.expect[3]),r.id+' click '+JSON.stringify(view));
   assert.equal(view[3]??null,r.loose?null:r.id,'level chart for '+r.id);
   assert.ok(view[4].includes('ลำดับ '+r.order));
   if(view[5]){alerts++;assert.ok(['W235','W250','W253'].includes(r.id));assert.match(view[5],/1\.6 /)}
   if(phone) {
    await p.locator('#unlock-wire').tap();await pause(p);
    await p.locator('[data-el=scene]').evaluate(e=>e.scrollIntoView({block:'center'}));
   } else await p.keyboard.press('Escape');
   await pause(p);
   locks++;ok=true;break;
  }
  if(!ok)misses.push([r.id,got]);
  if(misses.length>5)throw Error(mode+' missed '+JSON.stringify(misses));
  if(locks&&locks%50===0)console.log(mode,locks);
 }
 console.log(phone?'touch':'mouse',mode,JSON.stringify({hits,locks,alerts,misses,narrow,errors}));
 assert.deepEqual(misses,[]);assert.equal(locks,271);assert.equal(hits,271);assert.equal(alerts,3);assert.deepEqual(errors,[]);
 await p.close();
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const mode of ['top','orbit'])await run(browser,mode)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
