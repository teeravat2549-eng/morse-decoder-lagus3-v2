const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;
assert.ok(fs.existsSync('lab-core.js'),'shared clock engine required');
require('../lab-core.js');
require('../six-model.js');require('../six-paths.js');
assert.deepEqual(Lab.next.map(row=>row.join('')),['0510','1250','2536','3450','4557','5550','6516','7517']);
for(const [i,w] of SIX_MODEL.wires.entries()){
 const path=SIX_PATHS[i];
 for(const [label,p] of [[w.fromLabel,path[0]],[w.toLabel,path.at(-1)]]){
 const m=/^([LR][123]) ((?:top|bot)[+-]|[a-j])(\d+)$/.exec(label);
 if(!m){assert.match(label,/^(USB|STM32)/);continue}
 const [,id,row,col]=m,b=SIX_MODEL.boards.find(b=>b.id===id);
 assert.ok(Math.abs(p[0]-b.x-5.08-(col-1)*2.54)<.001&&Math.abs(p[2]-b.z-SIX_MODEL.geometry.rows[row])<.001&&p[1]===0,w.id);
 }}
const n=Lab.run('N');
assert.deepEqual(n.slice(-3).map(f=>[f.after.pause,f.after.x,f.after.q]),[[8,3,2],[8,3,6],[8,3,6]]);
assert.equal(Lab.run('reset').at(-1).after.q,1);
assert.equal(Lab.run('tap').at(-1).after.q,6);
assert.deepEqual(Lab.run('AZ').filter(f=>f.end).map(f=>f.after.q),[0,0,7,0,0,0,0,0,0,0,0,0,0,6,0,0,0,0,0,0,0,0,0,0,0,0]);
for(let i=0;i<26;i++)assert.equal(Lab.run(String.fromCharCode(65+i)).at(-1).after.q,i===2?7:i===13?6:0);
console.log('Wire coordinates, state table, tap, reset, A-Z and END passed');