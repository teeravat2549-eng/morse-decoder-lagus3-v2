(() => {
  const circuit = window.LAGUS3_DATA;
  const items = [...circuit.symbols,...circuit.pins];
  const select = $('#gateSelect'),win=$('#diagramWindow'),img=$('#diagramImg');
  items.forEach((r,i)=>select.add(new Option((r.inst || r.name)+' · '+r.type,i)));
  function center() {
    const component=items[+select.value], [x,y,x1,y1]=component.rect;
    const surface=img.closest('.tracing-surface')||img;
    surface.style.width='5460px';img.style.height='auto';if(surface!==img)img.style.width='100%';
    win.scrollLeft=((x+x1)/2-130)*1.5-win.clientWidth/2;
    win.scrollTop=((y+y1)/2+75)*1.5-win.clientHeight/2;
    $('#gateNote').textContent=(component.inst || component.name)+' · '+component.type+'　BDF ('+x+', '+y+')　ลากหรือเลื่อนดูสายรอบตำแหน่งนี้';
  }
  select.onchange=center;
  $('#fitCircuit').onclick=()=>{(img.closest('.tracing-surface')||img).style.width='100%';img.style.width='100%';img.style.height='auto';win.scrollLeft=0;win.scrollTop=0;$('#gateNote').textContent='เลือกสัญลักษณ์จากรายการเพื่อซูมเข้า';};
  select.value=items.findIndex(r=>r.inst==='PRESS_COUNT');
  const focus=()=>{if(!$('#tab-woner').hidden)requestAnimationFrame(center)};
  window.addEventListener('hashchange',focus);focus();
  $('#leftEquations').innerHTML=formulas;
  for(const i of states){
    $('#probeQ').add(new Option('S'+i+' · '+bits(i),i));
    $('#probeX').add(new Option(bits(i)+' · '+name(i),i));
  }
  function probe(){
    const q=+$('#probeQ').value,x=+$('#probeX').value,f=+$('#fault').value;
    const actual=Lab.decoder(q,x,f), expected=next(q,x);
    let bad=0;
    for(const a of states) for(const b of states) if(Lab.decoder(a,b,f)!==next(a,b))bad++;
    $('#probeResult').textContent='ตามตาราง '+bits(expected)+'　เกต '+bits(actual)+'　'+(actual===expected?'คู่นี้ตรงกัน':'คู่นี้ผิด')+'　·　ตรวจครบ 64 คู่ พบผิด '+bad+' คู่';
  }
  $('#probeQ').onchange=$('#probeX').onchange=probe;
  $('#fault').onchange=()=>{const f=+$('#fault').value;$('#probeQ').value=f===1?1:0;$('#probeX').value=f===1?1:2;probe()};
  probe();
  $('#terms').innerHTML=[0,1,2].map(i=>'D'+i+' = Σm('+Array.from({length:64},(_,a)=>a).filter(a=>next(a>>3,a&7)>>i&1).join(', ')+')').join('<br>');
  const qa=[
    ['ทำไม N ต้องรอ END','ขีดจุดเป็นต้นของ C ด้วย ถ้าตัดสินตั้งแต่ S2 ไฟ N จะขึ้นระหว่างที่กำลังป้อน C'],
    ['ทำไมใช้ตัวนับสองตัว','ช่วงกดบอกความยาวเครื่องหมาย ช่วงปล่อยแยกจบตัวอักษร ใช้ CLK ร่วม แต่ล้างคนละเวลา'],
    ['เหตุผลที่เลือก 4 Hz','หนึ่งคาบ 250 ms จึงใช้สองขอบแทนตัวอย่างจุด สี่ขอบแทนขีด แปดขอบแทนช่วงพัก'],
    ['นับ 8 ได้ด้วยสามบิตไหม','สามบิตเก็บสูงสุด 7 ต้องเพิ่ม QD เป็นหลัก 8'],
    ['QA ถึง QD มีน้ำหนักเท่าไร','QA หนัก 1, QB หนัก 2, QC หนัก 4, QD หนัก 8 อ่านเลขเรียง QD QC QB QA'],
    ['ทำไมใช้ QC แยกขีด','ช่วง 1–3 QC ต่ำ ส่วน 4–7 QC สูง ต้องมี PULSE ที่ผ่านการตรวจ QD ก่อน'],
    ['แตะไม่ข้ามขอบได้จุดไหม','ไม่มีขอบให้เก็บ PREV จึงไม่เกิด PULSE แต่ M ขึ้นจริงอาจล้าง PAUSE'],
    ['อะไรหยุดนับที่แปด','QD ผ่าน NOT ไป ENP กับ ENT จึงไม่วนจาก 15 ไป 0'],
    ['กดถึง 8 ทำไมยังเห็นไฟเดิม','QD เปลี่ยนหลังขอบ 8 ส่วน Q เพิ่งรับ D เดิม ต้องรอขอบถัดไปจึงเก็บ 101'],
    ['ปล่อยหลังขอบ 8 ทันทีจะเสียผลไหม','PREV ค้ำ /CLR ไว้ถึงขอบรับ QD จึงยังเป็น 1 จากนั้น PRESS จึงถูกล้าง'],
    ['ทำไมต้องห้าม PULSE หลัง OVERLONG','ที่ 1000 ขา QC กลับเป็นศูนย์ ถ้าไม่บล็อกอาจเกิด DOT ปลอม'],
    ['ถ้ากดค้างนานมากจะออกจาก S5 ไหม','การกดล้าง PAUSE อยู่ ต้องปล่อยให้สร้าง END แล้วรับ 011 หรือใช้ RST'],
    ['รอสิบขอบแล้วได้ 8 เพราะอะไร','ขอบพัก 8 ค้างตัวนับ ขอบ 9 รับ END ขอบ 10 เป็นระยะเผื่อ'],
    ['1xx ต่างจาก 101 ของ S5 อย่างไร','1xx เป็นเงื่อนไขบนสาย X ส่วน 101 เป็นรหัสสถานะที่เก็บบน Q'],
    ['111 หมายถึง END ได้ไหม','ไม่ได้ เพราะ X2 มีสิทธิ์ก่อน END มีรหัส 011 เท่านั้น'],
    ['ทำไมมี 40 ช่องแต่ตรวจ 64 คู่','8 แถวคูณ 5 กลุ่ม แต่ 1xx แทน 4 รหัส รวมเป็น 8 ต่อแถว'],
    ['ทำไมใช้ D Flip-Flop สามตัว','แปดสถานะใช้สามบิต 74175 มีสี่ช่อง ผูก D ที่เหลือให้แน่นอน'],
    ['ยุบ S0 กับ S5 ได้ไหม','ลองส่งขีด จุด แล้ว END จาก S0 จะเปิด N จาก S5 จะกลับ S0'],
    ['อะไรยืนยันว่าเป็น Moore','LED ถอดจาก Q เท่านั้น X มีผลต่อ D แล้วรอการเก็บสถานะ'],
    ['D0 ทำไมไม่ต้อง AND กับ 1','ทุกแถวในคอลัมน์ DASH ของผลฐานให้บิตศูนย์เป็น 1 จึงใช้ IN_010 ต่อเข้า B0.IN3 ได้โดยตรง'],
    ['D1 จะบังคับเป็น 0 ได้อย่างไร','ใช้ B1 AND NOT_PRESS_QD โดย NOT_PRESS_QD เท่ากับ NOT X2'],
    ['ทำไมเลือก 74138','ใช้ Q สามบิตถอดเป็นแปดสถานะ ตีกลับ Active Low ก่อนรวมเกตตามสมการ'],
    ['ไฟต่อขาไหน','L4-U2 ขา 9 เป็น Y6N ขา 7 เป็น Y7N LED แต่ละตัวรับไฟจาก +5 V ผ่าน 1.5 kΩ'],
    ['กดตัวใหม่แล้วไฟดับตอนไหน','ตอนรับเครื่องหมายแรกหลังปล่อย หรือขอบที่รับ X2 หรือ Reset'],
    ['Reset ค้างพร้อมปุ่ม Morse ทำอย่างไร','RST_N เคลียร์ Q ของ 74175 เท่านั้น ถ้ายังมี X2 = 1 ตอนปล่อย RST ก็กลับ S5 ได้ ให้ปล่อย Morse ผ่านหนึ่งขอบก่อนปล่อย RST'],
    ['ตัว K ผิดตอนไหน','ขีดจุดขีดยังเป็นต้นของ C จบที่ S3 จึงกลับ S0 โดยไม่เปิดไฟ'],
    ['C แล้วเพิ่มจุดเกิดอะไรขึ้น','S4 รับ DOT ไป S5 จนจบด้วย END'],
    ['100 ns มาจากไหน','เป็นคาบที่ใช้เร่งการจำลอง ไม่ใช่เวลาที่นิ้วกดจริง'],
    ['ตรวจสวิตช์เด้งที่ไหน','เทียบ MORSE_RAW กับ 74HC14 ขา 4 และ CLK ด้วยสโคป'],
    ['RC 1 ms หมายความว่าอะไร','10 kΩ คูณ 100 nF ได้ค่าคงตัวตอนปล่อย เวลาผ่านเกณฑ์จริงขึ้นกับแรงดันและ Schmitt'],
    ['ทำไมยังต้องวัดบอร์ด','ความต่อเนื่องของราง สัญญาณรบกวน ระดับ PA8 และผลจากสายยาวไม่อยู่ในการจำลองลอจิก'],
    ['พิสูจน์อย่างไรว่าสายครบ','จับคู่รูตามแถบโลหะ ตรวจชนและขาด เทียบผลจากขาจริงในโมเดลกับ BDF แล้วค่อยวัดของจริง']
  ];
  $('#practiceList').innerHTML=qa.map(([q,a],i)=>'<details><summary>'+String(i+1).padStart(2,'0')+'　'+q+'</summary><p>'+a+'</p></details>').join('');
})();
