// All pin labels map to QD-pins.csv. Electrical contacts follow the metal strip,
// never the pixel where a wire happens to cross another component.
window.X2Inspect = (() => {
  const signals={
    7414:'1A 1Y 2A 2Y 3A 3Y GND 4Y 4A 5Y 5A 6Y 6A VCC',
    7474:'1CLRN 1D 1CLK 1PRN 1Q 1QN GND 2QN 2Q 2PRN 2CLK 2D 2CLRN VCC',
    74175:'CLRN 1Q 1QN 1D 2D 2QN 2Q GND CLK 3Q 3QN 3D 4D 4QN 4Q VCC',
    74161:'CLRN CLK A B C D ENP GND LDN ENT QD QC QB QA RCO VCC',
    7404:'1A 1Y 2A 2Y 3A 3Y GND 4Y 4A 5Y 5A 6Y 6A VCC',
    7408:'1A 1B 1Y 2A 2B 2Y GND 3Y 3A 3B 4Y 4A 4B VCC',
    7411:'1A 1B 2A 2B 2C 2Y GND 3Y 3A 3B 3C 1Y 1C VCC',
    7432:'1A 1B 1Y 2A 2B 2Y GND 3Y 3A 3B 4Y 4A 4B VCC',
    74138:'A B C G2AN G2BN G1 Y7N GND Y6N Y5N Y4N Y3N Y2N Y1N Y0N VCC'
  };
  const pinName=(part,pin)=>signals[part.part]?.split(' ')[Number(pin.label)-1]||'';
  const colors={'VCC':'#ce1737','GND':'#172339','CLK':'#d08a00','X':'#9220ba','Q / S':'#4a50bc','D':'#bb5327','อื่น ๆ':'#007f6d'};
  const color=net=>colors[net]||(net==='CLK_4HZ'?colors.CLK:
    /^(X[012]|NOT_PRESS_QD)$/.test(net)?colors.X:/^[QS]\d$/.test(net)?colors['Q / S']:/^D[012]/.test(net)?colors.D:colors['อื่น ๆ']);
  function wireNotes({id,net,kind}){
    if(id==='W16')return 'เชื่อมรางลบบนกับล่างที่ L1 ให้เก็บเส้นนี้ไว้แม้วัดพบว่ารางต่อถึงกันที่กึ่งกลาง';
    if(id==='W62')return 'D0 เข้าขา 4 ของ L1-U3 ทาบช่วงริมขอบบนกับแผ่นจริงก่อนตัด แกนห่างขอบเพียง 0.65 มม.';
    if(id==='W76')return 'แนวสายใกล้กรอบ L2-U2 ที่สุด เหลือช่อง 1.63 มม. ในแบบ ลองทาบก่อนเสียบ';
    if(id==='W250')return 'จาก R4 a17 เดินท่อนล่าง 40.64 มม. ยก 2.54 มม. ใกล้คอลัมน์ 33 แล้วกลับเข้า a33 วางก่อน W253';
    if(id==='W253')return 'ข้ามจาก L4 ด้วยระดับต่ำ เลี้ยวไปทางแถว j อีก 10.16 มม. แล้วยก 2.54 มม. ข้าม W250 ก่อนลง R4 b17';
    if(id==='W235')return 'วางก่อน W230 ที่คอลัมน์ 13 ลองทาบท่อนบน 25.40 มม. ก่อนลดระดับที่คอลัมน์ 23 แล้วกลับมายกข้ามไป a30';
    if(id==='W230')return 'วางหลัง W235 หลบออกทางรางล่างที่คอลัมน์ 11 ยกข้ามช่วงล่างของ W235 แล้วกลับมาที่แนว b ตรงคอลัมน์ 20';
    if(id==='W224')return 'วางลำดับ 226 ตามแนวล่างของ R4 ทาบช่วงตรง 38.10 มม. ขนาน W250 แล้วเช็กว่าไม่เบียด W241 ก่อนกดขาลงสุด';
    if(id==='W222')return 'ลองทาบ W222 ข้าง C-IN ที่ L1 ก่อนตัด ยกเฉพาะก้นตัวถัง C-IN ราว 3 มม. ใช้รูเดิม ขา + ที่ top+6 และขา − ที่ top-6';
    if(id==='W271'||id==='W207')return 'ตรวจ L3-U2 ให้เป็น 74LS11N ก่อนต่อ +5 V เส้นนี้ ถ้าเสียบ 74LS08N ตำแหน่งขาเกตจะต่างกัน';
    if(id==='W85'||id==='W2')return 'ถอดไฟก่อนเสียบ ตรวจขั้ว C-IN กับรางที่ L1 และเว้นใต้ตัวถังราว 3 มม. ให้ W222 ผ่าน';
    if(kind==='rail')return 'ตรวจความต่อเนื่องขณะถอดไฟ ถ้าเป็นสะพานกลางราง ให้ดูรายการเลือกจัมเปอร์ด้านล่าง';
    return {
      X2:'QD จาก PRESS_COUNT เป็น 1 หลังขอบที่ 8 ถึงปล่อยทันที FSM ก็อ่าน 1xx ที่ขอบถัดไป แล้วเก็บ S5 (101)',
      NOT_PRESS_QD:'สัญญาณกลับของ X2 ปิด ENP และ ENT ที่ 8 กัน PULSE และทำให้ D1 เป็น 0 ตอนเข้า S5',
      PAUSE_QD:'QD ของตัวนับช่วงปล่อยขึ้นเมื่อครบ 8 ขอบ ถ้ายังปล่อยอยู่ FSM จะรับ END ที่ขอบถัดไป',
      CLK_4HZ:'PA8 จ่าย Clock 4 Hz ให้ขา CLK สี่จุด ใช้กราวด์ร่วมและตรวจที่ขารับทุกจุด',
      MORSE_RAW:'จุด RC หลังปุ่ม Morse วัดเทียบ GND แล้วเทียบรูปคลื่นกับ MORSE_IN',
      MORSE_IN:'สัญญาณดิจิทัลหลัง Schmitt trigger สองชั้น เมื่อกดได้ระดับสูง',
      MORSE_PREV:'74LS74 เก็บระดับปุ่มจากขอบก่อนหน้า ใช้ตรวจการปล่อย',
      PRESS_CLR_N:'MORSE_IN หรือ MORSE_PREV ยังเป็น 1 ระหว่างขอบรับสัญลักษณ์ จึงยังอ่านค่าจากตัวนับได้',
      PULSE:'มีพัลส์ตอนพบการปล่อยหลังเคยอ่านปุ่มเป็น 1 และ X2 ยังเป็น 0',
      DASH_QC:'อ่าน QC ร่วมกับ PULSE เพื่อรับ DASH ที่ 4–7 ขอบ ถ้าครบ 8 ขอบ X2 จะกันพัลส์',
      RST_N:'กด RST แล้วล้าง 74LS175 เท่านั้น ต้องปล่อย Morse ให้ผ่านขอบขึ้นด้วยเพื่อล้างประวัติปุ่ม',
      D0:'B0 OR X2 → D0 บังคับเป็น 1 เมื่อรับ OVERLONG',
      D1:'B1 AND ¬X2 → D1 บังคับเป็น 0 เมื่อรับ OVERLONG',
      D2:'B2 OR X2 → D2 บังคับเป็น 1 เมื่อรับ OVERLONG',
      Y6N:'ขา 9 ของ 74LS138 เป็น 0 ที่ S6 ทำให้ LED N ติด',
      Y7N:'ขา 7 ของ 74LS138 เป็น 0 ที่ S7 ทำให้ LED C ติด'
    }[net]||'';
  }
  // Build once. Long shared rails explicitly show their side and polarity.
  function mapContacts(model,records){
    const strips=new Map(),links=new Map();
    const add=(map,s,v)=>{if(!map.has(s))map.set(s,[]);map.get(s).push(v)};
    for(const part of model.parts)for(const pin of part.pins){
      const name=pinName(part,pin);
      const desc=part.kind==='module'?part.label+' · '+pin.label:
        [part.id,'ขา',pin.label,name].filter(Boolean).join(' ')+' · '+pin.hole;
      add(strips,pin.strip,desc);
    }
    for(const {wire:w} of records)for(const s of [w.fromStrip,w.toStrip])add(links,s,w.id);
    for(const r of records){
      const w=r.wire;
      r.terminals=[w.fromStrip,w.toStrip].map(strip=>{
        const rail=strip.match(/\/(top|bot)([+-])([LR])$/);
        const pins=strips.get(strip)||[],joins=links.get(strip).filter(v=>v!==w.id);
        const name=rail?'ราง'+(rail[1]==='top'?'บน':'ล่าง')+(rail[2]==='+'?' +5 V':' − GND')+' ครึ่ง'+(rail[3]==='L'?'ซ้าย':'ขวา'):
          pins.join(' · ')||'แถบร่วมกับ '+joins.join(', ');
        return {name,strip,joins,pins,rail:!!rail};
      });
      r.search+=' '+r.terminals.map(t=>t.name).join(' ').toLowerCase();
    }
  }
  // Unroll the X/Z turns while keeping height tied to the physical wire centerline.
  // The vertical scale is enlarged. Cut marks (in the guide) include leg calibration.
  function elevation(r) {
    const path=r.path, marker=(v)=>Number(v.toFixed(2)).toString();
    let distance=0;
    const points=path.map(([x,h,z],i)=>{
      if(i)distance+=Math.hypot(x-path[i-1][0],z-path[i-1][2]);
      return [distance,h];
    });
    const coords=points.map(([u,h])=>[+(23+218*u/distance).toFixed(3),+(70-13*h).toFixed(2)]);
    const heights=[...new Set(points.map(p=>p[1]).filter(Boolean))].sort((a,b)=>b-a);
    const line=(tag,attrs)=>'<'+tag+' '+attrs+'></'+tag+'>';
    const plot='<svg viewBox="0 0 278 95" role="img" aria-label="ระดับแกนสายจาก A ไป B หน่วยมิลลิเมตร">'+
      heights.map(h=>'<path d="M21 '+(70-13*h)+'h225" stroke="#aed1d0" stroke-dasharray="3 3"/><text x="276" text-anchor="end" y="'+(74-13*h)+'">'+marker(h)+'</text>').join('')+
      '<path d="M16 70h232" stroke="#738698"/>'+
      line('polyline','points="'+coords.map(v=>v.join(',')).join(' ')+'" fill="none" stroke="#006a64" stroke-width="2.8" stroke-linejoin="round"')+
      coords.slice(1,-1).map(([x,y],k)=>{
        const delta=Math.abs(path[k+1][1]-path[k][1]);
        if(k===0||delta<.001||delta>=2)return '';
        return '<path stroke="#ab4804" d="M'+coords[k].join(' ')+' L'+x+' '+y+'" stroke-width="4" stroke-linecap="round"/>';
      }).join('')+'<text x="14" y="88">A</text><text x="132" y="88" text-anchor="middle">ระยะราบ '+marker(distance)+' มม.</text><text x="246" y="88">B</text></svg>';
    const legend='ดูลำดับความสูงในแบบตามแนวสายจาก A ไป B คลี่มุมเลี้ยวบนบอร์ดให้ตรงและขยายแกนตั้ง ตัวเลขด้านขวาวัดจากผิวบอร์ดถึงแกนสาย ใช้ระยะตัดและจุดดัดจากตาราง';
    return '<details class="wire-profile" data-wire="'+r.wire.id+'"><summary>ดูระดับสายจาก A ไป B</summary>'+plot+'<small>'+legend+'</small></details>';
  }

  function guide({r,side,near,esc}){
    const w=r.wire,note=wireNotes(w),head=side.querySelector('h2');
    const around=near.filter(id=>id!==w.id);
    head.insertAdjacentHTML('beforebegin',`<div class="lock-row"><span>คู่มือเดินสาย · ลำดับ ${window.QD_ORDER.order.indexOf(+w.id.slice(1))+1}</span><button type="button" id="unlock-wire" data-release>ปลดล็อก <kbd>Esc</kbd></button></div>`);
    head.insertAdjacentHTML('afterend',`<div id="near-wires"${around.length?'':' hidden'}>ใกล้จุดที่เลือก ${around.map(id=>`<button data-wirelink="${id}">${id}</button>`).join('')}</div>`);
    if(around.length>3){
      const container=side.querySelector('#near-wires');
      const extra=document.createElement('details');
      extra.innerHTML='<summary>มีสายใกล้จุดนี้อีก '+around.length+' เส้น</summary>';
      extra.append(...container.querySelectorAll('button'));
      container.replaceChildren(extra);
    }
    for(const [i,button] of side.querySelectorAll('button.point').entries()){
      const t=r.terminals[i],label=i?w.toLabel:w.fromLabel;
      button.title='ขยายตำแหน่ง '+label;
      button.innerHTML=`<b>${i?'B':'A'}</b><span>${esc(label)}<small>${esc(t.name)}</small></span>`;
    }
    const links=[...new Set(r.terminals.filter(t=>!t.rail).flatMap(t=>t.joins))];
    const last=side.querySelector('[data-end="1"]');
    last.insertAdjacentHTML('afterend',`${note?`<p class="wire-why">${esc(note)}</p>`:''}
      ${links.length?`<div class="strip-links">ต่ออยู่บนแถบเดียวกัน ${links.map(id=>`<button data-wirelink="${id}">${id}</button>`).join('')}</div>`:''}`);
    if(!r.loose){
      const alerts=[];
      let pos=0;
      r.sections.forEach((segment,i)=>{
        const delta=Math.abs(r.path[i+1][1]-r.path[i][1]);
        if(i>0&&i<r.sections.length-1&&delta>.001&&delta<2){
          alerts.push('ช่วงยก '+Number(delta.toFixed(2))+' มม. ตรงจุดดัด '+pos.toFixed(2)+'–'+(pos+segment.n).toFixed(2)+' มม. จากปลาย A ลองดัดก่อนตัดจริง');
        }
        pos+=segment.n;
      });
      side.querySelector('#bend-text').insertAdjacentHTML('afterend',
        (alerts.length?'<p class="short-bend">'+alerts.join(' · ')+'</p>':'')+elevation(r));
      const steps=side.querySelector('#bend-step');
      steps.setAttribute('aria-controls','bend-text');
      side.querySelector('#bend-text').setAttribute('aria-live','polite');
    }
  }

  // Keep a cache of projected segments for the last painted frame only.
  // The camera and filters remain in six-view, shared by WebGL and SVG.
  function mount({el,host,esc,project,depth,active,point,view,pick,pin,unlock}){
    const stage=el.stage,scene=el.scene;
    scene.insertAdjacentHTML('beforeend','<g data-peek-path pointer-events="none"></g>');
    const halo=scene.lastElementChild;
    stage.insertAdjacentHTML('beforeend','<div id="wire-peek" role="tooltip" hidden></div>');
    const tip=stage.lastElementChild;
    let projected=null,raf=0,cursor=null,previous=null;
    function clear(rebuild=false){
      if(rebuild)projected=null;
      cancelAnimationFrame(raf);raf=0;cursor=null;
      if(!tip.hidden){tip.hidden=true;delete tip.dataset.id;halo.replaceChildren();scene.classList.remove('peek');}
    }
    function lines(){
      if(projected)return projected;
      const {width,height}=view();
      projected=[];
      for(const r of active()){
        const ps=r.path.map(p=>[...project(p),depth(p)]);
        for(let i=1;i<ps.length;i++){
          const [x,y,z]=ps[i-1],[a,b,c]=ps[i];
          if(Math.max(x,a)<-25||Math.max(y,b)<-25||Math.min(x,a)>width+25||Math.min(y,b)>height+25)continue;
          const dx=a-x,dy=b-y,dz=c-z;
          projected.push({r,x,y,z,dx,dy,dz,sq:dx*dx+dy*dy});
        }
      }
      return projected;
    }
    function sample(x,y,touch=false){
      const {scale,selected}=view(),jacket=scale*window.SIX_WIRE_RADIUS;
      const radius=Math.max(touch?12:5,jacket+(touch?6:2));
      const hits=new Map();
      for(const seg of lines()){
        const {r,dx,dy,dz,sq}=seg,px=x-seg.x,py=y-seg.y;
        const t=sq?Math.max(0,Math.min(1,(px*dx+py*dy)/sq)):Number(dz>0);
        const d=Math.hypot(px-t*dx,py-t*dy);
        if(d>radius)continue;
        const z=seg.z+t*dz,key=r.wire.id;
        const body=d<=Math.max(.76,jacket+.15);
        const old=hits.get(key);
        if(!old||d<old.d||d===old.d&&z>old.z)hits.set(key,{r,d,z,body,key,focus:body&&key===selected});
      }
      return [...hits.values()].sort((a,b)=>Number(b.focus)-Number(a.focus)||Number(b.body)-Number(a.body)||
        (a.body&&b.body?b.z-a.z||a.d-b.d:a.d-b.d||b.z-a.z));
    }
    function inspect(x,y,touch){
      const hits=sample(x,y,touch);
      const target=pin(x,y);
      if(target&&(!hits.length||(!hits[0].body&&target.d<hits[0].d))){
        target.open();return;
      }
      if(hits.length)pick(hits[0].key,hits.slice(0,12).map(h=>h.key));
    }
    function peek(){
      raf=0;
      if(!cursor)return clear();
      const [x,y]=cursor,{width,height,scale}=view(),hits=sample(x,y);
      const target=pin(x,y);
      if(!hits.length||target&&!hits[0].body&&target.d<hits[0].d)return clear();
      const {r,key}=hits[0],w=r.wire;
      if(tip.dataset.id!==key){
        const d=r.path.map((p,i)=>(i?'L':'M')+project(p).join(' ')).join(' ');
        const sw=Math.max(3.5,scale*window.SIX_WIRE_RADIUS*2+.9);
        const hue=host.dataset.space==='overview'?'#006969':'#1542ba';
        halo.innerHTML=`<path fill="none" d="${d}" stroke="white" stroke-width="${sw+3.4}" stroke-linecap="round" stroke-linejoin="round"/><path fill="none" d="${d}" stroke="${hue}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
        for(const p of [r.path[0],r.path.at(-1)]){
          const [cx,cy]=project(p);
          halo.insertAdjacentHTML('beforeend',`<circle cx="${cx}" cy="${cy}" r="${Math.max(4.4,sw*.65)}" stroke="${hue}" stroke-width="2" fill="white"/>`);
        }
        tip.innerHTML=`<header><b>${w.id}</b> ${esc(w.net)} <small>${r.loose?'สายลอย':r.cut.toFixed(2)+' มม.'}</small></header>
          ${[w.fromLabel,w.toLabel].map((name,i)=>`<div><b>${i?'B':'A'} · ${esc(name)}</b><span>${esc(r.terminals[i].name)}</span></div>`).join('')}
          <footer>${host.dataset.space==='sim'?'คลิกเพื่อหยุดที่ขอบนี้และดูสาย':'คลิกเพื่อล็อกและเปิดคู่มือ'}</footer>`;
        tip.dataset.id=key;tip.hidden=false;scene.classList.add('peek');
      }
      const wTip=tip.offsetWidth,hTip=tip.offsetHeight;
      const left=x+18+wTip<width-6?x+18:x-wTip-18;
      const top=y+18+hTip<height-6?y+18:y-hTip-18;
      tip.style.transform=`translate(${Math.round(Math.max(6,Math.min(width-wTip-6,left)))}px,${Math.round(Math.max(6,Math.min(height-hTip-6,top)))}px)`;
    }
    scene.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch'||e.buttons)return;
      cursor=point(e);
      if(!raf)raf=requestAnimationFrame(peek);
    });
    for(const name of ['pointerdown','pointerleave','pointercancel','wheel'])scene.addEventListener(name,()=>clear());
    const abort=new AbortController();
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
      clear();
      if(e.target.closest?.('input,select,textarea'))return;
      if(host.dataset.space==='wire')unlock();
    },{signal:abort.signal});
    function refresh(key){
      // A simulation tick changes LED state only. Preserve the tip on a stationary wire.
      if(!key||key!==previous)clear(true);
      previous=key;
    }
    return {inspect,clear,refresh,dispose(){clear();abort.abort()}};
  }
  return {color,colors,pinName,mapContacts,mount,guide};
})();

// These are renders of the very same 3D paths. Keep picking on the live scene above.
document.addEventListener('DOMContentLoaded',()=>{
  const area=document.querySelector('#render-set');if(!area)return;
  const buttons=[...area.querySelectorAll('[data-render]')],image=area.querySelector('figure img');
  const title=area.querySelector('h3'),copy=area.querySelector('.view-caption p'),dialog=area.querySelector('dialog');
  const views={
    angle:[title.textContent,copy.textContent],
    top:['ใช้เลขคอลัมน์จากซ้ายไปขวา','ขา 1 ของ IC อยู่แถว e ใต้ร่องกลาง ขาตรงข้ามอยู่แถว f เวลาไล่สายให้ดูรู A และ B ในคู่มือ เส้นที่พาดผ่านแถบเดียวกันจะเชื่อมกันก็ต่อเมื่อมีขาเสียบลงไป'],
    detail:['ไล่ W168 จาก QD ไปตัวกลับสัญญาณ','ปลาย A เสียบ L3 j14 แถบเดียวกับ L3-U1 ขา 11 ส่วนปลาย B เสียบ L2 h30 แถบเดียวกับ L2-U2 ขา 13 สายสีม่วงส่ง X2 ตอนกดครบ 8 ขอบ'],
    'right-four':['เช็กสายล่างก่อนวางสายบน','ช่วงรอยต่อ R3 และ R4 มีหลายเส้นผ่าน เลือกปุ่ม R3 + R4 ที่ผังด้านบน แล้วดูรายการสายใต้จุดไขว้ในคู่มือก่อนกดขาลงสุด'],
    power:['เว้นใต้ C-IN ให้ W222 ผ่าน','มองย้อนจากขอบบนของ L1 จึงเห็นตัวหนังสือกลับด้าน ลองทาบตัวถัง Ø5 มม. กับสายก่อนตัด ยกก้นตัวถังราว 3 มม. ขา + ลง top+6 และขา − ลง top-6'],
    inputs:['ไล่สัญญาณจากปุ่มกับ CLK','วัดที่ L1-U1 ขา 1 ก่อนผ่าน Schmitt เทียบกับขา 4 ที่เป็นสัญญาณดิจิทัล จากนั้นตรวจ CLK จาก W138 ถึงขารับทั้งสี่จุด'],
    bridge:['ชั้นสาย R4 · แผน A','เดิน W250 ใต้ W253 และ W235 ใต้ W230 แล้วจึงวาง W224 ตามลำดับเต็ม ช่วงเปลี่ยนระดับของทั้งห้าเส้นยก 2.54 มม.'],
    decoder:['จาก Q ไปขับไฟ','W220, W221 และ W222 ส่ง Q0, Q1 และ Q2 มา L4-U2 ขา 1, 2, 3 ตรวจขา 9 สำหรับ N และขา 7 สำหรับ C เอาต์พุตที่เลือกเป็น 0'],
    side:['สายลอยแยกจากสายแข็ง','แกนสายแข็งสูงสุด 4 มม. เหนือผิวบอร์ด ระยะผิวฉนวนคิดจาก Ø1.30 มม. ลองดัดและดูช่องว่างบนของจริง โดยเฉพาะ W222 กับ W220 ที่แกนอยู่ใกล้กัน 1.60 มม.']
  };
  buttons.forEach(button=>button.onclick=()=>{
    const id=button.dataset.render;
    for(const b of buttons)b.setAttribute('aria-pressed',b===button);
    [title.textContent,copy.textContent]=views[id];
    image.alt='ภาพจำลองวงจรจาก Blender · '+views[id][0];
    image.src='assembly/'+id+'.webp?rev=x2-r4a-1231';
  });
  const large=dialog.querySelector('img');
  area.querySelector('#render-zoom').onclick=()=>{
    dialog.querySelector('strong').textContent=title.textContent;
    dialog.querySelector('p').textContent=copy.textContent;
    large.src=image.src;large.alt=image.alt;
    large.classList.remove('actual');dialog.showModal();dialog.scrollTo(0,0);
  };
  large.onclick=()=>large.classList.toggle('actual');
  dialog.querySelector('#render-close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
});
