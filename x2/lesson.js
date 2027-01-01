// Round 2. Use the same Q/X numbering for the table, maps, schematic and gate test.
(() => {
'use strict';
const el = id => document.getElementById(id);
const bit = (n,k=3) => n.toString(2).padStart(k,'0');
const vars = ['Q2','Q1','Q0','X2','X1','X0'];
const targets = ['D0','D1','D2','LED_N','LED_C'];
const matches = (m,g) => [...g].every((d,i)=>d==='-'||d===bit(m,6)[i]);
const product = g => [...g].map((v,i)=>v==='-'?'':(v==='0'?'¬':'')+vars[i]).filter(Boolean).join('·');
const groups = KMAP_GROUPS.map(f=>f.groups);
const sop = (m,j)=>Number(groups[j].some(g=>matches(m,g)));
const fact = GATE_CHECK.rows;
const grid = el('sopMaps');
for(let m=0;m<64;m++){
 const [id,q,x,base,d,actual,nc,f1,f2]=fact[m];
 const qn=m>>3,xn=m&7;
 const observed = [sop(m,2),sop(m,1),sop(m,0)].join('');
 if(id!==m || q!==bit(qn) || x!==bit(xn) || d!==bit(Morse.next(qn,xn)) ||
     observed!==d || nc!==String(sop(m,3))+sop(m,4) || base!==bit(Lab.decoder(qn,xn&3)) ||
     [actual,f1,f2].some((value,f)=>value!==bit(Lab.decoder(qn,xn,f))))
   throw new Error('Round 2 mismatch at m'+m);
}
el('tab-overview').querySelector('.x2-kit').insertAdjacentHTML('afterend',
 `<div class="round-intro"><span>ต้นฉบับ <b>LAGUS3.bdf</b> รอบสอง · 22 ธ.ค. 2569</span>
 <span>กด 1–3 ขอบแล้วปล่อย <b>DOT</b>　4–7 <b>DASH</b>　8 ขึ้นไป <b>OVERLONG</b></span></div>`);
el('tab-sim').insertAdjacentHTML('beforeend',
 `<details class="lesson"><summary>ลองแยกสถานะที่คล้ายกันก่อนสรุปว่าต้องใช้ 3 บิต</summary>
 <p>ไฟแยก S6 และ S7 ออกจากกันและจากหกสถานะที่เหลือ ลองป้อนคำสั้น ๆ ชุดเดียวกันให้สถานะที่ไฟยังดับ แล้วดูว่ามีคู่ไหนให้ผลเหมือนกันทุกครั้ง</p>
 <div class="scroller"><table><thead><tr><th>เริ่มจาก</th><th>END</th><th>DOT → END</th><th>DASH → DOT → END</th></tr></thead>
 <tbody>${[0,1,2,3,4,5].map(q=>'<tr><th>S'+q+'</th>'+[[3],[1,3],[2,1,3]].map(seq=>{
 const last=seq.reduce((a,x)=>Morse.next(a,x),q);
 return '<td>'+['ดับ','N','C'][last===6?1:last===7?2:0]+'</td>'}).join('')+'</tr>').join('')}</tbody></table></div>
 <p>ทั้งหกแถวให้รูปแบบไฟต่างกัน แยกสถานะได้ครบ จึงใช้ 3 บิตเก็บ 8 สถานะพอดี 7474 ที่จำปุ่มใน Part 1 ทำอีกหน้าที่หนึ่ง</p></details>`);
// A state-table entry opens its exact minterm. The 1xx column is a group of four defined cells.
el('read').insertAdjacentHTML('afterend','<div class="tools" id="toMap"></div>');
function mapLinks(selection){
 const [m,expanded]=selection||[19,true], q=m>>3;
 const list=(!expanded && (m&7)===4)?[m,m+1,m+2,m+3]:[m];
 el('toMap').innerHTML=`<span>${!selection?'ลอง S2 รับ END · ':''}m = 8 × ${q} + ${list.length===4?'(4 ถึง 7)':m&7}</span>`+
   list.map(n=>`<button data-place="${n}">${bit(n&7)} → m${n} ใน K-map ↓</button>`).join('');
}
mapLinks();
document.addEventListener('statepicked',e=>mapLinks(e.detail));
grid.insertAdjacentHTML('beforebegin',`<div class="lesson-row tools">
 <button id="pairDemo">ลองจับ m18 กับ m19</button><button id="overDemo">ดู 32 ช่องของ X2</button>
 <button id="ledDemo">ทำไมไฟใช้แค่ Q</button></div>
 <div class="lesson-box" id="groupSteps"></div>
 <p class="map-key"><span class="mk selected">พจน์ที่เลือก</span><span class="mk one">ช่อง 1 กลุ่มอื่น</span><span class="mk trace">ช่องที่กำลังอ่าน</span> กดเลขในตารางเพื่อไล่กลับไปที่ลูกศร</p>
 <div id="mapTrace" class="lesson-box" aria-live="polite"></div>`);
grid.insertAdjacentHTML('afterend',`<p class="proof-foot">แผ่นแต่ละคู่ต่างกันที่ Q2 หรือ X2 ช่องที่มีพิกัดเดียวกันจึงจับกลุ่มข้ามแผ่นได้เมื่อบิตต่างกันแค่หนึ่งตำแหน่ง
 <a href="tools/prove-kmap.py" download>วิธีตรวจกลุ่มด้วย Python</a> · <a href="groups.js" download>ชุดกลุ่มที่ใช้</a></p>`);
let focusM=19, jump=null;
function mark(m){
 focusM=m;
 const [id,q,x,b,d,actual,led]=fact[m], out=+grid.dataset.kOutput;
 const value=sop(m,out);
 const terms=groups[out].filter(g=>matches(m,g));
 grid.querySelectorAll('[data-minterm]').forEach(cell=>{
   const on=+cell.dataset.minterm===m;cell.classList.toggle('inspect',on);
   cell.setAttribute('aria-pressed',on);
 });
 const info=out<3?`อ่าน D${out} จาก ${d}`:`อ่าน ${targets[out]} จากไฟ NC = ${led} ของ Q ก่อนขอบ`;
 el('mapTrace').innerHTML=`<div class="m-read"><b>m${id}</b><span>S${m>>3} รับ ${x} → S${parseInt(d,2)}　${info} ได้ <b>${value}</b></span></div>
 <p>${q} ${x} = ${m} ในฐานสิบ · ${terms.length?'พจน์ที่ครอบช่องนี้คือ '+terms.map(product).join(' + '):'ช่องนี้เป็น 0 จึงห้ามรวมอยู่ในกลุ่ม 1'}</p>
 <div class="tools"><button id="fromMap">กลับไป S${m>>3} / ${x} ↑</button><button id="fromMapProbe">เทียบกับเกตในแท็บ 5 →</button></div>`;
 el('fromMap').onclick=()=>{
   if(!full && (m&7)>4)el('expand').click();
   selectCell(m);el('tablePaper').scrollIntoView({block:'start'});
 };
 el('fromMapProbe').onclick=()=>openProbe(m,out);
}
function showGroup(){
 const out=+grid.dataset.kOutput, g=groups[out][+grid.dataset.group];
 const free=vars.filter((v,i)=>g[i]==='-');
 const cells=fact.filter(row=>matches(row[0],g)).map(row=>row[0]);
 const sum=fact.filter(row=>sop(row[0],out)).length;
 const example=cells.length===1 ? 'ช่องเดี่ยวจึงต้องเก็บทั้งหกตัวแปร' :
   'ตัด '+free.join(', ')+' ออก เพราะมีทั้ง 0 และ 1 ครบทุกแบบในกลุ่ม';
 el('groupSteps').innerHTML=`<div class="bit-grid">${vars.map((v,i)=>`<div class="${g[i]==='-'?'free':''}"><small>${v}</small><b>${g[i]==='-'?'×':g[i]}</b></div>`).join('')}</div>
 <p><b>${cells.length} ช่อง → ${product(g)}</b>　${example}</p>
 <p>${targets[out]} มีค่า 1 ทั้งหมด ${sum} ช่อง · ลดเป็น ${groups[out].length} พจน์ ใช้ตัวแปรรวม ${KMAP_GROUPS[out].literals} ตำแหน่ง</p>
 <details><summary>ดูหมายเลขช่องทั้งหมดในกลุ่มนี้</summary><p>${cells.map(k=>'m'+k).join(', ')}</p></details>`;
 const desired=jump??(cells.includes(focusM)?focusM:cells[0]);jump=null;mark(desired);
}
document.addEventListener('groupchanged',showGroup);showGroup();
grid.addEventListener('click',ev=>{
 const cell=ev.target.closest('[data-minterm]');if(cell)mark(+cell.dataset.minterm);
});
function moveToMap(j,m,pick){
 let k=pick??groups[j].findIndex(g=>matches(m,g));
 jump=m;window.selectKGroup(j,Math.max(0,k));el('sopChoices').scrollIntoView({block:'start'});
}
el('toMap').addEventListener('click',ev=>{
 if(ev.target.dataset.place===undefined)return;
 const m=+ev.target.dataset.place;
 const selected=[0,1,2].find(j=>sop(m,j));
 moveToMap(selected??0,m);
});
el('pairDemo').onclick=()=>moveToMap(1,19,groups[1].indexOf('01001-'));
el('overDemo').onclick=()=>moveToMap(0,4,groups[0].indexOf('---1--'));
el('ledDemo').onclick=()=>moveToMap(3,48);


// First read vertical slices, then factor out the common X2 literal.
el('leftEquations').parentNode.insertAdjacentHTML('beforebegin',`<article class="lesson" id="factor">
 <small>05　/　จากตารางหน้า 5 ไปสมการหน้า 6</small><h2>ห้าคอลัมน์ใช้ OR สี่ขาได้ยังไง</h2>
 <p>เลือกบิตที่จะหา อ่านเฉพาะแถวที่บิตนั้นเป็น 1 แล้วดูว่าอะไรซ้ำกันในสี่คอลัมน์แรก</p>
 <div class="tools" id="factorChoice">${[0,1,2].map(n=>`<button data-factor="${n}">D${n}</button>`).join('')}</div>
 <div id="factorWork"></div>
 <details><summary>ทำไมชื่อ IN_010 ถึงใช้ AND แค่สองขา</summary><p>เลขนำหน้าในชื่อเกตผูกกับชื่อคอลัมน์ในตาราง ขาที่ต่อจริงอ่านแค่ X1 กับ X0 เพราะแยก X2 ไปจัดการท้ายสมการแล้ว ดังนั้น IN_010 ยังเป็น 1 ตอนป้อน 110 ได้ แต่ X2 จะบังคับ D เป็น 101 เสมอ</p>
 <div class="formula">I00 = ¬X1·¬X0　 I01 = ¬X1·X0<br>I10 = X1·¬X0　 I11 = X1·X0</div>
 <p>ตัวอย่าง S2 รับ 110 จะได้ B = 011 จาก I10 เมื่อผ่านเกตท้ายจึงได้ D = 101</p></details>
 <p class="note">K-map ให้สมการแบบผลบวกของผลคูณ ส่วน BDF ใช้ผลถอดรหัส S0 ถึง S7 ร่วมกัน ทั้งสองแบบตรวจเทียบรายช่องได้ที่ด้านล่าง</p>
 </article>`);
const cols=['WAIT','DOT','DASH','END'];
let chosenBit=1;
function factor(j){
 chosenBit=j;
 const b='B'+j, d='D'+j, trap=(5>>j)&1;
 el('factorChoice').querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',Number(btn.dataset.factor)===j));
 const terms=cols.map((c,i)=>{
   const rows=fact.filter(r=>(r[0]&7)===i && r[5][2-j]==='1').map(r=>r[0]>>3);
   const raw=rows.map(q=>'S'+q).join(' + ');
   const t=rows.length===8?'1':rows.length===7?'¬S1':rows.length===1?raw:'('+raw+')';
   const part='I'+bit(i,2)+(t==='1'?'':'·'+t);
   return {raw,part,t};
 });
 el('factorWork').innerHTML=`<div class="scroller"><table class="factor-grid"><thead><tr><th>X</th><th>แถวที่ ${d} = 1</th><th>พจน์หลังแยก ¬X2</th></tr></thead>
 <tbody>${terms.map(({raw,part,t},i)=>`<tr><th>${bit(i)} · ${cols[i]}</th><td>${raw}${t==='1'?' = 1':t==='¬S1'?' = ¬S1':''}</td><td>${part}</td></tr>`).join('')}
 <tr><th>1xx</th><td>${trap?'ทุกแถว':'ไม่มีแถวใด'}</td><td>แยกไว้เป็น X2 · ${trap}</td></tr></tbody></table></div>
 <ol class="factor-steps">
 <li>รวมพจน์ของสี่คอลัมน์ปกติด้วย OR4 ตั้งชื่อผลว่า ${b}<div class="eq-line">${b} = ${terms.map(t=>t.part).join(' + ')}</div></li>
 <li>คืนเงื่อนไขบิตหน้า แล้วเติมบิตของ S5 = 101<div class="eq-line">${d} = ¬X2·${b} + X2·${trap}</div></li>
 <li>${trap?'แจกแจงแล้วใช้ X2 + ¬X2 = 1':'เมื่อ X2 เป็น 1 บิตกลางต้องลง 0 พจน์ X2·0 จึงหายไป'}
 <div class="eq-line">${d} = ${trap?'(X2 + ¬X2)(X2 + '+b+') = <b>X2 + '+b+'</b>':'<b>¬X2·B1</b>'}</div></li>
 </ol><div class="net-flow"><span>${b}.OUT</span> กับ <span>${trap?'X2':'NOT_PRESS_QD'}</span> → <b>${d}.OUT · ${trap?'OR2':'AND2'}</b> → <span>STATE_FF.${j+1}D</span></div>
 <p>${trap?'ตอน X2 = 0 ค่า '+d+' ตาม '+b+' พอ X2 = 1 จะได้ 1 ทันที':'ถ้าลาก X2 มา OR กับ B1 พอกดเกิน D จะเป็น 111 ไฟ C จะติดหลังขอบรับค่า ถ้าใช้ B1 ตรง ๆ ก็ยังผิดได้ เช่น S2 รับ 100 ได้ B = 010 จึงต้องบังคับบิตกลางลง 0'}</p>
 <div class="tools"><button id="toWire">ดู ${b} ใน Quartus ↗</button><button id="toOver">ลอง S2 รับ 100 ที่เกต ↓</button></div>`;
 el('toOver').onclick=()=>openProbe(20,j);
 el('toWire').onclick=()=>{
  location.hash='tab-woner';
  setTimeout(()=>{document.querySelector('[data-track="'+b+'.OUT"]').click(); el('diagramWindow').scrollIntoView({block:'center'})},60);
 };
}
el('factorChoice').onclick=e=>{if(e.target.dataset.factor!==undefined)factor(+e.target.dataset.factor)};
factor(1);
el('probeResult').insertAdjacentHTML('afterend',`<div class="lesson-box" id="gateProof"></div>
 <div class="tools" id="caseShortcuts"><button data-key="19">S2 + END</button><button data-key="20">S2 + OVERLONG</button><button data-key="22">S2 + 110</button><button id="flipX2">สลับ X2</button></div>
 <p>ผล BDF อ่านจากการต่อเกตในไฟล์รอบสอง ใช้ Q และ X ที่บังคับไว้ตอนทดสอบกล่องซ้าย เลือกจุดผิดเพื่อดูผลจำลองแยกทีละจุด ตัวอย่างที่สองแทนสัญญาณที่หายไปด้วย 0 จึงไม่ต้องปล่อยขาอินพุตจริงลอย</p>
 <details id="probeDetails"><summary>ดูครบ 64 คู่และตามหาสายผิด 2 จุด</summary><div class="scroller"><table id="testRows"><thead><tr><th>m</th><th>Q</th><th>X</th><th>B</th><th>D ตาราง</th><th>D เกต</th><th>NC ก่อน</th><th>สลับ S1</th><th>IN3 เป็น 0</th></tr></thead><tbody>
 ${fact.map(r=>'<tr>'+r.map((c,i)=>i===0?`<td><button data-key="${c}">m${c}</button></td>`:`<td class="${i>6&&c!==r[4]?'mismatch':''}">${c}</td>`).join('')+'</tr>').join('')}</tbody></table></div>
 <p>คอลัมน์ท้ายสองช่องเป็นค่า D หลังจำลองจุดผิดครั้งละหนึ่งจุด สีส้มคือค่าไม่ตรงกับตาราง กดหมายเลข m เพื่อตรวจซ้ำโดยคงจุดผิดที่เลือกไว้</p></details>
 <div class="tools"><a href="QD-left.csv" download>ผลตรวจเกต 64 คู่ ↓</a><a href="tools/prove-left.py" download>โปรแกรมตรวจ BDF ↓</a><a href="left-check.csv" download>เทียบผล ModelSim 4 รอบ ↓</a><a href="QuartusDemo.zip?rev=demo-view-0101b" download>Quartus Demo · Step 6–14 ↓</a></div>`);
function syncProbe(){
 const q=+el('probeQ').value,x=+el('probeX').value,f=+el('fault').value;
 const [m,qs,xs,bs,d,actual,nc,bad1,bad2]=fact[8*q+x];
 const shown=[actual,bad1,bad2][f],changed=shown!==actual;
 el('gateProof').innerHTML=`<div class="net-flow"><span>m${m}</span><span>Q ${qs}</span><span>X ${xs}</span> → <span>B ปกติ ${bs}</span> → <b>D ปกติ ${actual}</b></div>
 <p>K-map ${[2,1,0].map(i=>sop(m,i)).join('')} · ตาราง ${d} · BDF ${actual}　ไฟ NC ก่อนขอบ ${nc} → หลังขอบ ${Morse.leds(parseInt(actual,2))} เมื่อ RST_N = 1</p>
 <p class="${changed?'mismatch':''}">${f?('จำลองจุดที่ '+f+' ได้ D = '+shown+' · '+(changed?'ผิดที่ D'+(f===1?'1 ตรวจ S1 → D1_001N.IN1 → B1.IN2':'0 ตรวจ IN_010 → B0.IN3'):'คู่นี้ยังตรวจไม่พบความต่าง ลองดูช่องสีส้มด้านล่าง')):('X2 = '+xs[0]+' จึง'+(x&4?'บังคับ D เป็น 101 โดยไม่ขึ้นกับ B':'ใช้ B ทั้งสามบิต'))}</p>`;
}
function openProbe(m,j){
 if(j<3 && chosenBit!==j)factor(j);
 el('fault').value='0';setProbe(m);
 if(location.hash!=='#tab-hw')location.hash='tab-hw';
 setTimeout(()=>el('probeQ').scrollIntoView({block:'center'}),50);
}
function setProbe(m){
 el('probeQ').value=m>>3;el('probeX').value=m&7;
 el('probeX').dispatchEvent(new Event('change'));
}
for(const id of ['probeQ','probeX','fault'])el(id).addEventListener('change',syncProbe);
for(const id of ['caseShortcuts','testRows'])el(id).onclick=e=>{
 if(e.target.dataset.key===undefined)return;
 setProbe(+e.target.dataset.key);
 if(id==='testRows')el('probeQ').scrollIntoView({block:'center'});
};
el('flipX2').onclick=()=>setProbe(+el('probeQ').value*8+(+el('probeX').value^4));
syncProbe();


el('qWalk').insertAdjacentHTML('afterend',`<details class="lesson" id="sourceDetail"><summary>ชื่อเกตในไฟล์รอบสองเทียบกับบอร์ด และหลักฐานการตรวจ</summary>
<p>ใช้ไฟล์ LAGUS3.bdf รอบสอง ฉบับ 22 ธ.ค. 2569 สำหรับภาพ จุดต่อ และผลทดสอบนี้ ตรวจไฟล์ที่ดาวน์โหลดได้ด้วย SHA-256</p>
<code class="hash-value">${GATE_CHECK.sha256}</code>
<p>ลองเลือก IN_010 ตามไป B0.IN3 แล้วเลือก B0.OUT ตามไป D0.IN2 ขา IN1 ของ D0 รับ X2 แล้ว D0.OUT ส่งไปที่ STATE_FF.1D บนบอร์ดให้หาชื่อ IN_10 แทน IN_010 และ D0_BASE แทน B0.OUT</p>
<p>พจน์ของ END ที่ต้องรวม S2, S4, S6, S7 ถูกวาดแยกสองชุดในไฟล์ ชื่อ D1_011_STATES และ D2_011_STATES บนบอร์ด OR กลุ่มนี้ครั้งเดียวที่ R4-U2 ขา 8 แล้วใช้ W165 กับ W164 ส่งต่อให้ AND ที่ R2-U2 และ R2-U1 ขา 12 ผลเท่ากัน</p>
<p>Compile รอบสองมีคำเตือน 3 รายการ เรื่อง LogicLock และการกำหนดขา FPGA ตรวจหน้าที่ของวงจรได้ ส่วนการต่อพอร์ตออกบอร์ดจริงยังต้องตรวจแยก</p>
<div class="tools"><a href="LAGUS3.bdf?rev=round2-a716c252" download>ไฟล์ BDF รอบสอง ↓</a><a href="QD-validation.txt?rev=x2-r4a-1231">บันทึกผลตรวจ</a><a href="QD-left.csv">เทียบเกตกับตาราง</a></div></details>`);
// Use a short list of before/after pairs exported from the same VCD, not from the browser's counter.
const traceFrame=document.querySelector('#tab-timing iframe');
traceFrame.insertAdjacentHTML('beforebegin',`<div class="lesson panel" id="edgePanel"><small>06　/　อ่านขอบขึ้นจาก VCD</small>
 <h2>ตอนนี้ FSM รับค่าไหน</h2><p>เลขบนกราฟตรงขอบเป็นค่าหลังสัญญาณเปลี่ยนแล้ว ลองถอยไป 1 ns เพื่อดูค่า X ที่เข้าขอบนี้</p>
 <div class="tools"><a href="markers.csv" download>จุดหยุดบท 10–13 ↓</a><a href="#v14-s11">บท 11 · รหัสถูก</a><a href="#v14-s12">บท 12 · รหัสผิด</a><a href="#v14-s13">บท 13 · A–Z</a></div><div class="tools" id="edgeChoices">${VCD_EDGES.map(([t,,label],i)=>`<button data-edge="${i}">${label}</button>`).join('')}</div>
 <div id="edgePair" aria-live="polite"></div><div class="tools" id="edgeMove"></div>
 <p class="proof-foot">Q, X, PULSE และ NC อ่านจาก trace.csv ส่วน D คำนวณจากตารางเมื่อ RST_N = 1 เวลาที่เห็นเป็น ns ของการจำลอง</p></div>`);
let point=0,requestedTime=24550;
function viewAt(t){
 requestedTime=t;
 const msg={type:'x2-time',ns:t,chapter:VCD_EDGES[point][1]};
 traceFrame.contentWindow?.postMessage(msg,'*');
 document.querySelectorAll('[data-wave-ns]').forEach(btn=>btn.setAttribute('aria-pressed',t===Number(btn.dataset.waveNs)));
}
function edgePair(index,send=true){
 point=index;
 const [t,chapter,label,b,a]=VCD_EDGES[index];
 const [q,x]=b;
 const d=Morse.next(q,x);
 const rows=[b,a].map(([s,input,pulse,lights],i)=>`<tr><th>${i?'หลัง':'ก่อน'} ${(t+i-1).toLocaleString('en-US')} ns</th><td>S${s} · ${bit(s)}</td><td>${bit(input)}</td><td>${pulse}</td><td>${lights}</td></tr>`);
 el('edgePair').innerHTML=`<div class="scroller"><table><thead><tr><th>จุดอ่าน</th><th>Q</th><th>X2 X1 X0</th><th>PULSE</th><th>NC</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
 <p class="lesson-box">S${q} รับ <b>${bit(x)} · ${Lab.names[Math.min(x,4)]}</b> → D = ${bit(d)} → Q หลังขอบเป็น <b>S${a[0]}</b>${a[1]!==x?'　ค่า X หลังขอบจะใช้พิจารณาครั้งถัดไปหากยังคงอยู่':''}</p>`;
 el('edgeMove').innerHTML=`<button data-wave-ns="${t-1}">ก่อนขอบ · ${(t-1).toLocaleString('en-US')} ns</button>
 <button data-wave-ns="${t}">หลังขอบ · ${t.toLocaleString('en-US')} ns</button>`;
 document.querySelectorAll('[data-edge]').forEach(btn=>btn.setAttribute('aria-pressed',index===Number(btn.dataset.edge)));
 if(send)viewAt(t);
}
traceFrame.addEventListener('load',()=>viewAt(requestedTime));
el('edgeChoices').onclick=e=>{if(e.target.dataset.edge!==undefined)edgePair(+e.target.dataset.edge)};
el('edgeMove').onclick=e=>{if(e.target.dataset.waveNs!==undefined){viewAt(+e.target.dataset.waveNs);traceFrame.scrollIntoView({block:'nearest'})}};
edgePair(VCD_EDGES.findIndex(a=>a[0]===24550));
window.CLEAR_SAMPLES=[[2600, 0, 0, 0, 1, 0, 7, 3], [2650, 1, 0, 0, 1, 0, 7, 3], [2700, 0, 1, 0, 1, 0, 7, 0], [2750, 1, 1, 0, 1, 0, 7, 0], [2800, 0, 1, 0, 1, 0, 7, 0], [2850, 1, 1, 0, 1, 0, 7, 0], [2900, 0, 1, 0, 1, 0, 7, 0], [2950, 1, 1, 0, 1, 0, 7, 0], [3000, 0, 1, 0, 1, 0, 7, 0], [3050, 1, 1, 0, 1, 0, 7, 0], [3100, 0, 0, 1, 1, 0, 7, 2], [3150, 1, 0, 0, 0, 0, 1, 0], [3200, 0, 1, 0, 0, 0, 1, 0]];
// Short window of trace.csv. The three cursors are real transition times, not wall time.
const clearTimes=[2700,3100,3150];
const clearLabels=['เริ่มกด','ปล่อยปุ่ม','รับ DASH'];
const clearNotes=[
 'M ขึ้นเป็น 1 ก่อนขอบกดแรก ถึงจะเริ่มส่ง N แล้ว ไฟ C ยังค้างอยู่ที่ S7',
 'นับได้ 4 ขอบแล้วปล่อย จึงมี PULSE และ X = 010 รอให้ฟลิปฟลอปรับค่า ไฟ C ยังติด',
 'ก่อนขอบ X = 010 หลังขอบ Q เปลี่ยนเป็น S1 ไฟ C ดับ และ X กลับเป็น 000 จึงเห็น WAIT ที่ตำแหน่งนี้'
];
function clearGraph(id,withCursor=false){
 const rows=window.CLEAR_SAMPLES;
 const labels=['CLK','Morse_In','PULSE','LED_C','LED_N'];
 const color=['#55728b','#096976','#8a3e9a','#155bbd','#157149'];
 const x=ns=>105+(ns-2600)*.94;
 const plot=labels.map((name,r)=>{
    const y=25+36*r;
    let last=-1,d='';
    for(const row of rows){
      const v=row[1+r];
      if(last!==v){d+=(d?'H'+x(row[0])+'V':'M'+x(row[0])+' ')+(y+17*(1-v));last=v}
    }
    return '<text x="5" y="'+(y+15)+'">'+name+'</text><path d="M105 '+(y+17)+' H669" stroke="#dce7eb" stroke-dasharray="4 6"/><path data-signal="'+name+'" d="'+d+'H669" stroke="'+color[r]+'" stroke-width="3" fill="none" stroke-linejoin="round"/>';
 }).join('');
 const guides=clearTimes.map((ns,i)=>'<g data-tick="'+ns+'"><path d="M'+x(ns)+' 17V195" stroke="#96aeb6" stroke-dasharray="4 4"/><text x="'+x(ns)+'" y="214" text-anchor="middle">'+(i+1)+'</text></g>').join('');
 const panel=document.createElement('article');
 panel.className='lesson panel ac-example';
 panel.setAttribute('aria-label','เทียบจังหวะ Auto-Clear เมื่อส่ง C ต่อด้วย N');
 panel.innerHTML=`<div class="ac-top"><div><small>MODELSIM　/　C → N</small><h2>ไฟ C ดับตรงขอบไหน</h2></div>
   <a href="${withCursor?'trace.csv':'#tab-timing'}">${withCursor?'ดูข้อมูล trace.csv ↓':'เปิด Waveform ↗'}</a></div>
   <div class="ac-body">
    <svg viewBox="0 0 684 222" role="img" aria-label="กราฟ 2600 ถึง 3200 นาโนวินาที เมื่อกดตอน 2700 และปล่อยตอน 3100 ไฟ C ยังติด ดับเมื่อรับ DASH ที่ 3150">
     <rect x="199" y="14" width="376" height="181" rx="5" fill="#e7f6f1"/>${plot}${guides}<path class="ac-needle" d="M0 13V196" stroke="#ae4223" stroke-width="3"/></svg>
    <div class="ac-control">${clearTimes.map((ns,i)=>'<button data-ns="'+ns+'"><span>'+(i+1)+' · '+clearLabels[i]+'</span><b>'+ns.toLocaleString('en-US')+' ns</b></button>').join('')}</div>
   </div>
   <output aria-live="polite"></output>
   <p class="proof-foot">Auto-Clear ใน Round 2 อิงขอบรับสัญลักษณ์แรกหลังปล่อย ไฟอ่านจาก Q · NC เรียง N แล้ว C · กราฟนี้ใช้คาบ 100 ns ส่วน PA8 ที่ 4 Hz มีคาบ 250 ms</p>`;
 const target=el(id);
 if(withCursor)el('edgePanel').before(panel);
 else target.querySelector('.round-intro').after(panel);
 function update(i,send){
   const ns=clearTimes[i],row=rows.find(r=>r[0]===ns),[t,clk,m,pulse,c,n,q,xv]=row;
   panel.querySelectorAll('button').forEach((b,k)=>b.setAttribute('aria-pressed',i===k));
   panel.querySelectorAll('[data-tick]').forEach((g,k)=>g.classList.toggle('now',i===k));
   panel.querySelector('.ac-needle').setAttribute('transform','translate('+x(t)+' 0)');
   panel.querySelector('output').innerHTML='<b>'+t.toLocaleString('en-US')+' ns　X '+bit(xv)+'　S'+q+'　NC '+n+c+'</b><span>'+clearNotes[i]+'</span>';
   if(send&&withCursor){edgePair(VCD_EDGES.findIndex(a=>a[0]===3150),false);viewAt(ns)}
 }
 panel.querySelectorAll('button').forEach((b,i)=>b.addEventListener('click',()=>update(i,true)));
 update(0,false);
}
clearGraph('tab-overview');
clearGraph('tab-timing',true);
el('quizStudy').insertAdjacentHTML('beforebegin',`<div class="lesson" id="reviewMore"><h2>ตอบโดยชี้หลักฐาน</h2>
 ${[
 ['ทำไมใช้ 3 บิตทั้งที่มีปุ่มเดียว','ผมต้องแยกห้าเหตุการณ์ สองบิตมีได้สี่รหัส ผมเลยใช้ QD ที่ขึ้นตอนครบแปดขอบเป็นบิตเพิ่ม ลองชี้ทาง QD ก่อนเข้า NOT และทางป้อนกลับ ENP กับ ENT','tab-overview'],
 ['ลืมคูณ ¬X2 ที่ D1 จะผิดกรณีไหน','ผมลอง S2 รับ 100 ถ้าตัด AND ทิ้ง B1 ยังเป็น 1 จากทางรอ ทำให้ D เป็น 111 แทน 101 ลองสลับ X2 ที่ S2 ระหว่าง 000 กับ 100','tab-hw'],
 ['ทำไม K-map เขียนคนละรูปกับที่ต่อจริง','ผมอ่านจากตารางชุดเดียวกัน บนกระดาษผมจับกลุ่มให้เหลือ SOP สั้น บนบอร์ดมี 74138 ถอด S อยู่แล้ว ผมเลยใช้ S ซ้ำ ตรวจค่าครบ 64 คู่ได้เท่ากัน','tab-kmap'],
 ['ปล่อยก่อนขอบถัดไปทำไมยังเข้า Trap','ผมใช้ M บวก PREV คุมขาล้าง PRESS จึงเก็บ QD ไว้ถึงขอบรับค่า ลองหยุดกราฟที่ 24,549 ns แล้วเทียบกับ 24,550 ns','tab-timing'],
 ['ทำไมเห็นไฟเดิมตอนเริ่มกด','ไฟผูกกับ Q ตอนเพิ่งกด Q ยังไม่เปลี่ยน ผมต้องรอรับจุดหรือขีดหลังปล่อย หรือรับ OVERLONG ถ้ากดค้าง ในกราฟ C ต่อ N ให้เทียบ 2,700 เริ่มกด · 3,100 ปล่อย · 3,150 ns รับ DASH','tab-timing']
 ].map(([q,a,h])=>`<details><summary>${q}</summary><p>${a}</p><a href="#${h}">ดูหลักฐาน ↗</a></details>`).join('')}</div>`);
el('tab-breadboard').querySelector('iframe').insertAdjacentHTML('afterend',`<details class="lesson"><summary>ก่อนต่อจริง ลองวัด 4 จุดนี้บนบอร์ด</summary>
 <ol><li>ขณะถอดไฟ ตรวจครึ่งรางและรูที่ต่อถึงกัน ตรวจ +5 V กับ GND แล้ววัดไฟที่ปลายรางเมื่อจ่ายไฟ</li>
 <li>ดู CLK ขา PA8 ที่ปลายสายพร้อมกราวด์ร่วม ตรวจคาบจริงและระดับสัญญาณที่อินพุต IC วัด MORSE_RAW เทียบกับ Morse_In</li>
 <li>วัดที่ L3-U1 ขา 12 (QC) กับขา 11 (QD) เทียบกด 7 และ 8 ขอบ ตรวจว่าหลัง 8 ไม่มี PULSE ที่ L3-U2 ขา 8 แม้ปล่อยทันที</li>
 <li>ลอง N ต่อ C แล้วกดเกิน วัดไฟและรอรับ END ก่อนเริ่มใหม่ ลองตัวอย่างสายสั้น สายข้าง IC และสายข้ามแผ่นก่อนตัดทั้งชุด</li></ol>
 <p>การตรวจพิกัดและผลดิจิทัลยืนยันได้เฉพาะในแบบจำลอง ยังต้องวัดสัญญาณรบกวน แรงดัน ระยะดัดและพฤติกรรมปุ่มจากของจริง</p></details>`);


// One cue at a time keeps the spoken words separate from the drawing instructions.
const tasks=[
 ['วาดสดจากหน้าว่าง','92 mod 50 = 42 · แยกสองส่วน · วาด Counter ทั้งคู่กับ 7474 และการส่ง X ให้จบที่นี่'],
 ['วาดสดจากหน้าว่าง','2.1 ที่มาของรหัส · 2.2 นับ 8 รหัสต่อวง · 2.3 รวมทางผิดแล้วแยกสถานะด้วยผลที่ต่างกัน'],
 ['กรอกสดจากตารางว่างข้างรูป','ชี้ลูกศรก่อนกรอก D แยก NC ของแถว Q'],
 ['เขียนให้เห็นที่มา','ตารางไฮไลต์ · แยก B · ย่อ D · K-map 5 ชุดสำหรับรายงาน'],
 ['วาดเกตทีละส่วน','74138 และเกตพื้นฐาน ห้ามใช้ MUX หรือ DEMUX'],
 ['สาธิตใน Quartus','สาธิตเฉพาะ Left ในไฟล์ฝึก ป้อน Q และ X เอง ดู D กับ LED ก่อนต่อ 74175 ใน Step 8'],
 ['ทดสอบ Left Box','ป้อน Q และ X แยกกัน · ตามหาจุดผิด 2 จุด · คืนสายแล้วทดสอบซ้ำ'],
 ['เพิ่มตัวจำสถานะ','D ก่อนขอบ · Q หลังขอบ · รีเซ็ตเฉพาะ 74175'],
 ['ทำภาคแสดงผล','ทดสอบ S6 กับ S7 · แยก Part 1 ออกจาก Right Box'],
 ['แจ้งยกเลิก','คง Chapter 10 · อธิบายว่าจะทดสอบรหัสอะไรต่อ โดยไม่ต้องทดสอบความถี่สูง'],
 ['เปิดกราฟกับผล single','ดู C → N → จุดเดี่ยว หยุดที่ 2,700 / 3,100 / 3,150 ns แล้วดู A–Z ทีละตัว'],
 ['ซูมขอบที่ผิด','K · จุดเกิน · 7 กับ 8 ขอบ · กดแทรกก่อน END'],
 ['เปิดผล stream','แถว C → D และ N → O · อ่านหมายเลขขอบจาก QD-AZ.csv'],
 ['ทดลองปุ่มเด้งบนคอม','<a href="debounce.html?rev=x2-r4a-1231" target="_blank" rel="noopener">เปิดกราฟ ngspice และ ModelSim 4 Hz</a> · <a href="X2-proof.html?rev=x2-r4a-1231#button-test" target="_blank" rel="noopener">ดูพัลส์ดิจิทัลคาบ 100 ns</a>']
];
el('speech').insertAdjacentHTML('beforebegin',`<div class="rehearse" id="rehearse">
 <div id="scriptCue"></div><div class="tools" id="promptTools">
 <button id="oneCue" aria-pressed="false">ซ้อมทีละช่วง</button><button id="backCue">← ก่อนหน้า</button>
 <span id="cueProgress" aria-live="polite"></span><button id="forwardCue">ถัดไป →</button><button id="cueOnly" aria-pressed="false">ลองพูดเอง</button>
 </div></div>`);
let solo=false, currentCue=0, silent=false;
const edgeLinks={11:[3150,4250,5050],12:[10050,12050,22350,24450,24550,25750]};
el('scriptCue').addEventListener('click',e=>{
 const key=e.target.closest('[data-jump-time]');
 if(!key)return;
 const ix=VCD_EDGES.findIndex(a=>a[0]===Number(key.dataset.jumpTime));
 if(ix<0)return;
 location.hash='tab-timing';
 edgePair(ix);
 requestAnimationFrame(()=>el('edgePanel').scrollIntoView({block:'start'}));
});
const demoFiles={
 6:'06_Left_Box → Left.qpf · ใช้ Left.bdf เทียบตอนซ้อม',
 7:'06 Left.qpf → 07A Fault1.qpf (950 ns) → 07B Fault2.qpf (250 ns) → 07C Restored.qpf · ใช้สองชุด Fault ในโปรแกรมเท่านั้น',
 8:'08_Middle_74175 → Middle.qpf · เทียบ Results/Middle.vcd กับ Middle.csv',
 9:'09_Round2_LED → LAGUS3.qpf · เปิด Waveform.vwf',
 10:'10_Cancelled → 00_README.txt · ไม่มีวงจรเพิ่ม',
 11:'ใช้ LAGUS3.qpf ใน 09 ต่อ · เปิด 11_Correct_CN → LAGUS3.msim.vcd และ single.csv',
 12:'ใช้ LAGUS3.qpf ใน 09 ต่อ · เปิด 12_Wrong_Overlong → LAGUS3.msim.vcd กับ markers.csv',
 13:'ใช้ LAGUS3.qpf ใน 09 ต่อ · เปิด 13_Continuous_AZ → stream.csv',
 14:'14_Switch_Bounce → debounce.html · ดู replay.csv ที่ 4 Hz และ button.vcd ที่คาบ 100 ns'
};
function rehearse(){
 const section=+(location.hash.match(/^#v14-s([1-9]|1[0-4])$/)?.[1]??1);
 const nodes=[...el('speech').querySelectorAll('article')];
 if(!nodes.length)return;
 const [heading,hint]=tasks[section-1];
 const chapter=Number(location.hash.match(/^#v14-s(\d+)$/)?.[1]||1);
 const extra=[];
 if(demoFiles[chapter])extra.push('<a href="QuartusDemo.zip?rev=demo-view-0101b" download>Quartus Demo · Step 6–14 ↓</a>');
 const diagrams=({6:['Left'],7:['Fault1','Fault2','Restored'],8:['Middle'],9:['LAGUS3'],11:['LAGUS3'],12:['LAGUS3'],13:['LAGUS3']})[chapter];
 if(diagrams){
  for(const name of diagrams)extra.push('<a href="demo-view.html#'+name+'" target="_blank" rel="noopener">ดู '+name+'.bdf ↗</a>');
  extra.push('<span>ใน Quartus กด Ctrl + O เปิด .bdf แล้วกด Ctrl + Alt + W เพื่อดูทั้งวงจร</span>');
 }
 if(chapter===7)extra.push('<a href="left-check.csv" download>ผลเทียบ 4 รอบ ↓</a>');
 if(chapter>=10&&chapter<=13)extra.push('<a href="markers.csv" download>จุดหยุดกราฟ ↓</a>');
 for(const time of edgeLinks[chapter]||[]){
  const row=VCD_EDGES.find(a=>a[0]===time);
  if(row)extra.push('<button type="button" data-jump-time="'+time+'">'+row[2]+' · '+time.toLocaleString('en-US')+' ns</button>');
 }
 el('scriptCue').innerHTML='<b>'+heading+'</b>　'+hint+(demoFiles[chapter]?'<div style="overflow-wrap:anywhere"><b>ใน ZIP</b> · '+demoFiles[chapter]+'</div>':'')+(extra.length?'<div class="tools">'+extra.join('')+'</div>':'');
 el('promptTools').hidden=false;
 nodes.forEach((n,i)=>{n.hidden=solo&&i!==currentCue;n.querySelector('p').hidden=silent;});
 el('oneCue').setAttribute('aria-pressed',solo);
 el('oneCue').textContent=solo?'แสดงทุกช่วง':'ซ้อมทีละช่วง';
 el('cueOnly').setAttribute('aria-pressed',silent);
 el('cueOnly').textContent=silent?'เปิดบทพูด':'ลองพูดเอง';
 el('cue').disabled=silent;
 el('cueProgress').textContent=(solo?currentCue+1+' / ':'ทั้งหมด ')+nodes.length+' ช่วง';
 el('backCue').hidden=el('forwardCue').hidden=!solo;
 el('backCue').disabled=currentCue===0;el('forwardCue').disabled=currentCue===nodes.length-1;

}
el('oneCue').onclick=()=>{solo=!solo;currentCue=0;rehearse()};
el('backCue').onclick=()=>{currentCue--;rehearse()};
el('forwardCue').onclick=()=>{currentCue++;rehearse()};
el('cueOnly').onclick=()=>{
 silent=!silent;
 if(silent&&el('speech').classList.contains('hide'))el('cue').click();
 rehearse();
};
window.addEventListener('hashchange',()=>{currentCue=0;rehearse()});rehearse();
})();
