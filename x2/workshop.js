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
 const names=['จากปุ่มเดียวถึงไฟ N กับ C','วาด State Diagram และลดสถานะ','กรอก State Table จากลูกศร','หาสมการ Left Box','แปลงสมการเป็นเกต','สร้าง Left Box ใน Quartus','ทดสอบ Left Box และหาสายผิด 2 จุด','เพิ่ม 74175 และทดสอบร่วม','ออกแบบและทดสอบไฟ N กับ C','High-Frequency Testing (ยกเลิก)','ทดสอบ A–Z รายตัว','ทดสอบรหัสผิด ลำดับเกิน และกดค้าง','ทดสอบ A–Z ต่อเนื่อง','ผลของหน้าสัมผัสเด้งและวิธีแก้'];
 id('stepPlan').insertAdjacentHTML('beforebegin',`<details class="study recording-list"><summary>ก่อนอัดและก่อนส่ง · ตรวจ 14 บท เปิด PDF 4 จุด และใส่เวลา YouTube</summary>
 <h3>ตอนอัด ให้เห็นว่าคิดมาอย่างไร</h3>
 <ul><li><strong>1–3 วาดสด</strong> เก็บสคริปต์และคำตอบสำเร็จออกก่อน เริ่มจากปุ่มเดียว อธิบายว่าทำไมถึงต้องนับ จากนั้นวาดสถานะ บอกที่มาของ 1xx ไล่นับ 8 รหัสต่อวง ทำข้อ 2.3 ให้เห็นว่าลดต่อได้ไหม วางรูปที่เพิ่งวาดข้างตารางเปล่าแล้วค่อยกรอก</li>
 <li><strong>4–6 ออกแบบ Left Box</strong> เลือกช่องที่ได้ 1 ให้เห็นที่มาของสมการ D และ LED วาดเกตทีละช่วง ใช้ 74138 ถอดรหัส Q ห้าม MUX และ DEMUX สาธิตการวางสัญลักษณ์และต่อสายจริงใน Quartus ด้วย Schematic เท่านั้น</li>
 <li><strong>7–9 แยกทดสอบ</strong> ตามหาจุดต่อผิดสองจุดในวงจรฝึกและคืนสาย เพิ่ม 74175 เทียบ Q หลังขอบ แล้วทดสอบ LED ทั้งคู่ แยก Y6N และ Y7N ที่ดึงลงต่ำออกจากค่าไฟ N,C ในตาราง</li>
 <li><strong>10 แจ้งยกเลิก</strong> เก็บเลขบทไว้ตามข้อกำหนด 14 บท อธิบายสั้น ๆ ว่ายกเลิกการทดสอบความถี่สูง แล้วเชื่อมเข้าการทดสอบรหัสถูก</li>
 <li><strong>11–14 แสดงหลักฐาน</strong> ทดสอบรหัสถูกครบ A–Z ทีละตัว แล้วแสดงรหัสผิด ต่อด้วย A–Z แบบไม่รีเซ็ตคั่น สุดท้ายเปิด<a href="X2-proof.html?rev=x2-board-2412d#button-test">กราฟจำลอง 3 กรณี</a> แสดงว่าปุ่มเด้งทำให้วงจรอ่านผิดอย่างไรและตรวจผลหลังแก้ โดยเทียบขา 1 และ 4 ของ L1-U1 กับขอบ CLK</li></ul>
 <h3>ตรวจ PDF สำหรับส่ง 4 รายการ</h3>
 <p>ลิงก์เปิดหน้าที่เกี่ยวข้องใน X2-design.pdf ฉบับ 14 หน้า ใช้ตรวจงานของตัวเองก่อนส่ง แยกจากคู่มือซ้อมพูดและใบประกอบ</p>
 <ol data-pdf-check>
 <li><a href="X2-design.pdf?rev=round2-a716c252#page=3">สมการ Left Box · หน้า 3–4</a> รวม D ทั้งสามบิตกับ LED ทั้งสองดวง</li>
 <li><a href="X2-design.pdf?rev=round2-a716c252#page=11">วงจร Left Box · หน้า 11</a> ดูตัวถอดรหัสและการป้อนกลับร่วมกับภาพเต็มหน้า 9</li>
 <li><a href="X2-design.pdf?rev=round2-a716c252#page=4">วงจร Right Box · หน้า 4</a> ไล่จาก +5 V ผ่าน R และ LED ไปถึง Y6N กับ Y7N</li>
 <li><a href="X2-design.pdf?rev=round2-a716c252#page=9">ผังที่ใช้ใน Quartus · หน้า 9–11</a> ดูผังเต็มและภาพขยายทั้งสองส่วน</li></ol>
 <p>ใช้ผลงานของตัวเอง ห้ามใช้ไฟล์เพื่อน จัดผังใน Quartus ให้อ่านเส้นกับจุดแยกได้ชัด ตรวจ State Diagram, State Assignment, State Table, K-map หน้า 5–8 สมการลดรูปและรูปคลื่นตามใบงานหน้า 3 ส่งไฟล์ต้นฉบับที่ใช้จำลองและทำบอร์ด เตรียมรับรหัสสุ่มและตอบคำถามสด</p>
 <div class="tools"><a href="X2-design.pdf?rev=round2-a716c252">เปิด PDF ทั้งเล่ม ↓</a><a href="LAGUS3_Quartus.zip?rev=round2-a716c252">Quartus ชุดเต็ม ↓</a><a href="spec-page-3-highlighted.png">ใบงานหน้า 3 ↗</a></div>
 <h3>14 บทใน YouTube</h3>
 <p>นำเสนอได้ทุกภาษาและตัดต่อได้ เรียงบท 1–14 ให้ครบ อัปโหลดคลิปแล้วใส่เวลาเริ่มจริงกับชื่อบทในคำอธิบาย เริ่ม 00:00 แล้วกรอกเช่น 06:30 หรือ 1:02:15 เว็บจำเวลาไว้ในเบราว์เซอร์นี้</p>
 <p>ตาม<a href="https://support.google.com/youtube/answer/9884579?hl=th" target="_blank" rel="noopener noreferrer">เกณฑ์แบ่งบทของ YouTube</a> แต่ละบทต้องยาวอย่างน้อย 10 วินาที รวมบทแจ้งยกเลิกด้วย ตรวจระยะจากบท 14 ถึงท้ายคลิปเองอีกครั้ง</p>
 <div class="chapters-grid">${names.map((n,k)=>`<label><input class="stamp-input" aria-label="เวลา Step ${k+1}" placeholder="mm:ss" maxlength="9" type="text" spellcheck="false">${k+1} · ${n}</label>`).join('')}</div>
 <textarea id="chapterText" aria-label="รายการบทสำหรับคำอธิบายคลิป" rows="5" readonly></textarea><div class="tools"><button id="copyTimes">คัดลอกเวลาบท</button><button id="saveTimes">บันทึกเป็น TXT</button><output id="chapterStatus" role="status"></output></div></details>`);
 const fields=[...document.querySelectorAll('.stamp-input')];
 fields.forEach((e,i)=>{e.value=typeof remembered[i]==='string'?remembered[i]:i?'':'00:00';e.oninput=()=>update(true)});
 function update(save){
   let lines=[],missing=[],prev=null,err='',saved=true;
   fields.forEach((e,i)=>{
     const str=e.value.trim();
     let warning='';
     if(!str)missing.push(i+1);
     else {
       const seconds=str.split(':').reduce((p,v)=>p*60+Number(v),0);
       if(!/^(?:(?:\d{1,3}:)?[0-5]?\d):[0-5]\d$/.test(str))warning='ตรวจรูปแบบเวลาบท '+(i+1)+' เช่น 06:30';
       else if(!i&&seconds!==0)warning='เริ่มบท 1 ที่ 00:00';
       else if(prev!==null&&seconds-prev<10)warning='ตรวจเวลาเริ่มบท '+(i+1)+' ต้องห่างจากบทก่อนอย่างน้อย 10 วินาที';
       if(!warning){
         prev=seconds;
         const fmt=t=>String(t).padStart(2,'0');
         lines.push((seconds>=3600?Math.floor(seconds/3600)+':':'')+fmt(Math.floor(seconds/60)%60)+':'+fmt(seconds%60)+' Step '+(i+1)+' — '+names[i])
       }else if(!err)err=warning;
     }
     e.setAttribute('aria-invalid',String(!!warning));
   });
   if(save)try{localStorage.setItem(store,JSON.stringify(fields.map(e=>e.value)))}catch{saved=false}
   id('chapterText').value=lines.join('\n');
   id('copyTimes').disabled=!!err||missing.length>0;
   id('saveTimes').disabled=!!err||!lines.length;
   id('saveTimes').textContent=missing.length?'เก็บร่าง TXT':'บันทึกเป็น TXT';
   id('chapterStatus').textContent=(err||(missing.length?'กรอกแล้ว '+lines.length+'/14 · ยังขาดบท '+missing.join(', '):'ครบ 14 บท · ตรวจบทสุดท้ายว่ายาวถึง 10 วินาทีก่อนอัปโหลด'))+(saved?'':' · เบราว์เซอร์ปิดการจำเวลา');
 }
 update(false);
 id('copyTimes').onclick=async()=>{
   try{await navigator.clipboard.writeText(id('chapterText').value);id('chapterStatus').textContent='คัดลอกแล้ว'}catch{id('chapterText').select();id('chapterStatus').textContent='เลือกข้อความแล้ว กดคัดลอกได้เลย'}
 };
 id('saveTimes').onclick=()=>{
   const a=document.createElement('a');a.download=id('copyTimes').disabled?'LAGUS3-X2-chapters-draft.txt':'LAGUS3-X2-chapters.txt';
   const href=URL.createObjectURL(new Blob(['\ufeff',id('chapterText').value],{type:'text/plain;charset=utf-8'}));a.href=href;a.click();setTimeout(()=>URL.revokeObjectURL(href),2000)
 };
})();
