// Search the endpoints exported from the actual BDF. No net names inferred from the picture.
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const board=$('diagramWindow'),img=$('diagramImg'),gate=$('gateSelect');
 const nets=window.BDF_NETS,parts=[...LAGUS3_DATA.symbols,...LAGUS3_DATA.pins];
 const surface=document.createElement('div');surface.className='tracing-surface';board.prepend(surface);surface.append(img);surface.style.width=img.style.width||"100%";img.style.width="100%";img.style.height="auto";img.draggable=false;
 surface.insertAdjacentHTML('beforeend','<svg id="netOverlay" aria-hidden="true" viewBox="130 -75 3640 3000"></svg>');
 const labels={X2:'QD ของ PRESS ออกก่อนอินเวอร์เตอร์',DASH:'ชื่อสายใน BDF นี้คือ QC ดิบ ต้องดู DASH_VALID ก่อนสรุปว่าได้รับขีด',PAUSE:'QD ของ PAUSE เป็นเครื่องหมายจบตัวอักษร',NOT_PRESS_QD:'หยุดนับ ปิดพัลส์ตอนปล่อย และดึง D1 เป็นศูนย์เมื่อกดเกิน',PULSE:'ขอบปล่อยที่ PREV เป็น 1 และยังนับไม่ถึง 8'};
 const lookup=new Map(nets.map(n=>[n.name,n]));
 const chip=id=>id.split('.')[0];
 const selected=()=>parts[+gate.value].inst||parts[+gate.value].name;
 const wired=nets.filter(n=>n.segments.length);
 board.insertAdjacentHTML('beforebegin',`<div class="tools trace-picker"><label>ตามสาย <select id="wirePicker" aria-label="ชื่อเน็ตใน BDF"><option value="">เลือกสัญญาณ</option>${wired.map(n=>`<option>${n.name}</option>`).join('')}</select></label>${['X2','NOT_PRESS_QD','PULSE','IN_010','B0.OUT','B1.OUT','B2.OUT','D0','D1','D2'].map(s=>`<button data-track="${s}">${s}</button>`).join('')}<button id="untrack">ซ่อนสี</button></div><div id="wirePath" aria-live="polite" hidden></div>`);
 $('gateNote').insertAdjacentHTML('afterend',`<details class="study net-register"><summary>ต้นทางกับปลายทางทั้ง ${wired.length} เน็ตใน BDF</summary>
 <p>ผังมี ${LAGUS3_DATA.symbols.length} สัญลักษณ์ ${LAGUS3_DATA.pins.length} พอร์ต ${LAGUS3_DATA.connectors.length} ท่อนสาย และ ${LAGUS3_DATA.junctions.length} จุดแยกสาย นับแยกจากสายที่ตัดบนเบรดบอร์ด ชื่อที่มีจุดเป็นชื่อสัญลักษณ์ตามด้วยขา เช่น PRESS_COUNT.QD</p>
 <div class="tools"><label>ค้นหาขาหรือชื่อเน็ต <input type="search" id="netSearch" placeholder="เช่น STATE_FF.1D" size="20"></label><output id="matches"></output><a download href="QD-nets.csv">ตาราง CSV</a></div>
 <div class="reference-table scroller"><table><thead><tr><th>สัญญาณ</th><th>ต้นทาง</th><th>ปลายทาง</th></tr></thead><tbody id="netMatches"></tbody></table></div>
 <p>ขาออกที่ไม่มีสาย ${nets.length-wired.length} ขาแสดงแยกไว้ด้วย เครื่องหมายว่างในคอลัมน์ปลายทางหมายถึงเอาต์พุตที่เว้นไว้</p></details>`);
 const pinButton=id=>`<button data-pin="${id}" type="button">${id}</button>`;
 function clear(){
   $('netOverlay').replaceChildren();$('wirePicker').value='';
   $('wirePath').hidden=true;
   for(const b of document.querySelectorAll('[data-track]'))b.setAttribute('aria-pressed','false')
 }
 function go(pin){
   const i=parts.findIndex(z=>(z.inst||z.name)===chip(pin));
   if(i<0)return;
   gate.value=i;gate.dispatchEvent(new Event('change'));
 }
 function trace(name,pin,focus=true){
   const n=lookup.get(name);if(!n)return clear();
   if(focus)go(pin||n.driver);
   $('wirePicker').value=name;
   const polylines=n.segments.map(j=>{const [x,y,u,v]=LAGUS3_DATA.connectors[j];return `<path d="M${x} ${y} L${u} ${v}"/>`}).join('');
   $('netOverlay').innerHTML=`<g stroke-linecap="round" opacity=".35" stroke="#ffbd54" stroke-width="8">${polylines}</g><g stroke="#c44305" stroke-width="2.6" stroke-linecap="round">${polylines}</g><circle cx="${n.source[0]}" cy="${n.source[1]}" r="5" fill="#af3800"/>`;
   for(const el of document.querySelectorAll('[data-track]'))el.setAttribute('aria-pressed',el.dataset.track===name);
   $('wirePath').hidden=false;
   $('wirePath').innerHTML=`<div class="tools">${pinButton(n.driver)} → ${n.sinks.map(pinButton).join(' ')}</div><p>${labels[name]?labels[name]+' · ':''}เลือกขาเพื่อเลื่อนไปตามสายสีส้ม</p>`;
   for(const button of $('wirePath').querySelectorAll('button'))button.onclick=()=>trace(name,button.dataset.pin)
 }
 const render=()=>{
   const term=$('netSearch').value.trim().toLowerCase();
   const found=nets.filter(n=>[n.name,n.driver,...n.sinks].some(s=>s.toLowerCase().includes(term)));
   $('matches').textContent=found.length+' รายการ';
   $('netMatches').innerHTML=found.map(n=>`<tr data-net="${n.name}"><td>${n.segments.length?`<button>${n.name}</button>`:n.name}</td><td>${pinButton(n.driver)}</td><td>${n.sinks.map(pinButton).join(' ')||'—'}</td></tr>`).join('')
 };
 $('netSearch').oninput=render;render();
 $('netMatches').onclick=e=>{
   const el=e.target.closest('button');if(!el)return;
   const n=lookup.get(el.closest('tr').dataset.net);
   if(n.segments.length)trace(n.name,el.dataset.pin);else go(n.driver);
   board.scrollIntoView({block:'center'})
 };
 $('untrack').onclick=clear;gate.addEventListener('change',clear);
 $('wirePicker').onchange=e=>trace(e.target.value);
 document.querySelectorAll('[data-track]').forEach(b=>b.onclick=()=>trace(b.dataset.track));
 document.querySelectorAll('[data-find]').forEach(b=>b.addEventListener('click',()=>{
   const name=b.textContent.split(' ')[0];
   if(lookup.has(name)&&lookup.get(name).driver.split('.')[0]===selected())trace(name,null,false)
 }));
 const download=$('tab-woner').querySelector('.heading');
 download.insertAdjacentHTML('afterend',`<details class="study"><summary>รอบ 1 กับรอบเต็มต่างกันตรงไหน</summary>
 <p><a href="LAGUS3_Counter_Only.zip" download>รอบ 1 · ตัวนับอย่างเดียว ↓</a> ต่อ QD ออก X2 และเพิ่ม PRESS_NOT ตัวเดียว ป้อนกลับ ENP กับ ENT ของ PRESS_COUNT จึงหยุดที่ 1000 แต่ยังมี PULSE เดิม ตอนปล่อยหลังขอบที่ 8 จึงอาจเห็น DOT จาก QC ที่กลับเป็น 0 ใช้ชุดนี้ดูเฉพาะการนับ</p>
 <p><a href="LAGUS3_Quartus.zip" download>รอบ 2 · ชุดเต็มสำหรับทดลอง ↓</a> เปลี่ยนเกตรับการปล่อยเป็น AND3 เพื่อกัน DOT หลอก เติม OR สองตัวกับ AND หนึ่งตัวก่อน 74175 เมื่อ X2 เป็น 1 จึงได้ 101 โดยคงทะเบียนและทางขับไฟเดิม ใช้รุ่นนี้กับทุกแท็บใน X2</p>
 <p>เทียบแถว eight_off ที่ 7,350 ns ใน verification/edges.csv ของแต่ละชุด รอบ 1 ส่ง PULSE = 1 รอบ 2 ได้ PULSE = 0 และรับ 100 เข้า S5 เวลาในไฟล์นี้เป็นชุดตรวจตัวนับ แยกจาก VCD ในแท็บ 6</p></details>`);
})();

