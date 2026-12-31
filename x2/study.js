(()=>{
'use strict';
const get=id=>document.getElementById(id),append=(id,html)=>get(id).insertAdjacentHTML('beforeend',html);
const table=(cols,rows)=>`<div class="scroller reference-table"><table><thead><tr>${cols.map(k=>'<th>'+k+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(td=>'<td>'+td+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
const fold=(title,body)=>`<details><summary>${title}</summary>${body}</details>`;
const {bits:b,leds:lights,next:go}=Morse;
const link=(url,title)=>`<a href="${url}">${title}</a>`;
const seq=['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z'];
const pairs='FS DO CD GO BN RS GK FI IJ BK IP CY GQ BD NQ MY FU DY KX AJ PR BX JR UV OQ IL HV CM DG OZ RU LW JP QZ AF UW SW AP HU MX CK KO CN DX AH AV BM AL DK NZ'.split(' ');
const code=L=>Lab.codes[seq.indexOf(L)],dots=L=>code(L).replaceAll('-','− ').replaceAll('.','· ').trim();
const rows=pairs.map((p,i)=>[String(i).padStart(2,'0'),p[0]+' / '+p[1],dots(p[0])+'　/　'+dots(p[1])]);
append('tab-overview',`<article class="study">
<small>01　/　เกณฑ์จากใบงาน</small><h2>ถ้าอาจารย์ถามว่าแต่ละเงื่อนไขมาจากไหน</h2>
${table(['ใบงาน','ต้องเห็นอะไร','วิธีที่เราเลือกใช้'],[
['หน้า 1 · ตัวอักษร','ถอดรหัส 2 ตัวจากตาราง','92 หารด้วย 50 เหลือ 42 จึงได้ C และ N'],
['หน้า 1 · เวลา','แบ่ง DOT, DASH และช่วงจบตัวอักษร','นับขอบ 4 Hz ตอนกด 1–3, 4–7 และ ≥8 แยกตัวนับช่วงปล่อย'],
['หน้า 1 · Strict END','ระหว่างป้อนรหัสยังไม่เปิดไฟดวงใหม่','พักครบ 8 ขอบแล้วได้ 011 ต้องปล่อยต่อจนขอบที่รับ END'],
['หน้า 1 · Hold / Auto-Clear','ค้างไฟระหว่างรอ ดับเมื่อรับเครื่องหมายแรกของตัวถัดไป','S6 และ S7 ค้างเมื่อ WAIT หรือ END กดแล้วปล่อยจึงรับ DOT หรือ DASH เมื่อรับ OVERLONG ก็เข้า S5'],
['หน้า 2 · Trap','ลำดับผิดหรือเกินให้รอจนเจอ END','S5 วนกับ WAIT, DOT, DASH และ 1xx ปล่อยครบจนรับ END จึงกลับ S0'],
['หน้า 2 · Master Reset','คืนสถานะเริ่มต้นและดับ LED','RST_N ต่ำล้าง 74175 ทันที ปุ่ม Morse เป็นปุ่มป้อนรหัสเพียงปุ่มเดียว'],
['หน้า 3 · สิ่งที่ต้องส่ง','ผัง ตาราง การลดรูป วงจร กราฟ วิดีโอ ไฟล์ต้นฉบับ สาธิตและตอบคำถาม','ดูแท็บ 2–6 คู่กับแบบฝึกใน 7–9 ผลบนฮาร์ดแวร์ต้องมาจากบอร์ดที่ประกอบจริง']])}
<p>เวลาในรูปใบงานเป็นตัวอย่าง เกณฑ์ OVERLONG ที่ขอบ 8 เป็นข้อตกลงของแบบ X2 นี้ ถ้านิ้วเริ่มกดก่อนขอบพอดี ตัวนับอาจถึง 8 หลังผ่านไปราว 1.75 วินาที ถ้าเริ่มหลังขอบก็ใกล้ 2 วินาที</p>
<div class="tools"><label>เลขสองหลักท้าย <input id="student" type="text" value="92" inputmode="numeric" maxlength="2" size="3"></label><output id="pair" aria-live="polite"></output></div>
${fold('เปิด Character Assignment Table ทั้ง 50 แถว',table(['เศษ','อักษร','รหัส Morse'],rows)+'<p>เครื่องคำนวณใช้เปิดดูโจทย์ของเลขอื่น วงจรนี้ตรวจ C และ N เท่านั้น</p>')}
${fold('ดูหน้าใบงานทั้งสามหน้า','<div class="sheets">'+[1,2,3].map((i)=>`<a href="spec-page-${i}-highlighted.png"><img loading="lazy" alt="ใบงานหน้า ${i}" src="spec-page-${i}-highlighted.png">หน้า ${i}</a>`).join('')+'</div>')}
</article>`);
get('student').oninput=()=>{let k=get('student').value.trim(),r=Number(k)%50;get('pair').textContent=/^\d{2}$/.test(k)?k+' mod 50 = '+r+'　'+rows[r][1]+'　'+rows[r][2]:'ใส่เลขสองหลัก เช่น 02 หรือ 92'};get('student').oninput();
const btns=[['N','N'],['C','C'],['K','K · จบเร็ว'],['extra','C แล้วเกิน'],['edge','N แล้วกด 8'],['held','กด 16'],['clear','N · ผิด · N']];
get('clockStudy').innerHTML=`<div class="between"><h3>สัญญาณทีละขอบ</h3><button id="saveTrace">↓ บันทึก CSV ที่ลองเอง</button></div>
<div class="tools">${btns.map(([key,text])=>`<button data-seq="${key}">${text}</button>`).join('')}</div><p class="smalltext">สัญญาณ X อ่านก่อนขอบ ส่วน Q และไฟอ่านหลังขอบ กดชุดตัวอย่างเพื่อเริ่มที่ S0 แล้วกดย้อนทีละรายการได้ RST ล้าง Q ระหว่างขอบโดยไม่นับเป็นขอบเพิ่ม</p><div id="scopeHistory" class="scroller"></div>`;
window.drawHistory=h=>{
 const selected=h.slice(Math.max(1,h.length-36));
 if(!selected.length){get('scopeHistory').textContent='ลองกดอีก 1 ขอบ หรือเลือกชุดตัวอย่างด้านบน';return}
 const vs=[['Morse',s=>s.asyncReset?'·':s.down===undefined?'·':+s.down],['X ก่อน',s=>s.asyncReset?'RST':b(s.x)],['Q หลัง',s=>'S'+s.q],['N',s=>+(s.q===6)],['C',s=>+(s.q===7)]];
 const width=86+selected.length*41;
 let edgeNumber=h.slice(1,h.length-selected.length).filter(s=>!s.asyncReset).length;
 const path=vs.map(([label,take],r)=>{
   const y=51+r*32;let prev=null;
   return `<text x="9" y="${y}">${label}</text>`+selected.map((s,i)=>{
    let n=take(s),xx=78+i*41;
    if(typeof n!=='number')return `<text text-anchor="middle" x="${xx+20}" y="${y}" fill="${s.x===4&&r===1?'#ae351c':'#233955'}">${n}</text>`;
    let a=n?y-12:y+3,g=`<path d="M${xx} ${prev??a} V${a} h41" stroke="${r===0?'#6041aa':'#00756a'}" stroke-width="2.5" fill="none"/>`;prev=a;return g;
   }).join('');
 }).join('');
 get('scopeHistory').innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="199" style="min-width:${width}px" aria-label="กราฟ 36 รายการล่าสุด" role="img">${selected.map((s,i)=>`<path d="M${78+i*41} 24 V195" stroke="#d6e1ec"/><text y="18" x="${98+i*41}" text-anchor="middle">${s.asyncReset?'RST':++edgeNumber}</text>`).join('')}${path}</svg>`;
 get('scopeHistory').scrollLeft=get('scopeHistory').scrollWidth
};
window.drawHistory(historyQ);
for(const button of document.querySelectorAll('[data-seq]'))button.onclick=()=>{reset(0);historyQ.push(...Morse.demo(button.dataset.seq));showSim()};
get('saveTrace').onclick=()=>{if(historyQ.length===1)return;let counter=0;const body=['edge,button,Q_before,X_sampled,D,Q_after,N_C,press,gap',...historyQ.slice(1).map((s,i)=>s.asyncReset?['-', 'RST_N=0',b(s.before),'-','-','000','00',s.press,s.gap].join(','):[ ++counter,s.down===undefined?'direct':+s.down,b(s.before),b(s.x),b(s.q),b(s.q),lights(s.q),s.press,s.gap].join(','))].join('\r\n');const u=URL.createObjectURL(new Blob([body],{type:'text/csv'})),a=document.createElement('a');a.download='X2-browser-experiment.csv';a.href=u;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)};


