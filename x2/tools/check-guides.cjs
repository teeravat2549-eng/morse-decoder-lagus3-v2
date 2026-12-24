// Teacher's handouts and the board UI are independent consumers of the routing data.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
process.chdir(path.join(__dirname,'..'));global.window=global;
for(const name of ['eight-model','eight-paths','records','qd-order'])require('../'+name+'.js');
const src=name=>fs.readFileSync(name,'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/);
const model=SIX_MODEL, wires=model.wires;
const rig=wires.filter(a=>!a.loose),csv=src('LAGUS3-eight-wire-cuts.csv').slice(1).map(t=>t.slice(1,-1).split('","'));
assert.deepEqual(csv.map(a=>a[0]),rig.map(w=>w.id));
const total=Number(csv.reduce((n,r)=>n+Number(r[10]),0).toFixed(2));
assert.equal(records.cut,total,'Guide cut length differs from exported CSV');
assert.deepEqual(records.board,SIX_ROUTE_REPORT);
assert.deepEqual(records.raw,model.parts.filter(p=>p.kind!=='ic'));
assert.deepEqual(records.high,wires.filter((a,i)=>!a.loose&&Math.max(...SIX_PATHS[i].map(t=>t[1]))===4).map(a=>a.id));
assert.equal(records.between,rig.filter(w=>w.fromBoard!==w.toBoard).length);
assert.ok(src('project-guide-th.md').join('\n').includes(total.toLocaleString('en-US')+' มม.'));
assert.ok(src('QD-BOM.csv').join('\n').includes((total/1000).toFixed(5)+' ม.'));
const order=src('QD-order.csv').slice(1).map(t=>t.split(','));
assert.equal(order.length,271);
order.forEach(([index,id,net,a,b,,,kind],i)=>{
 const w=wires[QD_ORDER.order[i]-1];
 assert.deepEqual([+index,id,net,a,b,kind],[i+1,w.id,w.net,w.fromLabel,w.toLabel,w.loose?'ลอย':'22 AWG'])
});
const pins=src('QD-pins.csv').slice(1).map(t=>t.split(','));
assert.equal(pins.length,344);
for(const i of records.ic){
 const part=model.parts.find(a=>a.id===i.id);
 assert.deepEqual(i.pins,part.pins);
 for(const p of i.pins){
  const row=pins.find(a=>a[0]===i.id&&a[2]===p.label);
  const ids=wires.filter(w=>[w.fromStrip,w.toStrip].includes(p.strip)).map(w=>w.id);
  assert.deepEqual([row[1],row[3],row[5],row[6]],[i.label,p.hole,p.net,ids.join(' ')])
 }
}
console.log('PASS 344 pins, 271 assembly steps,',rig.length,'cuts,',total,'mm,',records.high.length,'at 4 mm, records match');
