// Run from x2/ with Playwright and Chrome. An optional URL checks the live site.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const home=process.argv[2]||require('node:url').pathToFileURL(require('node:path').join(__dirname,'../index.html')).href;
const captures=process.argv[3];
const fs=require('node:fs');
if(captures)fs.mkdirSync(captures,{recursive:true});
// Touchscreen gestures on the same Chrome surface as the hit tests.
async function gesture(p){
 const scene=p.locator('#diagramWindow');
 const z=()=>p.evaluate(()=>{const v=document.getElementById('diagramImg').getScreenCTM();return [v.a,v.e,v.f]});
 const client=await p.context().newCDPSession(p);
 const box=await scene.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 const send=(type,...coords)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:coords.map(([x,y],id)=>({x,y,id,radiusX:3,radiusY:3,force:.5}))});
 const [a]=await z();
 await send('touchStart',[x-42,y],[x+42,y]);
 for(const i of [52,62,72,84])await send('touchMove',[x-i,y],[x+i,y]);
 await send('touchEnd');
 const [scale,l,t]=await z();
 assert(Math.abs(scale/a-2)<.035,'pinch zoom: '+scale/a);
 await send('touchStart',[x,y]);
 for(const i of [16,32,48,64,80])await send('touchMove',[x+i,y-i/2]);
 await send('touchEnd');
 const [,left,top]=await z();assert(Math.abs(left-l-80)<2&&Math.abs(top-t+40)<2,'pan');
 assert.equal(await p.locator('#wirePicker').inputValue(),'');
 // Check the very next tap after the drag.
 await p.locator('[data-view="safe"]').tap();
 await p.waitForFunction(()=>document.querySelector('[data-view="safe"]').getAttribute('aria-pressed')==='true');
 await p.locator('#qLandmarks [data-landmark=D0]').tap();
 assert.match(await p.locator('#gateInfo h2').innerText(),/^D0/);
 await p.locator('#qJump').tap();await p.locator('[data-socket="D0.IN1"]').tap();
 assert.equal(await p.locator('#wirePicker').inputValue(),'X2');
 await p.locator('#qJump').tap();await p.locator('#wirePath [data-pin="PRESS_NOT.IN"]').tap();
 assert.match(await p.locator('#gateInfo h2').innerText(),/^PRESS_NOT/);
 await client.detach();
}
async function check(browser,width){
 const touch=width<600, p=await browser.newPage({viewport:{width,height:940},hasTouch:touch,isMobile:touch});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 p.setDefaultTimeout(9000);
 await p.goto(home+'#tab-woner',{waitUntil:'load'});
 const $=s=>p.locator(s);
 const snap=async tag=>{if(captures)await p.screenshot({path:captures+'/'+width+'-'+tag+'.png'})};
 const center=()=>$('#diagramWindow').evaluate(n=>n.scrollIntoView({behavior:'instant',block:'center'}));
 // Inspect by physical BDF coordinates. A misplaced or mouse-transparent drawing must fail.
 const point=async (x,y)=>$('#diagramImg').evaluate((el,[x,y])=>{
  if(el instanceof SVGSVGElement){const pt=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return [pt.x,pt.y]}
  const r=el.getBoundingClientRect();return [r.x+(x-130)*r.width/3640,r.y+(y+75)*r.height/3000]
 },[x,y]);
 const pick=async (x,y)=>{const xy=await point(x,y);const bounds=await $('#diagramWindow').boundingBox();
  assert(xy[0]>=bounds.x&&xy[0]<bounds.x+bounds.width&&xy[1]>=bounds.y&&xy[1]<bounds.y+bounds.height,'tap must be inside the diagram');
  if(touch)await p.touchscreen.tap(...xy);else await p.mouse.click(...xy)};
 await $('#gateSelect').selectOption({label:'PRESS_COUNT · 74161'});
 await center();await snap('open');
 if(!touch){
  await p.mouse.move(...await point(3316,986));
  const summary=await p.locator('#diagramWindow [role=tooltip]:visible').allTextContents();
  assert.match(summary.join(' '),/PRESS_COUNT.*(นับ|กด)/s,'Hovering the 74161 body should identify the counter and its job');
 }
 await pick(3256,1016);
 assert.equal(await $('#wirePicker').inputValue(),'X2','PRESS_COUNT.QD must trace X2 before the inverter');
 const line=await $('#wirePath').innerText();
 for(const pin of ['PRESS_COUNT.QD','D0.IN1','D2.IN1','PRESS_NOT.IN'])assert.ok(line.includes(pin),pin);
 assert.ok(!line.includes('D1.IN1'),'D1 uses the inverted branch');
 await snap('QD');
 await $('#qFitWire').click({timeout:1500});
 const view=await $('#diagramWindow').boundingBox();
 for(const [x,y] of [[3256,1016],[2832,1056],[2208,1448],[2208,2336],[3112,1120]]){
  const [a,b]=await point(x,y);
  assert(a>view.x&&a<view.x+view.width&&b>view.y&&b<view.y+view.height,'fit wire at '+x+','+y)
 }
 await snap('branch');
 // The leader for PRESS_COUNT must not point through the other 74161.
 assert.ok(await $('#diagramImg').evaluate(svg=>{
  for(const [source,target] of [['PRESS_COUNT','[data-object="PAUSE_COUNT"] .q-area'],['PRESS_NOT','[data-landmark="PRESS_COUNT"] rect']]){
   const line=svg.querySelector('[data-landmark="'+source+'"] line');
   if(!line)return false;
   const r=svg.querySelector(target).getBoundingClientRect(),m=line.getScreenCTM();
   for(let i=0;i<=20;i++){
    const {x,y}=line.getPointAtLength(i*line.getTotalLength()/20).matrixTransform(m);
    if(x>r.left&&x<r.right&&y>r.top&&y<r.bottom)return false;
   }
  }
  return true
 }),'ambiguous PRESS_COUNT leader at '+width);
 await $('#qBack').click();
 assert.equal(await $('#wirePicker').inputValue(),'X2');
 await $('#wirePath [data-pin="PRESS_NOT.IN"]').click();
 assert.match(await $('#gateNote').innerText(),/PRESS_NOT/);
 await center();await pick(3160,1120);
 assert.equal(await $('#wirePicker').inputValue(),'NOT_PRESS_QD');
 for(const pin of ['PRESS_COUNT.ENP','PRESS_COUNT.ENT','D1.IN1','RELEASE_PULSE.IN3'])assert.ok((await $('#wirePath').innerText()).includes(pin),pin);
 await $('#wirePath [data-pin="D1.IN1"]').click();
 assert.match(await $('#gateNote').innerText(),/D1/);
 await center();await pick(2240,1896);
 const detail=await $('#gateInfo').innerText();
 assert.match(detail,/AND2/);assert.match(detail,/NOT_PRESS_QD/);assert.match(detail,/B1.OUT/);assert.match(detail,/STATE_FF.2D/);
 assert.match(detail,/D1\.OUT/);
 await snap('D1');
 for(const [i,kind] of [[0,'OR2'],[1,'AND2'],[2,'OR2']]){
  const n='D'+i+'.OUT';
  await $('[data-track="'+n+'"]').click();
  assert.equal(await $('#wirePicker').inputValue(),n);
  assert.ok((await $('#wirePath').innerText()).includes('STATE_FF.'+(i+1)+'D'));
  await $('#wirePath [data-pin="'+n+'"]').click();
  assert.equal(await $('#gateInfo h2').innerText(),'D'+i);assert.match(await $('#gateInfo').innerText(),new RegExp(kind));
  assert.ok((await $('#gateInfo').innerText()).includes('ขาออกของเกต D'+i));
 }
 // Removing the contact highlights, keyboard operation, clear, or zoom-at-point would break this flow.
 await $('#gateSelect').selectOption({label:'PRESS_COUNT · 74161'});
 await center();
 await pick(3256,968);
 assert.match(await $('#gateInfo').innerText(),/QA/);
 assert.match(await $('#gateInfo').innerText(),/ไม่(ได้)?(ต่อ|ใช้)|เว้นขา/);
 await pick(3235,1016);
 assert.equal(await $('#wirePicker').inputValue(),'X2','click between terminals');
 assert.match(await $('#gateInfo').innerText(),/L3-U1.*11/s);
 await p.keyboard.press('Escape');
 assert.equal(await $('#wirePicker').inputValue(),'');
 const zoom=()=>$('#diagramImg').evaluate(n=>n.getScreenCTM().a);
 const z=await zoom();
 await $('#bdfPlus').click();assert.ok(await zoom()>z);
 await $('#bdfMinus').click();
 await $('#fitCircuit').click();
 const [x0,y0]=await point(140,0),[x1,y1]=await point(3760,2900),r=await $('#diagramWindow').boundingBox();
 assert.ok(x0>=r.x-1&&y0>=r.y-1&&x1<=r.x+r.width+1&&y1<=r.y+r.height+1,'fit all including LEDs');
 await snap('all');
 await $('#gateSelect').selectOption({label:'STATE_DECODER · 74138'});
 await center();await pick(600,992);
 assert.equal(await $('#wirePicker').inputValue(),'STATE_DECODER.Y6N');
 assert.match(await $('#gateInfo').innerText(),/L4-U2.*9/s);
 await $('#wirePath [data-pin="S6_N.IN"]').click();
 assert.match(await $('#gateNote').innerText(),/S6_N/);
 // A crossover carries two separate nets. A click exactly at it must offer both axes.
 await $('#gateSelect').selectOption({label:'STATE_DECODER · 74138'});
 await center();await pick(608,872);
 assert.equal(await $('#wirePicker').inputValue(),'STATE_GND.1','enable strap along the edge of 74138');
 await $('#gateSelect').selectOption({label:'PRESS_COUNT · 74161'});
 await center();
 if(!touch){
  await pick(3528,936);
  assert.deepEqual((await $('#qCross button[data-cross]').allTextContents()).map(s=>s.trim().split(' ').pop()).sort(),['CLK','LOGIC_HIGH.1']);
  await $('#qCross [data-cross="LOGIC_HIGH.1"]').click();assert.equal(await $('#wirePicker').inputValue(),'LOGIC_HIGH.1');
  await pick(3528,936);await $('#qCross [data-cross="CLK"]').click();assert.equal(await $('#wirePicker').inputValue(),'CLK');
 }
 await $('#gateSelect').selectOption({label:'PRESS_COUNT · 74161'});
 await $('#caseSelect').selectOption('eight');
 const qd=async()=>p.locator('#qLevels text[data-terminal="PRESS_COUNT.QD"]').allTextContents();
 assert.deepEqual(await qd(),['1'],'stage shows QD high before the register accepts the overlong');
 assert.deepEqual(await p.locator('#qLevels text[data-terminal="PRESS_COUNT.QC"]').allTextContents(),['0']);
 assert.match(await $('#bitReadout').innerText(),/100[\s\S]*101[\s\S]*110/,'after press 8 X=100, D=101, Q=110');
 await $('#caseNext').click();
 assert.match(await $('#bitReadout').innerText(),/100[\s\S]*101[\s\S]*110/,'release, before sampling');
 await $('#caseNext').click();
 assert.match(await $('#bitReadout').innerText(),/000[\s\S]*101[\s\S]*101/,'Trap clocked after release');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 assert.deepEqual(await qd(),['0'],'after release was sampled the press counter clears');
 await snap('values');

 await $('#caseSelect').selectOption('');
 // At overview scale the two AND2s must be distinguishable without zooming.
 const labels=async()=>$('#qLandmarks text:visible').allTextContents();
 const caption=async(id)=>$('[data-object="'+id+'"] :is(.q-kind,.q-id,.q-mini):visible, [data-landmark="'+id+'"] text:visible').allTextContents();
 const switchTo=async name=>{
  const button=p.getByRole('button',{name,exact:true});
  if(touch)await button.tap();else await button.click();
  assert.equal(await button.getAttribute('aria-pressed'),'true');
 };
 await $('[data-view="timing"]').click();
 for(const gate of ['DASH_PULSE','DOT_PULSE']){
  assert.ok((await labels()).includes(gate),'missing readable '+gate+' in timing view');
  assert.ok((await $('[data-landmark="'+gate+'"] text').boundingBox()).height>=10);
 }
 const viewBox=()=>$('#diagramImg').getAttribute('viewBox');
 await $('#fitCircuit').click();
 for(const id of ['DASH_PULSE','DOT_PULSE','PRESS_COUNT','PAUSE_COUNT'])
  assert.ok((await labels()).includes(id),'missing '+id+' at fit-all');
 await $('[data-view="timing"]').click();
 const timing=await viewBox();
 await switchTo('ชนิดเกต/IC');
 assert.equal(await viewBox(),timing);
 for(const gate of ['DASH_PULSE','DOT_PULSE'])assert.deepEqual(await caption(gate),['AND2']);
 assert.deepEqual(await caption('PRESS_COUNT'),['74161']);
 await $('#wirePicker').selectOption('PULSE');
 await $('#qFitWire').click();
 const trace=await viewBox();
 await switchTo('ชื่อในวงจร');
 assert.equal(await viewBox(),trace);
 assert.equal(await $('#wirePicker').inputValue(),'PULSE');
 assert.deepEqual(await caption('DOT_PULSE'),['DOT_PULSE']);
 await $('#gateSelect').selectOption({label:'DASH_PULSE · AND2'});
 assert.deepEqual(await caption('DASH_PULSE'),['DASH_PULSE']);
 await switchTo('ชนิดเกต/IC');
 assert.deepEqual(await caption('DASH_PULSE'),['AND2']);
 await p.reload({waitUntil:'load'});
 assert.equal(await p.getByRole('button',{name:'ชนิดเกต/IC',exact:true}).getAttribute('aria-pressed'),'true');
 await $('[data-view="timing"]').click();
 assert.deepEqual(await caption('DOT_PULSE'),['AND2']);
 await switchTo('ชื่อในวงจร');
 for(const v of ['timing','decode','logic','safe','state','led','full','memory']){
  await p.click('#qDesk [data-view="'+v+'"]');
  assert(!await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1));
  if(v==='led'){
   const route=await p.locator('#qLeads path').evaluateAll(paths=>paths.map(el=>el.getAttribute('d')).join(' '));
   for(const edge of ['760 2768','1000 2768','744 2840','1000 2840'])assert(route.includes(edge),edge);
   for(const unrelated of ['1056 1488','1064 1632','1056 2536'])assert(!route.includes(unrelated),'LED shortcut should not emphasize '+unrelated)
  }
  if(v==='safe'){
   for(const line of ['X2','NOT_PRESS_QD']){
    assert(await p.evaluate(k=>{
     const path=document.querySelector('#qWires path[data-bus="'+k+'"]').getAttribute('d');
     return [...document.querySelectorAll('#qLeads path')].some(a=>a.getAttribute('d')===path)
    },line),'X2 → D view must highlight '+line);
   }
  }
  const all=await p.locator('#qLandmarks text').allTextContents();
  assert.ok(all.length||await zoom()>=1.08,'map has readable landmarks '+v);
 }
 await $('#qExpand').click();assert.ok(await $('#qDesk').evaluate(el=>el.getBoundingClientRect().width>=innerWidth-3));
 await p.keyboard.press('Escape');assert.equal(await $('#qExpand').getAttribute('aria-pressed'),'false');
 await $('#qCenter').click();
 await center();
 if(!touch){
  const pos=await point(3316,640);
  await p.mouse.move(...pos);await p.mouse.down();await p.mouse.move(pos[0]+90,pos[1]+45,{steps:8});await p.mouse.up();
  const moved=await point(3316,640);
  assert(Math.abs(moved[0]-pos[0]-90)<2&&Math.abs(moved[1]-pos[1]-45)<2,'drag offsets');
  const before=await zoom();
  await p.mouse.wheel(0,-110);
  await p.waitForFunction(z=>document.getElementById('diagramImg').getScreenCTM().a>z,before);
  const pinned=await point(3316,640);
  assert(Math.abs(pinned[0]-moved[0])<3&&Math.abs(pinned[1]-moved[1])<3,'zoom at cursor');
  await $('#diagramWindow').focus();await p.keyboard.press('0');
  assert.ok(await zoom()<before);
  await p.keyboard.press('Enter');assert.ok(await zoom()>=1.08)
 }
 else await gesture(p);
 // Each row linking an output back to Quartus should reach the right component and pin.
 for(const btn of await p.locator('#tab-woner [data-find]').all()){
  const signal=await btn.getAttribute('data-signal');
  assert.ok(signal);
  const text=await btn.innerText(), first=text.split(' ')[0];
  const part=await btn.getAttribute('data-find');
  await btn.click();
  assert.equal(await $('#wirePicker').inputValue(),signal,text);
  assert.equal(await $('#gateInfo h2').innerText(),part.split('.')[0],text);
  if(/^[DB][0-2]$/.test(first))assert.equal(await $('#wirePicker').inputValue(),first+'.OUT',text);
 }
 for(const [label,signal,target] of [['X0','X0','CODE_X0'],['X1','X1','CODE_X1'],['Q2','Q2','STATE_FF'],['Y7N','STATE_DECODER.Y7N','STATE_DECODER']]){
  const link=p.locator('#tab-woner [data-find]').filter({hasText:new RegExp('^'+label+'$')});
  await link.click();assert.equal(await $('#wirePicker').inputValue(),signal);
  assert.equal(await $('#gateInfo h2').innerText(),target);
 }

 assert.deepEqual(errors,[]);
 await p.close();
 console.log(width,'OK · QD → X2 · PRESS_NOT → D1 → 2D');
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const width of [1440,390])await check(browser,width)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