const variable=['Q2','Q1','Q0','X2','X1','X0'],targets=['D0','D1','D2','LED_N','LED_C'];
const covers=(term,n)=>Array.from(term).every((bit,j)=>bit==='-'||Number(bit)===((n>>(5-j))&1));
const termText=term=>[...term].map((v,i)=>v==='-'?'':(v==='0'?'¬':'')+variable[i]).filter(Boolean).join('·');
const truth=(n,j)=>j<3?(go(n>>3,n&7)>>j)&1:+((n>>3)===j+3);
for(const [j,fn] of KMAP_GROUPS.entries())for(let n=0;n<64;n++)if(+fn.groups.some(t=>covers(t,n))!==truth(n,j))throw Error('SOP '+targets[j]+' m'+n);
const sop=get('sopStudy');
sop.innerHTML=`<article class="study"><small>03　/　KARNAUGH MAP</small><h2>จาก 64 ช่อง ไปถึงสมการที่ลดรูป</h2>
<p>เรียงบิต Q2 Q1 Q0 X2 X1 X0 ใช้เลข Gray 00, 01, 11, 10 ตามขอบตาราง วงเฉพาะกลุ่ม 1 ที่มีขนาดเป็นกำลังของสอง ขอบซ้ายติดขวาและบนติดล่าง ตำแหน่งเดียวกันข้ามแผ่นที่ต่างกันหนึ่งบิตก็จับกลุ่มได้</p>
<div class="tools" id="sopChoices">${targets.map((k,i)=>`<button data-output="${i}">${k}</button>`).join('')}</div>
<p id="groupLabel"></p><div class="tools" id="termChoices"></div><p id="picked" class="note"></p><div class="map-grid" id="sopMaps"></div>
<p>ใน 1xx การเปลี่ยน X1 และ X0 ไม่มีผลกับ D แต่ทุกช่องยังมีค่าที่กำหนดไว้ D2 = 1, D1 = 0, D0 = 1 ส่วน LED อ่านจาก Q เดิมทุกคอลัมน์</p>
${fold('เปรียบเทียบสมการลดรูปทั้ง 5 ชุด',table(['เอาต์พุต','SOP ที่ครอบคลุมทุกช่อง 1','จำนวนพจน์'],KMAP_GROUPS.map(({groups},j)=>[targets[j],groups.map(termText).join(' + '),groups.length]))+'<p>วิธีหาชุดนี้คือแจกแจงกลุ่มที่ขยายต่อไม่ได้ แล้วเลือกชุดที่คลุมทุกช่อง 1 ด้วยจำนวนพจน์น้อยที่สุด ถ้าเสมอกันเลือกชุดที่ใช้ตัวแปรรวมน้อยกว่า ตรวจแทนค่าครบ 64 คู่ต่อเอาต์พุตแล้ว วงจร BDF ใช้ Decoder ร่วมกันและสมการ B ตามด้านบนเพื่อลดจำนวนเกตที่ต้องต่อแยก</p>')}
</article>`;
function mapPick(j,k){
 const terms=KMAP_GROUPS[j].groups,t=terms[k];
 get('sopMaps').dataset.kOutput=j;get('sopMaps').dataset.group=k;
 for(const a of document.querySelectorAll('[data-output]'))a.setAttribute('aria-pressed',Number(a.dataset.output)===j);
 get('groupLabel').textContent=targets[j]+' มี '+terms.length+' พจน์ เลือกพจน์เพื่อดูช่องที่จับกลุ่มร่วมกัน';
 get('termChoices').innerHTML=terms.map((z,i)=>`<button data-implicant="${i}" aria-pressed="${k===i}">${termText(z)}</button>`).join('');
 for(const el of get('termChoices').querySelectorAll('button'))el.onclick=()=>mapPick(j,Number(el.dataset.implicant));
 const cells=Array.from({length:64},(_,i)=>i).filter(n=>covers(t,n));
 get('picked').textContent=t.replaceAll('-','×')+'　'+cells.length+' ช่อง → '+termText(t)+'　ตำแหน่ง × เปลี่ยนได้ในกลุ่มนี้จึงตัดตัวแปรนั้นออก';
 const order=[0,1,3,2],pair=n=>b(n).slice(1);
 get('sopMaps').innerHTML=[0,1,2,3].map(i=>{
 const top=i&1,hi=i>>1;
 return `<div><h3>Q2 = ${top}　 X2 = ${hi}</h3><table class="study-map"><thead><tr><th>Q1Q0<br>↘ X1X0</th>${order.map(m=>'<th>'+pair(m)+'</th>').join('')}</tr></thead><tbody>${order.map(q=>'<tr><th>'+pair(q)+'</th>'+order.map(input=>{
   const n=((top*4+q)<<3)+hi*4+input;
   return `<td class="${covers(t,n)?'hit':truth(n,j)?'one':''}"><button type="button" class="map-cell" data-minterm="${n}" aria-label="m${n} S${n>>3} รับ ${b(n&7)} ให้ ${targets[j]} เท่ากับ ${truth(n,j)}"><small>m${n}</small>${truth(n,j)}</button></td>`
 }).join('')+'</tr>').join('')}</tbody></table></div>`}).join('');
 document.dispatchEvent(new CustomEvent('groupchanged'));
}
window.selectKGroup=mapPick;
for(const a of document.querySelectorAll('[data-output]'))a.onclick=()=>mapPick(+a.dataset.output,0);
mapPick(0,2);
const signalList=[
['Morse_In','อินพุตที่กรองแล้ว','L1-U1 ขา 4','1 เมื่อกด ล้าง PAUSE ทันที'],
['MORSE_PREV','RX_FF','L1-U2 ขา 5','ค่าปุ่มที่เก็บไว้ตั้งแต่ขอบก่อน'],
['PRESS_CLR_N','PRESS_CLEAR','L3-U1 ขา 1','M + PREV ค้างไว้จนขอบรับค่าหลังปล่อย'],
['DASH','PRESS_COUNT','L3-U1 ขา 12','QC น้ำหนัก 4 ใช้ร่วมกับ PULSE เท่านั้น'],
['X2','PRESS_COUNT','L3-U1 ขา 11','QD น้ำหนัก 8 ต่อก่อน NOT'],
['NOT_PRESS_QD','PRESS_NOT','L2-U2 ขา 12','คุม ENP, ENT, AND3 และ D1'],
['PULSE','RELEASE_PULSE','L3-U2 ขา 8','PREV · ¬M · ¬X2'],
['DOT_VALID','DOT_PULSE','L3-U2 ขา 12','PULSE · ¬QC'],
['DASH_VALID','DASH_PULSE','L3-U2 ขา 6','PULSE · QC'],
['PAUSE','PAUSE_COUNT','L2-U1 ขา 11','QD ของช่วงปล่อยให้ END จนกดใหม่'],
['X1 / X0','CODE_X1, CODE_X0','L3-U3 ขา 6, 8','PAUSE OR เครื่องหมายที่ผ่าน PULSE'],
['IN_010','IN_010_GATE','L2-U3 ขา 8','X1 · ¬X0 → B0.IN3 และทาง DASH ของ B1 กับ B2 บนผังใช้ชื่อ IN_10'],
['B0','B0','R1-U3 ขา 11','D0_BASE → W63 → R2-U3 ขา 12'],
['B1','B1','R2-U3 ขา 8','D1_BASE → W67 → R1-U2 ขา 12'],
['B2','B2','R1-U1 ขา 8','D2_BASE → W74 → R1-U1 ขา 12'],
['D0','D0.OUT','R2-U3 ขา 11','B0 + X2 → L1-U3 ขา 4'],
['D1','D1.OUT','R1-U2 ขา 11','B1 · ¬X2 → L1-U3 ขา 5'],
['D2','D2.OUT','R1-U1 ขา 11','B2 + X2 → L1-U3 ขา 12'],
['Q0 Q1 Q2','STATE_FF','L1-U3 ขา 2, 7, 10','ย้อนเข้า A B C ของ STATE_DECODER'],
['Y6N / Y7N','STATE_DECODER','L4-U2 ขา 9, 7','เป็น 0 แล้ว LED ที่ตรงกันติด ขา LED_N/C ใน BDF เป็น 1 เมื่อไฟติด']
];


