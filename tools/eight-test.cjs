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
assert.deepEqual(SIX_REVISED_WIRES, ['W73','W221','W222','W267','W268','W270']);
assert.equal(wires.filter(w=>/^[LR]/.test(w.fromBoard) && /^[LR]/.test(w.toBoard) && w.fromBoard!==w.toBoard).length,67);
for(const [id,a,b] of [['W73','j16','g18'],['W268','f21','d13'],['W270','f24','b15']]){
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
  await p.goto(site+'eight.html?layout=wire22-8b',{waitUntil:'domcontentloaded'});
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
  const boxes=p.locator('#rail-checks input');
  assert.deepEqual(await boxes.evaluateAll(bs=>bs.map(b=>b.value)),optional);
  await boxes.evaluateAll(bs=>bs.forEach(b=>b.click()));
  assert.deepEqual(await read(),rows.filter(row=>!optional.includes(row.split('"')[1])));
  // Import the previous revision without reusing marks for changed paths.
  const prior=['W101',...SIX_REVISED_WIRES];
  await p.evaluate(list=>localStorage.setItem('lagus3-eight-wire22-8a',JSON.stringify(list)),prior);
  await p.reload({waitUntil:'domcontentloaded'});
  await p.click('[data-studio=wire]');
  assert.match(await p.innerText('#total'),/1 \/ 270/);
  for(const id of SIX_REVISED_WIRES)assert.ok((await p.textContent('#notice')).includes(id));
  for(const [id,hole,label] of [['W268','L4 f21','LED-N'],['W270','L4 f24','LED-C']]){
    await p.locator('#cut-choices a[href="#'+id+'"]').first().evaluate(a=>a.click());
    const text=await p.innerText('#wire-inspector');
    assert.ok(text.includes(hole) && text.includes(label+' ขา K'));
    assert.equal(await p.locator('#done').innerText(),'✓ ต่อเสร็จแล้ว');
    assert.equal(await p.getByLabel('ต่อสาย '+id+' แล้ว',{exact:true}).isChecked(),false);
  }
  assert.deepEqual(errors,[]);
  console.log('8 panels / 48 straight power links / 270 cut rows / 17 optional bridges / 0 redundant wires (split rails)');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