(()=>{
 const id=k=>document.getElementById(k);
 const store='lagus3.x2.qd.video.timings.v1';
 let remembered={};
 try{remembered=JSON.parse(localStorage.getItem(store)||'{}')||{}}catch{}
 const names=['จากปุ่มเดียวถึงไฟ N กับ C','วาด State Diagram และยุบสถานะ','กรอก State Table จากลูกศร','หาสมการ Left Box','แปลงสมการเป็นเกต','สร้าง BDF ใน Quartus','ทดสอบ Left Box และหาสายผิด 2 จุด','เพิ่ม 74175 และทดสอบร่วม','ขับไฟ N กับ C และทดสอบภาคจับเวลา','High-Frequency Testing (ยกเลิก)','ทดสอบ A–Z รายตัว','รหัสผิด เกิน และกดค้าง','ทดสอบ A–Z ต่อเนื่อง','วัดปุ่มก่อนและหลัง Schmitt'];
 id('stepPlan').insertAdjacentHTML('beforebegin',`<details class="study recording-list"><summary>เตรียมอัดคลิป เตรียมไฟล์ และใส่เวลาบท YouTube</summary>
 <h3>ก่อนกดอัด</h3>
 <ul><li>Step 1–3 ฝึกด้วยหน้านี้ก่อน แล้วเริ่มจากหน้าว่างในคลิป เก็บผังที่เพิ่งวาดใน Step 2 ไว้ข้างตารางเปล่าของ Step 3 พูดให้เห็นว่าแต่ละแถวมาจากลูกศรเส้นไหน</li>
 <li>Step 4–6 ไล่สมการ D และ LED จากช่องที่เป็น 1 วาดเกตทีละช่วง ใช้ 74138 ถอดรหัส Q งด MUX และ DEMUX เปิด Quartus ให้เห็นตอนลงสัญลักษณ์และต่อสายบน BDF จริง ใช้ Verilog เฉพาะตรวจเทียบแยกจากงาน Schematic</li>
 <li>Step 7–9 ชี้หลักฐานที่สืบหาสายผิดสองจุดในสำเนาทดสอบ จากนั้นเพิ่มทะเบียนและทดสอบไฟทั้งสองดวง ระวังความต่างของ LED ในตารางกับ Y6N และ Y7N บนบอร์ด</li>
 <li>Step 10 ยกเลิกแล้ว ถ้าข้ามไป Step 11 ใส่เลขขั้นตามเดิมได้ เลือกกราฟและชุดข้อมูลให้ตรงกับรอบทดสอบที่เล่าใน Step 11–13 ส่วน Step 14 ให้พูดผลที่วัดได้จริงที่ขา 1 และ 4 ของ L1-U1</li></ul>
 <h3>เตรียมเอกสาร</h3>
 <p>รวมสมการ Left Box และ LED, ผังเกตของ Left Box, ภาคขับไฟ Right Box และผัง Quartus ทั้งวงจรไว้ด้วยกัน เตรียม State Diagram, Assignment, State Table, K-map, รูปคลื่นและไฟล์ต้นฉบับตามใบงานหน้า 3 แยกผลจำลองจากการสาธิตบนบอร์ดและตอบคำถามสด</p>
 <div class="tools"><a href="X2-design.pdf">เอกสารการออกแบบและผลจำลอง ↓</a><a href="LAGUS3_Quartus.zip">Quartus ชุดเต็ม ↓</a><a href="spec-page-3-highlighted.png">ใบงานหน้า 3 ↗</a></div>
 <h3>เวลาบทในคลิปของคุณ</h3>
 <p>กรอกเวลาเริ่มจริงหลังตัดต่อ เช่น 06:30 หรือ 1:02:15 เว้นช่องที่ไม่ได้อัด ระบบจำเวลาไว้ในเบราว์เซอร์นี้และคงเลขขั้นเดิม</p>
 <div class="chapters-grid">${names.map((n,k)=>`<label><input class="stamp-input" aria-label="เวลา Step ${k+1}" placeholder="mm:ss" maxlength="9" type="text" spellcheck="false">${k+1} · ${n}</label>`).join('')}</div>
 <textarea id="chapterText" aria-label="รายการบทสำหรับคำอธิบายคลิป" rows="5" readonly></textarea><div class="tools"><button id="copyTimes">คัดลอกเวลาบท</button><button id="saveTimes">บันทึกเป็น TXT</button><output id="chapterStatus"></output></div></details>`);
 const fields=[...document.querySelectorAll('.stamp-input')];
 fields.forEach((e,i)=>{e.value=typeof remembered[i]==='string'?remembered[i]:i?'':'00:00';e.oninput=()=>update(true)});
 function update(save){
   let lines=[],prev=-1,err='',saved=true;
   fields.forEach((e,i)=>{
     let str=e.value.trim(),ok=true;
     if(str){
       let seconds=str.split(':').reduce((p,v)=>p*60+Number(v),0);
       ok=/^(?:(?:\d{1,3}:)?[0-5]?\d):[0-5]\d$/.test(str)&&seconds>prev&&(lines.length||seconds===0);
       if(ok){
         prev=seconds;
         const fmt=t=>String(t).padStart(2,'0');
         lines.push((seconds>=3600?Math.floor(seconds/3600)+':':'')+fmt(Math.floor(seconds/60)%60)+':'+fmt(seconds%60)+' Step '+(i+1)+' — '+names[i])
       }else if(!err)err='ตรวจเวลา Step '+(i+1)+' เริ่มบทแรกที่ 00:00 แล้วเรียงเวลาจากน้อยไปมาก';
     }
     e.setAttribute('aria-invalid',String(!ok))
   });
   if(save)try{localStorage.setItem(store,JSON.stringify(fields.map(e=>e.value)))}catch{saved=false}
   id('chapterText').value=lines.join('\n');id('copyTimes').disabled=id('saveTimes').disabled=!!err||!lines.length;
   id('chapterStatus').textContent=err||'กรอกแล้ว '+lines.length+' บท'+(saved?'':' · เบราว์เซอร์ปิดการจำเวลา กรุณาดาวน์โหลดไฟล์');
 }
 update(false);
 id('copyTimes').onclick=async()=>{
   try{await navigator.clipboard.writeText(id('chapterText').value);id('chapterStatus').textContent='คัดลอกแล้ว'}catch{id('chapterText').select();id('chapterStatus').textContent='เลือกข้อความแล้ว กดคัดลอกได้เลย'}
 };
 id('saveTimes').onclick=()=>{
   const a=document.createElement('a');a.download='LAGUS3-X2-chapters.txt';
   const href=URL.createObjectURL(new Blob(['\ufeff',id('chapterText').value],{type:'text/plain;charset=utf-8'}));a.href=href;a.click();setTimeout(()=>URL.revokeObjectURL(href),2000)
 };
})();