function signalLinks(names,part){
 return names.split(/[ /]+/).map(label=>{
  const name=/^[DB][012]$/.test(label)?label+'.OUT':/^Y[67]N$/.test(label)?'STATE_DECODER.'+label:label;
  const source=/^X[10]$/.test(label)?'CODE_'+label:label==='Morse_In'?label:part.split('.')[0];
  return '<button data-find="'+source+'" data-signal="'+name+'">'+label+'</button>';
 }).join(' ')
}
append('tab-woner',`<article class="study"><small>04　/　QUARTUS 19.1</small><h2>ไล่สายจากขาในไฟล์ไปถึงขาบนบอร์ด</h2>
<p>เลือกชื่อสัญญาณเพื่อเลื่อนไปยังตัวที่สร้างสัญญาณนั้นในแผนผังด้านบน ชื่อขาในสัญลักษณ์ Quartus อาจเรียงต่างจากไอซีจริง ใช้เลขในตารางเมื่อต่อ DIP</p>
${table(['สัญญาณ','สัญลักษณ์ใน BDF','IC บนบอร์ด','สิ่งที่ต้องดู'],signalList.map(([n,part,id,tip])=>[signalLinks(n,part),part,id,tip]))}
${fold('ดูภาพซูมที่ดึงจากไฟล์ BDF นี้',[['counter','QD ก่อนเข้า NOT และทางป้อนกลับ'],['timing-block','7474, 74161 และ AND3 ที่รับการปล่อย'],['next-state','เกตเพิ่มที่ D0, D1, D2']].map(([id,cap])=>`<p>${cap}</p><a href="${id}.png?rev=round2-a716c252"><img loading="lazy" class="panel-image" src="${id}.png?rev=round2-a716c252" alt="${cap}"></a>`).join(''))}
${fold('ลองทำใน Quartus ตามลำดับนี้',`<ol><li>แตกไฟล์ Quartus ทั้งชุดลงโฟลเดอร์ใหม่ เปิด LAGUS3.qpf แล้วเปิด LAGUS3.bdf ซึ่งเป็นวงจรหลัก</li><li>สาธิตในสำเนา เริ่มจาก X1 และ X0 สร้าง IN_010 ด้วย X1 AND ¬X0 ไล่เข้า B0.IN3 แล้วต่อ OR2 ชื่อ D0 ออกขาทดสอบ D0 ก่อน ใน Step 6–7 ป้อน Q กับ X เอง พอถึง Step 8 จึงต่อ D0.OUT ไป 1D ของ 74175 และป้อน Q กลับ วางด้วย Symbol Tool และลาก Orthogonal Node Line ให้ปลายชนขาจริง ตรวจจุดแยกที่มี junction</li><li>เปิด Processing → Start Compilation ดูว่าเลือก LAGUS3 เป็น top-level และไม่มี error เปิด Waveform.vwf เทียบกับกราฟในแท็บ 6</li><li>หากต้องการรันผลซ้ำ ใช้ PowerShell ที่รากโปรเจกต์ เรียก <code>./verification/run.ps1 -Compile</code> แล้ว <code>./verification/simulate.ps1</code> เมื่อติดตั้ง Quartus 19.1 Lite, ModelSim ASE และ Python 3 ตามคู่มือ การรันจะสร้างไฟล์ผลจำลองในสำเนานั้น</li></ol><p>RTL และ testbench ในแท็บ 5 มีไว้ตรวจเทียบ วงจรส่งตาม Step 6 ใช้ schematic ใน BDF และใช้ 74138 เป็น Decoder เท่านั้น</p>`)}
${fold('เทียบกับภาพลายมือรุ่นก่อน หน้า 4–7',`<p>สี่ภาพนี้เก็บไว้ให้เทียบวิธีวาดของเดิม ใช้ตารางสามบิตในแท็บ 3 กับไฟล์ PDF ของ X2 เมื่อลงรายละเอียดรุ่นปัจจุบัน</p><div class="sheets">${[4,5,6,7].map(n=>`<a href="archive/notes-page-${n}.jpg"><img src="archive/notes-page-${n}.jpg" loading="lazy" alt="ต้นฉบับลายมือหน้า ${n}">หน้า ${n}</a>`).join('')}</div>`)}
</article>`);
const icById=id=>records.ic.find(z=>z.id===id);
const dip=id=>{
 const z=icById(id),mid=z.pins.length/2;
 return `<div class="package"><strong>${z.id} · ${z.label}</strong><div class="dip"><div>${z.pins.slice(0,mid).map(t=>`<a href="eight.html?rev=x2-r4a-1231#${id}%20${t.label}">${t.net}<b>${t.label}</b></a>`).join('')}</div><div>${z.pins.slice(mid).reverse().map(t=>`<a href="eight.html?rev=x2-r4a-1231#${id}%20${t.label}"><b>${t.label}</b>${t.net}</a>`).join('')}</div></div><p>${z.role} · รอยบากด้านบน</p></div>`
};
append('tab-hw',`<article class="study">
<h2>อ่านขา IC จากด้านบน</h2>
<p>รูปช่วยจำหันรอยบากขึ้น ขา 1 อยู่ซ้ายบน เมื่อนำไปวางในผังให้หมุนทวนเข็ม 90° รอยบากชี้ซ้าย ขา 1 จะอยู่ที่แถว e ใต้ร่องกลาง กดชื่อขาเพื่อไปดูรูเสียบบนแบบจริง</p>
<div class="tools"><label>เลือกตำแหน่ง <select id="pickPart">${records.ic.map(z=>`<option value="${z.id}">${z.id} · ${z.label}</option>`).join('')}</select></label>${link('QD-pins.csv','↓ รายการทุกขา')}</div>
<div class="pair-grid"><div id="partPicture"></div><div id="partTable"></div></div>
${fold('เหตุผลที่ AND3 ตัวเดียวทำได้สามหน้าที่',table(['ขาเข้า L3-U2','ขาออก','เหตุผล'],[['9 · PREV, 10 · ¬M, 11 · ¬X2','8 · PULSE','ต้องเพิ่งปล่อย และยังนับไม่ถึง 8'],['1 · PULSE, 2 · ¬QC, 13 · VCC','12 · DOT_VALID','ขาที่ผูก 1 ไม่เปลี่ยนค่าของอีกสองอินพุต'],['3 · VCC, 4 · PULSE, 5 · QC','6 · DASH_VALID','เมื่อ QC = 1 และมี PULSE เท่านั้นจึงเป็นขีด']])+'<p>ขา 7 ลง GND ขา 14 ต่อ VCC ถ้าใช้ 74LS08 ที่ตำแหน่งนี้ ขา 3 จะเป็นขาออก ห้ามเดินสายใหม่โดยยังใส่ชิปเดิมอยู่ ดู '+link('https://www.ti.com/lit/ds/symlink/sn74ls11.pdf','ผังขา 74LS11 ของ TI')+'</p>')}
${fold('ไฟ LED ที่ Active Low กับค่าในตาราง',`<p>เมื่อ Q = 110, 74138 ขา 9 (Y6N) เป็น 0 กระแสไหลจาก +5 V ผ่าน 1.5 kΩ เข้าขา A ของ N ออกจาก K ไปที่ขา 9 ส่วน C ใช้ Y7N ขา 7 เมื่อ Q = 111 ในตารางเขียน LED = 1 เมื่อดวงนั้นสว่าง ดังนั้น LED_N = ¬Y6N และ LED_C = ¬Y7N</p><p>ดู ${link('https://www.ti.com/lit/ds/symlink/sn74ls138.pdf','การเลือกเอาต์พุตของ 74LS138')} และ ${link('eight.html?rev=x2-r4a-1231#W268','W268 ไป N')} หรือ ${link('eight.html?rev=x2-r4a-1231#W270','W270 ไป C')}</p>`)}
${fold('การต่อจริงและเงื่อนไขทดสอบ',`<p>PA8 ต่อผ่าน W138 จาก Blue Pill สร้างขอบขึ้น 4 Hz ให้ L1-U2 ขา 3, L1-U3 ขา 9 และ L2-U1 กับ L3-U1 ขา 2 ใช้ GND ร่วมและจ่าย 5 V ให้ LS ส่วน PA8 เป็นสัญญาณ 3.3 V ตรวจระดับสูงอย่างน้อย 2.0 V และต่ำไม่เกิน 0.8 V ที่ขารับ LS ทุกจุด พร้อมดูว่าขอบสะอาดที่บอร์ดจริง ดู ${link('https://www.ti.com/lit/ds/symlink/sn74ls161a.pdf','74LS161A')} · ${link('https://www.ti.com/lit/ds/symlink/sn74ls74a.pdf','74LS74A')} · ${link('https://www.ti.com/lit/ds/symlink/sn74ls175.pdf','74LS175')}</p><p>หลังแฟลชให้ถอดคอมพิวเตอร์และ ST-LINK ใช้หัวชาร์จ 5 V แหล่งเดียว วัดรางขณะมีโหลด พิจารณาเพิ่มเซรามิก 100 nF ใกล้ขาไฟไอซีหากประกอบจริง ผังหลักมี 100 nF ที่ปุ่มกับ 100 µF ที่ไฟเข้า จึงควรตรวจสัญญาณรบกวนใกล้ไอซีที่อยู่ไกลด้วย</p>`)}
</article>`);
get('pickPart').onchange=()=>{const id=get('pickPart').value;get('partPicture').innerHTML=dip(id);get('partTable').innerHTML=table(['ขา','รูเสียบ','เน็ต'],icById(id).pins.map(t=>[t.label,t.hole,t.net]))};
get('pickPart').value='L3-U2';get('pickPart').onchange();


