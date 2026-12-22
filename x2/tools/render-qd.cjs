// Export the project schematic using Quartus BDF coordinates. Run from repo root.
const fs = require('node:fs');
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const bdf = fs.readFileSync('LAGUS3.bdf','utf8').replace(/\r/g,'');
const data = JSON.parse(fs.readFileSync('qd-data.js','utf8').split(/^\s*window\.LAGUS3_DATA\s*=\s*/)[1].trim().replace(/;$/,''));
const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="3640" height="3000" viewBox="130 -75 3640 3000" font-family="Arial" fill="none">'];
const draw = x => svg.push(x);
function label(x,y,text,size,color,rotate=0){
  draw('<text transform="translate('+x+' '+y+') rotate('+rotate+')" font-weight="600" text-anchor="middle" dominant-baseline="central" font-size="'+size+'" fill="'+color+'">'+text.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</text>');
}
const accent='#007e72', ink='#152f50';
draw('<rect x="130" y="-75" width="3640" height="3000" fill="white"/>');
label(750,-10,'LAGUS3    /    C + N     ·     Pure Moore FSM',44,ink);
label(750,43,data.symbols.length+' symbols    /    '+data.pins.length+' pins    /    '+data.connectors.length+' connectors    /    '+data.junctions.length+' junctions',26,'#465d76');
label(2560,1,'AND3     /     X2 → 101    /    Pure Moore',34,accent);
const sections = type => [...bdf.matchAll(new RegExp('^\\('+type+'\\n[\\s\\S]*?^\\)$','gm'))].map(m=>m[0]);
const nums = s => s.match(/-?\d+/g).map(Number);
const wires = sections('connector').map(c=>[...nums(c.match(/\(pt [^)]+\)/g).join(' ')),c.match(/\(text "([^"]+)"/)?.[1]||'']);
const joints = [...bdf.matchAll(/^\(junction \(pt (\d+) (\d+)\)\)/gm)].map(m=>[+m[1],+m[2]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
assert.deepEqual(wires,data.connectors);
assert.deepEqual(joints,data.junctions);
assert.equal(sections('symbol').length,data.symbols.length);
assert.equal(sections('pin').length,data.pins.length);
const wireBlocks=sections("connector");for(const [idx,[x,y,u,v,name]] of wires.entries()){
  const hot=['X2','NOT_PRESS_QD','NOT_QC'].includes(name);
  draw('<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+(hot?accent:'#486793')+'" stroke-width="'+(hot?3:1.35)+'"/>');
  if(name){
    const vertical=x===u;
    const rect=nums(wireBlocks[idx].match(/\(rect [^)]+\)/)[0]);
    // Reposition text only. No terminal, wire or junction is displaced.
    const [tx,ty]=({D2:[1300,305],NOT_X1:[1400,874],Q2:[721,568],Q1:[718,544],CLK:[1212,280],MORSE_PREV:[3194,608],PRESS_CLR_N:[3108,880]})[name]||[vertical?x-8:(rect[0]+rect[2])/2,vertical?(y+v)/2:y-8];
    label(tx,ty,name,hot?11:10,hot?accent:'#1f4c94',vertical?-90:0);
  }
}

for(const [x,y] of joints)draw('<circle cx="'+x+'" cy="'+y+'" r="3.4" fill="'+ink+'"/>');
for(const block of [...sections('symbol'),...sections('pin')]){
  const [x,y,r,b]=nums(block.match(/\(rect [^)]+\)/)[0]);
  const texts=[...block.matchAll(/^\t\(text "([^"]+)"/gm)].map(m=>m[1]);
  const pin=block.startsWith('(pin');
  const vertical=block.includes('(rotate270)');
  const color=['PRESS_NOT','X2','D0_SAFE','D1_SAFE','D2_SAFE'].includes(texts[1])?accent:ink;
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
  const shown=new Set();
  for(const line of block.split('\n').filter(s=>s.includes('(text "')&&!s.includes('(invisible)'))){
    const name=line.split('"')[1];
    if(pin&&name!==texts[1])continue;
    if(line.startsWith('\t\t')&&line.includes('(vertical)')!==vertical)continue;
    // Library symbols may carry both a pin label and a copy in the drawing.
    if(shown.has(name) || name==='3:8 DECODER' || name==='REGISTER' || name==='COUNTER')continue;
    shown.add(name);
    const [a,c,u,v]=nums(line.match(/\(rect [^)]+\)/)[0]);
    const rotate=line.includes('(vertical)');
    const font=pin?14:line.startsWith('\t\t')?9:name===texts[1]?10:8;
    const [tx,ty]=({PRESS_COUNT:[3334,1094],PAUSE_COUNT:[3334,1398],PRESS_CLEAR:[2977,870],X0_NOT:[2216,992]})[name]||[x+(a+u)/2,y+(c+v)/2];
    label(tx,ty,name,font,color,rotate?-90:0);
  }
}
draw('</svg>');
fs.writeFileSync('QD-schematic.svg',svg.join(''));
(async()=>{let browser=await chromium.launch({channel:'chrome'});try{
const p=await browser.newPage({viewport:{width:3640,height:3000},deviceScaleFactor:1.22});
await p.setContent('<body style="margin:0">'+svg.join('')+'</body>');
await p.screenshot({path:'lagus3-schematic.png'});
for(let [f,x,y,width,height]of [['counter',2640,878,917,276],['timing-block',2456,436,1280,1060],['next-state',1616,1176,968,1424]]){
await p.screenshot({path:f+'.png',clip:{x:x-130,y:y+75,width,height}})}
}finally{await browser.close()}})()
