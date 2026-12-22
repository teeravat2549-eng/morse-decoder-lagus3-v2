// Meanings refer to the Round 2 BDF. Use the actual netlist for input names and destinations.
window.QuartusHelp=(()=>{
 const parts=[...LAGUS3_DATA.symbols,...LAGUS3_DATA.pins].map((r,index)=>({...r,id:r.inst||r.name,index,contacts:[]}));
 const byId=new Map(parts.map(v=>[v.id,v]));
 const net=new Map(BDF_NETS.map(n=>[n.name,n]));
 const terminals=new Map();
 const letters=['เริ่มต้น','ขีด','ขีด จุด','ขีด จุด ขีด','ขีด จุด ขีด จุด','Trap','รับ N แล้ว','รับ C แล้ว'];
 const event=['WAIT','DOT','DASH','END'];
 for(const n of BDF_NETS)for(const id of [n.driver,...n.sinks]){
  const [inst,pin='']=id.split('.');
  const part=byId.get(inst);
  const [x,y]=QuartusDrawing.ports[inst][pin], out=n.driver===id;
  const dip=QuartusDrawing.dips[inst];
  const chip=dip&&records.ic.find(c=>c.id===dip[0]);
  const leg=chip?.pins.find(p=>+p.label===dip[1][pin]);
  const t={part,id,pin,x,y,out,net:n,chip,leg};
  terminals.set(id,t);
  part.contacts.push(t);
 }
 for(const part of parts){
  part.contacts.sort((a,b)=>a.y-b.y||a.x-b.x);
  part.ins=part.contacts.filter(t=>!t.out);
  part.outs=part.contacts.filter(t=>t.out);
 }
 const names={
  Morse_In:['ระดับปุ่ม Morse','กดแล้วได้ 1 ปล่อยแล้วได้ 0 วงจรด้านหน้าปรับสัญญาณจากปุ่มก่อนส่งมาจุดนี้'],
  CLK:['ขอบขึ้นที่ทุกตัวใช้ร่วมกัน','ขอบขึ้นหนึ่งครั้งให้ 7474 จำปุ่ม ให้ 74161 นับ และให้ 74175 เก็บ D บนบอร์ดใช้ PA8 ที่ 4 Hz ส่วนไฟล์ทดลองใช้คาบ 100 ns'],
  RST_N:['ล้างสถานะของ 74175','ดึงลง 0 แล้ว Q กลับ 000 ทันที เส้นนี้ไปถึง STATE_FF เท่านั้น จึงต้องดูค่าที่ตัวนับค้างอยู่ด้วย'],
  RX_FF:['จำว่าขอบก่อนกดอยู่ไหม','ให้ 1D รับ Morse_In แล้วอ่าน 1Q เป็น MORSE_PREV ตอนปล่อยปุ่ม ค่าเดิมยังเป็น 1 จนถึงขอบขึ้นถัดไป เราใช้ช่วงนี้ตรวจการปล่อยและรักษาจำนวนที่นับไว้','MORSE_PREV⁺ = Morse_In'],
  PRESS_COUNT:['นับขอบขึ้นที่กดปุ่ม','ปล่อยหลัง 1–3 ขอบได้ DOT หลัง 4–7 ขอบได้ DASH พอถึงขอบที่ 8 ขา QD ให้ X2 = 1 ส่วน PRESS_NOT จะส่ง 0 กลับเข้า ENP และ ENT ตัวนับจึงค้างที่ 1000','น้ำหนักบิต  QD = 8   QC = 4   QB = 2   QA = 1'],
  PAUSE_COUNT:['นับขอบขึ้นที่ปล่อยปุ่ม','กดปุ่มเมื่อไร NOT_MORSE จะล้างตัวนับทันที ถ้าปล่อยจนครบ 8 ขอบ QD จะยก PAUSE เป็น 1 ทำให้ X = 011 ถ้ายังปล่อยอยู่ FSM รับ END ที่ขอบถัดไป','PAUSE = PAUSE_COUNT.QD'],
  STATE_FF:['เก็บสถานะปัจจุบัน','D0, D1, D2 เข้าที่ 1D, 2D, 3D ตามลำดับ ขอบขึ้นถัดไปจึงเห็นค่าที่ Q0, Q1, Q2 วนกลับไปให้ 74138 ถอดสถานะ เมื่อ RST_N เป็น 0 จะล้าง Q ทันที','Q⁺ = D เมื่อ CLK ขึ้นและ RST_N = 1'],
  STATE_DECODER:['ถอด Q เป็นแปดสถานะ','ต่อ Q0 เข้า A, Q1 เข้า B และ Q2 เข้า C พอ Q = 110 ขา Y6N จะเป็น 0 ช่องอื่นเป็น 1 เรากลับขั้วด้วย S6_N ให้ได้ S6 = 1','G1 = 1  ·  G2AN = G2BN = 0'],
  LOGIC_HIGH:['ผูกขาให้เป็น 1','ให้ G1 เปิดการถอดรหัส คง LDN ไว้สูงเพื่อให้นับตามปกติ และกำหนดระดับขาควบคุมของ 7474'],
  STATE_GND:['ผูกขาฝั่งสถานะให้เป็น 0','เปิด G2AN และ G2BN ของ 74138 ด้วยระดับต่ำ พร้อมกำหนด 4D ของ 74175 ที่เหลือไว้ที่ 0'],
  TIMING_GND:['ผูกข้อมูลโหลดให้เป็น 0','กำหนด A ถึง D ของ 74161 ทั้งสองตัวไว้ที่ 0 ส่วน LDN เป็น 1 จึงไม่ได้โหลดเลขนี้ตอนนับ'],
  MORSE_NOT:['กลับระดับปุ่ม','ตอนปล่อยได้ 1 เพื่อเริ่มนับเวลาเว้นวรรคและเปิดทางตรวจ PULSE บนบอร์ดใช้เอาต์พุตขั้นแรกของ 74HC14 แล้วกลับอีกครั้งเป็น Morse_In','NOT_MORSE = ¬Morse_In'],
  PRESS_CLEAR:['เก็บจำนวนไว้จนอ่านทัน','ถ้าปล่อยแล้วแต่ MORSE_PREV ยังเป็น 1 ขา CLRN ยังอยู่ที่ 1 พอผ่านขอบอ่านค่าแล้วทั้งสองสัญญาณจึงเป็น 0 และล้างตัวนับ','PRESS_CLR_N = Morse_In + MORSE_PREV'],
  RELEASE_PULSE:['ตรวจการปล่อยที่รับได้','ขอบก่อนต้องกดอยู่ ตอนนี้ต้องปล่อย และต้องยังไม่ถึง 8 ขอบ ถ้า QD ขึ้นแล้วจะปิดทางนี้ไว้ แม้ QC จะกลับเป็น 0 ก็ไม่เกิด DOT ปลอม','PULSE = MORSE_PREV · NOT_MORSE · NOT_PRESS_QD'],
  PRESS_NOT:['กลับ QD ของตัวนับเวลากด','เมื่อ X2 เป็น 1 สายนี้เป็น 0 จึงหยุด PRESS_COUNT ปิด RELEASE_PULSE และบังคับ D1 ลง 0','NOT_PRESS_QD = ¬X2'],
  DASH_NOT:['กลับบิตน้ำหนัก 4','ถ้า QC เป็น 0 จะได้ NOT_QC เป็น 1 ต้องมี PULSE พร้อมกันด้วยจึงจะนับเป็น DOT','NOT_QC = ¬PRESS_COUNT.QC'],
  PAUSE_NOT:['หยุดนับช่วงปล่อยที่ 8','กลับ QD ของ PAUSE_COUNT แล้วส่งกลับ ENP และ ENT ของตัวนับช่วงปล่อย พอกดใหม่ CLRN จะล้างจำนวน','NOT_QD = ¬PAUSE'],
  DOT_PULSE:['รับ DOT ตอนปล่อย','กดผ่าน 1–3 ขอบแล้วปล่อยจึงมี PULSE พร้อมกับ NOT_QC ถ้าไม่ผ่านขอบเลย MORSE_PREV จะไม่ขึ้น','DOT_VALID = PULSE · NOT_QC'],
  DASH_PULSE:['รับ DASH ตอนปล่อย','กดผ่าน 4–7 ขอบทำให้ QC เป็น 1 พอมี PULSE ตอนปล่อยจึงส่ง DASH_VALID ไปหา X1','DASH_VALID = PULSE · DASH'],
  CODE_X1:['รวม DASH กับ END','ถ้าเป็นขีดจะได้ X1 = 1 คนเดียว ถ้าเว้นจนครบ PAUSE จะทำให้ X0 ขึ้นพร้อมกัน','X1 = DASH_VALID + PAUSE'],
  CODE_X0:['รวม DOT กับ END','ถ้าเป็นจุดจะได้ X0 = 1 คนเดียว ถ้า PAUSE เป็น 1 ทั้งสองบิตล่างจะเป็น 11','X0 = DOT_VALID + PAUSE'],
  X2:['บิตบอกว่ากดนานเกิน','QD ของ PRESS_COUNT ยกขึ้นเมื่อกดครบ 8 ขอบ X2 จึงทำให้ D เป็น 101 ทันทีหลังลอจิกนิ่ง 74175 รับค่านี้ในขอบขึ้นถัดไป','X2 = PRESS_COUNT.QD'],
  PULSE:['จุดดูจังหวะปล่อย','ออกจาก AND3 เมื่อเคยกดผ่านขอบแล้วปล่อยก่อนถึง 8 ขอบ ใช้เปิดทางให้ QC แยก DOT กับ DASH'],
  X1:['บิตกลางของ X','มาจาก CODE_X1 ขึ้นเป็น 1 เมื่อมี DASH_VALID หรือ PAUSE'],
  X0:['บิตล่างของ X','มาจาก CODE_X0 ขึ้นเป็น 1 เมื่อมี DOT_VALID หรือ PAUSE'],
  D0_SAFE:['บังคับบิตล่างให้เป็น 1','เมื่อ X2 = 0 เกต OR ส่ง B0 ผ่านตามปกติ เมื่อ X2 = 1 จะได้ D0 = 1 เสมอ ส่งไป 1D ของ 74175','D0 = B0 + X2'],
  D1_SAFE:['บังคับบิตกลางให้เป็น 0','S5 ใช้รหัส 101 บิตกลางจึงต้องเป็น 0 เมื่อ X2 = 1 เราใช้ AND กับ NOT_PRESS_QD เพื่อปิด B1 แล้วส่ง 0 เข้า 2D ของ 74175','D1 = B1 · NOT_PRESS_QD = B1 · ¬X2'],
  D2_SAFE:['บังคับบิตบนให้เป็น 1','เมื่อ X2 = 0 จะได้ B2 ตามเดิม พอกดถึง 8 ขอบ เกต OR ให้ D2 = 1 แม้ B2 เป็น 0 แล้วส่งไป 3D ของ 74175','D2 = B2 + X2']
 };
 for(let i=0;i<2;i++){
  const led=i?'LED_C':'LED_N';
  names[led]=['ไฟตัวอักษร '+led.at(-1),'พอร์ตนี้เป็น 1 เมื่อ Q จำ S'+(6+i)+' แล้ว บนบอร์ด LED รับกระแสผ่านตัวต้านทานไปที่ Y'+(6+i)+'N ของ 74138 จึงติดเมื่อขานั้นเป็น 0',led+' = S'+(6+i)];
  names['X'+i+'_NOT']=['กลับค่า X'+i,'ใช้เมื่อเงื่อนไขของสองบิตล่างต้องการ X'+i+' เป็น 0','NOT_X'+i+' = ¬X'+i];
 }
 for(let i=0;i<3;i++)names['Q'+i]=['บิตน้ำหนัก '+(1<<i)+' ของสถานะ','มาจาก STATE_FF.'+(i+1)+'Q และเข้าขา '+'ABC'[i]+' ของ 74138 มอง Q2 Q1 Q0 รวมกันจึงรู้ว่าอยู่ S ไหน'];
 for(let i=0;i<8;i++)names['S'+i+'_N']=['กลับขั้วเป็น S'+i+' · '+letters[i],'74138 ดึง Y'+i+'N ลง 0 เมื่อ Q = '+Lab.bits(i)+' เกตนี้จึงให้ S'+i+' เป็น 1 '+(i===1?'อีกทางใช้ Y1N ตรง ๆ เป็น S1_NOT ใน D2_001N':i>=6?'แล้วส่งไป LED_'+(i===6?'N':'C')+' พร้อมกับทางหา D':'แล้วส่งไปช่วยหาสถานะถัดไป'),'S'+i+' = ¬Y'+i+'N'];
 const short=n=>n.name.replace(/\.OUT$/,'');
 const terms={
  '0_000':'S1, S3, S5, S7','0_001':'S0, S2, S4, S5, S6, S7','0_011':'S4, S7',
  '1_000':'S2, S3, S6, S7','1_001':'S1','1_010':'S2','1_011':'S2, S4, S6, S7',
  '2_000':'S4, S5, S6, S7','2_001':'ทุกสถานะยกเว้น S1','2_010':'S1, S3, S4, S5','2_011':'S2, S4, S6, S7'
 };
 for(const p of parts){
  const {id,type}=p,join=type.startsWith('OR')?' + ':' · ';
  const inputs=p.ins.map(t=>short(t.net));
  const formula=short(p.outs[0]?.net||{name:id})+' = '+inputs.join(join);
  if(/^IN_/.test(id)){
   const i=parseInt(id.slice(3,6),2);
   names[id]=['เลือก '+event[i]+' ด้วยสองบิตล่าง','เกตนี้ตรวจ X1 X0 = '+Lab.bits(i,2)+' เท่านั้น เราแยก X2 ไปใช้หลัง B0, B1, B2'+(i===2?' ทุกแถวในคอลัมน์ DASH มีบิตล่างเป็น 1 จึงต่อเข้า B0.IN3 ได้เลย':''),formula]
  }
  if(/^B\d$/.test(id))names[id]=['รวมสี่กรณีก่อนใช้ X2','รวมพจน์ของ WAIT, DOT, DASH และ END ให้ได้บิต '+id[1]+' ตอนปกติ เมื่อ X2 ขึ้น เกต D'+id[1]+'_SAFE จะกำหนดบิตนี้ให้ตรงกับ 101',formula];
  const m=/^D(\d)_(0[01]{2})(N|_STATES.*)$/.exec(id);
  if(m){
   const [,b,k,s]=m,label=event[parseInt(k,2)],which=terms[b+'_'+k];
   if(s==='N')names[id]=[label+' ให้ B'+b+' เป็น 1 เมื่อไร','เมื่อสองบิตล่างเลือก '+label+' ให้ดูว่าตอนนี้อยู่ในกลุ่ม '+which+' หรือเปล่า ถ้าใช่ เกตนี้จะส่ง 1 เข้า B'+b,formula];
   else names[id]=['รวมสถานะของ '+label+' สำหรับ B'+b,'ในคอลัมน์ '+label+' ของตาราง บิต '+b+' เป็น 1 ที่ '+which+' เลยใช้ OR รวม'+(s.endsWith('_A')||s.endsWith('_B')?'เฉพาะ '+inputs.join(', ')+' ก่อน แล้วค่อยรวมสองกลุ่มเข้าด้วยกัน':'สถานะเหล่านี้ไว้เป็นเงื่อนไขเดียว'),formula];
  }
  if(!names[id])throw Error('Missing BDF description '+id);
  [p.title,p.job,p.formula]=names[id];
  p.group=type==='VCC'||type==='GND'?'ไฟเลี้ยง':/^(LED_|S[67]_N)/.test(id)?'Right Box · ไฟแสดงผล':
   /^(STATE_FF|Q\d|RST_N)/.test(id)?'Middle Box · เก็บ Q':
   /^(D\d|B\d|S\d|IN_|STATE_DECODER|X[01]_NOT)/.test(id)?'Left Box · คำนวณ D':
   id==='CLK'?'Clock ร่วม':'Part 1 · จับเวลา';
 }
 const glossary={
  DASH:'QC ดิบของตัวนับกด มีน้ำหนัก 4 ต้องผ่าน PULSE จึงเป็น DASH_VALID',
  NOT_QC:'กลับ QC เพื่อใช้ตรวจ DOT ร่วมกับ PULSE',
  MORSE_PREV:'ปุ่มที่ 7474 จำไว้จากขอบก่อน',
  PRESS_CLR_N:'เมื่อ M และ PREV เป็น 0 พร้อมกันจึงล้างตัวนับกด',
  NOT_MORSE:'กดแล้วเป็น 0 เพื่อล้างตัวนับช่วงปล่อย',
  DOT_VALID:'ปล่อยหลัง 1–3 ขอบ จึงส่งจุดเข้า CODE_X0',
  DASH_VALID:'ปล่อยหลัง 4–7 ขอบ จึงส่งขีดเข้า CODE_X1',
  PAUSE:'QD ของตัวนับปล่อย ให้อินพุต 011 จนกดใหม่',
  NOT_QD:'กลับ QD ของ PAUSE_COUNT เพื่อหยุดช่วงปล่อยที่ 8',
  NOT_PRESS_QD:'กลับ X2 เพื่อหยุดนับ ปิด PULSE และดึง D1 เป็น 0',
  S1_NOT:'ใช้ Y1N ตรง ๆ เพื่อให้ B2 เป็น 1 เมื่อรับ DOT จากสถานะอื่นนอกจาก S1',
  D0:'บิตต่ำสุดของสถานะถัดไป เข้า 1D ของ 74175',
  D1:'บิตกลางของสถานะถัดไป เข้า 2D ของ 74175',
  D2:'บิตสูงสุดของสถานะถัดไป เข้า 3D ของ 74175'
 };
 function meaning(n){
  if(!n.segments.length)return 'ขาออกที่ไม่ได้ต่อสาย';
  const m=/^STATE_DECODER\.Y(\d)N$/.exec(n.name);
  if(m)return 'เป็น 0 เมื่อ Q จำ S'+m[1]+(m[1]>=6?' · ขับไฟ '+(m[1]==6?'N':'C')+' บนบอร์ด':'');
  if(/^S\d$/.test(n.name))return 'เป็น 1 ที่ '+n.name+' · '+letters[+n.name[1]];
  return glossary[n.name]||byId.get(n.name)?.title||terminals.get(n.driver).part.title
 }
 function role(t){
  const {part:p,pin:k,net:n}=t;
  if(!k)return p.type==='INPUT'?'อินพุตของวงจร':'พอร์ตดูผล';
  if(p.type==='74161'){
   if(/^Q[A-D]$/.test(k))return 'บิตน้ำหนัก '+(1<<'ABCD'.indexOf(k[1]))+(k==='QD'?(p.id==='PRESS_COUNT'?' · สร้าง X2':' · สร้าง END'):'');
   if(/^[ABCD]$/.test(k))return 'ข้อมูลโหลดน้ำหนัก '+(1<<'ABCD'.indexOf(k))+' ผูก 0';
   if(k==='RCO')return 'ส่งตัวทดเมื่อนับเต็ม 15';
   if(k==='LDN')return 'โหลดเมื่อ 0 ผูก 1 ไว้';
   if(/^EN[PT]$/.test(k))return 'ENP กับ ENT ต้องเป็น 1 ทั้งคู่จึงนับ';
  }
  if(p.type==='74138'){
   if(k[0]==='G')return 'เปิดใช้เมื่อเป็น '+(k==='G1'?'1':'0');
   if(k[0]==='Y')return 'ลง 0 เมื่ออยู่ S'+k[1];
   return 'บิตน้ำหนัก '+(1<<'ABC'.indexOf(k))+' ของ Q'
  }
  if(k.includes('CLRN'))return 'ล้างทันทีเมื่อเป็น 0';
  if(k.includes('PRN'))return 'ตั้งเป็น 1 เมื่อขานี้เป็น 0';
  if(p.id==='RX_FF'&&k[0]==='2')return 'ครึ่งที่สองของ 7474 ไม่ได้ใช้';
  if(k.includes('CLK'))return 'อ่านค่าที่ขอบขึ้น';
  if(k.endsWith('QN'))return 'ค่ากลับขั้วของ '+k.slice(0,2);
  if(p.id==='STATE_FF')return k[0]==='4'?'ช่องสำรอง':k.endsWith('D')?'ค่าใหม่ของ Q'+(k[0]-1):'สถานะที่จำอยู่ บิต '+(k[0]-1);
  if(p.id==='RX_FF')return k==='1D'?'ระดับปุ่มที่กำลังอ่าน':'ระดับปุ่มที่เก็บไว้';
  return t.out?meaning(n):'รับ '+short(n)
 }
 // Seed the sequential outputs from the selected moment, then propagate through BDF gates.
 // The second, tied-off RX half has no defined power-on value, so leave it unspecified.
 function levels(s,clk){
  const v={Morse_In:s.key,CLK:clk,RST_N:s.rst,'LOGIC_HIGH.1':1,'STATE_GND.1':0,'TIMING_GND.1':0};
  const drive=(id,b)=>{v[terminals.get(id).net.name]=b};
  drive('RX_FF.1Q',s.prev);drive('RX_FF.1QN',1-s.prev);
  for(const [id,num] of [['PRESS_COUNT',s.press],['PAUSE_COUNT',s.pause]]){
   for(let i=0;i<4;i++)drive(id+'.Q'+'ABCD'[i],(num>>i)&1);
   drive(id+'.RCO',0); // Neither counter reaches 15.
  }
  for(let i=0;i<4;i++){
   const bit=(s.q>>i)&1;
   drive('STATE_FF.'+(i+1)+'Q',bit);drive('STATE_FF.'+(i+1)+'QN',1-bit);
  }
  for(let i=0;i<8;i++)drive('STATE_DECODER.Y'+i+'N',+(i!==s.q));
  let pending=parts.filter(p=>/^(AND|OR|NOT)/.test(p.type));
  while(pending.length){
   const more=[];
   for(const gate of pending){
    const args=gate.ins.map(t=>v[t.net.name]);
    if(args.includes(undefined)){more.push(gate);continue}
    v[gate.outs[0].net.name]=gate.type==='NOT'?1-args[0]:gate.type.startsWith('OR')?+args.some(Boolean):+args.every(Boolean);
   }
   if(more.length===pending.length)throw Error('Unresolved wires at '+more.map(p=>p.id));
   pending=more
  }
  return v
 }
 return {parts,byId,terminals,net,meaning,role,levels};
})();