append('tab-timing',`<article class="study"><small>06　/　หลักฐานทีละกรณี</small><h2>หยุดกราฟตรงขอบไหน</h2>
${table(['กรณี','เวลาใน VCD (ns)','สิ่งที่สังเกต'],[
['C แล้ว N','2,550 → 3,150 → 4,250','S7 ค้างจนรับ DASH แรก แล้วไป S1 จากนั้น N จบที่ S6'],
['ผิดตั้งแต่ต้น','5,050 → 5,850','รับ DOT จาก S6 เข้า Trap จนรับ END'],
['K · − · −','9,250 → 10,050','รหัสหยุดที่ S3 พอรับ END กลับ S0 ไฟทั้งคู่ดับ'],
['C เกินหนึ่งจุด','11,750 → 12,050 → 12,850','S4 รับ DOT เพิ่ม เข้า S5 ก่อน END พากลับ S0'],
['RST','14,550 → 15,000','S6 แล้ว RST_N ต่ำ ล้าง Q และดับไฟโดยไม่ต้องรอขอบขึ้น'],
['แตะระหว่างขอบ','20,170–20,190','ปุ่มที่ผ่านการกรองขึ้นแล้วลงก่อนขอบถัดไป ไม่มี PULSE จึงค้าง S6'],
['กดเจ็ดขอบ','22,250 → 22,300 → 22,350','นับได้ 0111 ปล่อยเกิด 010 ขอบถัดไปรับ DASH'],
['กดแปดขอบ','24,450 → 24,500 → 24,550','QD ขึ้น ปล่อยแล้ว PULSE = 0 จาก S6 รับ 100 ไป S5'],
['แทรกระหว่างพัก','27,800 → 28,750','เริ่มนับ PAUSE ใหม่ ต้องรอ END ที่รับได้จริง'],
['ปล่อย RST เร็ว','31,600 → 31,850','RST เคลียร์ Q ขณะยังมี X2 ที่ขอบถัดจากปล่อย RST กลับเข้า S5'],
['เริ่มใหม่หลัง RST','32,800 → 32,850 → 32,900','กด RST พร้อมปล่อย Morse ผ่านขอบหนึ่งครั้งแล้วปล่อย RST จากนั้น C ติดที่ 35,650 และ N ติดที่ 38,650']
])}
<p>กราฟด้านบนอ่านจาก VCD ชุด 388 ขอบ แยกจากชุดกวาดความยาว 34 ค่า × 8 สถานะ รวม A–Z และ RST ที่ตรวจ 16,567 ขอบ และชุดเจาะตัวนับ 2,573 ขอบที่กดค้างสูงสุด 1,024 ขอบ</p>
<div class="tools">${[['edges.csv','QA–QD ทุกขอบ'],['report.txt','ผลตัวนับ'],['checks.log','ผล 16,567 ขอบ'],['rtl.log','เทียบ RTL'],['LAGUS3.sta.summary','Timing Analyzer']].map(([url,n])=>`<a href="${url}" download>↓ ${n}</a>`).join('')}</div>
${fold('ดูอินพุตกับผลดิบของชุด A–Z','<p>เลขขอบเริ่มที่ 1 แต่ละบรรทัดของ '+link('regression.mem','regression.mem')+' เป็น RST_N และ Morse_In ตามลำดับ ส่วน '+link('observed.txt','observed.txt')+' เรียง X2 X1 X0 และ PULSE ก่อนขอบ ตามด้วย Q2 Q1 Q0, LED N/C และ X2 หลังขอบ</p>')}
</article>`);
const exercises=[
 ['S2 รับ END ตอนนี้กับหลังขอบต่างกันอย่างไร','ก่อนขอบ Q = 010 ไฟ 00 แต่ D = 110 หลังขอบ Q = 110 จึงเปิด N'],
 ['เมื่อ QC เป็น 0 บอกว่าเป็น DOT เลยได้ไหม','ไม่ได้ครับ ตอน 0 และ 8 ก็มี QC = 0 เหมือนกัน ต้องเช็ก PREV, การปล่อย และ QD ด้วย'],
 ['กดครบ 8 แล้วปล่อยเลย เหตุใด X2 ยังอยู่','PREV ที่เก็บไว้ยังเป็น 1 จึงคง PRESS ผ่านขอบรับค่า พอ PREV เปลี่ยนเป็น 0 ตัวนับถึงถูกล้าง'],
 ['1xx รวมอะไรบ้าง','100, 101, 110, 111 ล้วนไป S5 วงจรเวลาที่ทำจริงขณะ OVERLONG เตรียม 100 ส่วนอีกสามค่าต้องทดสอบ Left Box ได้ด้วย'],
 ['ทำไมไม่ต่อ X2 ให้ไฟดับทันที','ไฟอ่านจาก Q ตาม Moore ถ้าตัดไฟด้วย X2 โดยตรงไฟจะขึ้นกับอินพุตทันที จึงใช้ X2 เปลี่ยน D แล้วรอ Q รับค่า'],
 ['ถ้ามีไฟ N แล้วเริ่ม C ไฟดับตอนแตะไหม','ระหว่างกด WAIT ยังเก็บ S6 เมื่อปล่อยแล้วขอบรับ DASH แรกจึงไป S1 และดับไฟ'],
 ['ปล่อยครบ 8 แล้วมีใครกดก่อนขอบถัดไปล่ะ','PAUSE ถูกล้างทันที จึงพลาด END ที่ยังไม่ได้รับ ถ้าอยู่ S5 ก็ยังต้องรอ END รอบใหม่'],
 ['RST ต้องมีไหม','ใบงานหน้า 2 ต้องการ Master Reset รุ่นนี้จึงมีปุ่ม RST แยกจากปุ่มที่ใช้กดรหัสเพียงปุ่มเดียว'],
 ['ทำไมกดค้างแล้วยังต้องดูขอบที่ 9','ขอบ 8 เขียน 1000 ลงตัวนับ หลังขอบนั้น D ถึงเป็น 101 ขอบถัดไปจึงเก็บเป็น S5 จะกดค้างหรือปล่อยก็เหมือนกัน'],
 ['หลักฐานอะไรยังต้องหาจากบอร์ดจริง','วัดแรงดัน สัญญาณปุ่มก่อนและหลัง Schmitt ขอบ CLK ที่โหลดไกลสุด และทดลองกดรหัสสุ่มพร้อมแสดง LED']
];
get('quizStudy').innerHTML=`<article class="study"><div class="between"><h2>ซ้อมถาม–ตอบปากเปล่า</h2><small id="whichQ"></small></div><h3 id="quizPrompt"></h3><p id="quizA" class="note" hidden></p><div class="tools"><button id="revealQ">เปิดแนวตอบ</button><button id="anotherQ">ข้อต่อไป →</button><button id="randomQ">สุ่มข้อ</button></div></article>`;
let qi=0;
function question(n){qi=n%exercises.length;get('whichQ').textContent=(qi+1)+' / '+exercises.length;get('quizPrompt').textContent=exercises[qi][0];get('quizA').textContent=exercises[qi][1];get('quizA').hidden=true;get('revealQ').textContent='เปิดแนวตอบ'}
get('revealQ').onclick=()=>{get('quizA').hidden=!get('quizA').hidden;get('revealQ').textContent=get('quizA').hidden?'เปิดแนวตอบ':'ปิดแนวตอบ'};
get('anotherQ').onclick=()=>question(qi+1);get('randomQ').onclick=()=>question(qi+1+Math.floor(Math.random()*(exercises.length-1)));question(0);
const wire=(id,text=id)=>link('eight.html?rev=x2-r4a-1231#'+id,text);
append('tab-breadboard',`<article class="study"><small>08　/　ตรวจผังก่อนตัด</small><h2>จาก L3-U1 ไปยังสัญญาณ X2</h2>
<p>ดู ${wire('W168','W168 จาก QD')} ก่อน แล้วแยกเป็นสองทาง ทางตรงผ่าน ${wire('W205')} และ ${wire('W184')} ให้ D2 กับ D0 เป็น 1 ทางกลับด้านผ่าน ${wire('W81')}, ${wire('W79')}, ${wire('W77')} และ ${wire('W139')} เพื่อหยุด PRESS ปิด PULSE และบังคับ D1 เป็น 0</p>
<div class="tools">${wire('bend-checks','R4 · 5 เส้นรุ่นล่าสุด')+wire('changes','เทียบกับเว็บหลัก 115 เส้น')}${wire('x2-route-changes','สะสมจาก 0ce7406 · 96 เส้น')}${wire('render-set','ภาพ Blender')}${wire('bend-checks','จุดดัดที่ R4')}${wire('field-notes','เช็กขาไฟและสัญญาณ')}${wire('shopping','รายการซื้อ')}${wire('assembly','ขาไอซีทุกตัว')}${wire('cut-choices','เลือกจัมเปอร์ราง')}${wire('commission','เช็กก่อนจ่ายไฟ')}${link('QD-endpoints.json?rev=x2-r4a-1231','ผลตรวจปลายสาย')}</div>
${table(['สิ่งที่นับ','ผัง X2 · รางแยกกลาง'],[
['สายแข็ง + สายลอย','266 + 5 = 271 เส้น มี 81 เส้นแข็งที่เชื่อมคนละแผ่น'],
['ความยาวตามใบตัด',records.cut.toLocaleString('en-US')+' มม. รวมเผื่อปลายข้างละ 6 มม. ก่อนเผื่อการทดลองดัด'],
['กรณีรางถึงกันครบ','วัดจัมเปอร์กลางราง 17 จุด ถ้าต่อถึงกันทั้งหมดจะเหลือสายแข็ง 249 เส้น รวม 16,559.64 มม.'],
['หลบตัวถัง','ตรวจ 1,471 ท่อนกับไอซี 24 ตัว สายแข็งสูงสุดที่แกน 4 มม. ระยะระหว่างแกนใกล้สุด 1.6 มม. ใช้ฉนวนเส้นผ่านศูนย์กลาง 1.3 มม. ในโมเดล'],
['ดัดและเสียบที่ R4','W250 ก่อน W253 และ W235 ก่อน W230 ตามด้วย W224 ตามลำดับเต็ม ใช้รูเดิมทั้งห้าเส้น ยกครั้งละ 2.54 มม. ทั้งชุดสูงสุดที่ W181 แกนสูง 4 มม.'],
['ลำดับเสียบ','4 คู่มีช่วงซ้อนแนวในภาพบน รวมจุดตัดและช่วงซ้อนแล้ว 265 คู่ อยู่ต่างระดับ ไม่มีวงบังคับให้ย้อนสอดถ้าวางตามลำดับ'],
['การเชื่อมต่อ','542 ปลายสาย เทียบสถานะ register กับ BDF 5,184 ชุด ตรวจผลกับ VCD 778 จุดเวลา และเทียบผล ModelSim ที่ขอบขึ้น 16,567 ขอบ']
])}
${fold('สายที่แกนขึ้นถึง 4 มม. · '+records.high.length+' เส้น','<div class="tools">'+records.high.map(n=>wire(n)).join('')+'</div>')}
<p>ก่อนตัด W222 ลองวาง C-IN 100 µF ที่ L1 โดยยกก้นตัวถังราว 3 มม. ให้ขั้ว + เข้า top+6 และขั้ว − เข้า top-6 จากนั้นลองดัดจัมเปอร์สั้น สายออกข้างไอซี และสายข้ามรอยต่ออย่างละเส้นด้วยสายจริงก่อนตัดทั้งชุด ระยะปอกและโค้งต้องวัดกับบอร์ดของคุณ สายลอยของ STM32 และ USB แยกไว้จากใบตัด</p></article>`);


