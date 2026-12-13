// Independent acceptance checks for the assembly paths, including the CSV source geometry.
const assert = require('node:assert/strict');
const test = require('node:test');
global.window = global;
require('../six-model.js');
require('../six-route.js');
require('../six-paths.js');
const {wires,links} = SIX_MODEL;

test('W194 clears the full 5 mm input capacitor with a 1.30 mm jacket', () => {
  const c = SIX_MODEL.parts.find(p=>p.id==='C-IN');
  const x=(c.x1+c.x2)/2, z=(c.z1+c.z2)/2;
  const path = SIX_PATHS[193];
  const gap=(v,a,b)=>Math.max(0,Math.min(a,b)-v,v-Math.max(a,b));
  const free = Math.min(...path.slice(1).map(([u,,v],i) =>
    Math.hypot(gap(x,u,path[i][0]), gap(z,v,path[i][2]))-2.5-0.65));
  assert.ok(free>=0.5-1e-6, 'margin in mm: '+free);
});

test('fewer short internal lifts than v6, without raising the 4 mm ceiling', () => {
  const tight=SIX_PATHS.filter(r=>r.slice(2,-1).some((b,i)=>{
    const rise=Math.abs(b[1]-r[i+1][1]);
    return rise>0 && rise<=2.54;
  }));
  assert.ok(tight.length<102, 'tight lifts on '+tight.length+' wires');
  const report=checkSixBoardRoutes(SIX_MODEL,SIX_PATHS);
  assert.deepEqual(report.errors,[]);
  assert.ok(report.maxHeight<=4 && report.minClearance>=1.6);
  assert.deepEqual(report,SIX_ROUTE_REPORT);
});

test('no redundant jumper for the split rails; only the measured bridges are optional',()=>{
  function extra(continuous) {
    const parents = new Map();
    const root = k => parents.has(k) ? root(parents.get(k)) : k;
    const join = (a,b) => {
      if(root(a)===root(b))return false;
      parents.set(root(a),root(b));return true;
    };
    for(const [a,b] of links)join(a,b);
    if(continuous)for(const {id} of SIX_MODEL.boards)
      for(const rail of ['top+','top-','bot+','bot-']) join(id+'/'+rail+'L',id+'/'+rail+'R');
    return wires.filter(w=>!join(w.fromStrip,w.toStrip)).map(w=>w.id);
  }
  assert.deepEqual(extra(false),[]);
  assert.deepEqual(extra(true),[9,10,12,13,14,15,89,90,91,92,93,94].map(i=>'W'+i));
});
