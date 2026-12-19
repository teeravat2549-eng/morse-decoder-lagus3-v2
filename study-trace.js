// Trace actual SVG buses using the same vertices as the printed state diagram.
(() => {
 const $=q=>document.querySelector(q);
 const svg=$('#node-0').ownerSVGElement;
 const ns='http://www.w3.org/2000/svg';
 const routes={
   '01':'M129 145H209','12':'M281 145H361','23':'M433 145H513','34':'M585 145H665',
   '26':'M397 179V291','47':'M701 179V291','10':'M245 113V48H95V111',
   '30':'M555 113V48H95V111','50':'M165 325H40V48H95V111',
   '05':'M108 176V228H200V291','15':'M245 179V228H200V291','25':'M378 174V228H200V291',
   '35':'M555 179V228H200V291','45':'M735 145H775V228H200V291',
   '61':'M370 302L265 262V180','71':'M672 308L510 262H265V180',
   '65':'M397 360V398H200V362','75':'M701 360V398H200V362'
 };
 function highlight(root,q,d){
   root.querySelectorAll('.event-path').forEach(n=>n.remove());
   const path=routes[String(q)+d];
   const node=root.querySelector('[data-state-id="'+d+'"]');
   if(!path){
     if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
       node?.animate([{opacity:.3},{opacity:1}],{duration:400});
     return;
   }
   const line=document.createElementNS(ns,'path');
   line.setAttribute('class','event-path');line.setAttribute('d',path);
   line.setAttribute('fill','none');line.setAttribute('stroke','#049d9a');line.setAttribute('stroke-width','4');
   const dot=document.createElementNS(ns,'circle');
   dot.setAttribute('class','event-path');dot.setAttribute('r',6);dot.setAttribute('fill','#00459e');
   root.append(line,dot);
   const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:440;
   const start=performance.now(),length=line.getTotalLength();
   function tick(t){
     if(!dot.isConnected)return;
     const f=duration?Math.min(1,Math.max(0,(t-start)/duration)):1;
     const p=line.getPointAtLength(f*length);
     dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);
     if(f<1)requestAnimationFrame(tick);
   }
   tick(start);
 }
 svg.querySelectorAll('.fsm-node').forEach(n=>n.dataset.stateId=n.id.slice(5));
 const preview=svg.cloneNode(true);
 preview.removeAttribute('id');
 preview.setAttribute('class','fsm-mini');
 preview.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
 preview.querySelectorAll('defs,.fsm-node.active .event-path').forEach(n=>n.remove());
 preview.querySelectorAll('.fsm-node').forEach(n=>n.classList.remove('active'));
 const mini=document.createElement('details');
 mini.innerHTML='<summary>ดูเส้นบน State Diagram ของแถวที่เลือก</summary>';
 mini.append(preview);$('#study-3').append(mini);
 function showM(m){
   const q=m>>2,d=Lab.next[q][m%4];
   preview.querySelectorAll('[data-state-id]').forEach(n=>n.classList.toggle('active',+n.dataset.stateId===q));
   highlight(preview,q,d);
 }
 mini.ontoggle=()=>{if(mini.open)showM(+$('#gray-pair [aria-pressed=true]').dataset.min)};
 $('#tab-kmap').addEventListener('click',e=>{
   const b=e.target.closest('[data-min]');
   if(b){mini.open=true;showM(+b.dataset.min)}
 });
 window.addEventListener('lagus-state',()=>{
   const now=history.at(-1);
   if(!now||now.label==='RST')svg.querySelectorAll('.event-path').forEach(n=>n.remove());
   else highlight(svg,history.at(-2)?.state??0,now.state);
 });
 // Bind BDF identifiers to physical 8-board pins (a single chip contains multiple gates).
 const pins={
   RX_FF:'L1-U2 5',PRESS_COUNT:'L3-U1 12',PAUSE_COUNT:'L2-U1 11',STATE_FF:'L1-U3 9',
   STATE_DECODER:'L4-U2 1',RELEASE_PULSE:'L3-U2 8',DOT_PULSE:'L3-U2 3',DASH_PULSE:'L3-U2 6',
   CODE_X0:'L3-U3 8',CODE_X1:'L3-U3 6',PRESS_CLEAR:'L3-U3 3',MORSE_NOT:'L1-U1 2',
   DASH_NOT:'L2-U2 2',PAUSE_NOT:'L2-U2 4',X1_NOT:'L2-U2 6',X0_NOT:'L2-U2 8',
   D0_OR:'R1-U3 11',D1_OR:'R2-U3 8',D2_OR:'R1-U1 8',
   D0_00N:'R1-U2 3',D0_01N:'R1-U2 6',D0_11N:'R1-U2 8'
 };
 for(const [i,key] of ['00','01','10','11'].entries()){
   pins['IN_'+key+'_GATE']='L2-U3 '+[3,6,8,11][i];
   for(const j of [1,2])pins['D'+j+'_'+key+'N']=(j===1?'R2-U2 ':'R2-U1 ')+[3,6,8,11][i];
 }
 for(let i=0;i<8;i++)pins['S'+i+'_N']='L4-U'+(i<6?3:1)+' '+[2,4,6,8,10,12][i%6];
 const original=window.selectWonerInst;
 window.selectWonerInst=(name,focus)=>{
   original(name,focus);
   const source=LAGUS3_DATA.symbols.find(s=>s.inst===name);
   if(!source)return;
   const box=$('#woner-inspector-body');
   const target=pins[name];
   if(target){
     const link=document.createElement('a');
     link.target='_blank';link.rel='noopener';link.className='pin-bridge';
     link.href='eight.html?layout=wire22-8d#'+encodeURIComponent(target);
     link.textContent='ดูจุดอ้างอิง '+target.replace(' ',' ขา ')+' ↗';
     box.prepend(link);
     if(name==='S6_N'||name==='S7_N'||name==='STATE_DECODER'){
       for(const [gate,letter,wire,pin] of [['S6_N','N','W268',9],['S7_N','C','W270',7]]){
         if(name!==gate && name!=='STATE_DECODER')continue;
         const via=link.cloneNode(false);
         via.href='eight.html?layout=wire22-8d#'+wire;
         via.textContent='ไฟ '+letter+' · L4-U2 ขา '+pin+' (Active Low) · '+wire+' ↗';
         link.after(via);
       }
     }
     if(name==='D0_OR'||name==='IN_10_GATE'){
       const via=link.cloneNode(false);
       via.href='eight.html?layout=wire22-8d#W193';
       via.textContent='IN_10 → R1-U3 ขา 9 · W193 ↗';
       link.after(via);
     }
   }
   const nets=Object.values(source.conns).filter(n=>!['LOGIC_HIGH.1','STATE_GND.1','TIMING_GND.1','CLK','UNCONNECTED'].includes(n));
   const neighbors=LAGUS3_DATA.symbols.filter(s=>Object.values(s.conns).some(n=>nets.includes(n)));
   for(const node of document.querySelectorAll('.woner-sym-node')){
     const hot=neighbors.some(v=>v.inst===node.dataset.inst);
     node.classList.toggle('net-hot',hot);
     node.classList.toggle('net-muted',!hot&&node.dataset.inst!==name);
   }
 };
})();