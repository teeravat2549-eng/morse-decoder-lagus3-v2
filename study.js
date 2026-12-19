(() => {
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const {bits,names,next}=Lab;
  const tabs=$$('.tab-panel');
  const add=(i,title,markup)=>{
    const div=document.createElement('section');
    div.className='study-tool';div.id='study-'+i;
    div.innerHTML=`<h2><span>0${i}</span> ${title}</h2>${markup}`;
    tabs[i-1].prepend(div);return div;
  };
  const button=(id,title)=>`<button type="button" id="${id}">${title}</button>`;
  const leds=q=>q===6?'N สว่าง':q===7?'C สว่าง':'ไฟดับทั้งคู่';
  function go(i){
    switchTab(tabs[i-1].id);
    window.history.replaceState(null,'','#'+tabs[i-1].id);
  }
  const group=(items,attr)=>items.map(([v,text])=>`<button data-${attr}="${v}">${text}</button>`).join('');
  function follow(q,x){
    const d=next[q][x];
    return `<div class="learn-path"><b>S${q} · ${bits(q)}</b><span>${names[x]} · ${bits(x,2)}<i></i></span><b>S${d} · ${bits(d)}</b><small>หลังขอบ ↑　${leds(d)}</small></div>`;
  }
  // 1. Only display a symbol when it has been sampled at a rising edge.
  add(1,'จากปุ่มเดียวไปถึงไฟสองดวง',`
    <p><strong>Part 1</strong> แปลงระยะกดและช่วงพักเป็น X ส่งเข้า Left Box ของ <strong>Part 2 · Moore FSM</strong> ลองหยุดก่อนขอบที่รับ END แล้วเทียบค่า D กับ Q จากนั้นกดขอบถัดไป</p>
    <div class="study-actions">${button('demoN','▶ ส่ง N　− ·')}${button('demoC','▶ ส่ง C　− · − ·')}${button('demoStop','หยุด')}${button('demoNext','ขอบถัดไป →')}</div>
    <div id="blocks"></div><div id="edge-strip"></div><p id="why-clock"></p>
    <small>ที่ 4 Hz ขอบขึ้นห่างกัน 250 ms · จุดตัวอย่าง 2 ขอบ · ขีด 4 ขอบ · ปล่อย 8 ขอบสร้าง END และรับที่ขอบ 9</small>`);
  let demo=Lab.run('N'),ci=8,auto;
  function drawDemo(){
    const {before:a,after:b}=demo[ci];
    $('#blocks').innerHTML=`<div class="box-trace">
       <div>Part 1 · จับเวลา<strong>${names[a.x]} · ${bits(a.x,2)}</strong>ก่อนขอบ · กด ${a.press} พัก ${a.pause}</div>
       <div>Part 2 · Left Box<strong>Q ${bits(a.q)} + X ${bits(a.x,2)}</strong>เตรียม D = ${bits(a.d)}</div>
       <div>Part 2 · Middle Box<strong>S${a.q} → S${b.q}</strong>Q หลังขอบ = ${bits(b.q)}</div>
       <div>Part 2 · Right Box<strong>${leds(b.q)}</strong>74138 อ่าน Q หลังขอบ</div>
    </div>`;
    $('#edge-strip').innerHTML=demo.map((f,i)=>`<button data-edge="${i}" title="ขอบ ${i+1}" class="${f.after.key?'down':''}" aria-pressed="${ci===i}">${i+1}</button>`).join('');
    $('#why-clock').textContent=b.pause===8&&a.pause===7?'ตัวนับเพิ่งถึง 8 ทำให้ X เป็น END หลังขอบนี้ ต้องรออีกขอบจึงจะเก็บ D':b.q===2?'ขีดจุดเป็นได้ทั้ง N และส่วนต้นของ C จึงต้องรอข้อมูลถัดไป':b.q===4?'ครบ C แล้ว แต่ถ้าเพิ่มอีกสัญลักษณ์ก่อน END จะถูกปฏิเสธ':b.q>=6?'รับ END แล้ว ค้างไฟจนรับจุดหรือขีดใหม่ หรือกด RST':'X คือสิ่งที่เพิ่งรับ · Q คือสถานะที่จำอยู่ · D คือค่าที่เตรียมเก็บตอนขอบขึ้น';
  }
  const pauseDemo=()=>clearInterval(auto);
  for(const l of ['C','N'])$('#demo'+l).onclick=()=>{
    pauseDemo();demo=Lab.run(l);ci=0;drawDemo();
    auto=setInterval(()=>{if(ci===demo.length-1||!tabs[0].classList.contains('active'))return pauseDemo();ci++;drawDemo()},650);
  };
  $('#demoStop').onclick=pauseDemo;
  $('#demoNext').onclick=()=>{pauseDemo();ci=(ci+1)%demo.length;drawDemo()};
  $('#edge-strip').onclick=e=>{if(e.target.dataset.edge){pauseDemo();ci=+e.target.dataset.edge;drawDemo()}};
  drawDemo();
  // 2. Keep the simulator's actual register history, including symbol-mode resets.
  add(2,'Part 2 · ตามลูกศรจาก X ที่ภาคจับเวลาส่งมา',`
    <div class="study-actions">${group(names.map((n,i)=>[i,bits(i,2)+' '+n]),'symbol')}${button('undo-edge','↶ ย้อนหนึ่งเหตุการณ์')}${button('restart-edge','เริ่มใหม่')}</div>
    <div id="last-transition"></div>
    <details><summary>สร้างสถานะทีละขั้นและรวมกลุ่มที่ผิด</summary>
      <div id="build-prefix"></div>${button('build-next','สร้างสถานะถัดไป →')}${button('build-clear','เริ่มที่ S0')}
    </details>
    <small>กดปุ่มค้างได้โดยไฟยังค้าง จนรับ DOT/DASH ใหม่หลังปล่อย · RST_N เคลียร์ Q ส่วนภาคนับยังขึ้นกับปุ่ม ทดลองกรณีนี้ได้ในแท็บ 8</small>`);
  function last(){
    const a=history.at(-2),b=history.at(-1);
    $('#last-transition').innerHTML=b.label==='RST'?'เริ่มที่ S0 · Q = 000':follow(a?.state??0,b.x);
    $('#undo-edge').disabled=history.length<2;
  }
  window.addEventListener('lagus-state',last);last();
  $('#undo-edge').onclick=()=>{
    if(history.length<2)return;
    useSymbolControls();history.pop();const h=history.at(-1);
    curState=h.state;clkCount=h.clk;appendLog('ย้อนประวัติ FSM → S'+curState+' · กลับโหมดป้อนสัญลักษณ์');updateSimUI();
  };
  $('#restart-edge').onclick=clearWaveform;
  $$('[data-symbol]').forEach(btn=>btn.onclick=()=>simStep(+btn.dataset.symbol));
  let build=0;
  const stages=['S0 เริ่ม','S1 −','S2 −·','S3 −·−','S4 −·−·','ผิด ·　/　ผิด −−　/　เกิน −·−··','S5 Trap','S6 ไฟ N','S7 ไฟ C'];
  function construct(){
    $('#build-prefix').innerHTML=stages.map((s,i)=>i<=build&&!(i===5&&build>=6)?`<b>${s}</b>`:'').join('')+
      (build>=6?'<p>รวมกรณีผิดเป็น S5 เพราะ WAIT, DOT, DASH ยังคงผิดเหมือนกัน และ END กลับ S0 เหมือนกันทุกกรณี</p>':'');
    $('#build-next').disabled=build===8;
  }
  $('#build-next').onclick=()=>{build++;construct()};$('#build-clear').onclick=()=>{build=0;construct()};construct();
  // 3. Gray-code addresses, selected minterm and implicant use the original K-map patterns.
  const functions=Object.keys(KMAP_FUNCS);
  add(3,'Left Box · ไล่จากแถวในตารางไปยังช่อง K-map',`
    <div class="study-actions"><select id="function-bit" aria-label="ฟังก์ชัน">${functions.map(k=>`<option>${k}</option>`).join('')}</select>
    ${button('fill-map','▶ เติม 32 ช่อง')}${button('hide-values','ซ่อนคำตอบ')}${button('next-term','กลุ่มถัดไป')}</div>
    <div id="chosen-row"></div><div id="gray-pair"></div><p id="chosen-term"></p>
    <small>เลือกช่อง m หรือคลิกแถว State Table ด้านล่างเพื่อดูเส้นทาง · ตัวเลขในช่องเรียงตาม Gray code</small>`);
  let selectedM=5,term=-1,limit=32,filling;
  const gray=[0,1,3,2];
  function paintMap(){
    const key=$('#function-bit').value,terms=KMAP_FUNCS[key].terms,t=terms[term];
    $('#chosen-row').innerHTML=limit===0?'ทายค่า D และไฟของสถานะปัจจุบันก่อนเปิดคำตอบ':follow(selectedM>>2,selectedM%4);
    $('#gray-pair').innerHTML=[0,1].map(i=>`<table><thead><tr><th>Q2=${i}</th>${gray.map(j=>`<th>${bits(j,2)}</th>`).join('')}</tr></thead>
      <tbody>${gray.map(j=>`<tr><th>${bits(j,2)}</th>${gray.map(x=>{
        const q=4*i+j,m=q*4+x,v=evalFunc(key,q,x);
        return `<td><button data-min="${m}" class="${m<limit&&v?'one':''} ${m<limit&&t&&matchesPattern(t.pat,m)?'implicant':''}" aria-pressed="${selectedM===m}">${m<limit?v:'?'} <small>m${m}</small></button></td>`;
      }).join('')}</tr>`).join('')}</tbody></table>`).join('');
    $('#chosen-term').textContent=limit===0?'':t?`${key} · กลุ่ม ${term+1} ให้พจน์ ${t.label}`:`m${selectedM} · ${key} = ${evalFunc(key,selectedM>>2,selectedM%4)} · พจน์ที่ครอบคลุม ${terms.filter(v=>matchesPattern(v.pat,selectedM)).map(v=>v.label).join(' + ')||'ไม่มี'}`;
  }
  $('#function-bit').onchange=()=>{term=-1;paintMap(); document.querySelector('.kmap-sel[data-fn="'+$('#function-bit').value+'"]')?.click()};
  $('#next-term').onclick=()=>{term=(term+1)%KMAP_FUNCS[$('#function-bit').value].terms.length;paintMap()};
  $('#hide-values').onclick=()=>{clearInterval(filling);limit=limit?0:32;paintMap()};
  $('#fill-map').onclick=()=>{clearInterval(filling);limit=0;filling=setInterval(()=>{limit++;paintMap();if(limit>=32)clearInterval(filling)},130)};
  tabs[2].addEventListener('click',e=>{
    const b=e.target.closest('[data-min]');
    if(!b)return;
    selectedM=Number(b.dataset.min);term=-1;paintMap();
    if(b.tagName==='TR')$('#study-3').scrollIntoView({block:'center'});
  });
  paintMap();
  // 4/5. Evaluate BDF gate connections in dependency order, injecting just one wrong input at a time.
  const symbols=LAGUS3_DATA.symbols;
  function circuit(q,x,fault=0){
    const nets={'LOGIC_HIGH.1':1,'STATE_GND.1':0,X1:x>>1,X0:x&1,Q0:q&1,Q1:q>>1&1,Q2:q>>2};
    const dec=symbols.find(g=>g.inst==='STATE_DECODER');
    for(let i=0;i<8;i++)nets[dec.conns['Y'+i+'N']]=+(q!==i);
    const pending=symbols.filter(g=>g.conns.OUT&&g.zone!=='stage1'&&!['X0','X1'].includes(g.conns.OUT));
    for(let i=0;i<symbols.length;i++){
      let changed=false;
      for(const g of pending){
        const {OUT,...ins}=g.conns;
        if(OUT in nets)continue;
        if(fault===1&&g.inst==='D1_01N')ins.IN1='S2';
        if(fault===2&&g.inst==='D0_OR')ins.IN3='IN_00';
        const values=Object.values(ins).map(n=>nets[n]);
        if(values.includes(undefined))continue;
        nets[OUT]=g.type==='NOT'?+!values[0]:g.type.startsWith('AND')?+values.every(Boolean):+values.some(Boolean);
        changed=true;
      }
      if(!changed)break;
    }
    return nets;
  }
  const readD=n=>[n.D2,n.D1,n.D0].map(v=>v??'?').join('');
  add(4,'ตามสัญญาณและฝึกหาสายผิด',`
    <div class="study-actions">${group([['stage1','Part 1 · จับเวลา'],['stage2','Left Box'],['ff','Middle · 74175'],['ledout','Right Box · LED'],['full','ทั้งระบบ']],'region')}
    <select id="fault" aria-label="ทดลองจุดผิด"><option value="0">วงจรปกติ</option><option value="1">จุดผิด 1 · S1 → S2</option><option value="2">จุดผิด 2 · IN_10 → IN_00</option></select></div>
    <p><strong>กิ่ง DASH ของ D0</strong> · <button type="button" data-gate="IN_10_GATE">ดูเส้น IN_10 → D0_OR.IN3</button> ทุกแถวที่ X=10 ได้ D0=1 จึงต่อเข้า OR โดยตรง</p>
    <div id="fault-result"></div><p>เลือกเกตเพื่อดูขาต่อใน BDF ด้านล่าง · ทดลองบนแบบจำลองหน้าเว็บเท่านั้น</p>
    <div class="study-actions" id="gate-trace"></div>`);
  function trace(){
    const fault=+$('#fault').value,q=fault===2?0:1,x=fault===2?2:1;
    const original=circuit(q,x),altered=circuit(q,x,fault),key=fault===2?'D0':'D1';
    $('#fault-result').innerHTML=follow(q,x)+`<p>Q = ${bits(q)}　 X = ${bits(x,2)}　 D ปกติ <b>${readD(original)}</b>　 D ที่ทดลอง <b>${readD(altered)}</b>${fault===2?" · ในแบบทดลอง D0_OR.IN3 รับ IN_00 แทน IN_10":""}</p>`;
    const gates=fault===2?['IN_10_GATE','D0_OR']:['IN_01_GATE','D1_01N','D1_OR'];
    $('#gate-trace').innerHTML=group(gates.map(g=>[g,g+' = '+altered[symbols.find(s=>s.inst===g).conns.OUT]]),'gate')+` → ${key} → L1-U3 ขา ${fault===2?4:5}`;
  }
  $('#fault').onchange=trace;trace();
  function focusBdf(g){
    setWonerView('full');selectWonerInst(g,true);
    $('#woner-schematic-svg').scrollIntoView({block:'center'});
  }
  tabs[3].addEventListener('click',e=>{
    if(e.target.dataset.gate)focusBdf(e.target.dataset.gate);
    if(e.target.dataset.region){
      setWonerView(e.target.dataset.region);
      if(e.target.dataset.region==='ff')selectWonerInst('STATE_FF',true);
      $('#woner-schematic-svg').scrollIntoView({block:'center'});
    }
  });
  // Parse just the sum-of-products assignments printed in tab 5. No JS evaluation.
  function rtl(q,x){
    const env={q2:q>>2,q1:q>>1&1,q0:q&1,x1:x>>1,x0:x&1};
    return ['d2','d1','d0'].map(k=>{
      const expr=VERILOG_RTL.split('assign '+k+' =')[1].split(';')[0];
      return +expr.split('|').some(product=>product.replace(/[()\s]/g,'').split('&').every(literal=>{
        const invert=literal.charCodeAt(0)===126;
        return env[literal.slice(+invert)]===+!invert;
      }));
    }).join('');
  }
  const comparisons=Array.from({length:32},(_,i)=>{
    const q=i>>2,x=i%4,v=bits(next[q][x]);
    const values=[bits(q),bits(x,2),v,['D2','D1','D0'].map(k=>evalFunc(k,q,x)).join(''),readD(circuit(q,x)),rtl(q,x)];
    return {values,pass:values.slice(3).every(d=>v===d)};
  });
  add(5,'Part 2 · สมการต่างรูปให้ผลเท่ากันไหม',`
    <p>ใช้ Schematic ใน Quartus เป็นงานหลัก ตารางนี้คำนวณ D จากกลุ่ม K-map เกตในข้อมูล BDF และพจน์ SOP ในตัวอย่าง Verilog เพื่อทวนลอจิก ไม่ได้รัน Quartus ในเว็บ</p>
    <details><summary id="compare-score">ตรงกับตาราง ${comparisons.filter(r=>r.pass).length} / 32 คู่ · เปิดดูทุกแถว</summary>
    <div class="study-scroll"><table><thead><tr>${['Q','X','ตาราง','K-map','BDF','RTL','ผล'].map(v=>`<th>${v}</th>`).join('')}</tr></thead><tbody>
    ${comparisons.map(r=>`<tr>${r.values.map(v=>`<td>${v}</td>`).join('')}<td>${r.pass?'ตรง':'ตรวจซ้ำ'}</td></tr>`).join('')}</tbody></table></div></details>`);
  // 6. Real VCD segments are [start ns, end ns, level]. Cursor reads the settled interval.
  const waves=LAGUS3_DATA.realVwf,end=LAGUS3_DATA.realVwfDuration;
  const events=[[1750,'ครบ C'],[2450,'สร้าง END'],[2550,'C ติด'],[3150,'ล้าง C'],[4150,'END ของ N'],[4250,'N ติด'],[5050,'ล้าง N'],[7050,'D ผิด'],[10050,'K จบ'],[12050,'เกิน C'],[15000,'RST'],[20170,'แตะสั้น']];
  add(6,'อ่านผล ModelSim จาก LAGUS3.msim.vcd',`
    <div class="study-actions">${group(events,'ns')}</div>
    <div class="scope-wrap"><svg id="scope-vcd" viewBox="0 0 980 290"></svg></div>
    <div class="study-actions">${button('last-rise','← CLK')}${button('play-wave','▶ เล่น')}${button('next-rise','CLK →')}${button('closer','ซูม +')}${button('farther','ซูม −')}
      <input type="range" min="0" max="${end}" id="vcd-time" aria-label="นาโนวินาที"><output id="vcd-reading"></output></div>
    <p id="vcd-explain"></p><small>กราฟบันทึกจริง · 100 ns/คาบจำลอง เทียบลำดับขอบกับบอร์ดที่ 250 ms/คาบ · ลากเส้นตั้งเพื่อดูค่าหลังสัญญาณเปลี่ยน</small>`);
  const svg=$('#scope-vcd'),slider=$('#vcd-time'),rises=waves.CLK.filter(r=>r[2]===1).map(r=>r[0]);
  const at=(k,t)=>waves[k].find(r=>t>=r[0]&&t<r[1])?.[2]??waves[k].at(-1)[2];
  let time=2550,span=1300,left=0,waveTimer;
  function waveform(t,pan=true){
    time=Math.min(end,Math.max(0,Math.round(t)));slider.value=time;
    if(pan)left=Math.max(0,Math.min(end-span,time-span/2));
    const pos=n=>105+(n-left)*860/span;
    svg.innerHTML=Array.from({length:6},(_,i)=>`<text x="${105+i*172}" y="14" text-anchor="${i===5?'end':'start'}">${Math.round(left+span*i/5)}</text>`).join('')+
      Object.entries(waves).map(([k,rows],i)=>{
        const y=38+i*24;
        const path=rows.filter(([a,b])=>a<left+span&&b>left).map(([a,b,v],j)=>`${j?'V':'M105 '}${y-v*14}H${pos(Math.min(b,left+span))}`).join('');
        return `<text y="${y}" x="5">${k}</text><text x="86" y="${y}">${at(k,time)}</text><path d="${path}"/>`;
      }).join('')+`<line x1="${pos(time)}" x2="${pos(time)}" y1="18" y2="287" stroke="#ffcb6f" stroke-width="2"/>`;
    const asNum=(keys,t)=>parseInt(keys.map(k=>at(k,t)).join(''),2);
    const q=asNum(['Q2','Q1','Q0'],time);
    $('#vcd-reading').textContent=`${time} ns · ${rises.filter(t=>t<=time).length} ขอบ ↑`;
    const sampled=rises.includes(time)?' · X ก่อนขอบ '+names[asNum(['X1','X0'],time-1)]:'';
    $('#vcd-explain').textContent=`${events.find(([t])=>t===time)?.[1]||'เคอร์เซอร์'}${sampled} · Middle · Q = ${bits(q)} (S${q}) · Right Box · LED N/C = ${at('LED_N',time)}/${at('LED_C',time)}`;
  }
  function pauseWave(){clearInterval(waveTimer);waveTimer=null;$('#play-wave').textContent='▶ เล่น'}
  function seek(t){pauseWave();waveform(t)}
  $$('[data-ns]').forEach(b=>b.onclick=()=>seek(+b.dataset.ns));
  $('#last-rise').onclick=()=>seek(rises.findLast(n=>n<time)??0);
  $('#next-rise').onclick=()=>seek(rises.find(n=>n>time)??end);
  $('#closer').onclick=()=>{span=Math.max(100,span/2);seek(time)};
  $('#farther').onclick=()=>{span=Math.min(end,span*2);seek(time)};
  $('#play-wave').onclick=()=>{
    if(waveTimer)return pauseWave();
    if(time===end)waveform(0);
    $('#play-wave').textContent='Ⅱ หยุด';
    waveTimer=setInterval(()=>{if(time===end||!tabs[5].classList.contains('active'))return pauseWave();waveform(time+25)},100);
  };
  slider.oninput=()=>seek(+slider.value);
  const drag=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());waveform(left+span*Math.max(0,Math.min(1,(p.x-105)/860)),false)};
  svg.onpointerdown=e=>{pauseWave();svg.setPointerCapture(e.pointerId);drag(e)};
  svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId))drag(e)};
  waveform(time);
  // 7. Follow-up questions keep the same topic while moving from reason to evidence.
  const drills=[
    [['ทำไมแยกวงจรเป็นสองส่วน','ปุ่มบอกระดับ แต่ต้องรู้ทั้งระยะกดและลำดับ Part 1 จึงสร้าง X ให้ FSM ใน Part 2'],['ทำไมไม่ส่ง X เข้า 74175 เลย','จุดเดียวกันพาไปคนละสถานะได้ Left Box ต้องดู Q กับ X เพื่อหา D ก่อน'],['ถ้า 74138 อยู่ใน Left Box แล้ว Right Box ใช้อะไร','ผมแยก Y6N กับ Y7N จาก Decoder เดิมไปขับไฟ ขา K ที่ L4 h21 และ h24 ติดเมื่อขานั้นลงต่ำ']],
    [['ทำไมมีปุ่มเดียวแต่ FSM ใช้สองบิต','เราต้องแยกสี่เหตุการณ์ WAIT, DOT, DASH, END จึงเลือกสองบิต'],['ทำไมต้องรอ END หลังขีดจุด','N เป็นส่วนต้นของ C ถ้ายืนยันตอนนี้ C จะเปิดไฟ N ผิดจังหวะ'],['ถ้ากดต่อจาก S2 ด้วยขีดจะได้อะไร','X=10 เตรียม D=011 เมื่อรับแล้ว Q เป็น S3 ไฟยังดับ']],
    [['ทำไมใช้ Counter สองตัว','ต้องวัดช่วงกดและช่วงปล่อยด้วยจุดหยุดคนละค่า'],['ทำไมเลือก QC และ QD','QC ขึ้นครั้งแรกที่ 4 ส่วน QD ที่ 8 แล้วใช้สัญญาณกลับคุม Enable'],['QC เป็น 0 แล้วได้ DOT เสมอไหม','ต้องมี PULSE ด้วย การแตะ 0 ขอบส่งสัญลักษณ์ไม่ได้ แต่อาจล้างตัวนับพัก']],
    [['ทำไมไฟค้างระหว่างกด','ต้องรู้ก่อนว่ากดนานเท่าไร จึงจำแนกตอนปล่อย'],['ไฟ C ดับที่เวลาใดใน VCD','ปล่อยที่ 3,100 ns รับ DASH ที่ 3,150 ns ทำให้ไป S1'],['ทำไม Reset ขณะกดขีดค้างจึงอาจยังไป S1','RST_N ล้างเฉพาะ Q ถ้าปล่อย RST ก่อนปล่อย Morse ภาคจับเวลายังส่งขีดได้']],
    [['จะหาจุดวัด PULSE ได้อย่างไร','ไล่จากขา 8 ของ L3-U2 ผ่าน W219 และ W218 ไปขา 4 และ 1'],['ถ้าต้องการวัด DOT_VALID ล่ะ','วัด L3-U2 ขา 3 แล้วตาม W184 ไป L3-U3 ขา 9'],['ทำไม LED_N ในกราฟเป็น 1 แต่ขา 9 ของ L4-U2 ต่ำ','ไฟจริงใช้ Y6N แบบ active-low ดึงกระแส ส่วนกราฟแสดงสถานะไฟติด']]
  ];
  add(7,'ซ้อมตอบคำถามต่อเนื่อง',`<div class="study-actions"><select id="level">${['พื้นฐาน','ปานกลาง','เจาะลึก'].map((n,i)=>`<option value="${i}">${n}</option>`).join('')}</select>
    ${button('random-topic','สุ่มหัวข้อ')}${button('random-bank','สุ่มจาก 32 ข้อ')}${button('follow-up','ถามต่อ →')}</div><div id="drill"></div>`);
  let topic=0;
  function ask(bank=false){
    const qa=QA_ITEMS[Math.floor(Math.random()*QA_ITEMS.length)];
    const [q,a]=bank?[qa.q,qa.short]:drills[topic][+$('#level').value];
    $('#drill').innerHTML=`<h3>${q}</h3><details><summary>เปิดแนวตอบ</summary><p>${a}</p></details>`;
    $('#follow-up').disabled=bank||$('#level').value==='2';
  }
  $('#level').onchange=()=>ask();
  $('#random-bank').onclick=()=>ask(true);
  $('#random-topic').onclick=()=>{topic=(topic+1+Math.floor(Math.random()*(drills.length-1)))%drills.length;ask()};
  $('#follow-up').onclick=()=>{$('#level').value=+$('#level').value+1;ask()};ask();
  // 8. Mount the actual board ahead of the static guide and retain the iframe on navigation.
  const frameHost=$('#bb-iframe-host');
  tabs[7].prepend(frameHost.parentElement);
  const labels=['โจทย์','State Diagram','Table / K-map','Quartus','สมการ / RTL','Waveform','ซ้อมสอบ','Breadboard','สคริปต์ 14 บท'];
  $$('.tab-btn').forEach((btn,i)=>{
    btn.title=btn.textContent;btn.textContent=(i+1)+' · '+labels[i];
  });
  // 9. Independent rehearsal notes, separate from the user's existing completion flags.
  // Probe the two active-low outputs independently of the symbol classifier.
  const qOptions=$('#q-options');
  qOptions.innerHTML=group(next.map((_,q)=>[q,'S'+q+' · '+bits(q)]),'probe');
  function probe(q){
    for(const btn of qOptions.querySelectorAll('button')){
      btn.setAttribute('aria-pressed',String(+btn.dataset.probe===q));
    }
    const y6=Number(q!==6),y7=Number(q!==7);
    $('#q-output').textContent='Q = '+bits(q)+' · Y6N / Y7N = '+y6+' / '+y7+
      ' · LED_N / LED_C = '+(1-y6)+' / '+(1-y7)+' · '+leds(q);
  }
  qOptions.onclick=e=>{if(e.target.dataset.probe!==undefined)probe(+e.target.dataset.probe)};
  probe(6);
  const hints=[
    [1,'หน้าโจทย์ 1–2 · 92 mod 50 = 42','วาด Part 1 ส่ง X ให้ Left ใน Part 2 แล้วเติม D, Q และทางแยกไป Right Box'],
    [2,'S2 + END → S6 · S2 + DASH → S3','ต่อสถานะมี 4 กรณี แม้รวมหลายรหัสบนลูกศรเดียว'],
    [3,'เลือก m5 · S1 + DOT → S2','ไฟในตารางอ่านจาก Q ปัจจุบัน'],
    [3,'D0 ของ DASH เท่ากับ 1 ทั้ง 8 แถว','ดึง IN_10 เป็นตัวร่วม · ผลรวม S0 ถึง S7 เป็น 1 ส่วน IN_10 เป็น 1 เฉพาะตอนรับขีด'],
    [4,'D2 ของ DOT ใช้ Y1N ของ 74138','ใช้ Decoder ได้ ห้ามใช้ MUX และ DEMUX · กิ่ง DASH ของ D0 ลาก IN_10 เข้า OR โดยตรง'],
    [4,'LAGUS3.bdf · IN_10_GATE.OUT → D0_OR.IN3','วางเกตและเดินสายจริงใน Quartus · จุดตัดกับ VCC ไม่มีจุดเชื่อม'],
    [4,'D1_01N.IN1 และ D0_OR.IN3 · ทดลองสองจุด','ทดลองทีละจุดในสำเนา · จุดที่ 2 เปลี่ยน IN3 จาก IN_10 เป็น IN_00 แล้วต่อคืน เทียบกราฟ 001 → 000 → 001'],
    [8,'L1-U3 · 74LS175 ขา 1, 9','RST_N เคลียร์ Q ถ้ายังกด Morse ภาคนับเดิมทำงานต่อได้'],
    [8,'L4-U2 ขา 9 และ 7 → W268 / W270','ทดสอบ Right Box ด้วย Q ทั้งแปดค่า แล้วต่อ Part 1 เพื่อตรวจ X และขอบที่รับ END'],
    [0,'อาจารย์ยกเลิก','คง Chapter 10 ไว้แล้วข้ามการทดลอง'],
    [6,'2,550 → 3,150 → 4,250 → 5,050 ns','เปิดกราฟให้ตรงกับลำดับที่พูด และแสดงผลรายตัว A–Z แยกต่างหาก'],
    [6,'K รับขีดที่ 9,250 ns · END ที่ 9,950 ns · รับ 10,050 ns','K อยู่ S3 ก่อนจบ ส่วน C เกินหนึ่งจุดเข้า S5 ที่ 12,050 ns กลับ S0 ที่ 12,850 ns'],
    [8,'ทดสอบ A–Z · เน้น C → D และ N → O','ตารางคาดการณ์กับกราฟจำลองเป็นคนละหลักฐาน งด Reset ระหว่างตัว'],
    [8,'L1-U1 ขา 1 MORSE_RAW → ขา 4 MORSE_IN','ขา 1 อยู่ที่โหนด RC แล้ว 1 ms เป็นค่าคงตัวช่วงปล่อย ต้องระบุผลวัดหรือการจำลอง']
  ];
  const alternateRun=`<section class="talk-beat">
    <header class="talk-cue"><b>02</b> ใช้เมื่อมีกราฟอีกชุด N → C → DOT เท่านั้น</header>
    <p>กราฟอีกชุดนี้ผมส่ง N ก่อนครับ พอรับขีดกับจุด Q อยู่ S2 ไฟยังดับ จนถึงขอบที่รับ END ถึงจะไป S6 แล้วไฟ N ติด ผมลองเว้นต่อแล้วเริ่มกดขีดแรกของ C ไฟ N ก็ยังค้างครับ</p>
    <p>ดูขอบขึ้นหลังผมปล่อยนะครับ วงจรรับ DASH ไป S1 ไฟ N จึงดับ แล้วขีดนี้ก็นับเป็นขีดแรกของ C ไปด้วย ผมกดจุด ขีด จุด ตามไปแล้วเว้น พอรับ END ก็เข้า S7 ไฟ C ติดครับ</p>
    <p>ถ้าผมเริ่มตัวใหม่ด้วยจุด ที่ขอบซึ่งรับ DOT วงจรจะออกจาก S7 ไป S5 ไฟ C จึงดับครับ</p>
  </section>`;
  const dialog=document.createElement('dialog');
  dialog.id='reader';
  dialog.setAttribute('aria-label','ซ้อมอธิบายวงจร');
  dialog.innerHTML=`<div class="study-actions reader-nav">
    <strong id="reader-chapter"></strong>
    <select id="reader-mode" aria-label="เลือกเนื้อหา"><option value="speech">บทพูดจริง</option><option value="notes">ทำความเข้าใจ</option><option value="quiz">ฝึกตอบ</option></select>
    ${button('close-reader','ปิด')}
    </div>
    <div class="study-actions reader-tools">
    ${button('scroll-text','▶ เลื่อนบท')}
    <label>ขนาด <input id="font-scale" type="range" min="18" max="54" value="30"></label>
    <label>ความเร็ว <input id="speed-text" type="range" min="5" max="100" value="30"></label>
    <label><input type="checkbox" id="reader-cues" checked> จังหวะวาด / ชี้</label>
    </div>
    <article tabindex="0"></article>
    <div class="study-actions reader-pages">
    ${button('prev-beat','← ก่อนหน้า')}
    <select id="reader-part" aria-label="ช่วงที่ซ้อม"></select>
    ${button('next-beat','ถัดไป →')}
    </div>`;
  document.body.append(dialog);
  let scrolling=0;
  const paper=$('#reader article'),modeSelect=$('#reader-mode'),partSelect=$('#reader-part'),cues=$('#reader-cues');
  function halt(){cancelAnimationFrame(scrolling);scrolling=0;$('#scroll-text').textContent='▶ เลื่อนบท'}
  $('#close-reader').onclick=()=>dialog.close();dialog.onclose=halt;
  $('#font-scale').oninput=e=>paper.style.fontSize=e.target.value+'px';
  $('#scroll-text').onclick=()=>{
    if(scrolling)return halt();
    let y=paper.scrollTop,t=performance.now();
    $('#scroll-text').textContent='Ⅱ หยุด';
    function step(now){
      if(Math.abs(y-paper.scrollTop)>2)y=paper.scrollTop;
      y+=(now-t)*Number($('#speed-text').value)/1000;t=now;
      paper.scrollTop=y;
      if(y+paper.clientHeight>=paper.scrollHeight)return halt();
      scrolling=requestAnimationFrame(step);
    }
    scrolling=requestAnimationFrame(step);
  };
  cues.onchange=()=>paper.classList.toggle('no-cues',!cues.checked);
  function rehearse(card,chapter,mode,alternate=false){
    const beats=[...card.querySelectorAll('.v14-speech > .talk-beat')].map(el=>el.outerHTML);
    if(alternate)beats[1]=alternateRun;
    $('#reader-chapter').textContent='บท '+chapter+(chapter===11?(alternate?' · N → C → DOT':' · VCD C → N → DOT'):'');
    modeSelect.value=mode;
    partSelect.replaceChildren(new Option('อ่านทั้งบท','0'),...beats.map((_,j)=>new Option('ช่วง '+(j+1)+' / '+beats.length,String(j+1))));
    const show=()=>{
      halt();
      const pos=Number(partSelect.value),spoken=modeSelect.value==='speech';
      dialog.querySelector('.reader-pages').hidden=!spoken||beats.length===1;
      cues.parentElement.hidden=!spoken;
      $('#prev-beat').disabled=pos<=1;
      $('#next-beat').disabled=pos===beats.length;
      if(spoken)paper.innerHTML=pos?beats[pos-1]:beats.join('');
      else if(modeSelect.value==='quiz')paper.innerHTML=card.querySelector('.talk-quiz').innerHTML;
      else{
        paper.textContent='';
        const warning=document.createElement('p');
        warning.textContent='ระวัง · '+card.querySelector('.chapter-kit > p').textContent;
        paper.append(warning);
        for(const el of card.querySelectorAll('.v14-workplace,.why-design:not(#test-right-box),.v14-practice,.v14-stage')){
          const copy=el.cloneNode(true);
          if(copy.matches('.why-design'))copy.open=true;
          paper.append(copy);
        }
      }
      paper.scrollTop=0;
    };
    partSelect.onchange=modeSelect.onchange=show;
    $('#prev-beat').onclick=()=>{partSelect.selectedIndex--;show()};
    $('#next-beat').onclick=()=>{partSelect.selectedIndex++;show()};
    dialog.showModal();show();
  }
  $$('.v14-step-card').forEach((card,i)=>{
    const [tab,evidence,caution]=hints[i],kit=document.createElement('div');
    kit.className='chapter-kit';
    const checks=tab?['เข้าใจเหตุผล','อธิบายเองได้','เตรียมไฟล์','ตรวจหลักฐาน','ซ้อมพูด','อัดแล้ว']:['คงเลขบท','แจ้งยกเลิก'];
    kit.innerHTML=`<div class="study-actions"><button class="read-out">ซ้อมบท ${i+1}</button>
      <button class="read-notes">ทำความเข้าใจ</button><button class="read-quiz">ฝึกตอบ</button>
      ${tab?`<button data-jump="${tab}">ดูแท็บ ${tab} ↗</button>`:''}
      <b>${evidence}</b></div><p>${caution}</p>
      ${i===10?`<button id="vcd-speech">ซ้อมฉบับ VCD · C → N → DOT</button>
      <details><summary>กราฟอีกรอบ · N → C → DOT</summary>${alternateRun}<button id="alternate-speech">ซ้อมฉบับ N ขึ้นก่อน</button></details>`:''}
      <div class="study-actions">${checks.map(text=>`<label><input type="checkbox"> ${text}</label>`).join('')}</div>`;
    card.querySelector('.v14-step-head').after(kit);
    kit.querySelectorAll('input').forEach((el,j)=>{
      const k='lagus-rehearse-'+i+'-'+j;
      try{el.checked=localStorage.getItem(k)==='1'}catch{}
      el.onchange=()=>{try{localStorage.setItem(k,Number(el.checked))}catch{}};
    });
    kit.querySelector('.read-out').onclick=()=>rehearse(card,i+1,'speech');
    kit.querySelector('.read-notes').onclick=()=>rehearse(card,i+1,'notes');
    kit.querySelector('.read-quiz').onclick=()=>rehearse(card,i+1,'quiz');
    if(i===10){
      $('#vcd-speech').onclick=()=>rehearse(card,11,'speech');
      $('#alternate-speech').onclick=()=>rehearse(card,11,'speech',true);
    }
  });
  const directory=document.createElement('details');
  directory.className='study-links';
  directory.innerHTML=`<summary>ตามสัญญาณข้ามแท็บ</summary><div class="study-actions">
    ${group([[2,'Diagram'],[3,'S2 · ตาราง'],[4,'สมการและเกต'],[6,'VCD'],[7,'คำถาม'],[8,'ผัง'],[9,'บทพูด']],'jump')}
    ${group([['RELEASE_PULSE','PULSE · BDF'],['DOT_PULSE','DOT_VALID · BDF'],['STATE_DECODER','S2 · Decoder']],'trace')}
    <a target="_blank" href="eight.html?layout=wire22-8b#W219">PULSE · W219</a>
    <a target="_blank" href="eight.html?layout=wire22-8b#W218">PULSE · W218</a>
    <a target="_blank" href="eight.html?layout=wire22-8b#W184">DOT_VALID · W184</a>
    <a target="_blank" href="eight.html?layout=wire22-8b#W268">L4 · N · W268</a>
    <a target="_blank" href="eight.html?layout=wire22-8b#W270">L4 · C · W270</a>
    <a target="_blank" href="eight.html?layout=wire22-8b#sim">กด N ทีละขอบ</a>
    </div><p>PULSE = MORSE_PREV ∧ NOT_MORSE · L3-U2 ขา 8　 DOT_VALID = PULSE ∧ NOT_QC · ขา 3　 S2 คือ −· ที่รอคำตอบ · ดูขั้น 2, 4 และ 9</p>`;
  tabs.forEach(t=>t.prepend(directory.cloneNode(true)));
  document.addEventListener('click',e=>{
    const {jump,trace}=e.target.dataset;
    if(jump){go(+jump);if(jump==='3'&&e.target.textContent.includes('S2')){selectedM=11;paintMap()}}
    if(trace){go(4);setTimeout(()=>focusBdf(trace),350)}
  });
})();
