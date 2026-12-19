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
  ['W203','L1 b10','L2 d12',4],
  ['W220','L1 a37','L4 c29',13],
  ['W255','L2 c49','L2 h46',6]
];
const planB = [
  ['W63','L3 j37','L3 j24',6],
  ['W79','R1 bot-23','R1 h31',5],
  ['W149','R1 c32','R1 c47',4]
];
const revisionF = [
  ['W66','R1 bot-9','R1 h15',6],
  ['W67','R1 bot-49','R2 i46',4],
  ['W68','R1 bot-47','R2 j47',2],
  ['W69','R3 bot-10','R3 h15',3],
  ['W70','R3 bot-43','R3 g46',3],
  ['W71','R3 bot-55','R3 i47',3],
  ['W72','R3 bot-18','R4 i30',3],
  ['W78','R3 bot-15','R4 j15',2],
  ['W80','R3 bot-36','R4 i31',3],
  ['W82','R3 bot-11','R4 j14',3],
  ['W83','R3 bot-9','R3 i14',3],
  ['W135','L1 c24','L1 h43',4],
  ['W156','R3 d47','R3 g50',4],
  ['W157','R3 c50','R3 h49',4],
  ['W160','R2 d48','R2 h35',5],
  ['W161','R2 a49','R2 h32',9],
  ['W170','R4 d15','R4 h18',4],
  ['W171','R4 a18','R4 g17',7],
  ['W172','R2 a13','R4 j19',9],
  ['W175','R3 d15','R3 g18',4],
  ['W176','R3 d18','R3 h17',4],
  ['W179','R1 c15','R1 j18',7],
  ['W180','R1 d18','R1 h17',4],
  ['W181','L3 a26','L3 g13',7],
  ['W198','L1 b23','L3 a36',6],
  ['W201','L1 b52','L1 c9',8],
  ['W221','L1 a42','L4 d30',11],
  ['W222','L1 i42','L4 b31',6],
  ['W223','L1 c36','L1 c59',2],
  ['W225','R3 a13','R3 a29',4],
  ['W227','L4 c48','R3 c13',8],
  ['W229','R3 a45','R4 d46',6],
  ['W231','R2 g34','R3 d45',6],
  ['W232','R3 a14','R3 a30',7],
  ['W235','R4 a13','R4 a30',9],
  ['W237','R3 c16','R3 i31',6],
  ['W238','R3 b16','R4 c13',7],
  ['W240','R3 b17','R3 a32',6],
  ['W241','R4 a14','R4 a49',5],
  ['W242','R3 a17','R4 c14',6],
  ['W243','L4 h47','R4 d14',8],
  ['W246','R3 b48','R4 i47',4],
  ['W249','R3 a33','R3 c49',7],
  ['W251','R4 c33','R4 g46',4],
  ['W252','R3 a49','R4 j46',5]
];
assert.deepEqual(SIX_REVISED_WIRES,revisionF.map(([id])=>id));
for (const [id,a,b,bends] of [...planA,...planB,...revisionF]) {
  const i=wires.findIndex(w=>w.id===id);
  assert.deepEqual([wires[i].fromLabel,wires[i].toLabel,SIX_PATHS[i].length-2],[a,b,bends],id);
}
assert.equal(SIX_PATHS[202][2][0],20.32); // W203 turns at column 7.
assert.equal(report.totalLength,13202.06);
assert.deepEqual(SIX_PATHS[62].map(([x,y,z])=>[+(x/2.54-1).toFixed(2),y,z]),
  [[37,0],[37,4],[30,4],[30,.8],[28,.8],[28,4],[24,4],[24,0]].map(([x,y])=>[x,y,124.46]));