(()=>{
 const view=document.getElementById('diagramWindow'),sheet=view.querySelector('.tracing-surface');
 let origin=null;
 view.setAttribute('tabindex','0');
 view.setAttribute('aria-label','ผัง Quartus กดปุ่มลูกศรหรือใช้เมาส์ลากเพื่อเลื่อนดู');
 view.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'||e.button!==0)return;
  origin=[e.clientX,e.clientY,view.scrollLeft,view.scrollTop];view.setPointerCapture(e.pointerId);view.classList.add('panning')
 });
 view.addEventListener('pointermove',e=>{
  if(origin&&view.hasPointerCapture(e.pointerId)){
    view.scrollLeft=origin[2]+origin[0]-e.clientX;
    view.scrollTop=origin[3]+origin[1]-e.clientY
  }
 });
 view.addEventListener('lostpointercapture',()=>{origin=null;view.classList.remove('panning')});
 document.getElementById('fitCircuit').insertAdjacentHTML('beforebegin','<button type="button" aria-label="ย่อผัง" id="bdfMinus">−</button><button type="button" aria-label="ขยายผัง" id="bdfPlus">+</button>');
 const zoom=mult=>{
   const w=sheet.getBoundingClientRect().width,cx=view.clientWidth/2,cy=view.clientHeight/2;
   if(!w)return;
   const ratio=Math.max(view.clientWidth,Math.min(9100,w*mult))/w;
   const x=(view.scrollLeft+cx)*ratio-cx,y=(view.scrollTop+cy)*ratio-cy;
   sheet.style.width=w*ratio+'px';view.scrollLeft=x;view.scrollTop=y
 };
 document.getElementById('bdfMinus').onclick=()=>zoom(1/1.3);
 document.getElementById('bdfPlus').onclick=()=>zoom(1.3)
})();
