// Export the project schematic using Quartus BDF coordinates. Run from repo root.
const fs = require('node:fs');
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const bdf = fs.readFileSync('LAGUS3.bdf','utf8').replace(/\r/g,'');
const data = JSON.parse(fs.readFileSync('lagus3_data.js','utf8').split(/^\s*window\.LAGUS3_DATA\s*=\s*/)[1].trim().replace(/;$/,''));
const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="3640" height="3000" viewBox="130 -75 3640 3000" font-family="Arial" fill="none">'];
const draw = x => svg.push(x);
function label(x,y,text,size,color,rotate=0){
  draw('<text transform="translate('+x+' '+y+') rotate('+rotate+')" font-weight="600" text-anchor="middle" dominant-baseline="central" font-size="'+size+'" fill="'+color+'">'+text.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</text>');
}
const accent='#007e72', ink='#152f50';
draw('<rect x="130" y="-75" width="3640" height="3000" fill="white"/>');
label(750,-10,'LAGUS3    /    C + N     ·     Pure Moore FSM',44,ink);
label(750,43,data.symbols.length+' symbols    /    '+data.pins.length+' pins    /    '+data.connectors.length+' connectors    /    '+data.junctions.length+' junctions',26,'#465d76');
label(2400,1,'DASH    ·    IN_10_GATE.OUT  →  D0_OR.IN3',34,accent);
const sections = type => [...bdf.matchAll(new RegExp('^\\('+type+'\\n[\\s\\S]*?^\\)$','gm'))].map(m=>m[0]);
const nums = s => s.match(/-?\d+/g).map(Number);
const wires = sections('connector').map(c=>[...nums(c.match(/\(pt [^)]+\)/g).join(' ')),c.match(/\(text "([^"]+)"/)?.[1]||'']);
const joints = [...bdf.matchAll(/^\(junction \(pt (\d+) (\d+)\)\)/gm)].map(m=>[+m[1],+m[2]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
assert.deepEqual(wires,data.connectors);
assert.deepEqual(joints,data.junctions);
assert.equal(sections('symbol').length,data.symbols.length);
assert.equal(sections('pin').length,data.pins.length);
const dash = new Set(['1392,1200,1392,1552','1392,1552,1408,1552','1408,1552,1872,1552','1872,1472,1872,1552','1872,1472,1952,1472']);
for(const [x,y,u,v,name] of wires){
  const hot=dash.delete([x,y,u,v].join(','));
  draw('<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+(hot?accent:'#486793')+'" stroke-width="'+(hot?3:1.35)+'"/>');
  if(name){
    const vertical=x===u;
    label((x+u)/2-(vertical?8:0),(y+v)/2-(vertical?0:hot?13:8),hot?'IN_10 → D0_OR.IN3':name,hot?16:10,hot?accent:'#1f4c94',vertical?-90:0);
  }
}
assert.equal(dash.size,0);
for(const [x,y] of joints)draw('<circle cx="'+x+'" cy="'+y+'" r="3.4" fill="'+ink+'"/>');
for(const block of [...sections('symbol'),...sections('pin')]){
  const [x,y,r,b]=nums(block.match(/\(rect [^)]+\)/)[0]);
  const texts=[...block.matchAll(/^\t\(text "([^"]+)"/gm)].map(m=>m[1]);
  const pin=block.startsWith('(pin');
  const vertical=block.includes('(rotate270)');
  const color=['IN_10_GATE','D0_OR'].includes(texts[1])?accent:ink;
  const record=pin?data.pins.find(p=>p.name===texts[1]):data.symbols.find(g=>g.inst===texts[1]);
  assert.deepEqual(record.rect,[x,y,r,b]);
  draw('<g transform="translate('+x+' '+y+')" stroke="'+color+'" stroke-width="1.45" stroke-linecap="round">');
  for(const line of block.split('\n')){
    if(line.includes('(line ')){
      const [a,b,c,d]=nums(line);
      draw('<path d="M'+a+' '+b+'L'+c+' '+d+'"/>');
    }else if(line.includes('(arc ')){
      const [a,b,c,d,l,t,r,f]=nums(line);
      // Quartus stores direction points inside the bounding circle for the OR inlet.
      if(r-l===33){
        const cy=(t+f-1)/2;
        const x=l<0?13:51;
        draw('<path d="M'+x+' '+(cy-11)+'q'+(l<0?6:-6)+' 11.5 0 23"/>');
        continue;
      }
      draw('<path d="M'+a+' '+b+'A'+(r-l)/2+' '+(f-t)/2+' 0 0 0 '+c+' '+d+'"/>');
    }else if(line.includes('(circle ')){
      const [a,b,c,d]=nums(line);
      draw('<circle cx="'+(a+c)/2+'" cy="'+(b+d)/2+'" r="'+(c-a)/2+'"/>');
    }
  }
  draw('</g>');
  for(const line of block.split('\n').filter(s=>s.includes('(text "')&&!s.includes('(invisible)'))){
    const name=line.split('"')[1];
    if(pin&&name!==texts[1])continue;
    if(line.startsWith('\t\t')&&line.includes('(vertical)')!==vertical)continue;
    const [a,c,u,v]=nums(line.match(/\(rect [^)]+\)/)[0]);
    const rotate=line.includes('(vertical)');
    const font=pin?14:line.startsWith('\t\t')?9:name===texts[1]?10:8;
    label(x+(a+u)/2,y+(c+v)/2,name,font,color,rotate?-90:0);
  }
}
draw('</svg>');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:3640,height:3000}});
    await p.setContent('<body style="margin:0">'+svg.join('')+'</body>');
    await p.screenshot({path:'lagus3-schematic.png'});
    if(process.argv[2])await p.screenshot({path:process.argv[2],clip:{x:1130,y:1160,width:840,height:540}});
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
