// Run from the repo root with Node and Playwright.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const assert = require('node:assert/strict');
global.window=global;
require('../eight-model.js');
require('../eight-paths.js');
require('../six-route.js');
const report=checkSixBoardRoutes(SIX_MODEL,SIX_PATHS);
assert.deepEqual(report,SIX_ROUTE_REPORT);
assert.ok(report.ok && report.maxHeight<=4 && report.minClearance>=1.6);
const {wires,links,boards}=SIX_MODEL;
const planA = [
  ['W56','L2 c14','L2 c17',2],
  ['W167','R2 c50','R2 g49',4],
  ['W180','R1 d18','R1 h17',5],
  ['W203','L1 b10','L2 d12',4],
  ['W220','L1 a37','L4 c29',13],
  ['W255','L2 c49','L2 h46',6]
];
const planB = [
  ['W63','L3 j37','L3 j24',6],
  ['W72','R4 bot-25','R4 j30',7],
  ['W79','R1 bot-23','R1 h31',5],
  ['W149','R1 c32','R1 c47',4]
];
assert.deepEqual(SIX_REVISED_WIRES,planB.map(([id])=>id));
for (const [id,a,b,bends] of [...planA,...planB]) {
  const i=wires.findIndex(w=>w.id===id);
  assert.deepEqual([wires[i].fromLabel,wires[i].toLabel,SIX_PATHS[i].length-2],[a,b,bends],id);
}
assert.equal(SIX_PATHS[202][2][0],20.32); // W203 turns at column 7.
assert.equal(report.totalLength,13473.68);
assert.deepEqual(SIX_PATHS[62].map(([x,y,z])=>[+(x/2.54-1).toFixed(2),y,z]),
  [[37,0],[37,4],[30,4],[30,.8],[28,.8],[28,4],[24,4],[24,0]].map(([x,y])=>[x,y,124.46]));
