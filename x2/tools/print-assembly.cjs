// Generate the field copy from the shipped tables and physical wire paths.
// node tools/print-assembly.cjs [output.pdf]
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..');
(async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    const page=await b.newPage({viewport:{width:1320,height:900},reducedMotion:'reduce'});
    const url=pathToFileURL(path.join(base,'eight.html')).href;
    await page.goto(url);
    await page.waitForSelector('#rail-checks input',{state:'attached'});
    const data=await page.evaluate(()=>{
      const text=id=>[...document.querySelectorAll('#'+id+' tbody tr')].map(tr=>[...tr.cells].map(c=>c.textContent));
      const rails=[...document.querySelectorAll('#rail-checks input')].map(box=>SIX_MODEL.wires.find(w=>w.id===box.value));
      const cuts=Object.fromEntries([...document.querySelectorAll('[data-el=rows] tr')].map(t=>{
        const id=t.dataset.id,points=SIX_PATHS[+id.slice(1)-1];
        let n=6;
        const marks=points.slice(1,-1).map((p,i)=>{
          n+=Math.hypot(...p.map((v,k)=>v-points[i][k]));
          return +n.toFixed(2);
        });
        return [id,[t.cells[3].textContent,marks.join(' · ')]];
      }));
      const jobs=QD_ORDER.order.flatMap((n,i)=>X2_R4_RECHECK.includes('W'+n)?[['W'+n,i+1]]:[]);
      return {jobs,supplies:text('power-check'),probes:text('signal-check'),pairs:text('x2-overlap'),rails,cuts,wires:SIX_MODEL.wires};
    });
    assert.deepEqual([data.supplies.length,data.probes.length,data.pairs.length,data.rails.length],[24,22,4,17]);
    const site='https://teeravat2549-eng.github.io/morse-decoder-lagus3-v2/x2/';
    const wire=id=>data.wires.find(w=>w.id===id),a=(id,label=id)=>`<a href="${site}eight.html?rev=x2-r4a-1231#${encodeURIComponent(id)}">${label}</a>`;
    const grid=(cols,rows,cls='')=>`<table class="${cls}"><thead><tr>${cols.map(v=>`<th>${v}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    const spread=(n,topic,title,body)=>`<section>
      <header><b>LAGUS3　/　X2　·　ROUND 2　·　R4 A</b><span>${topic}　/　0${n}</span></header>
      <h1>${title}</h1><main>${body}</main>
      <footer><a href="${site}?rev=x2-r4a-1231#tab-breadboard">LAGUS3 · 8 แผ่น　/　เปิดผังและคู่มือเดินสาย ↗</a><span>31.12.69　·　${n} / 5</span></footer></section>`;
    const pages=[];
    pages.push(spread(1,'แผนผัง','วางบอร์ดให้ตรงทิศก่อนเสียบ',`
      <p>ให้เลขคอลัมน์เพิ่มไปทางขวา ครึ่งบนอ่านจากขอบเข้าร่องเป็น j i h g f ครึ่งล่างอ่านจากร่องออกมาเป็น e d c b a ทั้งรางบนและล่างมีสีน้ำเงิน − อยู่เหนือสีแดง + หันรอยบากของ IC ไปทางซ้าย ขา 1 อยู่แถว e</p>
      <img class="overview" src="assembly/top.webp" alt="ภาพรวมจาก Blender">
      <div class="caption">ภาพจาก Blender · ซ้าย L1 ถึง L4 ขวา R1 ถึง R4 เรียงจากบนลงล่าง · สีสายช่วยแยกเน็ต ดูเลข W และรูจริงก่อนเสียบ</div>
      <div class="pair"><div><h2>สายบนบอร์ด</h2>
        <p>รางแยกกลางใช้ 266 เส้น รวม 16.92038 ม. ถ้าวัดแล้วต่อถึงกันครบ 17 จุด ใช้ 249 เส้น รวม 16.55964 ม. ดูหน้า 2 ก่อนตัด</p>
        <p>เริ่มจากสายระดับต่ำตาม <a href="${site}QD-order.csv?rev=x2-r4a-1231">ลำดับเสียบ</a> สายไฟ VCC ขึ้นรางบน + และ GND ลงรางล่าง − ตรงคอลัมน์เดียวกัน</p></div>
        <div><h2>สายลอยแยก 5 เส้น</h2>${grid(['สาย','จุด A','จุด B'],data.wires.filter(w=>w.loose).map(w=>[a(w.id),w.fromLabel,w.toLabel]),'compact')}</div></div>
      <p class="note"><b>เช็ก L3-U2 ก่อนต่อไฟ</b> ใช้ 74LS11N ไม่สลับกับ 74LS08N เพราะ W271 ผูกขา 3 กับ +5 V ขา 3 ของ 74LS08N เป็นเอาต์พุต ต้องถอดไฟก่อนเปลี่ยน IC หรือย้ายสายทุกครั้ง</p>
    `));
    const strips=data.rails.map(w=>[a(w.id),w.fromLabel+' ↔ '+w.toLabel,'□ ถึง　 □ แยก']);
    const samples=['W3','W101','W271'].map((id,i)=>[a(id)+' · '+['จัมเปอร์สั้น','ข้าง IC','ข้ามแผ่น'][i],wire(id).fromLabel+' ↔ '+wire(id).toLabel,...data.cuts[id],'']);
    pages.push(spread(2,'เตรียมสาย','วัดรางเปล่าและลองดัดสามชิ้น',`
      <p>ถอดหัวชาร์จ แยก Blue Pill และถอดสายเชื่อมก่อนวัดความต่อเนื่องคร่อมเลข 30 กับ 33 บนรางเดียวกัน ถ้าต่อถึงกันอยู่แล้วให้เว้นสายหมายเลขนั้น ถ้าแยกให้ใส่จัมเปอร์ <b>เก็บ W16 ไว้ทุกกรณี</b> เลือกผลทีละจุดใน ${a('cut-choices','หน้าเลือกจัมเปอร์')} แล้วดาวน์โหลดใบตัดเฉพาะบอร์ดชุดนี้</p>
      <div class="pair two-sets">${[strips.slice(0,9),strips.slice(9)].map(rows=>grid(['สาย','รูวัดบนราง','ผลที่วัด'],rows,'strips')).join('')}</div>
      <h2>ทาบกับบอร์ดด้วยสาย 22 AWG ที่จะใช้จริง</h2>
      <p>ตัวเลขหน่วยมิลลิเมตรเป็นระยะตามแนวแกนรวมขาเสียบด้านละ 6 มม. ยังไม่ชดเชยโค้งดัด จุดดัดวัดสะสมจากปลาย A ถ้ารางต่อถึงกันอยู่แล้ว ใช้ W3 เป็นตัวอย่างทาบเท่านั้น</p>
      ${grid(['ตัวอย่าง','รู A ↔ B','ตัด (มม.)','จุดดัดจาก A','ตัดจริง'],samples,'sample')}
      <div class="blanks">ปอกฉนวน __________ มม.　 ขาเสียบ __________ มม.　 ชดเชยต่อมุม __________ มม.</div>
      <p class="note"><b>เผื่อการลองดัดก่อนตัดทั้งชุด</b> เลือกสายบนผังแล้วกด “ดัดทีละท่อน” ดูทั้งความยาวแนวราบและช่วงขึ้นลง ทาบ W62 กับ W222 ที่ขอบบน และ W76 ใกล้ L2-U2 ก่อนกดลงรู</p>
    `));

    pages.push(spread(3,'ตรวจระยะ','วางเส้นล่างก่อนเส้นบน',`
      <div class="pair"><div><img src="assembly/power.webp"><div class="caption">L1 มองจากขอบบน ตัวอักษรจึงกลับด้าน</div></div>
        <div><h2>เว้นใต้ตัวถัง C-IN ราว 3 มม.</h2>
          <p>คงรู + ที่ L1 top+6 และ − ที่ top-6 ลองวาง C-IN 100 µF กับ ${a('W222')} ก่อนตัดสาย ให้ขาทั้งสองขนานกันและไม่แตะกัน</p>
          <p>แบบนี้ใช้ตัวถัง Ø5 มม. และสาย Ø1.30 มม. ตรวจขนาดชิ้นที่ซื้อจริงก่อนเสียบ</p></div>
      </div>
      <h2>4 คู่ที่ซ้อนแนวเมื่อมองจากด้านบน</h2>
      <p>วัดความสูงถึงแกนสาย ช่องว่างระหว่างผิวฉนวนในแบบทั้งสี่คู่เท่ากับ 1.24 มม. อย่ากดเส้นบนจนเบียดเส้นล่าง</p>
      ${grid(['ล่าง','บน','สูง (มม.)','ยาว (มม.)','ช่องว่าง (มม.)','ลำดับเสียบ'],data.pairs.map(row=>row.map(v=>v.replace(/W\d+/g,id=>a(id)))),'layers')}
      <p class="caption">แกนสายสูงสุด 4 มม. ที่ W181 คิดถึงผิวฉนวนได้ 4.65 มม. เมื่อใช้สาย Ø1.30 มม.</p>
      <h2>R4 · ยกครั้งละ 2.54 มม. ใช้รูเดิมทั้งห้าเส้น</h2>
      <p>วาง W250 ใต้ W253 และ W235 ใต้ W230 ลองทาบ W224 ก่อนเสียบ ทำลำดับที่คั่นอยู่ตาม QD-order.csv</p>
      ${grid(['ลำดับ','สาย','เน็ต','รู A → B','ตัด (มม.)','มุม'],data.jobs.map(([id,k])=>[k,a(id),wire(id).net,wire(id).fromLabel+' → '+wire(id).toLabel,parseFloat(data.cuts[id][0]).toFixed(2),data.cuts[id][1].split('·').length]),'jobs')}
      <p class="caption"><a href="${site}X2-R4.csv?rev=x2-r4a-1231">ใบตัด 5 เส้นพร้อมระยะดัดจากปลาย A ↗</a>　รวมมุมปลายและเผื่อขาเสียบด้านละ 6 มม. ลองดัดก่อนตัดทั้งชุด</p>
      <p class="caption"><b>ถ้าเสียบแล้ว</b> ถอดไฟก่อน ยกชั่วคราวเฉพาะ W269 ที่ทับ W253 กับ W171 ที่ทับ W230 ใส่ W171 คืนลำดับ 218 และ W269 ลำดับ 266 ใช้ชิ้นเดิม</p>
      <h2>แยกรูเสียบออกจากตำแหน่งขา IC</h2>
      <p>${a('W168')} ปลาย A ลง L3 j14 ในแถบของ L3-U1 ขา 11 ที่ f14 ปลาย B ลง L2 h30 ต่อถึง L2-U2 ขา 13 ที่ f30 ซูมดูแถบโลหะร่วมในกรอบประสีเขียวบนผัง 2D</p>
      <p class="note">เทียบสะสมกับ X2 0ce7406 ดู <a href="${site}X2-changes.csv?rev=x2-r4a-1231">96 เส้นที่ปรับ</a> ส่วนผัง 2 บิตบนเว็บหลักมี ${a('changes','115 รายการที่ต่างจาก X2')}</p>
    `));
    const quick=(s)=>s.replace(/^.*?ขา (\d+) (VCC|GND) · /,'$1 · ').replace(/W\d+/,id=>a(id));
    pages.push(spread(4,'ไฟเลี้ยง','วัด VCC เทียบกับ GND ทีละตัว',`
      <p>ตรวจความต่อเนื่องและขั้วขณะถอดไฟ เมื่อแน่ใจแล้วให้จ่ายจากหัวชาร์จ 5 V เพียงแหล่งเดียว วัดคร่อมขาไฟขณะมีโหลด เป้าหมาย 4.75–5.25 V ถ้าไฟตก ร้อนผิดปกติ หรือแรงดันเกิน ให้ถอดไฟก่อนตรวจซ้ำ</p>
      ${grid(['ตำแหน่ง','เบอร์ IC','+ ขา · รู · สาย','− ขา · รู · สาย','วัดได้ (V)'],data.supplies.map(([id,ic,p,n])=>[id,ic,quick(p),quick(n),'']),'supply')}
      <div class="blanks">แรงดันที่ทางเข้า __________ V　  เมื่อกด Morse __________ V　  LED ติด __________ V</div>
      <p class="note">ผังนี้ใช้ 100 nF ที่ปุ่มกับ 100 µF ที่ไฟเข้า แนะนำเสริม 100 nF ใกล้ขาไฟแต่ละ IC เพื่อลดสัญญาณรบกวนโดยเฉพาะบนสายยาว การจำลองดิจิทัลยืนยันคุณภาพไฟเลี้ยงบนบอร์ดจริงไม่ได้</p>
    `));
    pages.push(spread(5,'สัญญาณ','ไล่จากปุ่มไปถึง LED',`
      <p>ต่อกราวด์ร่วมกับ Blue Pill ใช้ PA8 ส่ง Clock 4 Hz ห้ามต่อ +5 V เข้าขา PA8 วัดด้วยสโคปเทียบ GND ใกล้ IC ตรวจที่ขา CLK ฝั่ง LS ทั้งสี่จุด ระดับต่ำควร ≤ 0.8 V ระดับสูง ≥ 2.0 V</p>
      ${grid(['เน็ต','IC · ขา · รู','คาดไว้ตามแบบ','วัดได้'],data.probes.map(([net,p,exp])=>[net,p.replace(/ ขา (\d+) \w+ · /,' · $1 · '),exp,'']),'signals')}
      <p class="note">เมื่อกดผ่านขอบที่ 8 ค่าของ X2 ขึ้นเป็น 1 และ PRESS หยุดที่ 8 ในขอบถัดไป FSM รับ 1xx เข้า S5 แม้เพิ่งปล่อยปุ่ม ถ้าปล่อยต่อเนื่อง PAUSE ถึง 8 แล้วรับ END อีกขอบจึงกลับ S0</p>
      <p class="caption">ทดลอง C → N แยกเวลาเริ่มกดจากเวลารับ DASH แรกหลังปล่อย บันทึกว่าไฟ C ดับที่ขอบใด __________</p>
    `));

    const doc=`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>LAGUS3 · X2 คู่มือประกอบและใบจดค่าวัด</title><base href="${url}"><style>
    @page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;background:white;font:11.4pt/1.49 'Leelawadee UI',Tahoma,sans-serif;color:#132d46;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    section{width:210mm;height:296.8mm;padding:12mm 14mm 11mm;position:relative;page-break-after:always}section:last-child{page-break-after:auto}
    header,footer{display:flex;align-items:center;justify-content:space-between;color:#006961;font-weight:bold;font-size:10pt;border-bottom:2px solid #0c776d;padding-bottom:3mm}
    footer{position:absolute;bottom:9mm;left:14mm;right:14mm;border-top:1px solid #9bb6be;padding:2mm 0 0;border-bottom:none;font-size:9pt}
    h1{font-size:23pt;line-height:1.25;margin:5mm 0 2mm;letter-spacing:-.25pt}h2{font-size:14pt;color:#075859;margin:3.6mm 0 1mm}
    p{margin:0 0 2.6mm}.note{padding:2.6mm 4mm;background:#eff8f6;border-left:2.5pt solid #07887c;font-size:10.6pt;margin-top:3.5mm}
    a{color:#00665f;text-decoration:none;font-weight:bold}.pair{display:grid;grid-template-columns:1fr 1fr;gap:6mm;align-items:start}.caption{color:#4c6072;font-size:9.4pt;margin:.8mm 0 1mm}
    img{width:100%;display:block;border-radius:3mm;margin:3mm 0 1mm}
    table{width:100%;border-collapse:collapse;font-size:10.2pt;line-height:1.32;font-variant-numeric:tabular-nums}th,td{padding:1.55mm 1.8mm;text-align:left;border-bottom:.55pt solid #bfced3}
    th{background:#133952;color:white;font-weight:600}tr:nth-child(even) td{background:#f1f6f8}
    .strips{font-size:9.3pt}.strips td:last-child{white-space:nowrap}.strips td{height:11.1mm}.strips td:nth-child(2){width:44mm;white-space:nowrap}
    .compact{font-size:9.5pt}.compact td{height:7.5mm}.sample td{height:9mm}
    .blanks{font-size:10.5pt;margin-top:5mm;color:#134350}
    .supply td{height:7.45mm;padding:.7mm 1.6mm}.supply td:last-child,.sample td:last-child,.signals td:last-child{background:white;border-left:.6pt solid #c9d8dc;min-width:21mm}
    .signals{font-size:9.5pt}.signals td{padding:1mm 1.2mm;height:8mm}.signals td:first-child{white-space:nowrap;font-size:9pt}.signals td:nth-child(2){white-space:nowrap;font-size:9pt}
    section:nth-child(3) .pair{grid-template-columns:40% 1fr}
    .jobs{font-size:9.7pt}.jobs th,.jobs td{padding:.9mm 1.9mm}.jobs td:nth-child(n+5){font-variant-numeric:tabular-nums}
    .layers{font-size:9.6pt}.layers td{height:8mm}.layers td:nth-child(-n+2){font-size:9pt}
    </style></head><body>${pages.join('')}</body></html>`;
    const sharp=require('sharp');
    let copy=doc;
    for(const [id,width] of [['top',1560],['power',825]]){
      const image=await sharp(path.join(base,'assembly',id+'.webp')).resize(width).jpeg({quality:88,chromaSubsampling:'4:4:4'}).toBuffer();
      copy=copy.replace('src="assembly/'+id+'.webp"', 'src="data:image/jpeg;base64,'+image.toString('base64')+'"');
    }
    await page.setContent(copy,{waitUntil:'load'});
    await page.emulateMedia({media:'print'});
    const metrics=await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.all([...document.images].map(v=>v.decode()));
      return [...document.querySelectorAll('section')].map(s=>{
        const m=s.querySelector('main').getBoundingClientRect(),f=s.querySelector('footer').getBoundingClientRect();
        return [s.scrollWidth-s.clientWidth,Math.round(f.top-m.bottom)];
      });
    });
    console.log('5 A4 pages [overflow, bottom clearance px]',metrics);
    assert.ok(metrics.every(([x,y])=>x<=1&&y>=6),'Check clipping before publishing');
    await page.pdf({path:process.argv[2]||path.join(base,'X2-assembly.pdf'),preferCSSPageSize:true,printBackground:true,tagged:true});
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
