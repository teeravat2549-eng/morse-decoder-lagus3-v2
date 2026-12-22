// Rebuild from x2/ after exporting the BDF, netlist, board pins and print drawing.
// Library ports remain in their own orientation. Never infer nets at wire crossings.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'').replace(/\r/g,'');
global.window=global;
require('../qd-data.js');require('../netlist.js');require('../records.js');
const data=LAGUS3_DATA, model=read('LAGUS3.bdf'), svg=read('QD-schematic.svg');
const parts=[...data.symbols,...data.pins];
const blocks=k=>Array.from(model.matchAll(new RegExp('^\\('+k+'\\n[\\s\\S]*?^\\)$','gm')),m=>m[0]);
const nums=s=>s.match(/-?\d+/g).map(Number);
const shapes=[],ports={},labels={},icons={},dips={},anchor={};
const drawing=svg.split('<g transform=');
const header=drawing.shift();
const texts=s=>[...s.matchAll(/<text transform="translate\(([\d.-]+) ([\d.-]+)\) rotate\(([\d.-]+)\)"[^>]*font-size="(\d+)"[^>]*>([^<]+)<\/text>/g)].map(m=>[m[5],+m[1],+m[2],+m[3],+m[4]]);
const captions=texts(header).slice(3);
const edges=blocks('connector');
assert.equal(edges.length,data.connectors.length);
for(const [i,c] of edges.entries()){
 const label=c.match(/\(text "([^"]+)"/)?.[1]||'';
 assert.deepEqual([...nums(c.match(/\(pt [^)]+\)/g).join(' ')),label],data.connectors[i]);
 if(label){
  const rec=captions.shift();assert.equal(rec[0],label);
  anchor[i]=rec.slice(1);
 }
}
assert.equal(captions.length,0);
const nets=new Map(),used=new Set();
for(const net of BDF_NETS){
 for(const pin of [net.driver,...net.sinks]){
  assert(!nets.has(pin),pin);nets.set(pin,net);
 }
 for(const s of net.segments){assert(!used.has(s));used.add(s)}
}
assert.equal(used.size,edges.length);
const blocksAll=[...blocks('symbol'),...blocks('pin')];
assert.equal(blocksAll.length,parts.length);
for(const [i,block] of blocksAll.entries()){
 const rec=parts[i],inst=rec.inst||rec.name;
 assert.deepEqual(nums(block.match(/\(rect [^)]+\)/)[0]),rec.rect);
 const [x,y]=rec.rect;
 const [type,id]=Array.from(block.matchAll(/^\t\(text "([^"]+)"/gm),m=>m[1]);
 assert.equal(id,inst);assert.equal(rec.type,type);
 const geom=drawing[i].split('</g>');
 assert(geom[0].startsWith('"translate('+x+' '+y+')"'));
 const icon=geom[0].slice(geom[0].indexOf('>')+1);
 assert.match(icon,/^(?:<(?:path|circle) [a-z0-9. ="A-Z/\-]+>)+$/);
 if(!shapes.includes(icon))shapes.push(icon);
 icons[inst]=shapes.indexOf(icon);
 labels[inst]=texts(geom[1]);
 const pts=rec.inst?[...block.matchAll(/\(port\s+\(pt (\d+) (\d+)\)\s+\((input|output)\)\s+\(text "([^"]+)"/g)]:
  [[null,...block.match(/\(pt (\d+) (\d+)\)/).slice(1),type==='INPUT'?'output':'input','']];
 const list=ports[inst]={};
 for(const [,u,v,dir,pin] of pts){
  const key=pin?inst+'.'+pin:inst;
  const xy=[x+(+u),y+(+v)],net=nets.get(key);
  assert(net,key);
  assert.equal(net.driver===key,dir==='output',key);
  if(dir==='output')assert.deepEqual(xy,net.source,key);
  else assert(net.segments.some(k=>{
   const [x,y,X,Y]=data.connectors[k];return x===xy[0]&&y===xy[1]||X===xy[0]&&Y===xy[1]
  }),key+' does not terminate on '+net.name);
  list[pin]=xy;
 }
}
assert.equal(Object.values(ports).reduce((s,a)=>s+Object.keys(a).length,0),nets.size);
// Physical implementation. Resolve actual IC input order by signal, including shared OR trees.
const csv=read('QD-pins.csv').trim().split('\n').slice(1).map(row=>{
 const [id,part,n,hole,pin,net]=row.split(','),ic=records.ic.find(v=>v.id===id);
 assert.equal(ic.label,part);
 const socket=ic.pins.find(p=>p.label===n);
 assert.equal(socket.hole,hole);assert.equal(socket.net,net);
 return {id,pin,n:+n,net}
});
const chips={RX_FF:'L1-U2',PRESS_COUNT:'L3-U1',PAUSE_COUNT:'L2-U1',STATE_FF:'L1-U3',STATE_DECODER:'L4-U2'};
const alias={Morse_In:'MORSE_IN',CLK:'CLK_4HZ',PAUSE:'PAUSE_QD',DASH:'DASH_QC',S1_NOT:'Y1N',
 'D0_001_STATES_A.OUT':'D0_01_A','D0_001_STATES_B.OUT':'D0_01_B','D2_011_STATES.OUT':'D1_11_ST',
 'LOGIC_HIGH.1':'VCC','TIMING_GND.1':'GND','STATE_GND.1':'GND'};
function translate(n){
 return alias[n]||n.replace(/^STATE_DECODER\./,'').replace(/\.OUT$/,'').replace(/^B(\d)$/,'D$1_BASE').replace(/_0([01]{2})/,'_$1').replace('_STATES','_ST');
}
for(const {inst,type} of data.symbols){
 if(type==='VCC'||type==='GND')continue;
 const signal=p=>{const n=nets.get(inst+'.'+p);return n.segments.length?translate(n.name):'NC'};
 const ic=chips[inst];
 const rows=ic?csv.filter(r=>r.id===ic):csv.filter(r=>r.net===signal('OUT')&&r.pin.endsWith('Y'));
 assert(rows.length&& (ic||rows.length===1),inst+' '+(ic||signal('OUT')));
 const id=rows[0].id,match={};
 const group=csv.filter(r=>r.id===id);
 const inputs=out=>group.filter(r=>r.pin[0]===out.pin[0]&&/[ABC]$/.test(r.pin));
 // The 7432 implements OR4 with three OR2s. Walk only the two trees feeding its last OR.
 const leaves=ic?[]:type==='OR4'?inputs(rows[0]).flatMap(a=>inputs(group.find(r=>r.net===a.net&&r.pin.endsWith('Y')))):inputs(rows[0]);
 if(type==='OR4')assert.equal(leaves.length,4,inst);
 for(const pin of Object.keys(ports[inst])){
  const expected=signal(pin);
  // The board buffers MORSE_RAW twice. Its first HC14 output supplies NOT_MORSE.
  // There is no physical wire from buffered Morse_In back into that first inverter.
  if(inst==='MORSE_NOT'&&pin==='IN')continue;
  const candidates=ic?rows.filter(r=>r.pin===pin):pin==='OUT'?rows:leaves.filter(r=>r.net===expected);
  assert.equal(candidates.length,1,inst+'.'+pin+' '+expected+' on '+id);
  assert.equal(candidates[0].net,expected,inst+'.'+pin);
  match[pin]=candidates[0].n;
 }
 dips[inst]=[id,match];
}
const result={shapes,icons,labels,ports,anchor,dips};
const out='// Generated by tools/export-quartus.cjs from the Round 2 BDF, QD-schematic.svg and QD-pins.csv.\nwindow.QuartusDrawing='+JSON.stringify(result)+';\n';
if(process.argv.includes('--check'))assert.equal(read('quartus-drawing.js'),out);
else fs.writeFileSync('quartus-drawing.js',out);
console.log(parts.length+' components · '+nets.size+' contacts · '+used.size+' segments · '+Object.keys(dips).length+' board mappings · '+shapes.length+' drawings');
