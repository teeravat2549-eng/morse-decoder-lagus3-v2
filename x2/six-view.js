/* Physical coordinates in millimetres. X runs along columns, Y is height and Z runs from row j toward a. */
(() => {
  'use strict';

  const layout = window.SIX_MODEL.geometry;
  const WIDTH = layout.width, DEPTH = layout.depth, EPS = 0.00001;
  const settings = new URLSearchParams(location.search);
  const numberSetting = (name, initial, min, max) => {
    const text = settings.get(name);
    const value = text?.trim() ? Number(text) : NaN;
    return Number.isFinite(value) && value>=min && value<=max ? value : initial;
  };
  const boardLeg=numberSetting('leg',6,1,12);
  const socketStrip=numberSetting('socket',2,1,10);
  const usbStrip=numberSetting('usb',5,1,12);
  const bendOffset=numberSetting('bend',0,-.5,.5);
  const endAllowance = board => board==='STM32'?socketStrip:board==='USB'?usbStrip:boardLeg;
  const palette = { local: '#146556', cross: '#b14310', external: '#7746a3', power: '#bb2342', ground: '#314c9b' };
  const partColors = { ic: '#1c222b', led: '#ce364b', resistor: '#ce9d61', cap: '#d9932e', button: '#62677b', board: '#367765', sleeve:'#4c5260' };
  const bandColors = {brown:'#74432a', black:'#202122',orange:'#df7227',green:'#228653',red:'#b93833',gold:'#b69b51'};
  function resistorBands(part) {
    const value=String(part.label).replace(/\s+/g,'').toLowerCase();
    const bands=value==='10kω'?['brown','black','orange','gold']:value==='1.5kω'?['brown','green','red','gold']:[];
    return bands.map(name=>bandColors[name]);
  }
  const capacitorLabels = {'C-M':'C-M · 100 nF กรองปุ่ม Morse','C-IN':'C-IN · 100 µF ไฟเข้า'};
  const labels = { local: 'สัญญาณในบอร์ด', cross: 'สายข้ามเบรดบอร์ด', external: 'สายโมดูลภายนอก', power: 'ไฟเลี้ยงในบอร์ด', ground: 'กราวด์ในบอร์ด' };
  const laneRows = Object.entries(layout.rows).filter(([name]) => name.length === 1);
  const railRows = Object.entries(layout.rows).filter(([name]) => name.length > 1)
    .map(([name,z]) => [name.endsWith('+') ? '+' : '−', z]);
  const mm = v => Number(v.toFixed(3)).toString();
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const px = n => Number(n.toFixed(2));
  const between = (v, min, max) => Math.min(max, Math.max(min,v));
  const length = (a,b) => Math.hypot(...a.map((v,i) => v-b[i]));

  function profile(wire, path) {
    if (!Array.isArray(path) || path.length < 2 || path.some(p => !Array.isArray(p) || p.length !== 3 || p.some(v => !Number.isFinite(v)))) {
      throw Error('ไม่มีพิกัดทางเดินสายครบสำหรับ '+wire.id);
    }
    if (wire.loose) return {wire,path,loose:true,shortestFlat:null,maxY:Math.max(...path.map(p=>p[1])),
      instructions:'สายลอยถอดได้ · เลือกหัวให้ตรงขั้ว ทาบความยาวจริง เผื่อระยะถอดเสียบ'};
    const sections = [];
    const directions = [['ซ้าย −X','ขวา +X'],['ลง −Y','ขึ้น +Y'],['ไปแถว j −Z','ไปแถว a +Z']];
    const allowanceA=endAllowance(wire.fromBoard),allowanceB=endAllowance(wire.toBoard);
    // Extend the end leg along its own axis, including horizontal exits on external connectors.
    function cutEnd(point,neighbour,extra) {
      const span=length(point,neighbour);
      return point.map((v,i)=>v+(v-neighbour[i])*extra/span);
    }
    const start=path[0],end=path[path.length-1];
    const next=path.find(p=>length(p,start)>EPS),prev=path.findLast(p=>length(p,end)>EPS);
    if(!next || !prev) throw Error('ทางเดินสายไม่มีความยาว '+wire.id);
    const stock=[cutEnd(start,next,allowanceA),...path,cutEnd(end,prev,allowanceB)];
    let cut = 0;
    for (let i=1; i<stock.length; i++) {
      const a = stock[i-1], b = stock[i], d = b.map((v,j) => v-a[j]), n = length(a,b);
      if (n < EPS) continue;
      const axes = [0,1,2].filter(j => Math.abs(d[j]) > EPS);
      if (axes.length!==1) throw Error('สาย '+wire.id+' มีช่วงที่ไม่ขนานกับกริด');
      const axis = axes[0];
      const direction = directions[axis][Number(d[axis]>0)];
      const prev = sections[sections.length-1];
      if (prev && prev.direction === direction) prev.n += n;
      else sections.push({ direction, n, axis });
      cut += n;
    }
    const run=cut-allowanceA-allowanceB;
    const betweenBends = sections.slice(1,-1);
    const flatRuns = betweenBends.filter(s=>s.axis===0 || s.axis===2);
    const shortestFlat = flatRuns.length ? Math.min(...flatRuns.map(s=>s.n)) : null;
    const shortFlats = flatRuns.filter(s=>s.n<=layout.pitch+EPS).length;
    const planTurns = flatRuns.slice(1).filter((s,i)=>s.direction!==flatRuns[i].direction).length;
    const shortRises = betweenBends.filter(s=>s.axis===1 && s.n<layout.pitch-EPS).length;
    // Divide the measured stock correction equally between the two sides of a bend.
    sections.forEach((section,i)=>{
      section.n+=bendOffset*((i>0?0.5:0)+(i+1<sections.length?0.5:0));
    });
    cut+=bendOffset*(sections.length-1);
    const square = sections.every((s,i) => !i || sections[i-1].axis!==s.axis);
    const cross = String(wire.fromBoard) !== String(wire.toBoard);
    const category = cross ? 'cross' : /^(?:VCC|VDD|\+?5V)/i.test(wire.net) ? 'power' : /^(?:GND|VSS|0V)/i.test(wire.net) ? 'ground' : 'local';
    let distance=0;
    const marks=sections.slice(0,-1).map(s=>mm(distance+=s.n)).join(' · ');
    return {wire,path,sections,run,cut,marks,shortestFlat,shortFlats,shortRises,planTurns,allowanceA,allowanceB,maxY:Math.max(...path.map(p=>p[1])),square,category,
      instructions:sections.map(s=>s.direction+' '+mm(s.n)).join(' → ')};
  }

  function partType(part) {
    const name = String(part.kind || part.label).toLowerCase();
    if (name==='sleeve') return 'sleeve';
    if (/resist|ตัวต้าน/.test(name)) return 'resistor';
    if (/capac|cap|ตัวเก็บ/.test(name)) return 'cap';
    if (/button|switch|ปุ่ม/.test(name)) return 'button';
    if (/led|diode/.test(name)) return 'led';
    if (/module|breakout|header|terminal|mcu|supply|power|connector/.test(name)) return 'board';
    return 'ic';
  }

  function boardTexture(holes) {
    const scale = 17, c = document.createElement('canvas');
    c.width = WIDTH*scale; c.height = DEPTH*scale;
    const ctx = c.getContext('2d');
    ctx.scale(scale,scale);
    const ramp=(z,h,...colors)=>{
      const g=ctx.createLinearGradient(0,z,0,z+h);
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
      return g;
    };
    ctx.fillStyle = ramp(0,55,'#ffffff','#f0f3f6','#fff'); ctx.fillRect(0,0,WIDTH,DEPTH);
    for(const [z,h] of [[7.9,1],[24.9,3.54],[44.7,1]]) {
      ctx.fillStyle=ramp(z,h,'#a3acb6','#d7dce1','#fff');ctx.fillRect(.2,z,WIDTH-.4,h);
    }
    ctx.strokeStyle = '#bbbfb4'; ctx.lineWidth = 0.23; ctx.strokeRect(.2,.2,WIDTH-.4,DEPTH-.4);
    function drawHole(x,z) {
      ctx.fillStyle=ramp(z-.77,1.54,'#a8b1bf','#e0e4e8','#fff');
      ctx.fillRect(x-.77,z-.77,1.54,1.54);
      ctx.fillStyle = '#384453'; ctx.fillRect(x-.44,z-.44,.88,.88);
    }
    function boardText(t,x,z,size,color) {
      ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.font = '600 '+size+'px monospace'; ctx.fillText(t,x,z);
    }
    for (const [s,z] of railRows) {
      const lineZ = z + (s==='+' ? 1.25 : -1.25), color = s==='+'?'#bd3852':'#4667a7';
      ctx.fillStyle = color;
      for (const start of [4.6,85]) ctx.fillRect(start,lineZ,74,.25);
      for (const x of [1.6,162.7]) boardText(s,x,z+.52,1.8,color);
    }
    for (const [s,z] of laneRows) for (const x of [1.6,162.7]) boardText(s,x,z+.55,1.6,'#465046');
    for (let col=1;col<=layout.columns;col++) {
      const x=layout.firstColumnX+(col-1)*layout.pitch;
      if (col===1 || col===63 || col%5===0) {
        for (const z of [10.7,43.55]) boardText(col,x,z,1.6,'#465046');
      }
      if (!holes) {
        for (const [,z] of laneRows) drawHole(x,z);
        if (layout.railColumns.includes(col)) for(const [,z] of railRows) drawHole(x,z);
      }
    }
    if (holes) holes.forEach(p=>drawHole(p[0],p[1]));
    return c;
  }

  function block(x1,z1,x2,z2,bottom,top) {
    return [[x1,top,z1],[x2,top,z1],[x2,top,z2],[x1,top,z2],
            [x1,bottom,z1],[x2,bottom,z1],[x2,bottom,z2],[x1,bottom,z2]];
  }

  const styles = `
    #six-planner{color:#24302d;font:15px/1.52 system-ui,sans-serif;min-width:0;margin:1rem 0}
    #six-planner *{box-sizing:border-box}
    #six-planner h2,#six-planner h3,#six-planner p{margin:0}
    #six-planner .sx-shell,#six-planner .sx-list{background:white;border:1px solid #bdcdc5;border-radius:14px;overflow:hidden;margin:14px 0}
    #six-planner .sx-head,#six-planner .sx-controls,#six-planner .sx-foot,#six-planner .sx-meta,#six-planner .sx-list summary,#six-planner .sx-listtools{padding:12px 18px}
    #six-planner .sx-head{background:#183e37;color:white;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
    #six-planner h2{color:inherit;font-size:clamp(1.15rem,2.7vw,1.55rem);line-height:1.35}
    #six-planner .sx-cal{display:flex;flex-wrap:wrap;align-items:end;gap:10px} #six-planner .sx-cal input{width:5em}
    #six-planner .sx-stats{font-size:.85rem;color:#d7eee4}
    #six-planner .sx-controls,#six-planner .sx-listtools,#six-planner .sx-views,#six-planner .sx-actions,#six-planner .sx-legend{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    #six-planner .sx-controls{border-bottom:1px solid #d4ded8;align-items:end}
    #six-planner label.sx-field{display:grid;gap:3px;font-size:12px;font-weight:650;color:#486059}
    #six-planner input[type=search],#six-planner select,#six-planner button{border:1px solid #acbeb5;border-radius:6px;background:#fff;color:#26443a;padding:6px 9px;font:inherit;font-size:14px;line-height:1.45;min-height:35px;max-width:100%}
    #six-planner button{cursor:pointer;font-weight:600}
    #six-planner button:focus-visible,#six-planner select:focus-visible,#six-planner input:focus-visible,#six-planner summary:focus-visible{outline:3px solid #137659;outline-offset:2px}
    #six-planner button[aria-pressed=true]{background:#245448;border-color:#245448;color:#fff}
    #six-planner button:disabled{opacity:.45;cursor:default}
    #six-planner select.sx-wire{max-width:min(100%,22rem)}
    #six-planner .sx-controls>label{max-width:100%}
    #six-planner .sx-views{justify-content:space-between;padding:9px 14px;background:#f3f6f2}
    #six-planner .sx-stage{position:relative;isolation:isolate;width:100%;height:clamp(330px,56vh,650px);background:#e5ebe6;overflow:hidden;touch-action:none;user-select:none}
    #six-planner .sx-stage svg,#six-planner .sx-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
    #six-planner .sx-stage svg{cursor:grab;touch-action:none}
    #six-planner .sx-stage svg:active{cursor:grabbing}
    #six-planner .sx-stage text{font-family:system-ui,sans-serif;pointer-events:none}
    #six-planner .sx-foot{display:flex;justify-content:space-between;gap:9px;flex-wrap:wrap;border-bottom:1px solid #d9e2dc;font-size:.78rem;color:#4a6259}
    #six-planner .sx-legend span{white-space:nowrap}
    #six-planner .sx-legend i{display:inline-block;width:14px;height:3px;margin:0 4px 3px 0}
    #six-planner .sx-meta{background:#fbfcfa;overflow-wrap:anywhere;font-size:.9rem}
    #six-planner .sx-meta h3{font-size:1rem;color:#193e34}
    #six-planner .sx-note{color:#50635a;font-size:.84rem}
    #six-planner .sx-list summary{cursor:pointer;font-size:1.12rem;font-weight:700;color:#24483d}
    #six-planner .sx-listtools{border-block:1px solid #d4ded8;justify-content:space-between;background:#f5f7f4}
    #six-planner .sx-table{max-height:520px;overflow:auto}
    #six-planner table{border-collapse:collapse;font-size:13px;width:100%;min-width:840px}
    #six-planner th,#six-planner td{text-align:left;padding:7px 9px;border-bottom:1px solid #d8e0da;vertical-align:top;color:#24302d}
    #six-planner thead th{position:sticky;top:0;background:#e7eee7;z-index:1;white-space:nowrap}
    #six-planner tbody tr[aria-current=true]{background:#edf6ec}
    #six-planner .sx-table button{min-height:27px;padding:2px 6px;font-size:13px}
    #six-planner .sx-steps{margin:4px 0 0;line-height:1.7}
    #six-planner .sx-meter{font-variant-numeric:tabular-nums}
    @media(max-width:620px){#six-planner .sx-controls,#six-planner .sx-head,#six-planner .sx-foot,#six-planner .sx-meta{padding:10px}#six-planner .sx-stage{height:360px}#six-planner .sx-controls input,#six-planner .sx-controls select{width:100%}#six-planner .sx-field{flex:1 1 130px}#six-planner .sx-field.sx-wide{flex-basis:200px}}
  `;

  function renderSixPlanner(model, paths) {
    const host = document.getElementById('six-planner');
    if (!host) throw Error('Missing #six-planner');
    if (host.sixDispose) host.sixDispose();
    const boards = model.boards, parts = model.parts || [];
    const wireRadius=window.SIX_WIRE_RADIUS,leadRadius=window.SIX_LEAD_RADIUS;
    const records = model.wires.map((wire,i) => profile(wire,paths[i]));
    const rigid=records.filter(r=>!r.loose), loose=records.filter(r=>r.loose);
    const byId = new Map(records.map(r=>[String(r.wire.id),r]));
    const boardFor = p => boards.find(b=>p[0]>=b.x-EPS && p[0]<=b.x+WIDTH+EPS && p[1]>=b.z-EPS && p[1]<=b.z+DEPTH+EPS)?.id;
    const pinDevices = new Map(), stripDevices=new Map(), boardIds=new Set(boards.map(b=>b.id));
    for (const p of parts) for (const pin of p.pins || []) {
      const key = boardFor([pin.x,pin.z])+'|'+mm(pin.x)+'|'+mm(pin.z);
      const contact = [...new Set([p.id,p.label])].filter(Boolean).concat('ขา '+pin.label).join(' ');
      pinDevices.set(key, contact);
      if (pin.strip) {
        if(!stripDevices.has(pin.strip)) stripDevices.set(pin.strip,[]);
        stripDevices.get(pin.strip).push(contact);
      }
    }
    for (const r of records) {
      const w=r.wire;
      r.fromBoard = w.fromBoard ?? boardFor(w.from);
      r.toBoard = w.toBoard ?? boardFor(w.to);
      r.span=!boardIds.has(r.fromBoard)||!boardIds.has(r.toBoard)?'external':r.fromBoard!==r.toBoard?'cross':'local';
      if(r.span!=='local') r.category=r.span;
      const pairing = [[r.fromBoard,w.from,w.fromStrip],[r.toBoard,w.to,w.toStrip]];
      r.devices=pairing.map(([id,p,strip])=>(stripDevices.get(strip)||[pinDevices.get(id+'|'+mm(p[0])+'|'+mm(p[1]))]).filter(Boolean).join(', '));
      r.search = [w.id,w.net,w.fromLabel,w.toLabel,w.kind,r.fromBoard,r.toBoard,w.fromDevice,w.toDevice,...r.devices].join(' ').toLowerCase();
    }
    const eight = boards.length===8, revision=eight?"x2r2-r4a":"wire22-v7";
    if(eight)window.X2Inspect.mapContacts(model,records);
    const printedNotes = `${revision} · วัดจากปลาย A ไป B หน่วย มม. +X ไปทางเลขคอลัมน์เพิ่ม +Z จาก j ไป a และ +Y ขึ้นจากผิวบอร์ด ระยะตามแนวแกนในแบบใช้ฉนวน Ø 1.30 มม. เผื่อปลายเสียบบอร์ด ${boardLeg} มม. ${eight?'แยกสายลอย USB และ STM32 ออกจากใบตัด':`ปอกเข้าปลอก STM32 ${socketStrip} มม. และเข้าขั้ว USB ${usbStrip} มม.`} ปรับความยาวเนื้อสายต่อมุม ${bendOffset} มม. ทาบสามเส้นตัวอย่างก่อนตัดทั้งชุด`;
    const tight = rigid.filter(r=>r.shortFlats);
    const bendCount = rigid.reduce((sum,r)=>sum+r.sections.length-1,0);
    const mostBends = [...rigid].sort((a,b)=>b.sections.length-a.sections.length).slice(0,3);
    const base = `เดินตามแนวแถวและคอลัมน์ รวม ${bendCount.toLocaleString('en-US')} มุมทั้งชุดเมื่อนับขาเสียบ ตรวจช่วงยกสายได้จากมุมด้านข้าง`;
    const shortest = rigid.filter(r=>r.shortestFlat!==null).sort((a,b)=>a.shortestFlat-b.shortestFlat)[0];
    const lowSteps = rigid.filter(r=>r.shortRises);
    const total = rigid.reduce((s,r)=>s+r.cut,0);
    const crossCount = rigid.filter(r=>r.span==='cross').length;
    const peak = Math.max(...rigid.map(r=>r.maxY));
    const options = boards.map((b,i)=>'<option value="'+i+'">'+esc(b.id)+'</option>').join('');
    host.innerHTML = `<style>${styles}</style><div class="sx-shell">
      <div class="sx-head"><h2>ผังเดินสาย ${boards.length} บอร์ด</h2><span class="sx-stats">${rigid.length} เส้น · ข้ามระหว่างเบรดบอร์ด ${crossCount} เส้น · แกนสายสูงสุด ${mm(peak)} มม. · ผิวฉนวนสูงสุด ${mm(peak+wireRadius)} มม. · ความยาวตัดรวม ${mm(total/1000)} ม.</span></div>
      <div class="sx-controls"><label class="sx-field">ค้นหาสาย เน็ต หรืออุปกรณ์<input data-el="search" type="search" placeholder="เช่น W12, U2, GND" autocomplete="off"></label>
      <label class="sx-field">บอร์ดที่เกี่ยวข้อง<select data-el="board"><option value="">ทุกบอร์ด</option>${options}</select></label>
      <label class="sx-field">เส้นทาง<select data-el="span"><option value="">ทุกสาย</option><option value="cross">ข้ามระหว่างเบรดบอร์ด</option><option value="local">ภายในเบรดบอร์ด</option><option value="external">ต่อโมดูลภายนอก</option></select></label>
      <label class="sx-field sx-wide">เลือกสาย<select data-el="wire" class="sx-wire"></select></label>
      <button type="button" data-act="isolate" aria-pressed="false">แสดงเฉพาะสายที่เลือก</button></div>
      <div class="sx-views"><div class="sx-actions" role="group" aria-label="มุมมอง"><button type="button" data-mode="top" aria-pressed="true">2D ด้านบน</button>
      <button type="button" data-mode="orbit" aria-pressed="false">3D หมุนได้</button><button type="button" data-mode="side" aria-pressed="false">ด้านข้าง X–Y</button>
      <button type="button" data-mode="end" aria-pressed="false">ด้านข้าง Z–Y</button></div>
      <div class="sx-actions"><button type="button" data-act="minus" aria-label="ซูมออก">−</button><button type="button" data-act="plus" aria-label="ซูมเข้า">+</button>
      <button type="button" data-act="focus">ขยายสายที่เลือก</button><button type="button" data-act="reset">พอดีกรอบ</button></div></div>
      <div class="sx-stage" data-el="stage"><svg data-el="scene" role="img" aria-label="ผังอุปกรณ์ จุดเสียบ และแนวเดินสายตามพิกัดจริง"></svg></div>
      <div class="sx-foot"><div class="sx-legend">${Object.entries(labels).map(([k,l])=>'<span><i style="background:'+palette[k]+'"></i>'+l+'</span>').join('')}</div><span data-el="hint"></span></div>
      <div class="sx-meta" data-el="live" hidden></div><div class="sx-meta" data-el="info" aria-live="polite"></div></div>
      <details class="sx-list"><summary>รายการสาย · ตัด ${rigid.length} เส้น${eight?" + สายลอย "+loose.length+" เส้น":""}</summary>
      <div class="sx-meta"><p>${base}</p>${eight?'<p>ตัวอย่างขาไฟ <button data-sample="W101">W101 · VCC</button> <button data-sample="W20">W20 · GND</button> และ <button data-sample="W193">W193 · IN_10 เข้า OR</button></p>':'<p>ดูแนวใหม่ <button type="button" data-sample="W194">W194 · หลบ C-IN</button> <button type="button" data-sample="W80">W80 · ไฟเข้า</button> <button type="button" data-sample="W130">W130 · D0</button> <button type="button" data-sample="W230">W230 · ข้าม W235</button></p><p>ดูตัวอย่าง <button type="button" data-sample="W172">W172 · ตรงตามแถว b</button> <button type="button" data-sample="W97">W97 · ตรงขึ้นรางบวก</button> <button type="button" data-sample="W209">W209 · สัญญาณ PULSE</button></p>'}<p class="sx-note">${printedNotes}</p></div>
      <details class="sx-meta"><summary>สายที่ควรทาบก่อนตัด</summary>
      <p>สายที่มีมุมมากที่สุด ${mostBends.map(r=>`<button type="button" data-sample="${r.wire.id}">${r.wire.id} · ${r.sections.length-1} มุม</button>`).join(' ')}</p>
      ${tight.length ? `<p>มีช่วงราบระหว่างมุมยาวไม่เกิน 2.54 มม. ${tight.map(r=>`<button type="button" data-sample="${r.wire.id}">${r.wire.id}</button>`).join(' ')}</p>` : ''}
      ${shortest ? `<p>ช่วงราบสั้นที่สุด <button type="button" data-sample="${shortest.wire.id}">${shortest.wire.id} · ${mm(shortest.shortestFlat)} มม.</button></p>` : ''}
      ${lowSteps.length ? `<details><summary>ช่วงยกสั้นกว่าหนึ่งช่อง (2.54 มม.) ใน ${lowSteps.length} เส้น</summary><p>${lowSteps.map(r=>`<button type="button" data-sample="${r.wire.id}">${r.wire.id}</button>`).join(' ')}</p></details>` : ''}
      <p>เลือกสายแล้วเปิดมุมด้านข้างเพื่อดูจุดยกข้ามสาย ทาบลวดม้วนที่จะใช้กับรู A/B ก่อนดัด</p></details>
      <details class="sx-meta"><summary>ลองดัด 3 เส้นและปรับใบตัดตามสายจริง</summary>
      ${eight?'<p>ลองทาบ <button data-sample="W3">W3 สะพานกลาง</button> <button data-sample="W101">W101 ข้าง IC</button> และ <button data-sample="W271">W271 ข้ามรอยต่อ</button>':'<p>เลือก <button type="button" data-sample="W9">W9 สะพานราง 3 ช่อง</button> <button type="button" data-sample="W193">W193 ออกจากข้างไอซี</button> <button type="button" data-sample="W75">W75 ข้ามรอยต่อ L1–R1</button> ดูรู A/B และจุดดัดของแต่ละเส้นด้านบน'}</p>
      <p>เริ่มด้วยลวดแกนเดี่ยว 22 AWG วัดฉนวนรวม หากเกิน 1.30 มม. ให้ตรวจระยะเบียดใหม่ ลองเสียบขาให้สุดพอดีโดยฉนวนอยู่ใกล้ผิวบอร์ด วัดความลึกจริง และทาบสายกับรูทั้งสองโดยไม่ดึงปลาย</p>
      <p>วัดความยาวลวดก่อนดัดตัวอย่างที่พอดี เทียบกับความยาวในแบบหลังใส่ค่าปลายจริง ส่วนต่างหารจำนวนมุมเป็นค่าชดเชยต่อมุม (+ เมื่อต้องใช้ลวดยาวขึ้น) ตรวจซ้ำกับทั้งสามเส้น ตัวเลขด้านล่างเริ่มจากค่าประมาณ รูปวงจรใช้พิกัดเดิม</p>
      <form method="get" class="sx-cal"><label>ขาเสียบบอร์ด (มม.) <input type="number" name="leg" min="1" max="12" step="0.01" required value="${boardLeg}"></label>
      <label ${eight?"hidden":""}>ปอกเข้า STM32 (มม.) <input type="number" name="socket" min="1" max="10" step="0.01" required value="${socketStrip}"></label>
      <label ${eight?"hidden":""}>ปอกเข้า USB (มม.) <input type="number" name="usb" min="1" max="12" step="0.01" required value="${usbStrip}"></label>
      <label>ชดเชยต่อมุม (มม.) <input type="number" name="bend" min="-0.5" max="0.5" step="0.01" required value="${bendOffset}"></label>
      <button>คำนวณใบตัดและ CSV</button></form><p>CSV ที่ดาวน์โหลดจากรายการด้านล่างใช้ค่าที่เลือก ส่วนไฟล์ CSV สำเร็จรูปใช้ค่าเริ่มต้น</p></details>
      <div class="sx-listtools"><span data-el="count" class="sx-meter"></span><div class="sx-actions"><button type="button" data-act="csv">ดาวน์โหลด CSV ทุกสาย</button>
      <button type="button" data-act="print">พิมพ์รายการทุกสาย</button></div></div>
      <div class="sx-table"><table><thead><tr><th>ต่อแล้ว</th><th>สาย / เน็ต</th><th>ต้นทาง → ปลายทาง</th><th>ตัด (มม.)</th><th>ช่วงดัดจากต้นทาง (มม.)</th></tr></thead><tbody data-el="rows"></tbody></table></div></details>`;
    const el = Object.fromEntries([...host.querySelectorAll('[data-el]')].map(n=>[n.dataset.el,n]));
    const action = key => host.querySelector('[data-act="'+key+'"]');
    // Completion marks refer to this layout's W numbers and sockets.
    const storageKey=eight?'lagus3-eight-x2r2-r4a':'lagus3-six-physical-wire22-v7';
    // Retain the old list, but ask for a fresh check where the cut or bends changed.
    const previousKey=eight?'lagus3-eight-wire22-8f':'lagus3-six-physical-wire22-v6';
    const revised=new Set(window.SIX_REVISED_WIRES);
    // Recheck the union of all edits since the saved layout, including skipped releases.
    const rechecks=new Map([[storageKey,new Set()],...(eight?[
      ['lagus3-eight-x2r2-3112',new Set(window.X2_R4_RECHECK)],
      ['lagus3-eight-x2r2-2412',new Set(window.X2_RECHECK)],
      ['lagus3-eight-x2r2',new Set([...window.X2_RECHECK_2412,...window.X2_RECHECK])]
    ]:[]),[previousKey,revised]]);
    let done = new Set(), review=[];
    try {
      const source=[...rechecks.keys()].find(k=>localStorage.getItem(k)!==null);
      const marks=source ? JSON.parse(localStorage.getItem(source)) : [];
      const recheck=rechecks.get(source);
      for(const id of marks) {
        if(!byId.has(id)) continue;
        if(recheck.has(id)) review.push(id);
        else done.add(id);
      }
    } catch {}
    let showLoose=true, mode='top', selected='', matches=records, visible=new Set(records), isolate=false;
    let yaw=-.39, pitch=1.18, magnification=1, panX=0, panY=0, frame=0, web=null, disposed=false;
    let basis, viewW, viewH, fitScale, scale, center, minX,maxX,minV,maxV;
    const textures = new Map();
    const boardGeometry = boards.map((b,i)=>{
      const physical = Array.isArray(model.holes) ? model.holes.filter(h=>h.board===b.id && Number.isFinite(h.x) && Number.isFinite(h.z)) : [];
      const holes = physical.length===830 ? physical.map(h=>[h.x-b.x,h.z-b.z]) : null;
      // A board can share the same texture when its full socket grid is identical.
      const key = holes ? JSON.stringify(holes.map(p=>p.map(v=>px(v)))) : 'standard-830';
      if (!textures.has(key)) {const canvas=boardTexture(holes);textures.set(key,{canvas,url:canvas.toDataURL(),i:textures.size});}
      return {...b, tex:textures.get(key), corners:block(b.x,b.z,b.x+WIDTH,b.z+DEPTH,-4,0), i};
    });
    const sleeves=(model.obstacles||[]).filter(o=>String(o.id).startsWith('socket-')).map(o=>({...o,kind:'sleeve',label:o.id.slice(7)}));
    const partGeometry = [...parts,...sleeves].map(p=>{
      const x1=Math.min(p.x1,p.x2),x2=Math.max(p.x1,p.x2),z1=Math.min(p.z1,p.z2),z2=Math.max(p.z1,p.z2),mount=p.standoff||0,h=(p.height ?? 4)+mount;
      const type=partType(p),color=type==='led'?(p.id==='LED-N'?'#198653':'#1269b4'):partColors[type],corners=block(x1,z1,x2,z2,mount||.3,h);
      const pins=(p.pins||[]).filter(pin=>Number.isFinite(pin.x)&&Number.isFinite(pin.z)).map(pin=>({
        ...pin, path:window.sixLeadPath(p,pin)
      }));
      return {...p,type,color,corners,pins,x1,x2,z1,z2,h};
    });
    const fixedPoints = [...boardGeometry.flatMap(b=>b.corners),...partGeometry.flatMap(p=>[...p.corners,...p.pins.map(pin=>pin.path[0])]),...records.flatMap(r=>r.path)];
    const extrema = [0,1,2].map(j=>[Math.min(...fixedPoints.map(p=>p[j])),Math.max(...fixedPoints.map(p=>p[j]))]);
    center=extrema.map(([a,b])=>(a+b)/2);

    function axes() {
      const angle=mode==='orbit'?yaw:mode==='end'?Math.PI/2:0;
      const elevation=mode==='orbit'?pitch:mode==='top'?Math.PI/2:0;
      const c=Math.cos(angle),s=Math.sin(angle),u=Math.cos(elevation),v=Math.sin(elevation);
      return [[c,0,s],[-s*v,-u,c*v],[-s*u,v,c*u]];
    }
    const dot=(point,axis)=>point[0]*axis[0]+point[1]*axis[1]+point[2]*axis[2];
    function project(p) {return [viewW/2+panX+(dot(p,basis[0])-(minX+maxX)/2)*scale,viewH/2+panY+(dot(p,basis[1])-(minV+maxV)/2)*scale];}
    const depth=p=>dot(p,basis[2]);
    function calibrate() {
      viewW=Math.max(el.stage.clientWidth,1);viewH=Math.max(el.stage.clientHeight,1);basis=axes();
      const bounds = [];
      for(const x of extrema[0]) for(const y of extrema[1]) for(const z of extrema[2]) bounds.push([x,y,z]);
      const uu=bounds.map(p=>dot(p,basis[0])), vv=bounds.map(p=>dot(p,basis[1]));
      minX=Math.min(...uu);maxX=Math.max(...uu);minV=Math.min(...vv);maxV=Math.max(...vv);
      fitScale=Math.min((viewW-34)/Math.max(maxX-minX,1),(viewH-40)/Math.max(maxV-minV,1));scale=fitScale*magnification;
    }
    const pts=arr=>arr.map(p=>project(p).map(px).join(',')).join(' ');
    const pathD=arr=>arr.map((p,i)=>(i?'L':'M')+project(p).map(px).join(' ')).join('');
    const dotAt=(p,r,fill,stroke='none')=>{const [x,y]=project(p);return '<circle cx="'+px(x)+'" cy="'+px(y)+'" r="'+px(r)+'" fill="'+fill+'" stroke="'+stroke+'"/>';};
    function labelAt(p,s,size,fill,halo,anchor='middle',dy=0) {
      const [x,y]=project(p);
      return '<text x="'+px(x)+'" y="'+px(y+dy)+'" text-anchor="'+anchor+'" font-size="'+px(size)+'" font-weight="700" fill="'+fill+'" stroke="'+halo+'" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke">'+esc(s)+'</text>';
    }
    const defs='<defs><linearGradient id="dip" x2="0" y2="1"><stop stop-color="#414550"/><stop offset=".12" stop-color="#292d36"/><stop offset=".9" stop-color="#161a24"/><stop offset="1" stop-color="#2f3440"/></linearGradient>'+[...textures.values()].map(t=>'<image id="sx-board-tex-'+t.i+'" href="'+t.url+'" width="165" height="55"/>').join('')+'</defs>';
    el.scene.innerHTML=defs+'<g data-drawing=""></g><g data-live-markers="" pointer-events="none"></g>';
    const drawing=el.scene.querySelector('[data-drawing]'),liveLayer=el.scene.lastElementChild;
    const lightSpecs=[['LED-N','ledN','#43eb95'],['LED-C','ledC','#51d5ff'],['STM32','clk','#ffdc52'],['MORSE','morse','#ffaf5b'],['RST','reset','#f6a9da']];
    const liveMarkers=lightSpecs.flatMap(([id,key,color])=>{
      const p=partGeometry.find(part=>part.id===id);
      if(!p)return [];
      const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');
      circle.setAttribute('data-signal',key);circle.setAttribute('stroke','#24372c');circle.setAttribute('stroke-width','1');
      liveLayer.appendChild(circle);
      return [{circle,key,color,pos:[id==='STM32'?p.x2-3:(p.x1+p.x2)/2,p.h+.25,(p.z1+p.z2)/2],radius:id==='STM32'?1:1.35}];
    });
    let inspection=null, bench=null, playback=null, studio=null, accentNets=new Set(), pinSpot=null;
    function refreshLive() {
      liveLayer.setAttribute('visibility',(bench||playback)?'visible':'hidden');
      if(!bench&&!playback)return;
      for(const marker of liveMarkers) {
        const active=Boolean((playback||bench)[marker.key]);
        marker.circle.setAttribute('data-on',String(active));marker.circle.setAttribute('fill',active?marker.color:'#626b65');
      }
      if(playback)return;
      const readings=['CLK '+Number(bench.clk),'MORSE '+Number(bench.morse),'RST_N '+Number(!bench.reset),'LED_N '+Number(bench.ledN),'LED_C '+Number(bench.ledC)];
      if(Number.isInteger(bench.state))readings.push('S'+bench.state);
      const msg='วงจรจำลอง · '+readings.join('   ·   ');
      if(el.live.textContent!==msg)el.live.textContent=msg;
      el.live.hidden=false;
    }
    window.update3DLeds=(n,c,clk,key)=>{
      bench={...bench,ledN:n,ledC:c,clk,morse:key};refreshLive();
    };
    window.update3DLiveFlow=snap=>{
      bench={...snap,reset:!snap.resetN};refreshLive();
    };
    if(typeof window.benchSignals==='function') window.update3DLiveFlow(window.benchSignals());
    function boxFaces(corners,topColor,sideColor) {
      const faces=[];
      for (let i=0;i<4;i++) {
        const j=(i+1)%4;
        const indices=[i,j,j+4,i+4];
        faces.push({depth:indices.reduce((v,k)=>v+depth(corners[k]),0)/4,svg:'<polygon points="'+pts(indices.map(k=>corners[k]))+'" fill="'+sideColor+'" stroke="#5e6b63" stroke-width=".45"/>'});
      }
      faces.sort((a,b)=>a.depth-b.depth);
      return faces.map(f=>f.svg).join('')+'<polygon points="'+pts(corners.slice(0,4))+'" fill="'+topColor+'" stroke="#536058" stroke-width=".55"/>';
    }
    function drawBoard(b) {
      const o=project(b.corners[0]),x=project(b.corners[1]),z=project(b.corners[3]);
      const matrix=[(x[0]-o[0])/WIDTH,(x[1]-o[1])/WIDTH,(z[0]-o[0])/DEPTH,(z[1]-o[1])/DEPTH,...o].map(v=>v.toFixed(5)).join(' ');
      return boxFaces(b.corners,'#f5f5ec','#c2c7bd')+((mode==='side'||mode==='end')?'':'<use href="#sx-board-tex-'+b.tex.i+'" transform="matrix('+matrix+')"/>');
    }
    function partDetails(p) {
      const out=[], h=p.h+.04, dx=p.x2-p.x1, dz=p.z2-p.z1;
      if (p.type==='resistor') {
        for (const [i,c] of resistorBands(p).entries()) {
          const t=.24+i*.15, x=p.x1+dx*t,z=p.z1+dz*t;
          const endpoints=dx>dz?[[x,h,p.z1],[x,h,p.z2]]:[[p.x1,h,z],[p.x2,h,z]];
          out.push('<path d="'+pathD(endpoints)+'" fill="none" stroke="'+c+'" stroke-width="'+px(Math.max(.6,scale*.3))+'"/>');
        }
      } else if (p.type==='ic' && dx>4 && dz>2) {
        out.push(dotAt([p.x1+1.25,h,p.z2-1.15],Math.max(.9,scale*.46),'#c5c9bd'));
      }
      return out.join('');
    }
    function drawPart(p) {
      const pins=p.pins.map(pin=>'<path d="'+pathD(pin.path)+'" fill="none" stroke="#747c76" stroke-width="'+px(Math.max(.5,scale*2*leadRadius))+'"/>').join('');
      if(p.type==='led'&&mode==='top'){
          const center=[(p.x1+p.x2)/2,p.h,(p.z1+p.z2)/2];
          return pins+dotAt(center,2.8*scale,p.color,'#294d50')+dotAt(center,2.2*scale,p.color,'#ffffff75');
        }
        const dip=p.type==='ic';
      const body=boxFaces(p.corners,dip?'url(#dip)':p.color,'#49534c');
      const notch=dip&&mode==='top'?dotAt([p.x1+.35,p.h,(p.z1+p.z2)/2],1.1*scale,'#090e17','#454853'):'';
      return pins+body+notch+partDetails(p);
    }
    const wireColor=r=>eight?window.X2Inspect.color(r.wire.net):r.wire.net==='CLK_4HZ'?'#bd8300':r.wire.net==='GND'?palette.ground:r.wire.net==='VCC'?palette.power:palette[r.category];
    function wireSvg(r,active,context) {
      const color=active?'#164de5':wireColor(r), width=Math.max(active?2.7:.75,scale*2*wireRadius);
      const base='<path data-w="'+esc(r.wire.id)+'" d="'+pathD(r.path)+'" fill="none" stroke="'+color+'" stroke-width="'+px(width)+'" stroke-opacity="'+(context?.14:.88)+'" stroke-linecap="round" stroke-linejoin="round"/>';
      if(active&&scale>4)return base+'<path d="'+pathD(r.path)+'" fill="none" stroke="#90beff" stroke-width="'+px(width*.21)+'" stroke-linejoin="round" opacity=".55"/>';
      return base;
    }
    // The dashed bands represent connected spring strips. They never enter the cut list.
    function terminalOverlay(r){
      const ends=[r.path[0],r.path.at(-1)], ids=[r.wire.fromLabel,r.wire.toLabel];
      const coords=ends.map(project), path=r.path.map(project);
      const sizes=[],bands=[],tags=[], dots=[];
      const bodies=partGeometry.filter(t=>t.type==='ic').map(p=>{
        const v=p.corners.map(project);
        return [Math.min(...v.map(q=>q[0])),Math.min(...v.map(q=>q[1])),
          Math.max(...v.map(q=>q[0])),Math.max(...v.map(q=>q[1]))];
      });
      const overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*
        Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
      for(const [i,[x,y]] of coords.entries()){
        const strip=r.terminals[i].strip, m=strip.match(/^([LR][1-4])\/(a-e|f-j)(\d+)$/);
        if(m && mode==='top' && scale>=2.15){
          const b=boards.find(o=>o.id===m[1]);
          const z=m[2]==='a-e'?layout.rows.e:layout.rows.j;
          const cx=b.x+layout.firstColumnX+layout.pitch*(+m[3]-1);
          const bounds=[[-1.07,-1.07],[1.07,-1.07],[1.07,11.23],[-1.07,11.23]].map(([dx,dz])=>[cx+dx,.03,b.z+z+dz]);
          bands.push(`<polygon data-terminal-strip="${strip}" points="${pts(bounds)}" stroke="#007466" stroke-width="1.5" stroke-dasharray="4 2" fill="#18bf92" fill-opacity=".18" stroke-linejoin="round"/>`);
        }
        const radius=between(scale*.69,4.3,10);
        dots.push(dotAt(ends[i],radius+1.1,'white','#143c9f'),dotAt(ends[i],radius-.9,'#134ce2'));
        if(x<-3||y<-3||x>viewW+3||y>viewH+3)continue;
        const tag=(i?'B':'A')+'   '+ids[i];
        const wid=Math.max(64,tag.length*7.4+15),H=24;
        // Prefer labels beside the terminal. Penalize screen edges, the wire,
        // the other terminal, its tag, and IC bodies in that order.
        const other=coords[1-i], choices=[];
        for(const [u,v] of [[1,-1],[-1,-1],[1,1],[-1,1],[1,0],[-1,0],[0,-1],[0,1]]){
          const cx=between(x+u*(wid/2+18),wid/2+5,viewW-wid/2-5);
          const cy=between(y+v*33,H/2+4,viewH-H/2-4);
          const rect=[cx-wid/2,cy-H/2,cx+wid/2,cy+H/2];
          let cost=choices.length*1.4;
          for(const box of bodies)cost+=overlap(rect,box)*.2;
          for(const box of sizes)cost+=overlap(rect,box)*60;
          for(const [a,b] of [other,[x,y]])cost+=overlap(rect,[a-radius,b-radius,a+radius,b+radius])*90;
          for(let j=1;j<path.length;j++){
            const [a,b]=path[j-1],[c,d]=path[j];
            const n=Math.min(40,Math.ceil(Math.hypot(a-c,b-d)/9));
            for(let k=0;k<n;k++){
              const xx=a+(c-a)*k/n,yy=b+(d-b)*k/n;
              if(xx>rect[0]-3&&xx<rect[2]+3&&yy>rect[1]-3&&yy<rect[3]+3)cost+=31;
            }
          }
          choices.push({cx,cy,rect,cost});
        }
        const {cx,cy,rect}=choices.sort((a,b)=>a.cost-b.cost)[0];
        sizes.push(rect);
        tags.push(`<g data-terminal-tag="${i?'B':'A'}" pointer-events="none">
          <path d="M${x} ${y} L${cx} ${cy}" stroke="white" stroke-width="4"/>
          <path d="M${x} ${y} L${cx} ${cy}" stroke="#133985" stroke-width="1.5"/>
          <rect x="${rect[0]}" y="${rect[1]}" width="${wid}" height="24" rx="5" fill="#102e5c" stroke="white" stroke-width="1.25"/>
          <text x="${cx}" y="${cy+4.3}" font-weight="700" font-size="12.2" fill="#fff" text-anchor="middle">${esc(tag)}</text></g>`);
      }
      return bands.join('')+wireSvg(r,true,false)+tags.join('')+dots.join('');
    }
    function selectedOverlay(r) {
      const a=r.path[0],b=r.path[r.path.length-1], out=[];
      for(const [p,tag] of [[a,'A'],[b,'B']]) {
        out.push(dotAt(p,between(scale*.68,4.2,10),'#164de5','white'));
        const desc=tag==='A'?r.wire.fromLabel:r.wire.toLabel;
        out.push(labelAt(p,(eight && ['W268','W270'].includes(r.wire.id) ? (tag==='A'?'ขา K ·':'B') : tag)+'  '+desc,13,'#003bcc','white','middle',tag==='A'?-18:26));
      }
      return out.join('');
    }
    function diagramLabels() {
      const out=[];
      for(const b of boardGeometry) out.push(labelAt([b.x+2.4,.03,b.z+27.8],b.id,between(scale*2.3,9,16),'#123b2e','#f3f5e9','start'));
      if (mode==='side'||mode==='end') return out.join('');
      for(const p of partGeometry) {
        const c=[(p.x1+p.x2)/2,p.h+.16,(p.z1+p.z2)/2];
        if(eight && p.type==='sleeve' && p.label==='5V') c[2]-=3;
        if(eight && p.type==='sleeve' && p.label==='GND') c[2]+=3;
        if (p.type==='ic' || p.type==='board' || p.type==='led' || scale>3) {
          const label = p.type==='cap' && scale>=8 ? capacitorLabels[p.id] : p.type==='led'?p.id.slice(-1):null;
          out.push(labelAt(c,label || (p.type==='sleeve'?p.label:p.id || p.label),between(scale*1.95,6.5,16),'#fff','#253c34','middle',p.type==='led'?Math.max(14,Math.min(24,scale*1.8)):2));
        }
        if (scale>=6 && p.type==='ic' && (mode==='top'||pitch>.6)) out.push(labelAt(c,p.label,between(scale,8,12),'#eee','#18222f','middle',15));
        if (scale>=8 || (eight && p.type==='led' && scale>=5)) for(const pin of p.pins) {
          const t=pin.label ?? ''; if (!t) continue;
          if(eight && p.type==='led'){
            const offset=t==='K'?-0.32:0.32;
            out.push(labelAt([pin.x+offset,p.h+.20,pin.z],t,between(scale,8,12),'#fff',t==='K'?'#172a3d':'#a52520','middle',-Math.max(4,scale*.25)));
            continue;
          }
          out.push(labelAt([pin.x,.15,pin.z],t,between(scale*.85,7,11),'#2e4036','#fff','middle',-3));
        }
      }
      return out.join('');
    }
    function startWebGL() {
      if (web!==null || !window.THREE) return;
      const T=window.THREE;
      let renderer;
      try { renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'}); } catch { web=false;return; }
      const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,6000),resources=new Set();
      scene.add(new T.HemisphereLight(0xffffff,0xc5d1df,1.8));
      const sun=new T.DirectionalLight(0xffffff,2.25);sun.position.set(-60,170,90);scene.add(sun);
      const materials=new Map(),boardMaps=new Map(),meshes=new Map();
      function material(color) {
        if (!materials.has(color)) {
          const m=new T.MeshPhongMaterial({color,shininess:35,specular:0x414141});materials.set(color,m);resources.add(m);
        }
        return materials.get(color);
      }
      function mesh(g,m,x=0,y=0,z=0) {
        resources.add(g);const o=new T.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o;
      }
      function cube(x1,y1,z1,x2,y2,z2,m) {
        return mesh(new T.BoxGeometry(Math.max(.1,x2-x1),Math.max(.1,y2-y1),Math.max(.1,z2-z1)),m,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2);
      }
      // Merge each wire's straight sections into one draw call per physical wire.
      function tubeGeometry(path,radius) {
        const pos=[],segments=8;
        for (let i=1;i<path.length;i++) {
          const a=new T.Vector3(...path[i-1]),b=new T.Vector3(...path[i]);
          const axis=new T.Vector3().subVectors(b,a);
          if (axis.lengthSq()<EPS*EPS) continue;
          axis.normalize();
          const u=new T.Vector3().crossVectors(axis,Math.abs(axis.y)>.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize();
          const v=new T.Vector3().crossVectors(axis,u);
          const ring=[];
          for(let j=0;j<segments;j++) {
            const ang=j*2*Math.PI/segments;
            ring.push(u.clone().multiplyScalar(Math.cos(ang)*radius).addScaledVector(v,Math.sin(ang)*radius));
          }
          for(let j=0;j<segments;j++) {
            const k=(j+1)%segments;
            const aj=a.clone().add(ring[j]),ak=a.clone().add(ring[k]),bj=b.clone().add(ring[j]),bk=b.clone().add(ring[k]);
            for(const q of [aj,ak,bk, aj,bk,bj, a,ak,aj, b,bj,bk]) pos.push(q.x,q.y,q.z);
          }
        }
        const geom=new T.BufferGeometry();
        geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.computeVertexNormals();return geom;
      }
      for(const b of boardGeometry) {
        cube(b.x,-4,b.z,b.x+WIDTH,-.03,b.z+DEPTH,material('#b6bfb7'));
        if (!boardMaps.has(b.tex)) {
          const map=new T.CanvasTexture(b.tex.canvas);map.colorSpace=T.SRGBColorSpace;
          map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());resources.add(map);
          const m=new T.MeshBasicMaterial({map});resources.add(m);boardMaps.set(b.tex,m);
        }
        const face=mesh(new T.PlaneGeometry(WIDTH,DEPTH),boardMaps.get(b.tex),b.x+WIDTH/2,0,b.z+DEPTH/2);
        face.rotation.x=-Math.PI/2;
      }
      for(const p of partGeometry) {
        const side=material('#49534c'),top=material(p.color);
        const x=(p.x1+p.x2)/2,z=(p.z1+p.z2)/2;
        if(p.type==='led'||p.id==='C-IN'){
          const led=p.type==='led',radius=led?2.2:(p.x2-p.x1)/2;
          const mat=material(led?(p.id==='LED-N'?'#259552':'#156ac7'):'#263c4d');
          const cap=led?radius:0, bottom=p.standoff||1;
          mesh(new T.CylinderGeometry(radius,radius,p.h-cap-bottom,32),mat,x,(p.h-cap+bottom)/2,z);
          if(led)mesh(new T.SphereGeometry(radius,20,10,0,Math.PI*2,0,Math.PI/2),mat,x,p.h-cap,z);
          else mesh(new T.CylinderGeometry(2.28,2.28,.06,20),material('#b7bdcc'),x,p.h,z);
        }else if(p.type==='button'){
          cube(p.x1,.3,p.z1,p.x2,p.h-1,p.z2,material('#a4abb6'));
          mesh(new T.CylinderGeometry(1.85,2,1,20),material('#263241'),x,p.h-.5,z);
        }else if(p.id==='STM32'){
          cube(p.x1,.3,p.z1,p.x2,2,p.z2,material('#155891'));
          cube(p.x1,2,z-4,p.x1+6,4.9,z+4,material('#c6cdd5'));
          const chip=cube(x-4,2,z-4,x+4,4.6,z+4,material('#172133'));chip.rotation.y=Math.PI/4;
          for(const row of [p.z1+1.7,p.z2-1.7])for(let i=0;i<20;i++)
            mesh(new T.CylinderGeometry(.62,.62,.15,8),material('#e7bb65'),p.x1+2+2.54*i,2.1,row);
        }else{
          cube(p.x1,.3,p.z1,p.x2,p.h,p.z2,[side,side,top,side,side,side]);
          if(p.type==='ic'){
            const notch=mesh(new T.CircleGeometry(1.15,16,-Math.PI/2,Math.PI),material('#0a1320'),p.x1,p.h+.04,z);
            notch.rotation.x=-Math.PI/2;
          }
        }
        for(const pin of p.pins) mesh(tubeGeometry(pin.path,leadRadius),material('#858e87'));
        if (p.type==='ic' && p.x2-p.x1>4 && p.z2-p.z1>2) {
          const disk=mesh(new T.CircleGeometry(.46,12),material('#d5d9c9'),p.x1+1.25,p.h+.04,p.z2-1.15);
          disk.rotation.x=-Math.PI/2;
        }
        if (p.type==='resistor') {
          const dx=p.x2-p.x1,dz=p.z2-p.z1;
          resistorBands(p).forEach((col,i)=>{
            const t=.24+i*.15,x=p.x1+t*dx,z=p.z1+t*dz;
            if(dx>dz) cube(x-.13,p.h,p.z1,x+.13,p.h+.04,p.z2,material(col));
            else cube(p.x1,p.h,z-.13,p.x2,p.h+.04,z+.13,material(col));
          });
        }
      }
      Object.values(palette).concat(['#bd8300','#c5cfc2','#164de5']).forEach(material);
      for(const r of records) meshes.set(r,mesh(tubeGeometry(r.path,wireRadius),material(wireColor(r))));
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
      renderer.domElement.setAttribute('aria-hidden','true');
      el.stage.insertBefore(renderer.domElement,el.scene);
      web={renderer,scene,camera,resources,meshes,materials,width:0,height:0};
      renderer.domElement.addEventListener('webglcontextlost',event=>{
        event.preventDefault();releaseWebGL();web=false;schedule();
      },{once:true});
    }
    function releaseWebGL() {
      if (!web) return;
      for(const obj of web.resources) obj.dispose();
      web.renderer.dispose();web.renderer.domElement.remove();web=null;
    }
    function inView(r) {
      return visible.has(r) && (String(r.wire.id)===selected || (!isolate && (!r.loose||showLoose)));
    }
    function paintWebGL() {
      if (mode==='orbit') startWebGL();
      if (!web) return false;
      web.renderer.domElement.hidden=mode!=='orbit';web.renderer.domElement.style.display=mode==='orbit'?'block':'none';
      if(mode!=='orbit') return false;
      const {renderer,camera,scene,meshes,materials}=web;
      if(web.width!==viewW || web.height!==viewH) {renderer.setSize(viewW,viewH,false);web.width=viewW;web.height=viewH;}
      const hw=viewW/(2*scale), hh=viewH/(2*scale);
      camera.left=-hw;camera.right=hw;camera.top=hh;camera.bottom=-hh;
      const aim=center.map((v,j)=>v-basis[0][j]*panX/scale-basis[1][j]*panY/scale);
      camera.position.set(...aim.map((v,j)=>v+basis[2][j]*1200));camera.up.set(...basis[1].map(v=>-v));
      camera.lookAt(...aim);camera.updateProjectionMatrix();
      for(const [r,m] of meshes) {
        const active=String(r.wire.id)===selected;
        m.visible=inView(r);
        m.material=materials.get(active?'#164de5':selected?'#c5cfc2':wireColor(r));
      }
      renderer.render(scene,camera);return true;
    }
    function paint() {
      frame=0;if(disposed || !el.stage.isConnected) return;
      calibrate();
      inspection?.refresh(playback && [viewW,viewH,panX,panY,yaw,pitch,scale,mode,showLoose].join(','));
      el.scene.setAttribute('viewBox','0 0 '+viewW+' '+viewH);
      const gl=paintWebGL(), out=[];
      if (!gl) {
        for(const b of [...boardGeometry].sort((a,b)=>depth(a.corners[0])-depth(b.corners[0]))) out.push(drawBoard(b));
        // Compare component and wire segment depths in each view. Each segment keeps its own physical height.
        const layers=[];
        for(const p of partGeometry) layers.push({d:depth([(p.x1+p.x2)/2,p.h,(p.z1+p.z2)/2]),markup:drawPart(p)});
        for(const r of matches) {
          const active=String(r.wire.id)===selected;
          if (active || !inView(r)) continue;
          for(let i=1;i<r.path.length;i++) {
            const p0=r.path[i-1],p1=r.path[i];
            layers.push({d:(depth(p0)+depth(p1))/2,markup:wireSvg({...r,path:[p0,p1]},false,Boolean(selected))});
          }
        }
        layers.sort((a,b)=>a.d-b.d);out.push(...layers.map(l=>l.markup));
      }
      out.push(diagramLabels());
      const r=byId.get(selected);
      if(r && visible.has(r)) out.push(eight?terminalOverlay(r):wireSvg(r,true,false)+selectedOverlay(r));
      if(pinSpot)out.push(dotAt([pinSpot.x,0,pinSpot.z],6,'#ffb300','#052957'));
      for(const r of matches)if(accentNets.has(r.wire.net) && inView(r)){
        out.push('<path class="sx-flow" data-net="'+esc(r.wire.net)+'" d="'+pathD(r.path)+'" stroke-width="'+Math.max(2,scale*1.25)+'" />');
      }
      if(studio)studio.zoom(magnification);
      const gridLengths=[.5,1,2,5,10,20,50,100],scaleBar=gridLengths.filter(v=>v*scale<80).at(-1)||.5;
      const x=15,y=viewH-15;
      out.push('<path d="M'+x+' '+(y-3)+'v3h'+px(scaleBar*scale)+'v-3" stroke="#2e463a" stroke-width="1.5" fill="none"/><text x="'+x+'" y="'+(y-7)+'" fill="#294439" font-size="11" stroke="#edf1ec" stroke-width="3" paint-order="stroke">'+mm(scaleBar)+' มม.</text>');
      drawing.innerHTML=out.join('');
      for(const marker of liveMarkers) {
        const [cx,cy]=project(marker.pos);
        marker.circle.setAttribute('cx',px(cx));marker.circle.setAttribute('cy',px(cy));
        marker.circle.setAttribute('r',px(between(marker.radius*scale,1.75,12)));
      }
      refreshLive();
      el.hint.textContent=mode==='orbit'?'ลากเพื่อหมุน · Shift + ลากเพื่อเลื่อน · จีบสองนิ้วหรือหมุนล้อเพื่อซูม':'ลากเพื่อเลื่อน · จีบสองนิ้วหรือหมุนล้อเพื่อซูม · แตะสายเพื่อดูจุดเสียบ';
    }
    function schedule() {if(!frame && !disposed) frame=requestAnimationFrame(paint);}
    function updateToolbar() {
      const r=byId.get(selected);
      action('isolate').disabled=!r; action('focus').disabled=!r;
      action('isolate').setAttribute('aria-pressed',String(isolate));
      host.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
      el.info.innerHTML=r?.loose ? `<h3>${r.wire.id} · สายลอย</h3><p>${esc(r.wire.fromLabel)} ↔ ${esc(r.wire.toLabel)}</p><p>${r.instructions}</p>` : r?'<h3>'+esc(r.wire.id)+' · '+esc(r.wire.net)+'</h3><p><b>A</b> '+esc(r.wire.fromLabel)+' → <b>B</b> '+esc(r.wire.toLabel)+'</p><p>ตัด <strong>'+mm(r.cut)+' มม.</strong> · แนวเดินสาย '+mm(r.run)+' มม. · สูงสุด '+mm(r.maxY)+' มม. · '+(r.square?'มุม 90° จำนวน '+Math.max(r.sections.length-1,0)+' จุด':'มีช่วงที่ไม่เป็นมุมฉาก')+'</p><p class="sx-steps">จากปลาย A (มม.) '+esc(r.instructions)+'</p><p class="sx-note">ทำเครื่องหมายจุดดัดจากปลาย A (มม.) '+esc(r.marks)+'</p>':'<p>เลือกสายจากผังหรือรายการเพื่อดูจุดเสียบ A และ B ความยาวตัด และลำดับการดัด</p>';
      if(r) {
        const ends=document.createElement('p');ends.className='sx-note';
        if(r.shortestFlat!==null) {
          const spacing = document.createElement('p');
          spacing.textContent=(r.planTurns===0?'แนวตรงเมื่อมองจากด้านบน':'เลี้ยวในมุมบน '+r.planTurns+' ครั้ง')+' · ช่วงราบสั้นสุดระหว่างมุม '+mm(r.shortestFlat)+' มม.'+
            (r.shortRises?' · มีช่วงขึ้นหรือลงสั้นกว่า 2.54 มม. '+r.shortRises+' ช่วง ดูมุมด้านข้างก่อนดัด':'');
          el.info.appendChild(spacing);
        }
        ends.textContent='เผื่อเข้าหัวในความยาวตัดแล้ว · ปลาย A '+r.allowanceA+' มม. · ปลาย B '+r.allowanceB+' มม.';
        if(!r.loose)el.info.appendChild(ends);
      }
      if(r) {
        const contacts=document.createElement('p');contacts.className='sx-note';
        const strips=[r.wire.fromStrip,r.wire.toStrip];
        contacts.textContent=['A','B'].map((s,i)=>s+' · '+strips[i]+(r.devices[i]?' → '+r.devices[i]:'')).join(' | ');
        el.info.appendChild(contacts);
      }
      el.count.textContent='แสดง '+matches.length+' / '+records.length+' เส้น · ต่อแล้ว '+done.size+' เส้น';
    }
    function markRows() {
      for(const row of el.rows.rows) row.setAttribute('aria-current',String(row.dataset.id===selected));
    }
    function select(id) {
      inspection?.clear(true);
      selected=String(id || '');
      if (!byId.has(selected) || !visible.has(byId.get(selected))) selected='';
      if(!selected) isolate=false;
      el.wire.value=selected;markRows();updateToolbar();schedule();studio?.selected(byId.get(selected));
    }
    function filter() {
      const board=el.board.value===''?null:boards[Number(el.board.value)].id;
      const queries=el.search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      matches=records.filter(r=>(board===null || r.fromBoard===board || r.toBoard===board) &&
        (!el.span.value || el.span.value===r.span) && queries.every(q=>r.search.includes(q)));
      visible=new Set(matches);
      // A playback frame can reuse the exact camera even when the visible routes change.
      inspection?.clear(true);
      if(selected&&!visible.has(byId.get(selected))) select('');
      studio?.filtered(id=>visible.has(byId.get(id)));
      el.wire.innerHTML='<option value="">— ทุกสายที่ตรงกับตัวกรอง —</option>'+matches.map(({wire:w})=>'<option value="'+esc(w.id)+'">'+esc(w.id)+' · '+esc(w.net)+'</option>').join('');
      el.wire.value=selected;
      el.rows.innerHTML=matches.map(r=>{
        const w=r.wire;
        return '<tr data-id="'+esc(w.id)+'" aria-current="'+(String(w.id)===selected)+'"><td><input type="checkbox" aria-label="ต่อสาย '+esc(w.id)+' แล้ว" '+(done.has(String(w.id))?'checked':'')+'></td><td><button type="button" data-line="'+esc(w.id)+'">'+esc(w.id)+'</button><br>'+esc(w.net)+'</td><td>'+esc(w.fromLabel)+'<br>→ '+esc(w.toLabel)+'</td><td><b>'+(r.loose?'สายลอย':mm(r.cut))+'</b></td><td>'+esc(r.instructions)+'</td></tr>';
      }).join('');
      updateToolbar();schedule();
    }
    function reset() {magnification=1;panX=panY=0;schedule();}
    function zoom(factor,screenX,screenY) {
      const previous=magnification;
      magnification=between(previous*factor,.45,36);
      const ratio=magnification/previous;
      panX=(screenX-viewW/2)*(1-ratio)+panX*ratio;
      panY=(screenY-viewH/2)*(1-ratio)+panY*ratio;schedule();
    }
    function focusWire() {
      const r=byId.get(selected);if(!r) return;
      focusPoints(r.path);
    }
    function focusPoints(points) {
      // Include both indicators and their resistors in the LED wiring close-up.
      const r=byId.get(selected);
      if(eight && points===r?.path && ['W268','W270'].includes(selected)){
        const frame=partGeometry.filter(p=>['LED-N','LED-C','R-N','R-C'].includes(p.id));
        points=[...points,...frame.flatMap(p=>p.corners)];
      }
      calibrate();
      const u=points.map(p=>dot(p,basis[0])),v=points.map(p=>dot(p,basis[1]));
      const u1=Math.min(...u),u2=Math.max(...u),v1=Math.min(...v),v2=Math.max(...v);
      magnification=between(Math.min((viewW-92)/Math.max(32,u2-u1+12),(viewH-80)/Math.max(28,v2-v1+12))/fitScale,.45,36);
      panX=(minX+maxX-u1-u2)/2*fitScale*magnification;
      panY=(minV+maxV-v1-v2)/2*fitScale*magnification;schedule();
    }
    function nearest(x,y) {
      if(playback)return;
      if(scale>=4 && studio)for(const part of partGeometry)for(const pin of part.pins){
        const [a,b]=project([pin.x,0,pin.z]);
        if(Math.hypot(x-a,y-b)<Math.max(4,scale*.86)){studio.inspect(part,pin);return;}
      }
      let dist=64, id='';
      for (const r of matches) {
        if((isolate || (r.loose&&!showLoose)) && String(r.wire.id)!==selected) continue;
        for(let i=1;i<r.path.length;i++) {
          const a=project(r.path[i-1]),b=project(r.path[i]),dx=b[0]-a[0],dy=b[1]-a[1];
          const t=between(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
          const d=(x-a[0]-t*dx)**2+(y-a[1]-t*dy)**2;
          if(d<dist) {dist=d;id=String(r.wire.id);}
        }
      }
      if(id) studio.pick(id);
    }
    const pointers=new Map();let origin=null,moved=false;
    const point=e=>{
      const rect=el.scene.getBoundingClientRect();
      return [(e.clientX-rect.left)*viewW/rect.width,(e.clientY-rect.top)*viewH/rect.height];
    };
    el.scene.addEventListener('pointerdown',e=>{
      if(e.button!==0 && e.pointerType==='mouse') return;
      const p=point(e);el.scene.setPointerCapture(e.pointerId);pointers.set(e.pointerId,p);
      if(pointers.size===1) {origin=p;moved=false;} else moved=true;
    });
    el.scene.addEventListener('pointermove',e=>{
      if(!pointers.has(e.pointerId)) return;
      const previous=pointers.get(e.pointerId), p=point(e),dx=p[0]-previous[0],dy=p[1]-previous[1];
      if(origin && Math.hypot(p[0]-origin[0],p[1]-origin[1])>4) moved=true;
      if(pointers.size===2) {
        const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)[1];
        const oldD=Math.hypot(other[0]-previous[0],other[1]-previous[1]),newD=Math.hypot(other[0]-p[0],other[1]-p[1]);
        if(oldD>1 && newD>1) zoom(newD/oldD,(other[0]+previous[0])/2,(other[1]+previous[1])/2);
        panX+=dx/2;panY+=dy/2;
      } else if(mode==='orbit' && !e.shiftKey) {yaw+=dx*.008;pitch=between(pitch+dy*.008,.04,Math.PI/2-.01);}
      else {panX+=dx;panY+=dy;}
      pointers.set(e.pointerId,p);schedule();
    });
    function endPointer(e) {
      if(!pointers.has(e.pointerId)) return;
      if(e.type==='pointerup' && !moved && pointers.size===1 && inspection) {
        inspection.inspect(...point(e),e.pointerType==='touch');
      } else if(e.type==='pointerup' && !moved && pointers.size===1 && !playback) {
        const id=e.target.closest?.('[data-w]')?.dataset.w;
        if(id) studio.pick(id); else nearest(...point(e));
      }
      pointers.delete(e.pointerId);
      if(!pointers.size) origin=null;
    }
    el.scene.addEventListener('pointerup',endPointer);el.scene.addEventListener('pointercancel',endPointer);
    el.scene.addEventListener('wheel',e=>{
      e.preventDefault();zoom(Math.exp(-between(e.deltaY,-320,320)*.0018),...point(e));
    },{passive:false});
    function csv(included=rigid) {
      const cols=['สาย','เน็ต','ประเภท','บอร์ดต้น','จุดเสียบ A','บอร์ดปลาย','จุดเสียบ B','ระยะเดินสาย (มม.)','เผื่อปลาย A (มม.)','เผื่อปลาย B (มม.)','ตัด (มม.)','ความสูงสูงสุด (มม.)','ลำดับดัด X/Y/Z รวมปลายเข้าหัว (มม.)','ตำแหน่งดัดวัดจากปลาย A (มม.)','ต่อแล้ว'];
      const rows=included.map(r=>[r.wire.id,r.wire.net,r.wire.kind,r.fromBoard,r.wire.fromLabel,r.toBoard,r.wire.toLabel,mm(r.run),r.allowanceA,r.allowanceB,mm(r.cut),mm(r.maxY),r.instructions,r.marks,done.has(String(r.wire.id))?'✓':'']);
      const data=[cols,...rows].map(row=>row.map(s=>'"'+String(s??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
      const url=URL.createObjectURL(new Blob(['\ufeff',data],{type:'text/csv;charset=utf-8'}));
      const a=document.createElement('a');a.href=url;a.download='LAGUS3-'+revision+'-'+included.length+'-cuts.csv';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }
    // Only middle bridges are optional. The full drawing and full CSV always retain them.
    const checks=document.getElementById('rail-checks');
    const leadsTable=document.getElementById('loose-list');
    if(leadsTable) leadsTable.innerHTML=loose.map(({wire:w})=>
      `<tr><td><a href="#${w.id}">${w.id}</a></td><td>${esc(w.net)}</td><td>${esc(w.fromLabel)}</td><td>${esc(w.toLabel)}</td></tr>`).join('');
    const bridges=records.filter(r=>r.wire.kind==='rail' && r.fromBoard===r.toBoard && r.wire.from[1]===r.wire.to[1]);
    for (const {wire:w} of bridges) {
      const label=document.createElement('label');
      const box=document.createElement('input');
      box.type='checkbox';
      box.value=w.id;
      box.autocomplete='off';
      label.append(box, ' '+w.fromBoard+(w.fromLabel.includes('top')?' บน ':' ล่าง ')+(w.net==='GND'?'− GND':'+ 5V')+' · '+w.id);
      checks.append(label);
    }
    function measuredCuts() {
      const skip=new Set([...checks.querySelectorAll('input:checked')].map(input=>input.value));
      const cuts=rigid.filter(r=>!skip.has(r.wire.id));
      const length=cuts.reduce((sum,r)=>sum+r.cut,0);
      document.getElementById('rail-total').textContent=cuts.length+' เส้น · '+mm(length/1000)+' ม.'+
        (skip.size?' · เว้น '+[...skip].join(', '):' · รวมสะพานรางทั้ง '+bridges.length+' เส้น');
      return cuts;
    }
    checks.onchange=measuredCuts;
    document.getElementById('rail-export').onclick=()=>csv(measuredCuts());
    document.getElementById('rail-reset').onclick=()=>{
      checks.querySelectorAll('input').forEach(input=>input.checked=false);
      measuredCuts();
    };
    measuredCuts();
    function printList() {
      let iframe=host.querySelector('iframe[data-sx-print]');if(iframe) iframe.remove();
      iframe=document.createElement('iframe');iframe.dataset.sxPrint='';iframe.title='รายการตัดสายสำหรับพิมพ์';
      iframe.style.cssText='position:fixed;width:1px;height:1px;bottom:0;left:-5px;border:0';host.append(iframe);
      const doc=iframe.contentDocument;
      doc.open();doc.write('<!doctype html><html lang="th"><meta charset="utf-8"><title>รายการตัดสาย LAGUS3</title><style>@page{size:A4 landscape;margin:10mm}body{font:10pt system-ui,sans-serif;color:#17251f}h1{font-size:16pt;margin:0}table{width:100%;border-collapse:collapse;font-size:8pt}th,td{padding:3px 5px;border:1px solid #91a093;text-align:left}thead{display:table-header-group}tr{break-inside:avoid}p{margin:.35em 0 .65em}</style><h1>รายการตัดและดัดสาย LAGUS3 · '+boards.length+' บอร์ด · '+rigid.length+' เส้น</h1><p>'+base+'<br>'+printedNotes+'</p><table><thead><tr><th>ต่อแล้ว</th><th>สาย</th><th>เน็ต</th><th>ต้นทาง A</th><th>ปลายทาง B</th><th>ตัด (มม.)</th><th>ลำดับช่วงดัด (มม.)</th></tr></thead><tbody>'+rigid.map(r=>'<tr><td>'+(done.has(String(r.wire.id))?'✓':'□')+'</td><td>'+esc(r.wire.id)+'</td><td>'+esc(r.wire.net)+'</td><td>'+esc(r.wire.fromLabel)+'</td><td>'+esc(r.wire.toLabel)+'</td><td>'+mm(r.cut)+'</td><td>'+esc(r.instructions)+'</td></tr>').join('')+'</tbody></table></html>');doc.close();
      iframe.contentWindow.focus();iframe.contentWindow.print();
    }
    const handleClick=e=>{
      const target=e.target.closest('button');if(!target) return;
      if(target.dataset.sample) {
        el.search.value=''; el.span.value=''; el.board.value='';
        filter(); select(target.dataset.sample); focusWire();
        host.scrollIntoView({block:'start'}); return;
      }
      if(target.dataset.mode) {
        cancelFlight();
        calibrate();const prevScale=scale;
        const aim=center.map((v,j)=>v-basis[0][j]*panX/scale-basis[1][j]*panY/scale);
        mode=target.dataset.mode;updateToolbar();
        if(selected)focusWire();
        else if(magnification<=1.05||!Number.isFinite(prevScale))reset();
        else{
          calibrate();magnification=between(prevScale/fitScale,.45,36);
          panX=((minX+maxX)/2-dot(aim,basis[0]))*fitScale*magnification;
          panY=((minV+maxV)/2-dot(aim,basis[1]))*fitScale*magnification;schedule();
        }
        return;
      }
      if(target.dataset.line) {select(target.dataset.line);el.stage.scrollIntoView({block:'center'});return;}
      switch(target.dataset.act) {
        case 'isolate': inspection?.clear(true);isolate=!isolate;updateToolbar();schedule();break;
        case 'focus': focusWire();break;
        case 'reset': reset();break;
        case 'plus': zoom(1.5,viewW/2,viewH/2);break;
        case 'minus': zoom(1/1.5,viewW/2,viewH/2);break;
        case 'csv': csv();break;
        case 'print': printList();break;
      }
    };
    host.addEventListener('click',handleClick);
    el.search.addEventListener('input',filter);el.span.addEventListener('change',filter);
    el.board.addEventListener('change',()=>{
      filter();
      if(el.board.value==='') reset();
      else focusPoints(boardGeometry[Number(el.board.value)].corners);
    });
    el.wire.addEventListener('change',()=>select(el.wire.value));
    el.rows.addEventListener('change',e=>{
      if(!e.target.matches('input[type=checkbox]'))return;
      const id=e.target.closest('tr').dataset.id;
      if(e.target.checked) done.add(id);else done.delete(id);
      try {localStorage.setItem(storageKey,JSON.stringify([...done]));}catch{}
      updateToolbar();studio?.progress();
    });
    let savedView;
    function snapshot(){if(!savedView)savedView={yaw,pitch,mode,magnification,panX,panY}}
    function restoreCamera(){
      cancelFlight();
      if(savedView)({yaw,pitch,mode,magnification,panX,panY}=savedView);
      else reset();
      savedView=null;updateToolbar();schedule();
    }
    const observer=new ResizeObserver(schedule);observer.observe(el.stage);
    host.sixDispose=()=>{inspection?.dispose();disposed=true;cancelAnimationFrame(frame);observer.disconnect();host.removeEventListener('click',handleClick);delete window.update3DLeds;delete window.update3DLiveFlow;releaseWebGL();};
    window.addEventListener('load',schedule,{once:true});
    filter();
    let flight=0;
    function cancelFlight(){cancelAnimationFrame(flight)}
    el.stage.addEventListener('pointerdown',cancelFlight);
    el.stage.addEventListener('wheel',cancelFlight);
    function fly(points){
      cancelFlight();
      const m=magnification,x=panX,y=panY;
      if(points)focusPoints(points);else reset();
      if(!points||host.classList.contains('quiet'))return;
      const target=[magnification,panX,panY],start=performance.now();
      const animate=t=>{
        const u=1-(1-Math.min(1,Math.max(0,t-start)/340))**3;
        [magnification,panX,panY]=[m,x,y].map((v,i)=>v+(target[i]-v)*u);
        schedule();
        if(u<1)flight=requestAnimationFrame(animate);
      };
      animate(start);
    }
    studio=window.createStudio({host,el,model,records,done,storageKey,rechecks,revised,review,filter,select,fly,esc,snapshot,restoreCamera,forget(){savedView=null},
      toggleLeads(){inspection?.clear(true);showLoose=!showLoose;schedule();return showLoose},
      mode(v){cancelFlight();mode=v;updateToolbar();reset()},
      pin(p){pinSpot=p;schedule()},
      show(s,nets=[]){
        playback=s;accentNets=new Set(nets);schedule();
      },
      restore(){filter();select(selected)},
    });
    if(eight)inspection=window.X2Inspect.mount({
      el,host,esc,project,depth,point,
      view:()=>({width:viewW,height:viewH,scale,selected}),
      active:()=>matches.filter(inView),
      pick:(id,hits)=>studio.pick(id,false,hits),
      unlock:()=>studio.unlock(),
      pin(x,y){
        if(scale<4)return;
        let best;
        for(const part of partGeometry)for(const pin of part.pins){
          const [a,b]=project([pin.x,0,pin.z]);
          const d=Math.hypot(x-a,y-b);
          if(d<Math.max(4,scale*.86)&&(!best||d<best.d))best={d,open:()=>studio.inspect(part,pin)};
        }
        return best;
      }
    });
    studio.init();
  }
  window.renderSixPlanner=renderSixPlanner;
})();