const demoSteps=[
 ['วาดสองส่วนจากปุ่มเดียว ตัดสินใจว่าต้องวัดอะไรและจำอะไร','#tab-overview'],
 ['วาดทุกวงจากหน้าว่าง รวม Trap และแสดงว่าครบ 64 คู่','#tab-sim'],
 ['วางผังข้างตารางว่าง แล้วเติม D จากปลายลูกศรทีละช่อง','#tab-kmap'],
 ['ไฮไลต์แต่ละบิต แยก B จาก X2 แล้วเทียบ K-map ของ D และไฟ','#tab-kmap'],
 ['ลากสมการเป็นเกตทีละขั้น แยกขา active-low ของ 74138','#tab-hw'],
 ['วางสัญลักษณ์และต่อสายจริงใน BDF ให้เห็นวิธีทำ','#tab-woner'],
 ['ป้อน Q กับ X แยกกัน ลองต่อผิดสองจุดแล้วไล่หาต้นเหตุ','#tab-hw'],
 ['เพิ่ม 74175 ดู D ก่อนขอบและ Q หลังขอบทุกครั้ง','#tab-timing'],
 ['ชี้ทาง Y6N, Y7N ไป LED แล้วทดสอบแยก S6 กับ S7','#tab-breadboard'],
 ['เก็บเลขบท 10 ไว้บน YouTube พูดแจ้งยกเลิก แล้วปูเข้ารหัสถูก','#v14-s11'],
 ['แสดงผลรหัสรายตัวและการค้างไฟ ใช้กราฟ C ต่อด้วย N','#tab-timing'],
 ['แยกรหัสผิด จบก่อน เกินความยาว และกดค้าง','#tab-timing'],
 ['แสดงผลตั้งแต่ A ถึง Z แบบไม่รีเซ็ตระหว่างตัว','#tab-timing'],
 ['เทียบก่อนและหลังผ่าน RC กับ Schmitt แล้วดูผลที่ขอบ 4 Hz · เก็บขา 1 และ 4 ของ L1-U1 ไว้วัดตอนประกอบ','debounce.html?rev=x2-r4a-1231']
];
function stepNote(){
 const n=+(location.hash.match(/^#v14-s(\d+)$/)?.[1]||1),entry=demoSteps[n-1]||demoSteps[0];
 get('stepPlan').innerHTML=`<div class="between"><span>${entry[0]}</span><a href="${entry[1]}">${n===10?'ไป Step 11':'เปิดหน้าประกอบ'} ↗</a></div>`
}
stepNote();window.addEventListener('hashchange',stepNote);
})();

