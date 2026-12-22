// Independent checks for the ideal levels shown in the inspector, without Quartus delays.
const assert=require('node:assert/strict');
global.window=global;
for(const f of ['qd-data','records','netlist','lab-core','quartus-drawing','quartus-help'])require('../'+f+'.js');
const {levels}=QuartusHelp;
assert.equal(typeof levels,'function','the viewer must have values for the two sides of a clock edge');
const table=['0510','1250','2536','3450','4557','5550','6516','7517'];
for(let j=0;j<3;j++){
 const id='D'+j,p=QuartusHelp.byId.get(id);
 assert.equal(p?.type,j===1?'AND2':'OR2',id+' is the element in Round 2');
 const out=QuartusHelp.net.get(id+'.OUT');
 assert.equal(out.driver,id+'.OUT');assert.deepEqual(out.sinks,['STATE_FF.'+(j+1)+'D']);
 assert.equal(QuartusHelp.net.get('B'+j+'.OUT').sinks[0],id+'.IN2');
 assert.ok(QuartusHelp.net.get(j===1?'NOT_PRESS_QD':'X2').sinks.includes(id+'.IN1'));
 assert.equal(QuartusHelp.net.has(id),false,'D is a gate. Do not add the duplicate net label.');
}
let checks=0;
for(const q of [0,1,2,3,4,5,6,7]){
 for(const [press,pause,key,prev,x] of [[0,0,0,0,0],[1,0,0,1,1],[2,0,0,1,1],[3,0,0,1,1],[4,0,0,1,2],[7,0,0,1,2],[7,0,1,1,0],[8,0,1,1,4],[8,0,0,1,4],[0,8,0,0,3]]){
  const v=levels({q,press,pause,key,prev,rst:1},0);
  assert.equal(4*v.X2+2*v.X1+v.X0,x);
  assert.equal(4*v['D2.OUT']+2*v['D1.OUT']+v['D0.OUT'],x===4?5:+table[q][x]);
  assert.equal(v.PULSE,+(x===1||x===2));
  assert.equal(v.S6,+(q===6));assert.equal(v.S7,+(q===7));
  assert.equal(v['STATE_DECODER.Y6N'],+(q!==6));
  assert.equal(v['STATE_DECODER.Y7N'],+(q!==7));
  assert.equal(v['RX_FF.2Q'],undefined,'unclocked half has no known value');
  assert.equal(v.NOT_PRESS_QD,+(press<8));assert.equal(v.NOT_QD,+(pause<8));checks++;
 }
}
for(const key of ['seven','eight','hold','N','C','reset','tap','AZ']){
 const frames=Lab.run(key);
 for(const f of frames)for(const side of ['before','after']){
  const s=f[side],v=levels(s,+(side==='after'));
  assert.equal(4*v.X2+2*v.X1+v.X0,s.x);
  assert.equal(4*v['D2.OUT']+2*v['D1.OUT']+v['D0.OUT'],s.d);
  assert.equal(v.S6,s.n);assert.equal(v.S7,s.c);
  for(const n of BDF_NETS.filter(n=>n.segments.length))assert([0,1].includes(v[n.name]),n.name);
  checks++;
 }
}
console.log(checks,'logic snapshots OK');
