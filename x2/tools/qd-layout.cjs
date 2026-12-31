// Run from the repo root with Node.
global.window=global;
require('../qd-order.js');


const assert = require('node:assert/strict');
require('../eight-model.js');
require('../eight-paths.js');
require('../six-route.js');
const report=checkSixBoardRoutes(SIX_MODEL,SIX_PATHS);
assert.deepEqual(report,SIX_ROUTE_REPORT);
assert.ok(report.ok && report.maxHeight<=4 && report.minClearance>=1.6);
const {wires,links,boards}=SIX_MODEL;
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
console.log(overlaps.size,crosses.size,parallel,[...areaCounts.values()].map(t=>[t.cross.size,t.overlap.size]),SIX_PATHS.reduce((n,t,i)=>n+(wires[i].loose?0:t.length-2),0));
// Check every exception to the bottom-first assembly order, including reciprocal crossings.
const order=QD_ORDER.order,thread=[];
assert.equal(order.length,271);
assert.deepEqual([...order].sort((a,b)=>a-b),wires.map((w,i)=>i+1));
below.forEach((deps,i)=>{for(const j of deps)if(order.indexOf(i+1)<order.indexOf(j+1))thread.push([i+1,j+1])});
assert.deepEqual(thread.map(String).sort(),QD_ORDER.pairs.map(String).sort());
assert.equal(thread.length,0);
assert.equal(overlaps.size,5);
assert.equal(crosses.size,266);
assert.equal(SIX_REVISED_WIRES.length,112);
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
console.log('PASS board clearance, 48 power feeds, 271 ordered wires, 0 marked threading pairs, split rail bridges');

// The trace at the upper edge of L1 carries Q2 past the input capacitor.
const cap=SIX_MODEL.parts.find(p=>p.id==='C-IN'), standoff=cap.standoff||0;
assert.equal(standoff,3,'C-IN body must leave 3 mm above the board');
assert.deepEqual(cap.pins.map(p=>[p.net,p.hole]),[['VCC','L1 top+6'],['GND','L1 top-6']]);
for(const pin of cap.pins)assert(sixLeadPath(cap,pin).at(-1)[1]>=standoff,'Open capacitor lead');
const cSeg=SIX_PATHS[221].slice(1).map(([x,h,z],k)=>{
  const [X,H,Z]=SIX_PATHS[221][k],gap=(u,l,r)=>Math.max(0,l-u,u-r);
  const radial=Math.max(0,Math.hypot(gap(17.78,Math.min(x,X),Math.max(x,X)),gap(3.81,Math.min(z,Z),Math.max(z,Z)))-2.5);
  const dh=Math.max(0,standoff-Math.max(h,H),Math.min(h,H)-standoff-cap.height);
  return Math.hypot(radial,dh)-.65;
});
assert.ok(Math.min(...cSeg)>1.64);
console.log('C-IN bottom',standoff,'mm · W222 jacket to capacitor',Math.min(...cSeg).toFixed(3),'mm');