// Exclude point crossings, risers and detachable leads from the top-view overlap count.
const flat=SIX_PATHS.flatMap((path,i)=>wires[i].loose?[]:path.slice(1).flatMap(([x,h,z],j)=>{
  const [a,y,b]=path[j];
  return y!==h?[]:[{i,h,x:Math.min(x,a),X:Math.max(x,a),z:Math.min(z,b),Z:Math.max(z,b)}];
}));
const overlaps=new Set();
let parallel=0;
for(const a of flat)for(const b of flat){
  if(a.i>=b.i||a.h===b.h)continue;
  const dx=Math.min(a.X,b.X)-Math.max(a.x,b.x), dz=Math.min(a.Z,b.Z)-Math.max(a.z,b.z);
  if(dx>=0&&dz>=0&&dx+dz>0){
    overlaps.add(wires[a.i].id+'/'+wires[b.i].id);
    parallel+=dx+dz;
  }
}
assert.equal(overlaps.size,25);
assert.equal(parallel.toFixed(2),'195.58');
for(const pair of ['W62/W63','W63/W184','W72/W243','W140/W149'])assert.ok(!overlaps.has(pair));
assert.equal(wires.filter(w=>/^[LR]/.test(w.fromBoard) && /^[LR]/.test(w.toBoard) && w.fromBoard!==w.toBoard).length,67);
for(const [id,a,b] of [['W73','j16','g18'],['W268','f3','b13'],['W270','f8','d15']]){
  const wire=wires.find(w=>w.id===id);
  assert.deepEqual([wire.fromLabel,wire.toLabel],['L4 '+a,'L4 '+b]);
}
const feeds=wires.filter(w=>w.supplyPin);
assert.equal(feeds.length,48);
for(const w of feeds){
  const path=SIX_PATHS[wires.indexOf(w)];
  assert.equal(path.length,4);
  assert.equal(path[1][1],.8);
  assert.ok(Math.abs(Math.abs(path[1][2]-path[2][2])-7.62)<.001);
}
function redundant(continuous){
 const parent=new Map();
 const root=k=>parent.has(k)?root(parent.get(k)):k;
 function merge(a,b){if(root(a)===root(b))return false;parent.set(root(a),root(b));return true}
 for(const [a,b] of links)merge(a,b);
 if(continuous)for(const {id} of boards)for(const rail of ['top+','top-','bot+','bot-'])merge(id+'/'+rail+'L',id+'/'+rail+'R');
 return wires.filter(w=>!merge(w.fromStrip,w.toStrip)).map(w=>w.id);
}
assert.deepEqual(redundant(false),[]);
const optional=redundant(true);
assert.equal(optional.length,17);
assert.ok(!optional.includes('W16'));
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:1320,height:910},reducedMotion:'reduce'}), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(12000);
  const site=process.env.TARGET || pathToFileURL(process.cwd()+'/').href;
  await p.goto(site+'index.html#tab-breadboard',{waitUntil:'domcontentloaded'});
  const frame=p.frameLocator('#bb-iframe-host iframe');
  await frame.locator('.studio-status strong').waitFor();
  assert.match(await frame.locator('.studio-status strong').innerText(),/8 บอร์ด.*270/);
  assert.equal(await p.locator('img[src^="eight-ic-map"]').evaluate(async img=>{await img.decode();return img.naturalWidth}),1560);
  await p.goto(site+'eight.html?layout=wire22-8e',{waitUntil:'domcontentloaded'});
  await p.getByRole('button',{name:'ขาไฟ IC',exact:true}).click();
  assert.deepEqual(await p.evaluate(()=>SIX_MODEL),SIX_MODEL);
  assert.deepEqual(await p.evaluate(()=>SIX_PATHS),SIX_PATHS);
  const ids=await p.evaluate(()=>{
   const ids=[];
   for(let i=0;i<48;i++){
    ids.push(document.querySelector('#wire-inspector h2').firstChild.textContent.trim());
    document.querySelector('#forward').click();
   }
   return ids;
  });
  assert.deepEqual(ids.sort(),feeds.map(w=>w.id).sort());
  const table=await p.locator('#assembly table').first().locator('tbody tr').allTextContents();
  assert.equal(table.length,24);
  for(const part of SIX_MODEL.parts.filter(p=>p.kind==='ic')){
   const row=table.find(r=>r.startsWith(part.id));
   assert.ok(row.includes(part.label) && row.includes(part.pins[0].hole.split(' ')[1]));
   for(const w of feeds.filter(w=>w.supplyPin.startsWith(part.id+'.')))assert.ok(row.includes(w.id+' · ขา '+w.supplyPin.split('.')[1]));
  }
  const read=async()=>{const next=p.waitForEvent('download');await p.click('#rail-export');return fs.readFileSync(await (await next).path(),'utf8').trim().split(/\r?\n/)};
  const rows=await read();
  assert.deepEqual(rows,fs.readFileSync('LAGUS3-eight-wire-cuts.csv','utf8').trim().split(/\r?\n/));
  assert.equal(rows.length,266);
  assert.equal(report.looseCount,5);
  assert.equal(await p.locator('#loose-list tr').count(),5);
  await p.click('#toggle-leads');
  assert.equal(await p.innerText('#toggle-leads'),'แสดงสายลอย');
  for(const w of wires.filter(w=>w.loose)){
    assert.ok(!rows.some(row=>row.startsWith('"'+w.id+'",')));
    await p.locator('#loose-list a[href="#'+w.id+'"]').evaluate(a=>a.click());
    const label=await p.innerText('#wire-inspector');
    assert.ok(label.includes(w.fromLabel)&&label.includes(w.toLabel)&&label.includes('สายลอย'));
    assert.equal(await p.locator('#bend-step').count(),0);
  }
  await p.click('#toggle-leads');
  const boxes=p.locator('#rail-checks input');
  assert.deepEqual(await boxes.evaluateAll(bs=>bs.map(b=>b.value)),optional);
  await boxes.evaluateAll(bs=>bs.forEach(b=>b.click()));
  assert.deepEqual(await read(),rows.filter(row=>!optional.includes(row.split('"')[1])));
  // Import the previous revision without reusing marks for changed paths.
  const prior=['W101',...SIX_REVISED_WIRES];
  await p.evaluate(list=>localStorage.setItem('lagus3-eight-wire22-8d',JSON.stringify(list)),prior);
  await p.reload({waitUntil:'domcontentloaded'});
  await p.click('[data-studio=wire]');
  assert.match(await p.innerText('#total'),/1 \/ 270/);
  for(const id of SIX_REVISED_WIRES)assert.ok((await p.textContent('#notice')).includes(id));
  for (const [id,a,b,bends] of planB) {
    await p.locator('#changes table a[href="#'+id+'"]').evaluate(link=>link.click());
    const detail=await p.innerText('#wire-inspector');
    assert.ok(detail.includes(a) && detail.includes(b) && detail.includes(bends+' มุม'),id);
    assert.ok(detail.includes('wire22-8e'));
    if(id==='W63'){
      const lower=await p.locator('#cross-note [data-wirelink]').evaluateAll(nodes=>nodes.map(e=>e.dataset.wirelink));
      assert.deepEqual(lower.sort(),['W109','W182','W198','W200','W204']);
      assert.ok(detail.includes('W64') && detail.includes('5.08'));
    }
  }
  for(const id of ['W72','W78','W82']){
    await p.locator('#changes p a[href="#'+id+'"]').evaluate(link=>link.click());
    assert.match(await p.innerText('#cross-note'),/i25.*g25.*i20/);
  }
  for(const [id,hole,label] of [['W268','L4 f3','LED-N'],['W270','L4 f8','LED-C']]){
    await p.locator('#cut-choices a[href="#'+id+'"]').first().evaluate(a=>a.click());
    const text=await p.innerText('#wire-inspector');
    assert.ok(text.includes(hole) && text.includes(label+' ขา K'));
    assert.equal(await p.locator('#done').innerText(),'✓ ต่อเสร็จแล้ว');
    assert.equal(await p.getByLabel('ต่อสาย '+id+' แล้ว',{exact:true}).isChecked(),false);
  }
  assert.deepEqual(errors,[]);
  console.log('8 panels / 48 straight power links / 265 cut rows + 5 detachable leads / 17 optional bridges / 0 redundant wires (split rails)');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
