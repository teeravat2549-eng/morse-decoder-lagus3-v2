// Quartus interactions are in quartus.js. Keep the two build downloads next to the references.
(()=>{
 const download=document.getElementById('qWalk');
 download.insertAdjacentHTML('afterend',`<details class="study"><summary>รอบ 1 กับรอบเต็มต่างกันตรงไหน</summary>
 <p><a href="LAGUS3_Counter_Only.zip" download>รอบ 1 · ตัวนับอย่างเดียว ↓</a> ต่อ QD ออก X2 และเพิ่ม PRESS_NOT ตัวเดียว ป้อนกลับ ENP กับ ENT ของ PRESS_COUNT จึงหยุดที่ 1000 แต่ยังมี PULSE เดิม ตอนปล่อยหลังขอบที่ 8 จึงอาจเห็น DOT จาก QC ที่กลับเป็น 0 ใช้ชุดนี้ดูเฉพาะการนับ</p>
 <p><a href="LAGUS3_Quartus.zip?rev=round2-a716c252" download>รอบ 2 · ชุดเต็มสำหรับทดลอง ↓</a> เปลี่ยนเกตรับการปล่อยเป็น AND3 เพื่อกัน DOT หลอก เติม OR สองตัวกับ AND หนึ่งตัวก่อน 74175 เมื่อ X2 เป็น 1 จึงได้ 101 โดยคงทะเบียนและทางขับไฟเดิม ใช้รุ่นนี้กับทุกแท็บใน X2</p>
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
 <div class="tools"><a href="X2-design.pdf?rev=round2-a716c252">เอกสารการออกแบบและผลจำลอง ↓</a><a href="LAGUS3_Quartus.zip?rev=round2-a716c252">Quartus ชุดเต็ม ↓</a><a href="spec-page-3-highlighted.png">ใบงานหน้า 3 ↗</a></div>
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
