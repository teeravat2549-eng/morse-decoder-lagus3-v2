// The planner owns geometry, transforms and cuts. These controls never generate routes.
window.createStudio = api => {
  const {host,el,model,records,done,storageKey,select,filter,fly,esc}=api;
  const $=s=>host.querySelector(s), $$=s=>[...host.querySelectorAll(s)];
  const shell=$('.sx-shell'),views=$('.sx-views'),controls=$('.sx-controls');
  const eight=model.boards.length===8, revision=eight?'wire22-8e':'wire22-v7';
  const record=id=>records.find(r=>r.wire.id===id);
  const phase=r=>{
    if(r.loose)return 8;
    const w=r.wire;
    if(/GND|VCC/.test(w.net))return w.kind==='rail'||w.kind==='supply'?1:2;
    if(/MORSE_RAW|RST_N/.test(w.net))return 3;
    if(/CLK|DASH_QC|PAUSE_QD|NOT_Q/.test(w.net))return 4;
    if(/LED|ANODE|Y[67]N/.test(w.net))return 7;
    if(eight)return /^(MORSE|PULSE|PRESS|DOT|DASH|X|NOT_X|PAUSE)/.test(w.net)?5:6;
    return [w.fromBoard,w.toBoard].some(b=>b.startsWith('R')||b==='L3')?6:5;
  };
  const steps=['วางบอร์ดและ IC','รางไฟ','ไฟเลี้ยง IC','Part 1 · ปุ่มและ RC','Part 1 · Clock และตัวนับ','Part 1 · สร้าง X','Part 2 · Middle และ Left Box','Part 2 · Right Box และ LED'];
  if(eight) steps.push('สายลอย · USB และ STM32');
  // Prefer lower runs at actual crossings. Cyclic groups require threading before seating both legs.
  const segments=[];
  for(const r of records){
    r.under=new Set();
    if(r.loose) continue;
    r.path.slice(1).forEach(([x,y,z],i)=>{
      const [a,h,b]=r.path[i];
      if(h===y)segments.push({r,y,l:Math.min(x,a),right:Math.max(x,a),t:Math.min(z,b),bottom:Math.max(z,b)});
    });
  }
  for(const a of segments)for(const b of segments){
    if(a.r!==b.r && a.y>b.y && a.l<=b.right && b.l<=a.right && a.t<=b.bottom && b.t<=a.bottom)
      a.r.under.add(b.r);
  }
  const remaining=new Set([...records].sort((a,b)=>a.maxY-b.maxY||phase(a)-phase(b)));
  const ordered=[];
  while(remaining.size){
    let ready=[...remaining].find(r=>![...r.under].some(other=>remaining.has(other)));
    if(!ready){
      ready=[...remaining].sort((a,b)=>[...a.under].filter(r=>remaining.has(r)).length-[...b.under].filter(r=>remaining.has(r)).length)[0];
      ready.thread=true;
      for(const other of ready.under)if(remaining.has(other))other.thread=true;
    }
    remaining.delete(ready);
    ordered.push(ready);
  }
  const logo='<svg width="33" height="33" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M6 20 20 6M11 26l15-15M6 12h9m2 8h9"/><circle cx="5" cy="21" r="3"/><circle cx="21" cy="5" r="3"/><circle cx="26" cy="20" r="3"/></svg>';
  shell.insertAdjacentHTML('afterbegin',`<div class="studio-bar">
    <strong>${logo} LAGUS3 <span>08 / Breadboard</span></strong>
    <nav>${['overview','wire','sim'].map((v,i)=>`<button data-studio="${v}">${['ภาพรวม','เดินสาย','จำลอง'][i]}</button>`).join('')}</nav>
    <div class="studio-options"><small>${revision}</small><button id="quiet">ลด Motion</button><button id="expand" title="เต็มจอ" aria-label="เต็มจอ">⛶</button></div>
  </div>
  <div class="studio-tools"><div id="angles"></div>
    <div class="finder"><input type="search" id="lookup" placeholder="ค้นหาสาย รู เน็ต หรือ IC" aria-label="ค้นหาสาย รู เน็ต หรือ IC"><div id="find-list" hidden></div></div>
    <div class="sim-tools"><select id="scenario" aria-label="สถานการณ์"></select> 4 Hz <button id="phase-read">หลังขอบ ↑</button></div>
    <div id="lenses"></div>
  </div>
  <div class="studio-room"><div class="surface"><div id="board-nav"></div></div>
    <aside id="wire-inspector"></aside><aside id="monitor"></aside>
  </div>
  <div id="player"></div>
  <div class="studio-status"><strong>${model.boards.length} บอร์ด　24 IC　${records.length} สาย${eight?" (ลอย 5)":""}</strong><span><i></i>VCC　<i></i>GND　<i></i>CLK　<i></i>Signal</span><output id="zoom"></output></div>
  <div id="assembly-tools">
    <select id="group" aria-label="กลุ่มสาย"><option value="">ทุกกลุ่ม · เรียงตามจุดไขว้</option>${steps.map((s,i)=>`<option value="${i}">${i+1} · ${s}</option>`).join('')}</select>
    <label><input type="checkbox" id="todo"> เฉพาะที่เหลือ</label><progress id="completed" max="${records.length}"></progress><span id="total"></span>
    <button id="backup">บันทึกไฟล์</button><button id="recover">นำเข้า</button><input id="progress-file" type="file" accept=".json" hidden>
    <span id="notice" role="status"></span>
  </div>`);
  const side=$('#wire-inspector'), monitor=$('#monitor'),player=$('#player');
  $('.surface').append(el.stage);
  $('#angles').append(...views.firstElementChild.children);
  $('#lenses').append(...views.lastElementChild.children);
  $('#angles').querySelectorAll('button').forEach((b,i)=>b.textContent=['2D','3D','ด้านข้าง','ด้านท้าย'][i]);
  $('[data-act=focus]').textContent='ดูสาย';
  $('#board-nav').innerHTML=model.boards.map(b=>`<button data-board="${b.id}">${b.id}</button>`).join('');
  if(eight){
    $('#group').add(new Option('เฉพาะขาไฟ IC · 48 เส้น','feed'));
    const feeds=document.createElement('button');
    feeds.textContent='ขาไฟ IC';
    feeds.title='เลือกสาย VCC และ GND ทั้ง 24 ตัว';
    feeds.onclick=()=>{switchTo('wire',false);clearFilter();$('#group').value='feed';$('#todo').checked=false;move(0)};
    const leads=document.createElement('button');
    leads.id='toggle-leads';
    leads.title='เปิดหรือซ่อนสายลอย 5 เส้น สายที่กำลังเลือกยังแสดงอยู่';
    const label=on=>{
      leads.setAttribute('aria-pressed',on);
      leads.textContent=on?'ซ่อนสายลอย':'แสดงสายลอย';
    };
    label(true);
    leads.onclick=()=>label(api.toggleLeads());
    $('#angles').append(feeds,leads);
  }
  const extra=document.createElement('details');
  extra.innerHTML='<summary>ตัวกรองและรายละเอียดการตัดสาย</summary>';
  shell.append(extra);extra.append(controls,el.info);
  shell.after(document.querySelector('.assembly-nav'));
  let current='overview', wire=record(eight?'W101':'W172');
  const quiet=$('#quiet');
  host.classList.toggle('quiet',matchMedia('(prefers-reduced-motion: reduce)').matches);
  const motion=()=>quiet.setAttribute('aria-pressed',host.classList.contains('quiet'));
  motion();quiet.onclick=()=>{host.classList.toggle('quiet');motion()};
  $('#expand').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await host.requestFullscreen()}
    catch{window.open(location.href,'_blank','noopener')}
  };
  function showReview(ids){
    if(ids.length)$('#notice').textContent='ตรวจสายที่เปลี่ยนจากรุ่นก่อนอีกครั้งก่อนติ๊กซ้ำ · '+ids.join(', ');
  }
  showReview(api.review);
  const chosen=()=>ordered.filter(r=>($('#group').value===''||phase(r)===+$('#group').value||($('#group').value==='feed'&&r.wire.supplyPin))&&(!$('#todo').checked||!done.has(r.wire.id)));
  function progress(){
    $('#completed').value=done.size;$('#total').textContent=`ต่อแล้ว ${done.size} / ${records.length}`;
    const ok=$('#done');
    if(ok)ok.textContent=done.has(wire.wire.id)?'✓ ต่อแล้ว · ย้อนกลับ':'✓ ต่อเสร็จแล้ว';
  }
  function save(){
    try{localStorage.setItem(storageKey,JSON.stringify([...done]))}catch{$('#notice').textContent='บันทึกในเครื่องไม่ได้ โปรดส่งออกไฟล์'}
    api.restore();progress();
  }
  $('#backup').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({layout:storageKey,wires:[...done]})],{type:'application/json'}));
    a.download=revision+'-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };
  $('#recover').onclick=()=>$('#progress-file').click();
  $('#progress-file').onchange=async e=>{
    try{
      const data=JSON.parse(await e.target.files[0].text());
      const recheck=api.rechecks.get(data.layout);
      if(!recheck||!Array.isArray(data.wires)||!data.wires.every(record))throw Error();
      const review=[];
      for(const id of data.wires){
        if(recheck.has(id) && !done.has(id))review.push(id);
        else done.add(id);
      }
      save();$('#notice').textContent='รวมรายการแล้ว';showReview(review);
    }catch{$('#notice').textContent='ใช้ไฟล์ความคืบหน้าของ '+revision}
    e.target.value='';
  };
  function move(dir){
    const arr=chosen(),i=arr.indexOf(wire);
    if(!arr.length){
      side.innerHTML=$('#group').value==='0'?'<h3>วางรอยบากทางซ้าย</h3>ขา 1 อยู่แถว e ตรวจตำแหน่ง IC จากผังด้านล่างก่อนต่อสาย':'ครบกลุ่มแล้ว เลือกกลุ่มอื่นหรือปิดตัวกรอง';
      api.mode('top'); select('');return;
    }
    pick(arr[(i<0?0:(i+dir+arr.length)%arr.length)].wire.id,true);
  }
  $('#group').onchange=$('#todo').onchange=()=>move(0);
  // Project the measured XYZ sections on a small isometric bending card.
  function bend(r,step){
    const points=[[0,0,0]];
    for(const a of r.sections){
      const v=[...points.at(-1)];
      v[a.axis]+=a.n*(a.direction.includes('−')?-1:1);points.push(v);
    }
    const xy=points.map(([x,y,z])=>[x+z*.6,-y+z*.44]);
    const bounds=[0,1].map(k=>xy.map(p=>p[k]));
    const [a,b]=bounds.map(p=>Math.min(...p));
    const scale=Math.min(236/Math.max(1,Math.max(...bounds[0])-a),76/Math.max(1,Math.max(...bounds[1])-b));
    const coords=xy.map(([x,y])=>[138+(x-(a+Math.max(...bounds[0]))/2)*scale,53+(y-(b+Math.max(...bounds[1]))/2)*scale].join(','));
    const k=step??coords.length-1;
    $('#bend').innerHTML=`<svg viewBox="0 0 276 106"><polyline points="${coords.join(' ')}" stroke="#bacbe4"/><polyline points="${coords.slice(0,k+1).join(' ')}" stroke="#144df4"/></svg>`;
    const seg=r.sections[k-1];
    $('#bend-text').textContent=step?`ท่อน ${k}/${r.sections.length} · ${seg.direction} ${seg.n.toFixed(2)} มม. · ถึง ${r.sections.slice(0,k).reduce((a,b)=>a+b.n,0).toFixed(2)} มม. จาก A`:'รวมขาเสียบทั้งสองด้าน · ปรับระยะตามสายตัวอย่าง';
  }
  function renderWire(r){
    wire=r;api.pin(null);
    const w=r.wire;
    $$('[data-board]').forEach(b=>b.setAttribute('aria-pressed',[r.fromBoard,r.toBoard].includes(b.dataset.board)));
    side.innerHTML=`<h2>${w.id} <small>${w.net}</small></h2>
      ${[w.fromLabel,w.toLabel].map((s,i)=>`<button class="point" data-end="${i}"><b>${i?'B':'A'}</b> ${s} <small>${esc(r.devices[i]||'รางไฟ').replace(/74(?:HC|LS)\w+ /g,'')}</small></button>`).join('')}
      ${r.loose?`<p><b>สายลอย · USB / STM32</b></p><p>${r.instructions}</p><p>แนวโค้งใช้แสดงจุดต่อ ไม่รวมในใบตัด 22 AWG ถอดไฟก่อนย้ายสาย</p>`:`
      <div id="bend"></div><div class="cut"><span>ระยะบนผิวตามแกน X/Z</span><b>${r.sections.filter(v=>v.axis!==1).reduce((s,v)=>s+v.n,0).toFixed(2)} mm</b></div><div class="cut"><span>22 AWG · ตัดรวม</span><b>${r.cut.toFixed(2)} mm</b></div>
      <div class="cut"><span>แกนสายสูงสุด</span><b>${r.maxY.toFixed(2)} mm</b></div>
      <div class="cut"><span>${r.sections.length-1} มุม · ${steps[phase(r)]}</span><button id="bend-step">ดัดทีละท่อน</button></div>`}
      <div id="bend-text"></div><div class="wire-step"><button id="back" aria-label="สายก่อนหน้า">←</button><button id="done"></button><button id="forward" aria-label="สายถัดไป">→</button></div>
      <div id="cross-note"></div>
      ${r.loose?'':`<details><summary>ระยะดัดสะสมจาก A</summary>${r.marks} มม.<p>${r.instructions}</p></details>`}`;
    const note=$('#cross-note');
    if(eight && w.supplyPin){
      note.textContent=w.supplyPin.replace('.', ' ขา ')+' · '+(w.net==='VCC'?'ขึ้นราง + ด้านบน':'ลงราง − ด้านล่าง')+' ตรงคอลัมน์เดียวกัน';
    }else if(eight && w.net==='IN_10'){
      note.textContent='DASH · L2-U3 ขา 8 → W192 → W191 → W193 → R1-U3 ขา 9 ตรงกับ D0_OR.IN3';
    }else if(!eight && ['W184','W183'].includes(r.wire.id)){
      const hint=document.createElement('p');
      hint.textContent='IN_10 · L2-U4 ขา 8 → W184 → R2 แถบ f–j40 → W183 → R1-U4 ขา 9 ตรงกับ D0_OR.IN3 ใน Quartus';
      note.append(hint);
    }
    if(!r.loose && (api.revised.has(w.id) || (eight && ['W65','W268','W270'].includes(w.id)))){
      const hint=document.createElement('p');
      const notes={
        W63:'GND จาก W64 · เสียบสายด้านล่างทั้ง 5 เส้นก่อน โดยเฉพาะ W200 ที่ j27 แล้วทาบ W63 จาก j37 ไป j24 ลดระดับตรง j30 ถึง j28 ยาว 5.08 มม. เสียบเฉพาะ A และ B',
        W72:'GND · เริ่มที่รางลบล่าง R4 คอลัมน์ 25 ไป j30 จุดยกอยู่ที่ h25 ข้าม W78 แล้วเลี้ยวที่ j25',
        W79:'GND · ย้ายต้นทางจาก c35 ไปรางลบล่าง R1 คอลัมน์ 23 ข้าม W154 แล้วลงที่ c23 ก่อนเลี้ยวที่ h23 ไป h31',
        W149:'D0_01_ST · เดินตรงตามแถว c บน R1 จาก c32 ไป c47 ยกที่ c38 ข้าม W151 และ W193 จัด W79 ให้พ้น c35 ก่อน',
        W65:'เดิน GND คร่อม W268 และ W270 ตรงคอลัมน์ 11 บน L4',
        W268:'ไฟ N · K ที่ h3 ต่อผ่าน f3 ไป b13 ร่วมแถบกับ W267 และขา 1 ของ L4-U1 ถึง Y6N ขา 9 ของ L4-U2',
        W270:'ไฟ C · K ที่ h8 ต่อผ่าน f8 ไป d15 ร่วมแถบกับ W269 และขา 3 ของ L4-U1 ถึง Y7N ขา 7 ของ L4-U2'
      };
      hint.textContent=revision+' · '+(eight && notes[r.wire.id] || 'ปรับแนวดัดแล้ว ใช้รูเดิมทั้งสองปลาย');
      note.append(hint);
    }
    if(eight && ['W72','W78','W82'].includes(w.id)){
      const thread=document.createElement('p');
      thread.textContent='R4 · จัดสามเส้นก่อนกดขาลงสุด ที่ i25 วาง W72 เหนือ W78 ที่ g25 ให้ W82 อยู่เหนือ W72 และที่ i20 ให้ W78 อยู่เหนือ W82';
      note.append(thread);
    }else if(r.thread)note.append('สอดสายร่วมกันก่อนกดขาทั้งสองด้านลงสุด ตรวจมุมด้านข้างประกอบ');
    if(r.under.size){
      const below=document.createElement('details');
      if(eight && w.id==='W63') below.open=true;
      below.innerHTML='<summary>สายใต้จุดไขว้ · '+r.under.size+' เส้น</summary>';
      for(const other of r.under){
        const b=document.createElement('button');
        b.dataset.wirelink=other.wire.id;
        b.textContent=(done.has(other.wire.id)?'✓ ':'')+other.wire.id;
        below.append(b);
      }
      note.append(below);
    }
    let step=0;
    if(!r.loose){
      bend(r);
      $('#bend-step').onclick=()=>bend(r,++step>r.sections.length?(step=1):step);
    }
    $$('[data-end]').forEach(b=>b.onclick=()=>fly([r.path.at(+b.dataset.end?-1:0)]));
    $('#back').onclick=()=>move(-1);$('#forward').onclick=()=>move(1);
    $('#done').onclick=()=>{
      const completed=!done.has(w.id);
      if(completed)done.add(w.id);else done.delete(w.id);
      save();if(completed&&$('#todo').checked)move(0);
    };
    progress();
  }
  function clearFilter(){
    el.search.value=el.span.value=el.board.value='';
    filter();select('');api.pin(null);
  }
  function pick(id,inGroup=false){
    if(!record(id))return;
    if(!inGroup){$('#group').value='';$('#todo').checked=false}
    if(current!=='wire')switchTo('wire',false);
    if(el.search.value||el.span.value||el.board.value)clearFilter();select(id);
  }
  function inspect(part,p){
    if(current!=='wire')switchTo('wire',false);
    clearFilter();api.pin(p);fly([[p.x,0,p.z]]);
    const net=p.net,ws=net==='NC'?[]:records.filter(r=>r.wire.net===net);
    const nodes=net==='NC'?[]:model.parts.flatMap(t=>t.pins.filter(j=>j.net===net).map(j=>`${t.id} · ${j.label}`));
    side.innerHTML=`<h2>${part.id} <small>${part.label}</small></h2><h3>ขา ${p.label} · ${p.hole||''}</h3><b>${net}</b>
      <p>${net==='PULSE'?'MORSE_PREV ∧ NOT_MORSE':net==='DOT_VALID'?'PULSE ∧ NOT_QC':net==='DASH_VALID'?'PULSE ∧ DASH_QC':''}</p>
      ${ws.map(r=>`<button data-wirelink="${r.wire.id}">${r.wire.id}</button>`).join('')}
      <p>${nodes.join('<br>')}</p>`;
  }
  const input=$('#lookup'),list=$('#find-list');
  let results=[];
  input.oninput=input.onfocus=()=>{
    const q=input.value.trim().toLowerCase().replace(/ขา|pin/g,'').replace(/\s+/g,' ');
    results=[];
    for(const part of model.parts)for(const p of part.pins){
      const name=`${part.id} ${p.label}`,value=`${name} ${part.label} ${p.net} ${p.hole}`;
      if(q&&value.toLowerCase().includes(q))results.push({label:`${name} · ${p.net} · ${p.hole||''}`,action:()=>inspect(part,p),exact:name.toLowerCase()===q});
    }
    for(const r of records)if(r.search.includes(q))results.push({label:`${r.wire.id} · ${r.wire.net} · ${r.wire.fromLabel} → ${r.wire.toLabel}`,action:()=>pick(r.wire.id),exact:r.wire.id.toLowerCase()===q||r.wire.net.toLowerCase()===q});
    results.sort((a,b)=>b.exact-a.exact);
    list.hidden=false;
    list.innerHTML=results.slice(0,80).map((r,i)=>`<button data-lookup="${i}">${esc(r.label)}</button>`).join('')||'ไม่พบในผังนี้';
  };
  input.onkeydown=e=>{
    if(e.key==='Escape')list.hidden=true;
    if(e.key==='Enter'&&results.length){results[0].action();list.hidden=true;input.blur()}
  };
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.finder'))list.hidden=true});
  // The player changes only marker overlays. It does not drive the manual bench.
  const tests={N:'N   − ·',C:'C   − · − ·',NC:'N → C',CN:'C → N',E:'ผิด E',K:'จบเร็ว K','+':'เกิน C + DOT',tap:'แตะสั้นหลัง N',reset:'RST ขณะกดค้าง',AZ:'A–Z ต่อเนื่อง'};
  const scenario=$('#scenario');
  scenario.innerHTML=Object.entries(tests).map(([k,label])=>`<option value="${k}">ทดสอบ ${label}</option>`).join('');
  let frames=Lab.run('N'), cursor=frames.length-2, timer=0, before=false;
  player.innerHTML=`<div id="scope"></div><div class="transport">
    <button id="rewind" title="เริ่มใหม่">↺</button><button id="prev-edge" title="ก่อนหน้า">◀│</button>
    <button id="play" aria-label="เล่นหรือหยุด">▶</button><button id="next-edge" title="ถัดไป">│▶</button>
    <select id="rate" aria-label="ความเร็ว">${[.25,.5,1,2].map(r=>`<option value="${r}" ${r===.5?'selected':''}>${r}×</option>`)}</select>
    <input id="scrub" type="range" min="0" aria-label="ขอบ Clock"><output id="position"></output></div>`;
  function graph(){
    const start=Math.max(0,Math.min(cursor-7,frames.length-10)),windowed=frames.slice(start,start+10);
    let paths='';
    for(const [row,label] of ['CLK','END','LED_N','LED_C'].entries()){
      const y=44+row*27;
      const val=s=>row===1?+(s.x===3):row===2?s.n:s.c;
      let d='';
      windowed.forEach(({before:a,after:b},i)=>{
        const x=104+86*i;
        d+=`${i?'L':'M'}${x-43} ${y-(row?val(a):0)*15} H${x} V${y-(row?val(b):1)*15} H${x+43} V${y-(row?val(b):0)*15}`;
      });
      paths+=`<text x="8" y="${y}">${label}</text><path d="${d}"/>`;
    }
    $('#scope').innerHTML=`<svg viewBox="0 0 930 136">${windowed.map((f,i)=>`<g transform="translate(${104+i*86} 0)"><line y1="20" y2="135" stroke="${i+start===cursor?'#42ffd4':'#314362'}"/><text y="14" text-anchor="middle">${f.tap?'แตะ':f.after.key?'กด':frames.slice(0,start+i+1).reverse().findIndex(v=>v.after.key)}</text></g>`).join('')}${paths}</svg>`;
  }
  function renderFrame(){
    const f=frames[cursor],a=f.before,b=f.after,s=before?a:b;
    const count=frames.slice(0,cursor+1).reverse().findIndex(v=>v.after.key);
    const msg=!s.rst?'RST_N ต่ำ · ล้าง Q':f.tap?'แตะระหว่างขอบ · เริ่มนับพักใหม่':a.pulse?`รับ ${Lab.names[a.x]}`:count===8?'สร้าง END':count===9?'รับ END':s.key?'กด Morse':'คงสถานะ';
    monitor.innerHTML=`<h2>${f.letter} · ${f.tap?'แตะสั้น':s.key?'กด '+b.press:'ขอบที่ '+count}</h2><strong>${msg}</strong>
      <div class="transition-read">S${a.q} → S${b.q}</div>
      ${[['PRESS',s.press+' / 4'],['PAUSE',s.pause+' / 8'],['PREV · PULSE',s.prev+' · '+s.pulse],['X1 X0',Lab.bits(s.x,2)+' '+Lab.names[s.x]],['Q2 Q1 Q0',Lab.bits(s.q)],['D2 D1 D0',Lab.bits(s.d)]].map(([k,v])=>`<div class="cut"><span>${k}</span><b>${v}</b></div>`).join('')}
      <div class="lamps"><i class="${s.n?'lit':''}"></i>N <i class="${s.c?'lit':''}"></i>C</div>
      <small>จำลองทีละขอบ · เส้นเรืองแสงเน้นเน็ตที่เกี่ยวข้อง</small>`;
    const nets=s.key?['MORSE_IN','CLK_4HZ','MORSE_PREV',...(s.press===4?['DASH_QC']:[])]:
      a.pulse?['PULSE',a.x===1?'DOT_VALID':'DASH_VALID',a.x===1?'X0':'X1','D0','D1','D2']:
      ['PAUSE_QD','Q0','Q1','Q2',...(s.x===3?['X1','X0']:[]),...(s.n?['Y6N','ANODE_N']:s.c?['Y7N','ANODE_C']:[])];
    api.show({ledN:s.n,ledC:s.c,clk:+!before,morse:s.key,reset:!s.rst},nets);
    $('#scrub').max=frames.length-1;$('#scrub').value=cursor;$('#position').textContent=`${cursor+1} / ${frames.length} CLK`;
    graph();
  }
  function stop(){clearTimeout(timer);timer=0;$('#play').textContent='▶'}
  function seek(i){stop();cursor=Math.min(frames.length-1,Math.max(0,i));renderFrame()}
  function play(){
    if(cursor===frames.length-1)return stop();
    $('#play').textContent='Ⅱ';
    timer=setTimeout(()=>{cursor++;renderFrame();play()},250/Number($('#rate').value));
  }
  $('#play').onclick=()=>{if(timer)return stop();if(cursor===frames.length-1)seek(0);play()};
  $('#scrub').oninput=e=>seek(+e.target.value);
  $('#next-edge').onclick=()=>seek(cursor+1);$('#prev-edge').onclick=()=>seek(cursor-1);$('#rewind').onclick=()=>seek(0);
  $('#phase-read').onclick=e=>{before=!before;e.target.textContent=before?'ก่อนขอบ ↑':'หลังขอบ ↑';renderFrame()};
  scenario.onchange=()=>{frames=Lab.run(scenario.value);seek(0)};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  function switchTo(name,initial=true){
    stop();current=name;host.dataset.space=name;list.hidden=true;
    $$('[data-studio]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.studio===name));
    api.show(null);clearFilter();api.mode(name==='wire'?'top':'orbit');
    if(name==='wire'&&initial)pick(wire.wire.id,true);
    if(name==='sim')renderFrame();
  }
  host.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    if(d.studio)switchTo(d.studio);
    if(d.lookup){results[+d.lookup].action();list.hidden=true}
    if(d.wirelink)pick(d.wirelink);
    if(d.board){
      const board=model.boards.find(v=>v.id===d.board);
      clearFilter();
      fly([[board.x,0,board.z],[board.x+165,0,board.z+55]]);
      const arr=records.filter(r=>[r.fromBoard,r.toBoard].includes(d.board));
      side.innerHTML=`<h2>${d.board} · ${arr.length} สาย</h2><p>เลือกสายหรือแตะขา IC บนผัง</p>${arr.map(r=>`<button data-wirelink="${r.wire.id}">${r.wire.id} · ${r.wire.net}</button>`).join('')}`;
      $$('[data-board]').forEach(v=>v.setAttribute('aria-pressed',v===b));
    }
  });
  function route(){
    let val;try{val=decodeURIComponent(location.hash.slice(1))}catch{return}
    if(record(val))pick(val);
    if(val==='sim')switchTo('sim');
    const [id,num]=val.split(' '),part=model.parts.find(t=>t.id===id);
    const pin=part?.pins.find(p=>String(p.label)===num);
    if(pin)inspect(part,pin);
  }
  // The guide is below the planner. Re-select even when its link is already the current hash.
  for(const link of document.querySelectorAll('#cut-choices a[href^="#W"], #dash-d0 a[href^="#W"], #assembly a[href^="#W"]')){
    link.onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      history.replaceState(null,'',link.hash);
      pick(link.hash.slice(1));
      shell.scrollIntoView({block:'start',behavior:'instant'});
    };
  }
  window.addEventListener('hashchange',route);
  return {
    init(){switchTo('overview');progress();route()},
    selected(r){
      if(!r)return;
      if(current!=='wire'){pick(r.wire.id);return}
      renderWire(r);fly(r.path);
    },
    pick,inspect,progress,
    zoom(m){$('#zoom').textContent=Math.round(m*100)+'%'}
  };
};
