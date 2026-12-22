// Tab 6. Each event comes from a real line of the separate ModelSim regression.
(()=>{
 const by=id=>document.getElementById(id);
 const host=document.createElement('article');
 host.className='lesson';host.id='azStudy';
 host.innerHTML=`<small>06　/　MODELSIM · A–Z</small>
 <h2>ดูจังหวะเปลี่ยนตัวอักษรทีละขอบ</h2>
 <p>จากผลจำลอง 16,567 ขอบ เลือกเฉพาะ 1,224 ขอบในชุดทดสอบตัวอักษร เลขขอบเป็นลำดับบรรทัดใน <a href="observed.txt">observed.txt</a> และ <a href="regression.mem">regression.mem</a> แยกจากเวลาหน่วย ns ในกราฟด้านบน</p>
 <div class="tools"><label>วิธีป้อน <select id="azMode"><option value="stream">ต่อเนื่อง A–Z</option><option value="single">รีเซ็ตก่อนแต่ละตัว</option></select></label>
 <label>ตัวอักษร <select id="azLetter">${AZ_DATA.slice(0,26).map(a=>`<option value="${a.letter}">${a.letter}　${a.code}</option>`).join('')}</select></label>
 <button id="azCD">C → D</button><button id="azNO">N → O</button>
 </div><div id="azSummary" class="lesson-box" aria-live="polite"></div>
 <p>อ่าน Q ก่อนขอบจากผลขอบก่อนหน้า ส่วน X และ PULSE เก็บก่อนขอบนี้ แล้วจึงอ่าน Q กับ NC หลังขอบ</p>
 <div class="tools"><label><input type="checkbox" id="azEvery"> แสดงทุกขอบ รวมช่วง WAIT</label><a href="QD-AZ.csv" download>ผลท้ายตัวอักษร 52 แถว ↓</a></div>
 <div class="scroller"><table id="azTrace"><thead><tr><th>ขอบ</th><th>กด</th><th>X</th><th>PULSE</th><th>Q ก่อน</th><th>Q หลัง</th><th>NC หลัง</th></tr></thead><tbody></tbody></table></div>
 <p class="proof-foot">แถวเขียวแสดงจุดที่ Q เปลี่ยน แถวอื่นแสดงจุดเริ่มต้น การรับสัญลักษณ์และช่วงท้ายตัวอักษร ค่า NC เรียงไฟ N ก่อน C</p>`;
 const anchor=document.querySelector('#tab-timing iframe + article');
 if(anchor)anchor.after(host);else by('tab-timing').appendChild(host);
 function show(){
  const letter=by('azLetter').value,mode=by('azMode').value;
  const a=AZ_DATA.find(item=>item.letter===letter&&item.mode===mode);
  const first=a.edges.find(r=>r[3]),end=a.edges.at(-1);
  const before=a.edges[0][4];
  const lamp=before==='111'?'C':before==='110'?'N':'';
  const start=lamp?'ไฟ '+lamp+' ยังค้างตอนเริ่มกด จนรับ'+(first[2]==='010'?'ขีด':'จุด')+'ที่ขอบ '+first[0].toLocaleString('en-US')+' จึงดับ':(mode==='single'?'รีเซ็ตก่อนเริ่มตัวนี้':'เริ่มจาก S'+parseInt(before,2)+' ในรอบต่อเนื่อง');
  const line=r=>`<tr class="${r[4]!==r[5]?'az-change':''}">${r.map((c,j)=>'<td>'+(j===0?c.toLocaleString('en-US'):c)+'</td>').join('')}</tr>`;
  const view=a.edges.filter((r,i,all)=>by('azEvery').checked||i===0||r[3]||i>=all.length-3);
  by('azSummary').innerHTML=`<b>${letter}　${a.code}　·　${a.start.toLocaleString('en-US')}–${a.end.toLocaleString('en-US')}</b><br>${start} เมื่อปล่อยครบ 10 ขอบได้ Q = ${end[5]} และ NC = ${end[6]}`;
  by('azTrace').querySelector('tbody').innerHTML=view.map(line).join('');
 }
 function go(letter,mode='stream'){
  by('azMode').value=mode;by('azLetter').value=letter;show();
 }
 for(const s of ['azLetter','azMode','azEvery'])by(s).onchange=show;
 by('azCD').onclick=()=>go('D');by('azNO').onclick=()=>go('O');
 go('D');
 const jump=document.createElement('button');
 jump.id='goAZ';jump.textContent='เปิดผล A–Z ทีละขอบ ↓';
 by('edgeChoices').after(jump);jump.onclick=()=>host.scrollIntoView({block:'start'});
 function button(){
   const step=location.hash;
   if(step!=='#v14-s11'&&step!=='#v14-s13')return;
   const b=document.createElement('button');b.textContent='ดูชุดทดสอบ A–Z ↗';b.id='azRehearse';
   by('promptTools').append(b);
   b.onclick=()=>{
    if(step==='#v14-s11')go('C','single');else go('D');
    location.hash='tab-timing';
    setTimeout(()=>host.scrollIntoView({block:'start'}),30);
   };
 }
 window.addEventListener('hashchange',()=>{by('azRehearse')?.remove();button()});button();
})();
