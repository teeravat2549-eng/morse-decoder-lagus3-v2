// Interactive schematic for the Round 2 design. SVG units are absolute BDF coordinates.
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const desk=$('qDesk'),stage=$('diagramWindow'),svg=$('diagramImg'),tip=$('qTip'),panel=$('qInspect');
 const select=$('gateSelect'),picker=$('wirePicker');
 const {parts,byId,terminals,net,role,meaning,levels}=QuartusHelp;
 const drawing=QuartusDrawing, data=LAGUS3_DATA;
 const contacts=[...terminals.values()], nets=[...net.values()], wired=nets.filter(n=>n.segments.length);
 const segmentNet=[];
 for(const n of wired)for(const i of n.segments)segmentNet[i]=n;
 const pinButton=id=>`<button type="button" data-pin="${id}">${id}</button>`;
 const wireButton=n=>`<button type="button" data-net="${n}">${n}</button>`;
 const pLink=(id,label=id)=>`<button type="button" data-part="${id}">${label}</button>`;
 const xy=p=>[(p.rect[0]+p.rect[2])/2,(p.rect[1]+p.rect[3])/2];
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const path=i=>{const [x,y,u,v]=data.connectors[i];return `M${x} ${y}L${u} ${v}`};
 const wirePath=n=>n.segments.map(i=>`<path d="${path(i)}"/>`).join('');
 const ends=n=>[n.driver,...n.sinks].map(id=>terminals.get(id));
 const address=(t,withID=true)=>{
  if(!t.leg)return '';
  const hash=encodeURIComponent(t.chip.id+' '+t.leg.label);
  return `<a href="eight.html?rev=x2-board-2412d#${hash}" class="q-dip" target="_blank" rel="noopener" title="เปิดผังบอร์ดที่ ${t.chip.id} ขา ${t.leg.label} · ${t.leg.hole}">${withID?t.chip.id+' ':''}ขา ${t.leg.label} · ${t.leg.hole} ↗</a>`
 };
 const lineColor=n=>['S6','STATE_DECODER.Y6N'].includes(n.name)?'ledn':['S7','STATE_DECODER.Y7N'].includes(n.name)?'ledc':['X2','PULSE','NOT_PRESS_QD'].includes(n.name)?'timed':'';
 function partColor(p){
  if(p.type==='INPUT')return 'green';
  if(p.id==='LED_N'||p.id==='S6_N')return 'ledn';
  if(p.id==='LED_C'||p.id==='S7_N')return 'ledc';
  if(p.type==='OUTPUT')return 'port';
  if(['VCC','GND'].includes(p.type))return 'tie';
  if(p.group.startsWith('Part 1'))return 'timing';
  if(/^[DB]\d/.test(p.id))return ['bd0','bd1','bd2'][+p.id[1]];
  return 'state';
 }
 for(const p of parts)select.add(new Option(p.id+' · '+p.type,p.index));
 for(const n of wired)picker.add(new Option(n.name,n.name));
 const quick=['Morse_In','PULSE','X2','NOT_PRESS_QD','IN_010','B0.OUT','B1.OUT','B2.OUT','D0.OUT','D1.OUT','D2.OUT','S6','S7'];
 $('qShortcuts').innerHTML=quick.map(s=>`<button data-track="${s}">${s}</button>`).join('');
 const views={
  full:[130,-75,3640,3000,'PRESS_COUNT'],timing:[2380,0,1370,1530,'PRESS_COUNT'],
  memory:[1060,275,2570,1210,'RX_FF'],decode:[384,735,594,545,'STATE_DECODER'],
  logic:[212,818,2145,1810,'B0'],safe:[1870,542,1580,1905,'D1'],
  state:[946,247,520,399,'STATE_FF'],led:[212,775,1020,2134,'S6_N']
 };
 const regions=[
  [2370,340,1360,1165,'timing','Part 1   /   7474  +  74161 × 2'],
  [180,305,2140,2349,'state','Part 2   /   Moore FSM'],
  [276,2670,976,216,'ledn','Right Box   /   LED'],
 ];
 const label=([s,x,y,angle,sz],attr)=>`<text transform="translate(${x} ${y}) rotate(${angle})" style="font-size:${sz}px" ${attr}>${esc(s)}</text>`;
 // Ports and supply symbols keep their electrical names in both views.
 const switchable=p=>!['INPUT','OUTPUT','VCC','GND'].includes(p.type);
 const caption=p=>switchable(p)?(svg.dataset.caption==='type'?p.type:p.id):p.name||p.type;
 const captionKey='lagus3.x2.quartus.caption';
 function setCaption(value){
  svg.dataset.caption=value==='type'?'type':'name';
  for(const b of $('qCaption').children)b.setAttribute('aria-pressed',String(b.dataset.caption===svg.dataset.caption));
  for(const p of parts){
   const [x,y,r,b]=p.rect,vertical=p.type==='INPUT',w=vertical?b-y:r-x,h=vertical?r-x:b-y;
   const text=nodes.get(p.id).querySelector('.q-mini'),title=caption(p);
   text.textContent=title;
   text.style.fontSize=Math.min(p.type.startsWith('74')?24:17,h*.72,w*1.45/title.length)+'px';
  }
 }
 function shape(p){
  const [x,y,r,b]=p.rect,w=r-x,h=b-y,ic=p.type.startsWith('74');
  const lines=drawing.shapes[drawing.icons[p.id]];
  const tags=drawing.labels[p.id].map(a=>{
   const term=p.id+'.'+a[0],known=terminals.has(term);
   return label(a,known?`class="q-leg" data-contact="${term}"`:`class="${a[0]===p.id?'q-id':'q-kind'}"`)
  }).join('');
  const mini=w<h&&p.type==='INPUT'?`translate(${(x+r)/2} ${(y+b)/2}) rotate(-90)`:`translate(${(x+r)/2} ${(y+b)/2})`;
  return `<g class="q-object ${partColor(p)} ${ic?'q-ic':''} ${switchable(p)?'q-switchable':''}" data-object="${p.id}">
    <rect class="q-area" x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w,h,15)/4}"/>
    <g class="q-detail"><g class="q-shape" transform="translate(${x} ${y})">${lines}</g>${tags}</g>
    <text class="q-mini" transform="${mini}"></text>
   </g>`
 }
 svg.innerHTML=`<g class="q-regions">${regions.map(([x,y,w,h,cl,s])=>`<g class="${cl}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22"/><text x="${x+20}" y="${y-38}">${s}</text></g>`).join('')}</g>
 <g id="qWires">${wired.map(n=>`<path data-bus="${n.name}" class="${lineColor(n)}" d="${n.segments.map(path).join('')}"/>`).join('')}</g>
 <g id="qLeads"></g><g id="netOverlay" aria-hidden="true"></g>
 <g class="q-dots">${data.junctions.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.15"/>`).join('')}</g>
 <g id="qLabels">${Object.entries(drawing.anchor).map(([i,a])=>label([data.connectors[i][4],...a],`data-label="${segmentNet[i].name}"`)).join('')}</g>
 <g id="qThings">${parts.map(shape).join('')}</g>
 <g id="qSockets">${contacts.map(t=>`<circle cx="${t.x}" cy="${t.y}" r="2.7" data-contact="${t.id}" class="${!t.net.segments.length?'q-unused':t.out?'q-out':'q-in'}"/>`).join('')}</g>
 <g id="qFocus"></g><g id="qLevels"></g><g id="qPreview"></g><g id="qLandmarks"></g>`;
 const nodes=new Map([...svg.querySelectorAll('[data-object]')].map(n=>[n.dataset.object,n]));
 let preference;
 try{preference=localStorage.getItem(captionKey)}catch{}
 setCaption(preference);
 $('qCaption').onclick=e=>{
  const value=e.target.dataset.caption;
  if(!value||value===svg.dataset.caption)return;
  setCaption(value);
  try{localStorage.setItem(captionKey,value)}catch{}
  hideTip();landmarks()
 };
 const wires=new Map([...svg.querySelectorAll('[data-bus]')].map(n=>[n.dataset.bus,n]));
 const sockets=new Map([...$('qSockets').children].map(n=>[n.dataset.contact,n]));
 let current=byId.get('PRESS_COUNT'),chosen=null,activePin=null,mode='',values=null;
 const previous=[];
 let camera={x:3316,y:1004,k:1.8},width=0,height=0;
const landmarkGroups={
  full:['PRESS_COUNT','RX_FF','PAUSE_COUNT','STATE_DECODER','STATE_FF','D0','D1','D2','LED_N','LED_C'],
  timing:['PRESS_COUNT','PAUSE_COUNT','RX_FF','DASH_PULSE','DOT_PULSE','RELEASE_PULSE','PRESS_NOT','CODE_X1','CODE_X0'],
  memory:['RX_FF','PRESS_COUNT','STATE_FF','PAUSE_COUNT'],
  decode:['STATE_DECODER','S6_N','S7_N','S1_N'],
  logic:['B0','B1','B2','IN_010_GATE','STATE_DECODER','D0','D1','D2'],
  safe:['D0','D1','D2','PRESS_COUNT','PRESS_NOT','X2','B0','B1','B2','RELEASE_PULSE'],
  state:['STATE_FF','Q0','Q1','Q2'],led:['LED_N','LED_C','S6_N','S7_N','STATE_DECODER']
 };
 function wireBounds(n){
  const rects=ends(n).map(t=>t.part.rect).concat(n.segments.map(i=>data.connectors[i]));
  const X=rects.flatMap(([x,,u])=>[x,u]),Y=rects.flatMap(([,y,,v])=>[y,v]);
  const x=Math.min(...X),y=Math.min(...Y);
  return [x-24,y-24,Math.max(...X)-x+48,Math.max(...Y)-y+48]
 }
 // Anchor readable shortcuts beside important symbols at small scales without moving BDF points.
 function landmarks(){
  const group=$('qLandmarks');
  const {k,x:cx,y:cy}=camera;
  for(const el of svg.querySelectorAll('.q-tagged'))el.classList.remove('q-tagged');
  if(k>=1.08){group.replaceChildren();return}
  const focus=chosen?ends(chosen).map(t=>t.part.id):['DASH_PULSE','DOT_PULSE',...(landmarkGroups[mode]||landmarkGroups.full)];
  const labels=new Set([current.id,...focus]);
  const priority=labels.size;
  // Preserve context at fit-all, then reveal more names as space opens up.
  if(!chosen&&k>=.22)for(const p of parts){
   if(switchable(p)&&parseFloat(nodes.get(p.id).querySelector('.q-mini').style.fontSize)*k<11)labels.add(p.id)
  }
  const bounds=p=>{
   const [x,y,r,b]=p.rect;
   return [width/2+(x-cx)*k,height/2+(y-cy)*k,width/2+(r-cx)*k,height/2+(b-cy)*k]
  };
  const blocked=parts.map(bounds);
  const obstacles=[...blocked];
  if(chosen)for(const i of chosen.segments){
   const [x,y,u,v]=data.connectors[i];
   blocked.push(bounds({rect:[Math.min(x,u),Math.min(y,v),Math.max(x,u),Math.max(y,v)]}))
  }
  const marks=[];
  let ordinal=0;
  for(const id of labels){
   const important=ordinal++<priority;
   const p=byId.get(id),[x,y,r,b]=bounds(p),mx=(x+r)/2,my=(y+b)/2;
   if(mx<0||mx>width||my<0||my>height)continue;
   const compact=k<.18,title=caption(p),w=title.length*(compact?6.6:7.2)+(compact?9:14),h=compact?18:21;
   const opts=[[r+7,my-h/2],[x-7-w,my-h/2],[mx-w/2,y-7-h],[mx-w/2,b+7],
    [r+5,y-h-6],[x-5-w,y-h-6],[r+5,b+6],[x-5-w,b+6]];
   if(mx<width/2)opts.unshift(opts.splice(1,1)[0]);
   if(id==='DASH_PULSE'||id==='DOT_PULSE'){
    const top=id==='DASH_PULSE'?y-h-5:b+5;
    for(const offset of [-.8,-.2,-.5])opts.unshift([mx+w*offset,top])
   }
   opts.push([Math.max(6,Math.min(width-w-7,mx-w/2)),y-h-6],[Math.max(6,Math.min(width-w-7,mx-w/2)),b+6]);
   // In a dense overview, look beyond the immediate neighbours for the
   // active view's labels. Leave all gate bodies and other labels clickable.
   let fallback;
   const available=([a,c])=>{
    if(a<5||c<5||a+w>width-5||c+h>height-5||
     blocked.some(([x0,y0,x1,y1])=>a<x1+3&&a+w>x0-3&&c<y1+3&&c+h>y0-3))return false;
    // Prefer a clear corridor from the part to the edge of its caption.
    const ax=Math.max(a,Math.min(a+w,mx)),ay=Math.max(c,Math.min(c+h,my));
    const left=Math.min(mx,ax),right=Math.max(mx,ax),top=Math.min(my,ay),bottom=Math.max(my,ay);
    if(obstacles.some(([x0,y0,x1,y1],i)=>i!==p.index&&left<x1&&right>x0&&top<y1&&bottom>y0)){
     fallback??=[a,c];return false
    }
    return true
   };
   let fit=opts.find(available);
   if(!fit&&important){
    // Look to either side before extending a leader past a stacked counter.
    for(let shift=6;shift<=48&&!fit;shift+=6){
     fit=[x-w-6,r+6].flatMap(a=>[[a,my-h/2-shift],[a,my-h/2+shift]]).find(available)
    }
   }
   if(!fit&&important){
    const offsets=[0,-.3,.3,-.5,.5,-.65,.65];
    for(let gap=5;gap<=80&&!fit;gap+=4){
     for(const dx of offsets){
      const left=Math.max(6,Math.min(width-w-6,mx+w*(dx-.5)));
      const above=[left,y-gap-h],below=[left,b+gap];
      fit=(id==='DOT_PULSE'?[below,above]:[above,below]).find(available);
      if(fit)break
     }
    }
   }
   fit??=fallback;
   if(!fit)continue;
   const [a,c]=fit;
   const box=[a,c,a+w,c+h];
   blocked.push(box);obstacles.push(box);
   nodes.get(id).classList.add('q-tagged');
   const sx=(a-width/2)/k+cx,sy=(c-height/2)/k+cy;
   const ax=Math.max(a,Math.min(a+w,mx)),ay=Math.max(c,Math.min(c+h,my));
   marks.push('<g data-landmark="'+id+'" class="'+partColor(p)+(p===current?' q-current':'')+'" transform="translate('+sx+' '+sy+') scale('+(1/k)+')">'+
     '<line x1="'+(Math.max(x,Math.min(r,ax))-a)+'" y1="'+(Math.max(y,Math.min(b,ay))-c)+'" x2="'+(ax-a)+'" y2="'+(ay-c)+'"/>'+
     '<rect width="'+w+'" height="'+h+'" rx="5"/><text x="'+w/2+'" y="'+(h/2+.5)+'" style="font-size:'+(compact?11:12)+'px">'+esc(title)+'</text></g>')
  }
  group.innerHTML=marks.join('')
 }
 function wholeWire(){
  if(!chosen)return;
  remember();mode='wire';hideTip();frame();$('qBack').disabled=false;
  if(small())stage.scrollIntoView({block:'center',behavior:'instant'})
 }
 let levelsKey='';
 function drawReadings(){
  const k=camera.k,key=values&&k>=1.08?current.id+' '+k:'';
  if(key===levelsKey)return;
  levelsKey=key;
  const reading=t=>{
   const val=values[t.net.name]??'?';
   return '<g transform="translate('+t.x+' '+t.y+') scale('+(1/k)+')" data-bit="'+val+'"><circle r="7.4"/><text data-terminal="'+t.id+'" y=".6">'+val+'</text></g>'
  };
  $('qLevels').innerHTML=key?current.contacts.map(reading).join(''):''
 }
 function frame(){
  width=stage.clientWidth;height=stage.clientHeight;
  if(!width||!height)return;
  const min=Math.min(width/3640,height/3000);
  if(mode){
   const [x,y,w,h]=mode==='wire'?wireBounds(chosen):views[mode];
   // Leave room for endpoint labels above and below a fitted wire.
   const room=mode==='wire'?Math.max(height*.75,height-60):height;
   camera={x:x+w/2,y:y+h/2,k:Math.min(width/w,room/h)*.97}
  }
  camera.k=Math.max(min*.97,Math.min(camera.k,5));
  const w=width/camera.k,h=height/camera.k;
  camera.x=Math.min(3770,Math.max(130,camera.x));camera.y=Math.min(2925,Math.max(-75,camera.y));
  svg.setAttribute('viewBox',[camera.x-w/2,camera.y-h/2,w,h].join(' '));
  svg.dataset.scale=camera.k<.48?'map':camera.k<1.08?'mid':'near';
  landmarks();drawReadings();
  $('qCenter').textContent=Math.round(camera.k*100)+'%';
  $('bdfMinus').disabled=camera.k<=min*.97+.001;
  $('bdfPlus').disabled=camera.k>=4.999;
  for(const b of desk.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(mode===b.dataset.view));
 }
 let waitingForSize=false;
 function focusPart(p){
  mode='';waitingForSize=!stage.clientWidth;
  const [x,y]=xy(p);
  camera={x,y,k:Math.min(p.type.startsWith('74')?1.88:2.35,
    (stage.clientWidth||650)/(p.rect[2]-p.rect[0]+80),(stage.clientHeight||465)/(p.rect[3]-p.rect[1]+56))};
  if(p.id==='PRESS_COUNT'){
   camera.y=1017;
   if(stage.clientWidth>=680){camera.x=3245;camera.k=Math.min(1.65,stage.clientWidth/610,stage.clientHeight/304)}
  }
  frame()
 }
 function zoom(mult,px=width/2,py=height/2){
  if(!width||!height)return;
  hideTip();mode='';
  const k=Math.max(.97*Math.min(width/3640,height/3000),Math.min(camera.k*mult,5));
  camera.x+=(px-width/2)*(1/camera.k-1/k);camera.y+=(py-height/2)*(1/camera.k-1/k);
  camera.k=k;frame()
 }
 const point=t=>`<circle cx="${t.x}" cy="${t.y}" r="4.7"/>`;
 // Follow endpoint pairs within one named net. An unjoined crossover is never a graph edge.
 function branch(n,to){
  const target=terminals.get(to),edges=new Map();
  for(const i of n.segments){
   const [x,y,u,v]=data.connectors[i],a=x+','+y,b=u+','+v;
   for(const [from,next] of [[a,b],[b,a]]){
    if(!edges.has(from))edges.set(from,[]);
    edges.get(from).push([next,i])
   }
  }
  const queue=[[n.source.join(','),[]]],seen=new Set();
  for(const [here,taken] of queue){
   if(here===target.x+','+target.y)return {...n,segments:taken};
   if(seen.has(here))continue;
   seen.add(here);
   for(const [next,i] of edges.get(here)||[])queue.push([next,[...taken,i]])
  }
  throw Error('Missing path to '+to)
 }
 const lights=['STATE_DECODER.Y6N','STATE_DECODER.Y7N','S6','S7'].map((s,i)=>{
  const n=net.get(s);return i<2?n:branch(n,i===2?'LED_N':'LED_C')
 });
 const trace=(n,cls)=>`<path class="${cls}" d="${n.segments.map(path).join('')}"/>`;
 function paint(){
  const group=new Set(),ids=new Set([current.id]);
  const special=mode==='safe'||mode==='led';
  const legend=desk.querySelector('.q-key');
  legend.innerHTML=mode==='safe'?'<i></i> ¬X2 → D1 <i class="direct"></i> X2 → D0, D2':
   mode==='led'?'<i></i> Y7N → C <i></i> Y6N → N':'<i></i> ขาเข้า <i></i> ขาออก <i></i> สายที่เลือก';
  const lines=[];
  for(const t of current.contacts){
   if(!t.net.segments.length||chosen||special)continue;
   const n=t.net;if(group.has(n.name))continue;
   group.add(n.name);
   if((n.name==='CLK'||/GND|LOGIC_HIGH/.test(n.name))&&current.contacts.length>1)continue;
   for(const c of ends(n))ids.add(c.part.id);
   lines.push(trace(n,t.out?'q-out':'q-in'))
  }
  if(chosen)for(const c of ends(chosen))ids.add(c.part.id);
  if(mode==='safe')for(const n of ['X2','NOT_PRESS_QD']){
   lines.push(trace(net.get(n),n==='X2'?'q-direct':'q-in'));for(const t of ends(net.get(n)))ids.add(t.part.id);
  }
  if(mode==='led'){
   for(const n of lights)lines.push(trace(n,lineColor(n)));
   for(const id of landmarkGroups.led)ids.add(id)
  }
  $('qLeads').innerHTML=lines.join('');
  for(const [id,node] of nodes){
   node.classList.toggle('selected',current.id===id);
   node.classList.toggle('neighbor',ids.has(id)&&current.id!==id);
  }
  for(const [id,el] of sockets)el.classList.toggle('picked',!!chosen&&terminals.get(id).net===chosen);
  const raw=chosen?wirePath(chosen):'';
  $('netOverlay').innerHTML=raw?`<g class="q-halo">${raw}</g><g class="q-hot">${raw}</g>`:'';
  $('qFocus').innerHTML=(chosen?ends(chosen).map(point).join(''):'')+(activePin?`<circle class="q-ring" cx="${activePin.x}" cy="${activePin.y}" r="7.1"/>`:'');
  for(const b of desk.querySelectorAll('[data-track]'))b.setAttribute('aria-pressed',String(chosen?.name===b.dataset.track));
  $('untrack').disabled=!chosen;
 }
 const bit=n=>values?`<span class="q-val" data-bit="${values[n.name]??'?'}">${values[n.name]??'?'}</span>`:'';
 const titleFor=t=>t.pin||t.part.id;
 const related=t=>t.out?t.net.sinks:[t.net.driver];
 const boardNote=p=>{
  if(/^D[012]$/.test(p.id))return p.id+'.OUT คือขาออกของเกต '+p.id+' ต่อเข้า STATE_FF.'+(1+Number(p.id[1]))+'D บนบอร์ดสายนี้ใช้ชื่อ '+p.id+' ใน Quartus ให้ตั้งชื่อที่เกตอย่างเดียว แล้วลากสายออกไปได้เลย';
  if(p.id==='MORSE_NOT'||p.id==='Morse_In')return 'บนบอร์ด L1-U1 ขา 2 ให้ NOT_MORSE แล้วผ่านอีกขั้นออกขา 4 เป็น Morse_In';
  if(['S6_N','S7_N','LED_C','LED_N','STATE_DECODER'].includes(p.id))return 'ไฟจริงติดเมื่อ Y6N หรือ Y7N เป็น 0 ส่วน LED_N และ LED_C ใน Quartus เป็น 1 เมื่อไฟติด';
  if(p.id==='DOT_PULSE'||p.id==='DASH_PULSE')return 'บนบอร์ดใช้ AND3 ของ 74LS11 โดยผูกขาที่เหลือไว้ที่ 1 ให้ทำงานเท่ากับ AND2';
  if(p.type==='OR4')return 'บนบอร์ดใช้ OR2 สามตัวรวมสี่อินพุต'+(/^D[12]_011_STATES$/.test(p.id)?' และใช้ผลที่ R4-U2 ขา 8 ร่วมกันทั้ง D1 กับ D2':'');
  return '';
 };
 function card(t){
  const empty=!t.net.segments.length;
  const dest=related(t);
  const linked=dest.map(id=>`<button type="button" class="q-peer" data-end="${id}">${id}</button>`).join('');
  return `<li class="${t.out?'q-out':'q-in'} ${t.net===chosen?'current':''}">
    <div class="q-terminal"><button type="button" data-socket="${t.id}" aria-pressed="${t===activePin}"><b>${titleFor(t)}</b>${empty?' · NC':' · '+t.net.name}${bit(t.net)}</button>${address(t,false)}</div>
    <div class="q-meaning">${role(t)}${empty?' · ไม่ได้ต่อสาย':''}</div>
    ${linked?`<div class="q-nearby"><span>${t.out?'ไปที่':'รับจาก'}</span> ${linked}</div>`:''}
  </li>`
 }
 function inspect(){
  const p=current;
  const physical=p.contacts.find(t=>t.leg);
  const at=activePin;
  const hint=boardNote(p);
  const context=mode==='safe'?'<div class="q-guide">ตามสองทางจาก QD ของ PRESS_COUNT<br>เส้นตรง '+wireButton('X2')+' เข้า OR ของ D0 และ D2 ส่วนเส้นที่กลับขั้ว '+wireButton('NOT_PRESS_QD')+' เข้า AND ของ D1 พอ X2 = 1 จึงได้ D = 101</div>':'';
  const pinTop=at?`<div class="q-activepin"><div><b>${at.id}</b> ${bit(at.net)}</div>
    <p>${role(at)}${at.net.segments.length?'':' · ขาออกนี้ไม่ได้ต่อสาย'}</p>${address(at)}</div>`:'';
  const mapButton=physical?`<a class="q-boardref" href="eight.html?rev=x2-board-2412d#${encodeURIComponent(physical.chip.id+' '+(at?.leg||p.outs.find(t=>t.leg&&t.net.segments.length)?.leg||physical.leg).label)}" target="_blank" rel="noopener">${physical.chip.id} · ${physical.chip.label} ↗</a>`:'';
  // Keep the pin buttons in the same panel as the source, so an off-screen net is still navigable.
  $('gateInfo').innerHTML=`<div class="q-tags"><span>${p.group}</span>${mapButton}</div>
   <div class="q-head"><h2>${p.id}</h2><code>${p.type}</code></div>
   <h3>${p.title}</h3><p>${p.job}</p>${context}
   ${p.formula?`<div class="q-formula">${p.formula}</div>`:''}
   ${pinTop}
   <div id="wirePath" aria-live="polite" hidden></div>
   <div id="qPorts"></div>`;
  if(chosen){
   const n=chosen;
   $('wirePath').hidden=false;
   $('wirePath').innerHTML=`<div class="q-signal"><b>${n.name} ${bit(n)}</b><button id="qFitWire">ดูสายทั้งเส้น</button><button id="qRelease" title="ซ่อนเส้นที่เลือก" aria-label="ซ่อนเส้นที่เลือก">×</button></div>
    <p>${meaning(n)}</p><div class="q-route">ต้นทาง ${pinButton(n.driver)}</div>
    <div class="q-route">ปลายทาง ${n.sinks.map(pinButton).join(' ')}</div>`;
   if(at)$('wirePath').querySelector(`[data-pin="${at.id}"]`)?.setAttribute('aria-current','true');
  }
  const group=(name,items)=>items.length?`<div class="q-section">${name} <span>${items.length}</span></div><ul>${[...items].sort((a,b)=>Number(!a.net.segments.length)-Number(!b.net.segments.length)).map(card).join('')}</ul>`:'';
  $('qPorts').innerHTML=(hint?`<div class="q-boardhint">${hint}</div>`:'')+
   group(p.type==='INPUT'?'ส่งเข้าวงจร':'ขาออก',p.outs)+group(p.type==='OUTPUT'?'รับจากวงจร':'ขาเข้า',p.ins)+
   `<div class="q-reference">กดชื่อขาเพื่อตามสายใน BDF หรือกดเลขขาเพื่อดูรูบนบอร์ด · CLRN, RST_N และ Y0N–Y7N ทำงานที่ 0 ส่วน N ใน LED_N หมายถึงตัวอักษร N</div>`;
  $('gateNote').textContent=p.id+' · '+p.type+' · BDF ('+p.rect.slice(0,2).join(', ')+')'+(chosen?' · '+chosen.name:'');
 }
 function remember(){
  const spot={id:current.id,bus:chosen?.name,contact:activePin?.id,mode,camera:{...camera}};
  if(JSON.stringify(previous.at(-1))!==JSON.stringify(spot))previous.push(spot);
  if(previous.length>50)previous.shift();
 }
 function choose(p,{n=null,t=null,recenter=false,view='',rememberIt=true,restore=null,scroll=false}={}){
  hideTip();$('qCross').hidden=true;
  if(rememberIt)remember();
  current=p;chosen=n;activePin=t;
  select.value=p.index;picker.value=n?.name||'';
  if(restore){camera={...restore};mode=view;frame()}
  else if(view){mode=view;frame()}
  else if(recenter)focusPart(p);
  else if(mode==='led'||mode==='wire'||mode==='safe'){mode='';frame()}
  else if(camera.k<1.08)landmarks();
  $('qBack').disabled=!previous.length;
  paint();drawReadings();inspect();panel.scrollTop=0;
  $('qJump').hidden=false;
  $('qJump').textContent=(t?t.id:p.id)+' · ดูจุดต่อ ↓';
  $('qHint').querySelector('.q-finger').textContent=chosen?chosen.name+' · '+meaning(chosen):'แตะเพื่อดูจุดต่อ · ลากเพื่อเลื่อน · ใช้สองนิ้วซูม';
  if(scroll)stage.scrollIntoView({block:'center',behavior:'instant'})
 }
 function goPin(t,recenter=true,scroll=false){
  choose(t.part,{t,n:t.net.segments.length?t.net:null,recenter,scroll})
 }
 function goWire(n,center=true,scroll=false){
  if(!n)return clear();
  const t=terminals.get(n.driver);
  choose(t.part,{t,n,recenter:center,scroll})
 }
 function clear(){
  if(!chosen&&!activePin)return;
  choose(current);
 }
 function back(){
  const prev=previous.pop();if(!prev)return;
  choose(byId.get(prev.id),{n:net.get(prev.bus),t:terminals.get(prev.contact),view:prev.mode,restore:prev.camera,rememberIt:false})
 }
 function small(){return matchMedia('(max-width: 930px)').matches}
 function follow(id){
  goPin(terminals.get(id),true,small());
 }
 function navigate(el){
  const b=el.closest('button');if(!b)return;
  if(b.dataset.pin||b.dataset.end)follow(b.dataset.pin||b.dataset.end);
  else if(b.dataset.socket){
   const t=terminals.get(b.dataset.socket);goPin(t,true,small())
  }
  else if(b.dataset.part)choose(byId.get(b.dataset.part),{recenter:true,scroll:true});
  else if(b.dataset.net)goWire(net.get(b.dataset.net),true,true);
  else if(b.dataset.track)goWire(net.get(b.dataset.track),true,small());
  else if(b.dataset.view){
   const view=b.dataset.view;choose(byId.get(views[view][4]),{view})
  }
  else if(b.id==='qFitWire')wholeWire();
  else if(b.id==='qRelease')clear()
 }
 panel.addEventListener('click',e=>{
  const key=e.detail===0;navigate(e.target);
  if(key)stage.focus({preventScroll:true})
 });
 desk.querySelector('.q-views').onclick=e=>navigate(e.target);
 $('qShortcuts').onclick=e=>navigate(e.target);
 select.onchange=()=>choose(parts[+select.value],{recenter:true});
 picker.onchange=()=>goWire(net.get(picker.value));
 $('untrack').onclick=clear;
 $('qBack').onclick=back;
 $('qJump').onclick=()=>{panel.scrollIntoView({block:'start'});panel.focus({preventScroll:true})};
 $('bdfMinus').onclick=()=>zoom(1/1.3);
 $('bdfPlus').onclick=()=>zoom(1.3);
 $('qCenter').onclick=()=>focusPart(current);
 $('qTheme').onclick=()=>{const day=desk.classList.toggle('q-day');$('qTheme').textContent=day?'☾':'☼'};
 let scrollBefore=0;
 function expand(){
  const big=desk.classList.toggle('q-full');
  if(big)scrollBefore=window.scrollY;
  document.documentElement.classList.toggle('q-locked',big);
  $('qExpand').setAttribute('aria-pressed',String(big));
  $('qExpand').setAttribute('aria-label',big?'ย่อพื้นที่ผัง':'ขยายพื้นที่ผัง');
  $('qExpand').title=$('qExpand').getAttribute('aria-label');
  if(!big)window.scrollTo(0,scrollBefore);
  frame()
 }
 $('qExpand').onclick=expand;
 new ResizeObserver(()=>{
  if(!stage.clientWidth)return;
  hideTip();
  if(waitingForSize&&!mode)focusPart(current);else frame()
 }).observe(stage);
 window.addEventListener('hashchange',()=>{
  if($('tab-woner').hidden&&desk.classList.contains('q-full'))expand();
  if(!$('tab-woner').hidden)frame()
 });

 // Labels are selectable too. For nearby lines pick the closest actual segment, not SVG paint order.
 function hit(e){
  const el=e.target.dataset;
  const badge=e.target.closest('[data-landmark]');
  if(badge)return {p:byId.get(badge.dataset.landmark),zoom:true};
  if(el.contact)return {t:terminals.get(el.contact)};
  const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const large=e.pointerType==='touch',k=camera.k;
  const r=Math.min(large?11:7,(large?16:7)/k);
  let closest,dist=r*r;
  for(const t of contacts){
   const d=(x-t.x)**2+(y-t.y)**2;
   if(d<dist){closest=t;dist=d}
  }
  if(closest)return {t:closest};
  const object=e.target.closest('[data-object]');
  if(object){
   const p=byId.get(object.dataset.object);
   const [a,b,c,d]=p.rect;
   if(Math.min(x-a,y-b,c-x,d-y)>1.8)return {p};
  }
  if(el.label)return {n:net.get(el.label)};
  dist=Math.min(large?18:9,(large?13:6)/k)**2;
  const axis=[null,null],gap=[Infinity,Infinity];
  for(let i=0;i<data.connectors.length;i++){
   const [a,b,c,d]=data.connectors[i];
   const dx=Math.max(0,x-Math.max(a,c),Math.min(a,c)-x);
   const dy=Math.max(0,y-Math.max(b,d),Math.min(b,d)-y);
   const delta=dx*dx+dy*dy;
   const j=+(a===c);
   if(delta<gap[j]){axis[j]=i;gap[j]=delta}
   if(delta<dist){closest=segmentNet[i];dist=delta}
  }
  if(closest&&Math.max(...gap)<Math.min(4,(large?10:3)/k)**2){
   const [i,j]=axis,hor=segmentNet[i],ver=segmentNet[j];
   const [x1,h,x2]=data.connectors[i],[v,y1,,y2]=data.connectors[j];
   if(hor!==ver&&Math.min(x1,x2)<v&&Math.max(x1,x2)>v&&Math.min(y1,y2)<h&&Math.max(y1,y2)>h)return {cross:[hor,ver]}
  }
  return closest?{n:closest}:object?{p:byId.get(object.dataset.object)}:null
 }
 let hoverKey='';
 function hideTip(){
  tip.hidden=true;hoverKey='';
  $('qPreview').replaceChildren();
  stage.classList.remove('q-over')
 }
 function preview(e){
  if(!$('qCross').hidden)return;
  const a=hit(e);
  if(!a)return hideTip();
  const {t,p}=a,n=t?.net||a.n;
  const id=a.cross?'cross:'+a.cross.map(w=>w.name).join('|'):(t?'pin:'+t.id:p?'part:'+p.id:'net:'+n.name);
  if(id!==hoverKey){
   stage.classList.add('q-over');
   hoverKey=id;
   if(a.cross){
    const [h,v]=a.cross;
    tip.innerHTML='<b>'+h.name+' × '+v.name+'</b><span>สายตัดกันแต่ไม่ได้ต่อถึงกัน</span><small>คลิกเพื่อเลือกแนวนอนหรือแนวตั้ง</small>';
    $('qPreview').innerHTML=trace(h,'q-cross-x')+trace(v,'q-cross-y');
   }else{
   const head=p?p.id+' · '+p.type:t?t.id:n.name;
   const desc=p?p.title:t?role(t)+(n.segments.length?(role(t).includes(n.name)?'':' · '+n.name):' · ไม่ได้ต่อสาย'):meaning(n);
   const from=p?p.ins.filter(x=>!['VCC','GND'].includes(terminals.get(x.net.driver).part.type)).map(t=>t.net.name):[n.driver];
   const to=p?p.outs.filter(x=>x.net.segments.length).map(t=>t.net.name):n.sinks;
   const join=a=>a.slice(0,4).join(', ')+(a.length>4?'  +'+(a.length-4):'');
   const row=p?[(from.length?'เข้า '+join(from):''),(to.length?'ออก '+join(to):'')].filter(Boolean).join(' · '):
     (n.segments.length?join(from)+' → '+join(to):'');
   tip.innerHTML=`<b>${head} ${n?bit(n):''}</b><span>${desc}</span>${row?`<small>${row}</small>`:''}${t?.leg?`<small>${t.chip.id} ขา ${t.leg.label} · ${t.leg.hole}</small>`:''}`;
   if(p){
    const [x,y,u,v]=p.rect;
    const lines=p.contacts.filter(c=>c.net.segments.length&&(!/LOGIC_HIGH|GND|CLK/.test(c.net.name)||p.contacts.length===1)).map(c=>trace(c.net,c.out?'q-over-out':'q-over-in')).join('');
    $('qPreview').innerHTML=lines+`<rect x="${x-2}" y="${y-2}" width="${u-x+4}" height="${v-y+4}" rx="4"/>`
   }else $('qPreview').innerHTML=trace(n,'q-peek')+ends(n).map(point).join('');
   }
   tip.hidden=false
  }
  const box=stage.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
  const tw=tip.offsetWidth,th=tip.offsetHeight;
  const left=x+tw+22<width?x+16:Math.max(6,x-tw-16);
  let top=Math.max(6,Math.min(height-th-6,y+12));
  if(left<x&&left+tw>x&&y>th+18)top=y-th-12;
  tip.style.transform=`translate(${Math.round(left)}px,${Math.round(top)}px)`
 }
 function pick(a){
  if(a?.cross){
   const [h,v]=a.cross;
   const bar=$('qCross');
   bar.innerHTML='<b>สายตัดกัน ไม่มีจุดเชื่อม</b><div><button data-cross="'+h.name+'">↔ '+h.name+'</button><button data-cross="'+v.name+'">↕ '+v.name+'</button><button aria-label="ปิดตัวเลือกสาย">×</button></div>';
   bar.hidden=false;
   $('qPreview').innerHTML=trace(h,'q-cross-x')+trace(v,'q-cross-y');
  }
  else if(a?.t)goPin(a.t,false);
  else if(a?.n)goWire(a.n,false);
  else if(a?.p)choose(a.p,{recenter:a.zoom||camera.k<.52});
  else clear()
 }
 $('qCross').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  $('qCross').hidden=true;hideTip();
  if(b.dataset.cross)goWire(net.get(b.dataset.cross),false);
  stage.focus({preventScroll:true})
 };
 const pointers=new Map();
 let moved=false,origin,gesture;
 const pair=()=>{
  const [a,b]=[...pointers.values()],r=stage.getBoundingClientRect();
  return {dist:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),x:(a.x+b.x)/2-r.x,y:(a.y+b.y)/2-r.y}
 };
 // Pointer events already implement panning and pinch. Cancel the browser's parallel
 // fling recognizer so it does not swallow the next tap on the view controls.
 stage.addEventListener('touchmove',e=>{
  if(e.cancelable&&pointers.size)e.preventDefault()
 },{passive:false});
 stage.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest('button'))return;
  $('qCross').hidden=true;hideTip();stage.focus({preventScroll:true});
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===1){
   origin={x:e.clientX,y:e.clientY,a:hit(e),start:{...camera}};
   moved=false
  }else if(pointers.size===2){gesture=pair();moved=true}
  stage.setPointerCapture(e.pointerId)
 });
 stage.addEventListener('pointermove',e=>{
  if(!pointers.size){
   if(e.pointerType!=='touch'&&!e.target.closest('button'))preview(e);
   return
  }
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>=2){
   const next=pair();zoom(next.dist/gesture.dist,gesture.x,gesture.y);
   camera.x+=(gesture.x-next.x)/camera.k;camera.y+=(gesture.y-next.y)/camera.k;
   gesture=next;frame();return
  }
  const dx=e.clientX-origin.x,dy=e.clientY-origin.y;
  if(!moved&&Math.hypot(dx,dy)<5)return;
  moved=true;mode='';stage.classList.add('panning');
  camera.x=origin.start.x-dx/camera.k;camera.y=origin.start.y-dy/camera.k;frame()
 });
 function release(e){
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);
  if(pointers.size===1){origin={...[...pointers.values()][0],start:{...camera}};moved=true}
  if(pointers.size)return;
  stage.classList.remove('panning');
  if(!moved&&e.type==='pointerup')pick(origin.a);
  moved=false
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,release);
 stage.addEventListener('pointerleave',hideTip);
 stage.addEventListener('wheel',e=>{
  if(e.shiftKey||e.altKey||!e.deltaY)return;
  const r=stage.getBoundingClientRect();
  if((e.deltaY>0&&$('bdfMinus').disabled)||(e.deltaY<0&&$('bdfPlus').disabled))return;
  e.preventDefault();zoom(Math.exp(-Math.max(-300,Math.min(300,e.deltaY*(e.deltaMode?20:1)))*.002),
    e.clientX-r.x,e.clientY-r.y)
 },{passive:false});
 stage.addEventListener('keydown',e=>{
  if(e.target!==stage)return;
  const move={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(move){
   mode='';hideTip();camera.x+=move[0]*65/camera.k;camera.y+=move[1]*65/camera.k;frame()
  }else if(e.key==='+'||e.key==='=')zoom(1.3);
  else if(e.key==='-')zoom(1/1.3);
  else if(e.key==='0')$('fitCircuit').click();
  else if(e.key==='Enter')focusPart(current);
  else return;
  e.preventDefault()
 });
 document.addEventListener('keydown',e=>{
  if($('tab-woner').hidden)return;
  if(e.key==='Escape'){
   hideTip();
   if(!$('qCross').hidden)$('qCross').hidden=true;
   else if(desk.classList.contains('q-full'))expand();else clear()
  }
  if(e.key==='Tab'&&desk.classList.contains('q-full')){
   const all=[...desk.querySelectorAll('button,select,a[href],[tabindex="0"]')].filter(x=>!x.disabled&&x.getClientRects().length);
   if(e.shiftKey&&document.activeElement===all[0]){e.preventDefault();all.at(-1).focus()}
   else if(!e.shiftKey&&document.activeElement===all.at(-1)){e.preventDefault();all[0].focus()}
  }
 });

 // Each example separates propagation after one rising edge, a key change, and the next edge.
 function examples(id){
  const list=Lab.run(id==='dot'||id==='dash'?'N':id);
  const wait=id==='N'||id==='C';
  const i=wait?list.findIndex(f=>f.after.pause===8):
   id==='dash'||id==='dot'?list.findIndex(f=>f.before.pulse&&f.before.x===(id==='dash'?2:1))-1:
   list.findIndex(f=>f.letter==='PRESS'&&f.after.press===(id==='seven'?7:8));
  const a=list[i],b=list[i+1];
  const labels=wait?['ปล่อยครบ 8 ขอบ','ยังปล่อยอยู่','รับ END แล้ว']:
   id==='hold'?['กดครบ 8 ขอบ','ยังกดอยู่','รับ OVERLONG แล้ว']:
   ['กดครบ '+a.after.press+' ขอบ','ปล่อยก่อนขอบถัดไป','หลังขอบรับค่า'];
  const tips=wait?['PAUSE ขึ้นเป็น 1 แล้ว แต่ Q ยังรอขอบขึ้นถัดไป','X = 011 ค้างอยู่เพราะยังไม่ได้กดใหม่','Q เปลี่ยนแล้ว ไฟ '+id+' จึงติด']:
   id==='hold'||id==='eight'?['ก่อนกดครั้งนี้ไฟ N ติดอยู่ พอ QD ขึ้น D เป็น 101 แต่ Q ยังอยู่ S6',id==='hold'?'ตัวนับค้างที่ 8 และ X2 ค้างเป็น 1':'PREV ยังเป็น 1 จึงรักษา X2 ไว้ ขณะเดียวกัน ¬X2 ปิด PULSE','74175 รับ 101 เข้า S5 ไฟทั้งสองดวงดับ'+(id==='hold'?' ตัวนับยังค้างที่ 8':' จากนั้นตัวนับกดจึงล้าง')]:
   ['ยังไม่ปล่อย จึงยังไม่มี PULSE','PULSE = 1 และ QC = '+(id==='dot'?'0 จึงได้ DOT':'1 จึงได้ DASH'),'เก็บสถานะใหม่แล้ว PREV กลับเป็น 0 และตัวนับกดล้างเป็น 0'];
  return [a.after,b.before,b.after].map((s,j)=>({s,label:labels[j],tip:tips[j],clk:+(j!==1)}))
 }
 let step=0,frames=[];
 function showLevels(){
  const f=frames[step],s=f?.s;
  values=f?levels(s,f.clk):null;
  $('caseSteps').hidden=$('caseExplain').hidden=!f;
  $('casePrev').disabled=!step;$('caseNext').disabled=step>=frames.length-1;
  $('sampleMark').textContent=f?(step+1)+'/3 · '+f.label:'';
  $('bitReadout').innerHTML=f?`<b>X ${Lab.bits(s.x)}</b><b>D ${Lab.bits(s.d)}</b><b>Q ${Lab.bits(s.q)}</b> <span>S${s.q} · LED ${s.n?'N':s.c?'C':'ดับ'}</span>`:'เลือกตัวอย่างเพื่อดูค่า 0 หรือ 1 ของสาย ณ จังหวะนั้น';
  $('caseExplain').textContent=f?'แบบจำลอง · '+f.tip+'  (นับกด '+s.press+' · นับปล่อย '+s.pause+') · ซูมเข้าที่ชิ้นส่วนเพื่อดูค่า 0/1 ที่ขา':'';
  for(const [n,el] of wires)el.dataset.level=values?values[n]:'';
  for(const [id,el] of sockets)el.dataset.level=values?values[terminals.get(id).net.name]??'?':'';
  levelsKey=null;drawReadings();hideTip();inspect()
 }
 $('caseSelect').onchange=e=>{frames=e.target.value?examples(e.target.value):[];step=0;showLevels()};
 $('casePrev').onclick=()=>{if(step){step--;showLevels()}};
 $('caseNext').onclick=()=>{if(step<frames.length-1){step++;showLevels()}};
 // A guided route complements free exploration. Every stop is a control on the same diagram.
 const flow=[
  ['เริ่มที่ปุ่ม','Morse_In','Morse_In ผ่านขอบขึ้นแล้ว 7474 เก็บไว้ใน MORSE_PREV กดปุ่มเมื่อไร ตัวนับช่วงปล่อยจะถูกล้าง','RX_FF','MORSE_NOT'],
  ['นับตอนกด','X2','อ่าน 74161 จาก QD ถึง QA ถ้าได้ 0111 ยังปล่อยเป็นขีดได้ พอเป็น 1000 ขา QD แยกไปเป็น X2 และเข้า PRESS_NOT','PRESS_COUNT','PRESS_NOT'],
  ['ดูช่วงที่ปล่อย','PULSE','PREV ยังเป็น 1 อยู่จึงรักษาจำนวนเดิมให้ทันอ่าน ถ้ายังไม่ถึง 8 ก็ได้พัลส์ไปตรวจ QC','PRESS_CLEAR','RELEASE_PULSE'],
  ['แยกจุดกับขีด','DASH','QC คือบิตน้ำหนัก 4 ต้องใช้กับ PULSE ตอน QC เป็น 0 จะได้ DOT ตอน QC เป็น 1 จะได้ DASH','DOT_PULSE','DASH_PULSE'],
  ['รอจบตัวอักษร','PAUSE','ปล่อยผ่าน 8 ขอบแล้ว PAUSE ขึ้นเป็น 1 ส่งให้ทั้ง X1 กับ X0 ได้ 011 ถ้าปล่อยต่ออีกขอบ FSM จึงรับ END','PAUSE_COUNT','CODE_X1','CODE_X0'],
  ['หา D จาก Q กับ X','IN_010','ดู S ของ 74138 กับรหัสสองบิตล่าง เช่น DASH ทุกแถวมี D0 เป็น 1 เลยต่อ IN_010 เข้า B0.IN3 ได้ตรง ๆ จากนั้นค่อยใช้ X2 ที่เกตสุดท้าย','IN_010_GATE','B0','D0','D1','D2'],
  ['เก็บค่าแล้วค่อยดูไฟ','Q0','ขอบขึ้นทำให้ค่า D ไปอยู่ที่ Q แล้ว Q จะวนเข้า 74138 ถ้า Q = 110 จะได้ไฟ N ถ้า Q = 111 จะได้ไฟ C','STATE_FF','STATE_DECODER','S6_N','S7_N']
 ];
 $('qWalk').innerHTML=`<section class="q-learn"><h2>ไล่จากปุ่มไปถึงไฟทีละจุด</h2>
 <p>เลือกชื่อสายเพื่อดูว่าต่อไปไหน หรือกดชื่อชิ้นส่วนเพื่อซูมเข้าไปดูทุกขา</p>
 <ol>${flow.map(([title,n,desc,...steps],i)=>`<li><div class="q-seq">${i+1}</div><div><h3>${title}</h3><p>${desc}</p><div>${wireButton(n)}${steps.map(id=>pLink(id)).join('')}</div></div></li>`).join('')}</ol></section>
 <details class="study"><summary>ดูหน้าที่ของ Flip-Flop และ Counter ทั้ง 4 ตัว</summary>
 <div class="q-chips">${['RX_FF','PRESS_COUNT','PAUSE_COUNT','STATE_FF'].map(id=>{
   const p=byId.get(id);return `<section>${pLink(id,id+' · '+p.type+' ↗')}<h3>${p.title}</h3><p>${p.job}</p><p>${({RX_FF:'ถ้าแตะแล้วปล่อยระหว่างสองขอบ 1Q จะไม่เคยเป็น 1 จึงไม่มี PULSE แต่ตัวนับช่วงปล่อยอาจเริ่มใหม่',PRESS_COUNT:'ถ้าล้างทันทีที่ปล่อย ข้อมูล QD อาจหายก่อน FSM อ่าน เราจึงใช้ PRESS_CLEAR รับทั้ง M และ PREV',PAUSE_COUNT:'จังหวะกดใช้ QD ของ PRESS_COUNT เป็น X2 ส่วนตัวนี้นับเฉพาะช่วงปล่อย แยกกันคนละไอซี',STATE_FF:'S5 รับ OVERLONG หรือสัญลักษณ์ต่อก็ยังอยู่ S5 จนรับ END จึงกลับ S0 อีกทางคือดึง RST_N ลง 0'})[id]}</p></section>`
  }).join('')}</div></details>`;
 $('qWalk').onclick=e=>navigate(e.target);
 $('networkTitle').textContent='พจนานุกรมสายและขา · '+wired.length+' เน็ตที่ต่ออยู่ และ '+(nets.length-wired.length)+' ขาที่เว้นไว้';
 $('qCounts').textContent=`ผังนี้มี ${data.symbols.length} สัญลักษณ์ ${data.pins.length} พอร์ต ${data.connectors.length} ท่อนสาย และ ${data.junctions.length} จุดแยกสาย ชื่อหน้าจุดบอกชิ้นส่วน ชื่อหลังจุดบอกขา เช่น PRESS_COUNT.QD หรือ D1.OUT ชื่อ D1 ในไฟล์นี้อยู่ที่เกต AND2 ขาออกต่อไปยัง STATE_FF.2D ส่วนสายตัดจริงให้ดูแท็บ 8`;
 function lookup(){
  const s=$('netSearch').value.trim().toLowerCase();
  const found=nets.filter(n=>[n.name,n.driver,...n.sinks,meaning(n),...ends(n).map(role)].join(' ').toLowerCase().includes(s));
  $('matches').textContent=found.length+' รายการ';
  $('netMatches').innerHTML=found.map(n=>`<tr data-net="${n.name}"><td>${n.segments.length?wireButton(n.name):'NC'}<p>${meaning(n)}</p></td><td>${pinButton(n.driver)}</td><td>${n.sinks.map(pinButton).join(' ')||'—'}</td></tr>`).join('')
 }
 $('netSearch').oninput=lookup;lookup();
 $('netMatches').onclick=e=>{
  const btn=e.target.closest('button');if(!btn)return;
  if(btn.dataset.pin)goPin(terminals.get(btn.dataset.pin),true,true);
  else navigate(btn)
 };
 for(const b of document.querySelectorAll('[data-find]')){
  b.onclick=()=>{
   const signal=net.get(b.dataset.signal);
   if(signal)goWire(signal,true,true);
   else if(byId.has(b.dataset.find))choose(byId.get(b.dataset.find),{recenter:true,scroll:true})
  }
 }
 choose(current,{recenter:true,rememberIt:false});showLevels()
})();