// Exclude point crossings, risers and detachable leads from the top-view overlap count.
const flat=SIX_PATHS.flatMap((path,i)=>wires[i].loose?[]:path.slice(1).flatMap(([x,h,z],j)=>{
  const [a,y,b]=path[j];
  return y!==h?[]:[{i,h,x:Math.min(x,a),X:Math.max(x,a),z:Math.min(z,b),Z:Math.max(z,b)}];
}));
const overlaps=new Set(), crosses=new Set();
const below = wires.map(()=>new Set());
const areaCounts = new Map(['R3','R4'].map(board=>[board,{cross:new Set(),overlap:new Set()}]));
let parallel=0;
for(const a of flat)for(const b of flat){
  if(a.i>=b.i||a.h===b.h)continue;
  const dx=Math.min(a.X,b.X)-Math.max(a.x,b.x), dz=Math.min(a.Z,b.Z)-Math.max(a.z,b.z);
  if(dx>=0&&dz>=0){
    const pair = wires[a.i].id+'/'+wires[b.i].id;
    crosses.add(pair);
    below[a.h>b.h?a.i:b.i].add(a.h>b.h?b.i:a.i);
    const x=Math.max(a.x,b.x), z=Math.max(a.z,b.z);
    for(const [id,area] of areaCounts){
      const board=boards.find(b=>b.id===id);
      if(x>=board.x&&x<board.x+165.1&&z>=board.z&&z<board.z+55.88){
        area.cross.add(pair);
        if(dx+dz>0) area.overlap.add(pair);
      }
    }
  }
  if(dx>=0&&dz>=0&&dx+dz>0){
    overlaps.add(wires[a.i].id+'/'+wires[b.i].id);
    parallel+=dx+dz;
  }
}
assert.equal(overlaps.size,12);
assert.equal(crosses.size,269);
assert.deepEqual([...areaCounts.values()].map(t=>[t.cross.size,t.overlap.size]),[[42,0],[37,5]]);
assert.equal(SIX_PATHS.reduce((n,t,i)=>n+(wires[i].loose?0:t.length-2),0),1050);
// A cycle would require inserting a wire under one already seated.
const placed=new Set();
while (placed.size<wires.length){
  const next=below.findIndex((lower,i)=>!placed.has(i)&&[...lower].every(k=>placed.has(k)));
  assert.notEqual(next,-1,'Wire order has a cycle');
  placed.add(next);
}
for(const i of [66,67,68,69,70,71,72,78,80,82,83])assert.equal(wires[i-1].net,'GND');
for(const i of [69,70,71,72,78,80,82,83]){
  assert.ok(SIX_PATHS[i-1].slice(1,-1).every(pt=>pt[1]===.8));
  assert.ok(SIX_PATHS[i-1].length<=5);
}
assert.equal(parallel.toFixed(2),'86.36');
for(const pair of ['W62/W63','W63/W184','W72/W243','W140/W149'])assert.ok(!overlaps.has(pair));
assert.equal(wires.filter(w=>/^[LR]/.test(w.fromBoard) && /^[LR]/.test(w.toBoard) && w.fromBoard!==w.toBoard).length,73);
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
  await p.goto(site+'eight.html?layout=wire22-8f',{waitUntil:'domcontentloaded'});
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
  await p.evaluate(list=>localStorage.setItem('lagus3-eight-wire22-8e',JSON.stringify(list)),prior);
  await p.reload({waitUntil:'domcontentloaded'});
  await p.click('[data-studio=wire]');
  assert.match(await p.innerText('#total'),/1 \/ 270/);
  for(const id of SIX_REVISED_WIRES)assert.ok((await p.textContent('#notice')).includes(id));
  for (const [id,a,b,bends] of revisionF) {
    await p.locator('#changes .compare-wires a[href="#'+id+'"]').evaluate(link=>link.click());
    const detail=await p.innerText('#wire-inspector');
    assert.ok(detail.includes(a) && detail.includes(b) && detail.includes(bends+' มุม'),id);
    assert.ok(detail.includes('wire22-8f'));
    const actual=await p.locator('#cross-note [data-wirelink]').evaluateAll(items=>items.map(e=>e.dataset.wirelink));
    assert.deepEqual(actual.sort(),[...below[Number(id.slice(1))-1]].map(i=>wires[i].id).sort(),id);
    assert.doesNotMatch(detail,/i25.*g25.*i20|สอดสายร่วมกัน/);
  }
  await p.locator('#changes a[href="#W63"]').first().evaluate(link=>link.click());
  const lower=await p.locator('#cross-note [data-wirelink]').evaluateAll(nodes=>nodes.map(e=>e.dataset.wirelink));
  assert.deepEqual(lower.sort(),['W109','W182','W198','W200','W204']);
  assert.match(await p.innerText('#wire-inspector'),/W64.*5.08/);
  await p.selectOption('#group','revised');
  const walk = await p.evaluate(n=>{
    const ids=[];
    while(ids.length<n){
      ids.push(document.querySelector('#wire-inspector h2').firstChild.textContent.trim());
      document.querySelector('#forward').click();
    }
    return ids;
  },revisionF.length);
  assert.deepEqual(walk.slice().sort(),SIX_REVISED_WIRES.slice().sort());
  for(const [i,id] of walk.entries())for(const k of below[+id.slice(1)-1]){
    assert.ok(walk.indexOf(wires[k].id)<i,id+' must follow '+wires[k].id);
  }
  await p.locator('#changes a[href="#r34"]').first().evaluate(a=>a.click());
  assert.match(await p.innerText('#wire-inspector'),/R3.*R4/);
  assert.equal(await p.locator('#wire-inspector [data-wirelink="W172"]').count(),1);
  await p.locator('#wire-inspector [data-wirelink="W78"]').click();
  assert.match(await p.innerText('#wire-inspector'),/R3 bot-15.*R4 j15/s);
  await p.evaluate(()=>{localStorage.removeItem('lagus3-eight-wire22-8e');localStorage.setItem('lagus3-eight-wire22-8d',JSON.stringify(['W101','W63','W79','W149','W78']))});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.click('[data-studio=wire]');
  assert.match(await p.innerText('#total'),/1 \/ 270/);
  for (const id of ['W63','W79','W149','W78'])assert.ok((await p.textContent('#notice')).includes(id));
  for(const [id,hole,label] of [['W268','L4 f3','LED-N'],['W270','L4 f8','LED-C']]){
    await p.locator('#cut-choices a[href="#'+id+'"]').first().evaluate(a=>a.click());
    const text=await p.innerText('#wire-inspector');
    assert.ok(text.includes(hole) && text.includes(label+' ขา K'));
    assert.equal(await p.locator('#done').innerText(),'✓ ต่อเสร็จแล้ว');
    assert.equal(await p.getByLabel('ต่อสาย '+id+' แล้ว',{exact:true}).isChecked(),false);
  }
  // Compare the simulated lamps against the same physical LED markers in both phases.
  await p.click('[data-studio=sim]');
  const playerChecks=await p.evaluate(async()=>{
    const el=s=>document.querySelector(s);
    const select=name=>{el('#scenario').value=name;el('#scenario').dispatchEvent(new Event('change'))};
    const move=i=>{el('#scrub').value=i;el('#scrub').dispatchEvent(new Event('input'))};
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const lamps=()=>{
      const bulbs=[...document.querySelectorAll('.lamps i')];
      const states=bulbs.map(t=>+t.classList.contains('lit')).join('');
      const markers=['ledN','ledC'].map(k=>+(el('[data-signal='+k+']').dataset.on==='true')).join('');
      if(states!==markers)throw Error('Lamp/board disagreement '+states+'/'+markers);
      return states;
    };
    const verify=(s,expected,why)=>{if(s!==expected)throw Error(why+': '+s+' vs '+expected)};
    const colors=[];
    for(const [name,lit,side] of [['N','10',0],['C','01',1]]){
      select(name);
      const last=+el('#scrub').max;
      move(last-2);await frame();
      verify(lamps(),'00','edge 8 '+name);
      if(!el('#monitor').textContent.includes('สร้าง END'))throw Error('no END');
      move(last-1);await frame();
      verify(lamps(),lit,'edge 9 '+name);
      colors.push(getComputedStyle(document.querySelectorAll('.lamps i')[side]).backgroundColor);
      el('#phase-read').click();await frame();
      verify(lamps(),'00','before edge 9 '+name);
      el('#phase-read').click();move(last);await frame();
      verify(lamps(),lit,'edge 10 '+name);
    }
    select('NC');move(Lab.run('N').length+3);await frame();verify(lamps(),'10','held after N');
    move(Lab.run('N').length+4);await frame();verify(lamps(),'00','DASH accepted');
    select('tap');move(el('#scrub').max);await frame();verify(lamps(),'10','tap between edges');
    select('reset');move(+el('#scrub').max-1);await frame();
    verify(lamps(),'00','RST');verify(el('[data-signal=reset]').dataset.on,'true','reset indicator');
    if(!el('#monitor').textContent.includes('4 / 4'))throw Error('reset also cleared PRESS');
    return colors;
  });
  assert.deepEqual(playerChecks,['rgb(67, 235, 149)','rgb(81, 213, 255)']);
  await p.click('#zoom-leds');
  await p.waitForFunction(()=>Number(document.querySelector('[data-signal=ledC]').getAttribute('r'))>5);
  await p.click('[data-act=reset]');
  await p.setViewportSize({width:390,height:844});
  await p.selectOption('#scenario','N');
  await p.locator('#scrub').press('End');
  await p.waitForFunction(()=>document.querySelectorAll('#scope g').length===5);
  const scope=await p.evaluate(()=>{
    const box=document.querySelector('#scope'),line=box.querySelector('line[data-current=true]');
    return [box.scrollWidth<=box.clientWidth+1,line.nextElementSibling.textContent];
  });
  assert.deepEqual(scope,[true,'10']);
  assert.deepEqual(errors,[]);
  console.log('8 panels / 48 straight power links / 265 cut rows + 5 detachable leads / 17 optional bridges / 0 redundant wires (split rails)');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
