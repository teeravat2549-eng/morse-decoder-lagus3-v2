const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const {next,leds,names,bits,tick,initial,demo}=Morse;
const states=[0,1,2,3,4,5,6,7];
const labels=['Idle','−','− ·','− · −','− · − ·','Trap','LED N','LED C'];
const codes=['000','001','010','011','1xx'];
const name=x=>names[Math.min(x,4)];
const legend='<b>X2 X1 X0</b>'+codes.map((c,i)=>'<b>'+c+' '+name(i)+'</b>').join('');
$('.legend').innerHTML=legend;
const ink='#1c263a',orange='#ac510c',red='#bc2337',violet='#5934ab',teal='#08756d';
const xy=[[120,145],[310,145],[500,145],[690,145],[880,145],[205,390],[500,390],[880,390]];
// Each entry is one directed path, including the part shared with other arrows.
const routes={
 '01':['M156 145H272',215,132], '12':['M346 145H462',405,132],
 '23':['M536 145H652',595,132], '34':['M726 145H842',785,132],
 '26':['M500 181V352',525,269],'47':['M880 181V352',906,269],
 '10':['M310 109V36H27V124H89',278,25,red],
 '30':['M690 109V36H27V124H89',659,25,red],
 '50':['M169 390H27V124H89',72,377,red],
 '05':['M120 181V242H205V352',168,217,orange],
 '15':['M310 181V242H205V352',264,217,orange],
 '25':['M477 173V242H205V352',426,217,orange],
 '35':['M690 181V242H205V352',640,217,orange],
 '45':['M916 145H1000V242H205V352',941,217,orange],
 '61':['M519 359V294H333V175',397,283,ink,true],
 '71':['M899 359V294H333V175',723,283,ink,true],
 '65':['M500 426V462H205V428',389,451,ink,true],
 '75':['M880 426V462H205V428',715,451,ink,true]
};
xy.forEach(([x,y],q)=>{
  const side=q>=5?-1:1;
  routes[''+q+q]=['M'+(x+side*17)+' '+(y-32)+' c'+side*5+' -45 '+side*65+' -13 '+side*16+' 18',
    x+side*(q===5?45:q>=6?61:48),y-65,q===5?orange:ink];
});
const groups={};
for(const q of states)for(let x=0;x<5;x++)(groups[''+q+next(q,x)]??=[]).push(codes[x]);
function diagram(id,q=-1,x=-1,d=-1){
  const markers=[ink,orange,red,teal].map((c,i)=>'<marker id="'+id+i+'" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="'+c+'" stroke-width="1.7"/></marker>').join('');
  const text=(a,b,s,c=ink,cls='')=>'<text class="'+cls+'" x="'+a+'" y="'+b+'" fill="'+c+'">'+s+'</text>';
  const arrow=(path,col,dash,hot=false)=>'<path d="'+path+'" fill="none" stroke="'+col+'" stroke-width="'+(hot?4:2.3)+'" '+(dash?'stroke-dasharray="8 6"':'')+' marker-end="url(#'+id+[ink,orange,red,teal].indexOf(col)+')"/>';
  let paths=arrow('M36 149H82',ink),tags=text(57,171,'RST');
  for(const [k,g] of Object.entries(groups)){
    const [p,a,b,c=ink,dash]=routes[k];
    paths+='<g data-route="'+k+'">'+arrow(p,c,dash)+'</g>';
    tags+=text(a,b,g.join(k==='45'?'/':' / '),c);
  }
  if(q>=0&&x>=0)paths+=arrow(routes[''+q+d][0],teal,false,true);
  const nodes=xy.map(([a,b],i)=>{
    const active=i===d, c=active?teal:i===5?red:i>=6?violet:ink;
    return '<circle cx="'+a+'" cy="'+b+'" r="35" stroke="'+c+'" stroke-width="'+(active?4:2.6)+'" fill="'+(active?'#d5f6ef':'#fffefa')+'"/>'+
      text(a,b-3,'S'+i,c,'nodeText')+text(a,b+20,leds(i),i>=6?red:c,'nodeText')+
      (i>=5?text(a+79,b+7,labels[i],c):text(a-43,b-52,labels[i],violet));
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1025 482" role="img" aria-label="State Diagram S0 ถึง S7 อ่านเส้นทางทั้งหมดในตาราง"><defs>'+markers+'</defs>'+paths+tags+nodes+'</svg>';
}
const meaning=[
 'เริ่มรอรหัส รับ 010 ไป S1 ถ้าตัวแรกเป็น 001 ไป S5 ส่วน 000 และ 011 อยู่ที่เดิม',
 'จำขีดแรก รับ 001 ไป S2 ถ้าขีดซ้ำไป S5 ถ้าจบตรงนี้กลับ S0',
 'ได้ขีดจุด ถ้า 011 ไป S6 เปิด N ถ้า 010 ไป S3 เพื่อต่อเป็น C ถ้า 001 ไป S5',
 'ได้ขีดจุดขีด รับ 001 ไป S4 ถ้า 010 ไป S5 ถ้าจบตอนนี้กลับ S0',
 'ครบขีดจุดขีดจุด รอ 011 ไป S7 เปิด C ถ้ารับจุดหรือขีดเพิ่มไป S5',
 'รหัสผิดหรือกดนานเกิน ไฟดับทั้งคู่ 000, 001, 010 และ 1xx วน S5 จนรับ 011 จึงกลับ S0',
 'ไฟ N ติด 000 หรือ 011 ค้าง S6 รับ 010 ไป S1 รับ 001 หรือ 1xx ไป S5',
 'ไฟ C ติด 000 หรือ 011 ค้าง S7 รับ 010 ไป S1 รับ 001 หรือ 1xx ไป S5'
];
const lines=(lo,hi)=>'<div class="lines">'+states.slice(lo,hi).map(q=>'<p><b>S'+q+' / '+leds(q)+'</b> '+meaning[q]+'</p>').join('')+'</div>';
const minText='เริ่มแยก S6 และ S7 ตามไฟ ในกลุ่มไฟดับ ลอง END จะแยก S2 กับ S4 ออกมาได้ จากนั้นลอง DOT แล้ว END เพื่อแยก S1 กับ S3 สุดท้าย DASH, DOT, END ทำให้ S0 เปิด N แต่ S5 ยังไม่เปิดไฟ จึงต้องเก็บครบ 8 สถานะ ใช้ D flip-flop 3 ตัว';
$('#guide').innerHTML='<article><h3>2.1 &nbsp; ทำไมย่อ OVERLONG เป็น 1xx</h3><p>หลังขอบกดที่ 8 ภาคจับเวลาส่ง 100 รอให้ FSM อ่านที่ขอบถัดไป เพราะยังไม่ปล่อยเพื่อรับ DOT หรือ DASH และยังไม่มี END</p><p>ลองป้อน 101, 110 หรือ 111 เพื่อทดสอบ FSM ได้ด้วย ทั้งสี่รหัสมี X2 = 1 เหมือนกัน จึงให้ไป S5 (Trap) ทุกกรณี แม้แต่ 111 ก็ไม่ถือเป็น END เพราะ END ต้องเป็น 011</p>'+lines(0,8)+'</article>'+
 '<article><h3>2.2 &nbsp; นับให้ครบ 8 กรณีต่อวง</h3><p>000, 001, 010, 011 รวม 4 กรณี ส่วน 1xx คลุม 100, 101, 110, 111 อีก 4 กรณี จึงมี 2³ = 8 กรณีต่อวง ทั้งหมด 8 × 8 = 64 คู่ ดูได้ใน <a href="#tab-kmap">State Table</a></p></article>'+
 '<article><h3>2.3 &nbsp; ยุบสถานะได้อีกไหม</h3><p>'+minText+'</p><p>RST_N = 0 กลับ S0 ได้จากทุกวง มีลำดับก่อน X และไม่รวมอยู่ใน 8 รหัส</p></article>';
let sequence,index,player,selected;
function pause(){clearInterval(player);player=null;$('#play').textContent='▶ เล่น'}
function show(){
  const s=sequence[index], q=s.q;
  $('#snapshot').innerHTML=[['ปุ่ม · หลังขอบ',s.down?'กด '+s.press:'พัก '+s.gap],['X ที่รับ',bits(s.x)+' '+name(s.x)],['Q → D ก่อนขอบ',bits(s.before)+' → '+bits(q)],['หลังขอบ · N,C','S'+q+' / '+leds(q)]].map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('');
  const binary=n=>n.toString(2).padStart(4,'0');
  $('#pins').textContent='QD QC QB QA หลังขอบ　•　PRESS '+binary(s.press)+'　•　PAUSE '+binary(s.gap);
  $('#ticks').innerHTML=sequence.map((f,i)=>'<button data-index="'+i+'" class="'+(f.down?'down':'up')+'" aria-pressed="'+(i===index)+'" aria-label="ขอบ '+(i+1)+(f.down?' กด':' ปล่อย')+'">'+(i+1)+'</button>').join('');
  $('#position').textContent='ขอบ '+(index+1)+' / '+sequence.length;
  $('#prev').disabled=index===0;$('#next').disabled=index===sequence.length-1;
  $('#reason').textContent=s.x>=4?(s.down?'รับ OVERLONG จาก QD เดิมที่เป็น 1 · เข้า S5 และค้างตัวนับที่ 1000':'ขอบปล่อยแรกหลัง OVERLONG · QD ยังเป็น 1 ก่อนขอบ จึงเข้า S5 ไม่ส่งสัญลักษณ์ซ้ำ หลังขอบเริ่มนับพักที่ 1'):
    s.press===8?'หลังขอบกดที่ 8 · QD = X2 เพิ่งขึ้นเป็น 1 ตัวนับหยุดที่ 1000 ขอบนี้รับ WAIT จึงยังอยู่ S'+q+' · ขอบหน้าจะรับ 100 แม้ปล่อยทันที':
    s.press===7?'ครบ 7 ขอบ (0111) แล้ว QD ยังเป็น 0 ปล่อยได้ DASH กดต่ออีกขอบจะสร้าง X2 = 1':
    s.x===3?'รับ END แล้ว '+(q===6?'ไฟ N ติด':q===7?'ไฟ C ติด':'กลับหรือคงที่ S0'):
    s.gap===8?'พักครบ 8 ขอบ เพิ่งเตรียม 011 ถ้ายังปล่อยที่ขอบหน้า FSM จึงรับ END':
    s.x?'ปล่อยแล้ว รับ '+name(s.x)+' ที่ขอบนี้'+(q===2?' ต้องรอดูว่าจะจบเป็น N หรือไปต่อเป็น C':''):
    q===5?'ยังอยู่ S5 การปล่อยหลังจากกดเกินไม่ส่ง DASH ซ้ำ ต้องรอ END':
    s.down?'กำลังนับขอบกด Q ยังเหมือนเดิม':'กำลังนับช่วงปล่อย';
  if($('#next').disabled)pause();
}
function choose(k){
  pause();selected=k;sequence=demo(k);index=['7','8','held'].includes(k)?7:k==='edge'?25:0;
  $$('[data-case]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.case===selected));show();
}
$$('[data-case]').forEach(b=>b.onclick=()=>choose(b.dataset.case));
$('#ticks').onclick=e=>{if(e.target.dataset.index!==undefined){pause();index=+e.target.dataset.index;show()}};
$('#prev').onclick=()=>{pause();index--;show()};$('#next').onclick=()=>{pause();index++;show()};
$('#play').onclick=()=>{if(player)return pause();if(index===sequence.length-1){index=0;show()}
 $('#play').textContent='Ⅱ พัก';player=setInterval(()=>{index++;show()},600)};
choose('8');
// A symbol bypasses the timer. A manual tick or timed hold continues its counters.
let historyQ=[initial()],timer,held=false;
const last=()=>historyQ.at(-1);
function showSim(){
 const s=last();let edgeNumber=0;
 $('#graph').innerHTML=diagram('main',s.before,s.x,s.q);
 const graph=$('#graph');
 if(graph.scrollWidth>graph.clientWidth)graph.scrollLeft=xy[s.q][0]/1025*graph.scrollWidth-graph.clientWidth/2;
 $('#undo').disabled=historyQ.length<2;
 $('#transition').textContent=(s.asyncReset?'RST_N = 0 · S'+s.before+' → S0 · ตัวนับยังอยู่ที่เดิม':s.x===undefined?'เริ่มที่ S'+s.q:'S'+s.before+'  →  '+bits(s.x)+' '+name(s.x)+'  →  S'+s.q)+'　 Q = '+bits(s.q)+'　 LED N,C = '+leds(s.q);
 $('#count').textContent='กด '+s.press+' · พัก '+s.gap+'　'+(s.press===8?'QD = 1 · เตรียม 100':s.gap===8?'เตรียม END':'');
 $('#log').innerHTML=historyQ.length===1?'':'<table><thead><tr><th>↑</th><th>ปุ่ม</th><th>Q ก่อน</th><th>X</th><th>D</th><th>Q หลัง</th><th>N,C</th></tr></thead><tbody>'+historyQ.slice(1).map((f,i)=>f.asyncReset?'<tr><td>RST</td><td>เคลียร์ Q</td><td>'+bits(f.before)+'</td><td>—</td><td>—</td><td>S0</td><td>00</td></tr>':'<tr><td>'+(++edgeNumber)+'</td><td>'+(f.down===undefined?'ป้อน X':f.down?'กด':'ปล่อย')+'</td><td>'+bits(f.before)+'</td><td>'+bits(f.x)+' '+name(f.x)+'</td><td>'+bits(f.q)+'</td><td>S'+f.q+'</td><td>'+leds(f.q)+'</td></tr>').reverse().join('')+'</tbody></table>';
 window.drawHistory?.(historyQ);
}
function stopKey(){clearInterval(timer);timer=null;held=false}
function reset(q){stopKey();historyQ=[initial(q)];$('#start').value=q;showSim()}
$('#start').innerHTML=states.map(i=>'<option value="'+i+'">S'+i+'　'+labels[i]+'</option>').join('');
$('#start').onchange=e=>reset(+e.target.value);
$('#undo').onclick=()=>{stopKey();if(historyQ.length>1)historyQ.pop();showSim()};
$('#reset').onclick=()=>reset(0);
$('#asyncReset').onclick=()=>{
 stopKey();const old=last();historyQ.push({...old,before:old.q,q:0,x:undefined,asyncReset:true});showSim()
};
$('#symbols').innerHTML=states.map(i=>'<button data-x="'+i+'" class="'+(i>=4?'error':'')+'">'+bits(i)+' '+name(i)+'</button>').join('');
$$('[data-x]').forEach(b=>b.onclick=()=>{
 stopKey();const x=+b.dataset.x,before=last().q;
 historyQ.push({...initial(next(before,x)),before,x});showSim()
});
function sample(down){historyQ.push(tick(last(),down));showSim()}
$('#press').onclick=()=>{stopKey();sample(true)};
$('#release').onclick=()=>{stopKey();sample(false)};
const hold=$('#hold');
window.addEventListener('blur',stopKey);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopKey()});
function startHold(){if(!held)historyQ[historyQ.length-1]={...last(),gap:0};held=true;if(!timer)timer=setInterval(()=>{
 sample(held);if(!held&&last().x===3)stopKey();
},250)}
hold.onpointerdown=e=>{if(e.button!==0)return;hold.setPointerCapture(e.pointerId);startHold()};
hold.onlostpointercapture=hold.onpointercancel=hold.onpointerup=()=>{held=false};
hold.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();startHold()}};
hold.onkeyup=hold.onblur=()=>{held=false};
window.addEventListener('blur',()=>{stopKey();pause()});
showSim();

let full=false,choice=[2,3],shown=null;
const columns=()=>full?states:[0,1,2,3,4];
function value(n,mode){
 return [...bits(n)].map((b,i)=>b==='1'&&(mode==='all'||mode==='D'+(2-i))?'<i class="d'+(2-i)+'">1</i>':b).join('');
}
function matrix(cols,print=false){
 const mode=print?'all':$('#colors').value;
 return '<table class="state"><thead><tr><th rowspan="2">State</th><th colspan="3">Present</th><th colspan="'+cols.length+'">Input (X₂ X₁ X₀) &nbsp; → &nbsp; Next State (D₂ D₁ D₀)</th><th rowspan="2">LED<br>N/C</th></tr><tr><th>Q₂</th><th>Q₁</th><th>Q₀</th>'+
 cols.map(x=>'<th>'+(cols.length===5?codes[x]:bits(x))+' <span>'+name(x)+'</span></th>').join('')+'</tr></thead><tbody>'+
 states.map(q=>'<tr><th>S'+q+(q>=5?' '+labels[q]:'')+'</th><td>'+[...bits(q)].join('</td><td>')+'</td>'+
 cols.map(x=>{
 const d=next(q,x),key=q*8+x;
 const v=value(d,mode);
 const visible=!shown||shown.has(key);
 return '<td class="'+(x>=4?'bad':'')+'">'+(print?v:'<button data-cell="'+key+'" class="'+(choice&&choice[0]===q&&choice[1]===x?'selected':'')+'" aria-label="S'+q+' รับ '+(cols.length===5?codes[x]:bits(x))+' '+(visible?bits(d):'เติมช่อง')+'">'+(visible?v:'···')+'</button>')+'</td>';
 }).join('')+'<td class="'+(q>=6?'err':'')+'">'+(shown&&!cols.every(x=>shown.has(q*8+x))?'··':leds(q))+'</td></tr>').join('')+'</tbody></table>';
}
const keys=()=>states.flatMap(q=>columns().map(x=>q*8+x));
function paint(){
 const scroll=$('#matrix').scrollLeft;
 $('#matrix').innerHTML=matrix(columns());document.dispatchEvent(new CustomEvent('statepicked',{detail:choice?[choice[0]*8+choice[1],full]:null}));$('#matrix').scrollLeft=scroll;
 $('#expand').textContent=full?'รวม 100–111 เป็น 1xx':'ขยาย 1xx เป็น 4 คอลัมน์';
 $('#fill').disabled=!shown||shown.size===keys().length;
 $('#read').textContent='เลือกช่องเพื่อเทียบลูกศรกับค่า D ในตาราง';
 $('#mini').innerHTML=diagram('mini');
 if(choice){
  const [q,x]=choice,d=next(q,x);
  $('#read').textContent='S'+q+' รับ '+(full?bits(x):codes[x])+' → S'+d+' จึงเขียน D = '+bits(d)+'　ไฟ N,C ของแถวนี้อ่านจาก S'+q+' ได้ '+leds(q)+' หลังขอบจึงเป็น '+leds(d);
  $('#mini').innerHTML=diagram('mini',q,x,d);
 }
 if(shown)$('#read').textContent+='　•　เติมแล้ว '+shown.size+' / '+keys().length+' ช่อง';
}
function selectCell(k){
 choice=[k>>3,k%8];shown?.add(k);paint();
 const b=$('[data-cell="'+k+'"]');b.focus({preventScroll:true});
 const box=$('#matrix'),r=b.getBoundingClientRect(),bar=box.getBoundingClientRect();
 if(r.right>bar.right||r.left<bar.left)box.scrollLeft+=r.left-bar.left-40;
}
$('#matrix').onclick=e=>{const b=e.target.closest('button');if(b)selectCell(+b.dataset.cell)};
$('#blank').onclick=()=>{shown=new Set();choice=null;$('#paired').open=true;paint()};
$('#fill').onclick=()=>selectCell(keys().find(k=>!shown.has(k)));
$('#all').onclick=()=>{shown=null;choice=null;paint()};
$('#colors').onchange=paint;
$('#expand').onclick=()=>{
 full=!full;
 if(shown)for(const q of states){
   const base=q*8+4;
   if(full&&shown.has(base))for(let i=1;i<4;i++)shown.add(base+i);
   if(!full){
    if(![0,1,2,3].every(i=>shown.has(base+i)))shown.delete(base);
    for(let i=1;i<4;i++)shown.delete(base+i);
   }
 }
 if(choice&&!full&&choice[1]>=4)choice=shown&&!shown.has(choice[0]*8+4)?null:[choice[0],4];
 paint()
};
paint();
const equations=[0,1,2].map(j=>{
 const sums=[0,1,2,3].map(x=>{
  const qs=states.filter(q=>(next(q,x)>>j)&1);
  return '<span>'+bits(x).slice(1)+'</span> '+(qs.length===8?'(1)':'('+qs.map(q=>'S'+q).join('+')+')');
 });
 return '<div class="formula">B'+j+' = '+sums.slice(0,2).join(' + ')+'<br>　　 + '+sums.slice(2).join(' + ')+'</div>';
}).join('');
const formulas='<div class="equations"><div>'+equations+'</div><div><b>เมื่อรวม X2</b><div class="formula">D0 = B0 + X2<br>D1 = B1 · ¬X2<br>D2 = B2 + X2</div><div class="formula">LED_N = Q2·Q1·¬Q0<br>LED_C = Q2·Q1·Q0</div></div></div>';
const help='ให้ B2 B1 B0 เป็นผลเดิมจาก X1 X0 ตัวเลขสีแดงคือเงื่อนไขของสองบิตนี้ เช่น 10 แทน X1·¬X0 เมื่อ X2 = 0 ใช้ B ตามเดิม เมื่อ X2 = 1 บังคับ D เป็น 101 ทุกแถว';
$('#derive').innerHTML='<article><h3>อ่านสีแบบหน้า 5</h3><p>'+help+'</p>'+formulas+'<p>กรณี 10 ให้ B0 = 1 ทุกสถานะ จึงต่อ IN_010 เข้า B0.IN3 ได้เลย ส่วน 1xx ให้ไฮไลต์ D2 กับ D0 เท่านั้น ค่า D1 ต้องเป็น 0</p></article>';
const gray=[0,1,3,2];
function maps(j){
 return [0,1].map(z=>'<h3>X2 = '+z+'</h3><div class="side">'+[0,1].map(h=>'<div class="scroller"><table><thead><tr><th>Q2='+h+'</th>'+gray.map(i=>'<th>'+bits(i).slice(1)+'</th>').join('')+'</tr></thead><tbody>'+gray.map(i=>'<tr><th>'+bits(i).slice(1)+'</th>'+gray.map(k=>{const n=next(4*h+i,4*z+k)>>j&1;return '<td class="'+(n?'d'+j:'')+'">'+n+'</td>'}).join('')+'</tr>').join('')+'</tbody></table></div>').join('')+'</div>').join('');
}
$('#derive').insertAdjacentHTML('beforeend','<details><summary>ดูค่า D ทีละบิตก่อนจับกลุ่ม · เทียบหน้า 6–7</summary><p>แถว Q1 Q0 คอลัมน์ X1 X0 เรียงแบบ Gray code แยกตาม X2 และ Q2</p><select id="mapbit" aria-label="เลือกบิต"><option value="0">D0</option><option value="1">D1</option><option value="2">D2</option></select><div id="maps"></div></details>');
$('#mapbit').onchange=()=>$('#maps').innerHTML=maps(+$('#mapbit').value);
$('#mapbit').onchange();
let size=20;
$('#cue').onclick=()=>$('#cue').textContent=$('#speech').classList.toggle('hide')?'แสดงคิววาด':'ซ่อนคิววาด';
function zoom(n){size=Math.min(36,Math.max(16,size+n));$('#speech').style.setProperty('--speech',size+'px')}
$('#bigger').onclick=()=>zoom(2);$('#smaller').onclick=()=>zoom(-2);
function openTab(){
 stopKey();pause();
 const hash=location.hash.slice(1);
 const matched=/^v14-s([1-9]|1[0-4])$/.exec(hash),step=matched?+matched[1]:1;
 const current=$$('.page').find(el=>el.id===hash)?.id||(matched?'tab-video14':'tab-overview');
 $$('.page').forEach(el=>el.hidden=el.id!==current);
 $$('nav a,#tab-video14 .tools a').forEach(a=>{
 if([current,'v14-s'+step].includes(a.hash.slice(1)))a.setAttribute('aria-current','page');
 else a.removeAttribute('aria-current')
 });
 if(current==='tab-video14'){
 $('#speech').innerHTML='<h2>Step '+step+' · '+stepTitles[step-1]+'</h2>'+
 chapters[step-1].map(([cue,s],i)=>'<article data-cue="'+i+'"><h3>'+String(i+1).padStart(2,'0')+'　'+cue+'</h3><p>'+s+'</p></article>').join('')+
 (step<14?'<a href="#v14-s'+(step===9?11:step+1)+'">ไป Step '+(step===9?11:step+1)+' →</a>':'<a href="#tab-overview">กลับไปเริ่มต้น</a>');
 }
 for(const frame of $$('iframe[data-src]'))if(!frame.closest('.page').hidden&&!frame.hasAttribute('src'))frame.src=frame.dataset.src;
 window.scrollTo(0,0);
}
window.addEventListener('hashchange',openTab);openTab();
for(const [id,selector] of [['graph','#diagramPaper'],['matrix','#tablePaper']]){
 const wrap=$(selector),btn=document.createElement('button');
 btn.className='fit';btn.textContent='ดูเต็มหน้า';
 btn.onclick=()=>btn.textContent=wrap.classList.toggle('fitAll')?'ขยายดูทีละส่วน':'ดูเต็มหน้า';
 wrap.querySelector('.paperhead').append(btn);
}
$('#print').innerHTML='<div class="sheet"><div class="paperhead"><strong>Mini Project &nbsp; / &nbsp; LAGUS3</strong><b>04</b></div>'+
 $('.intro').outerHTML+'<div class="legend">'+legend+'</div><h2>State Diagram &nbsp; · &nbsp; S / LED N,C</h2>'+
 diagram('pdf')+'<div class="caption"><span>สีส้มไป S5</span><span>สีแดงรับ END กลับ S0</span><span>เส้นประเริ่มตัวใหม่</span></div>'+
 '<p><b>4 Hz</b> &nbsp; ปล่อยหลัง 1–3 ขอบเป็น DOT หลัง 4–7 เป็น DASH ขอบ 8 ยก QD ขอบถัดไปเข้า S5<br>พักครบ 8 ขอบเตรียม END รับที่ขอบถัดไปถ้ายังปล่อยอยู่ · RST_N = 0 กลับ S0 จากทุกวง</p>'+
 lines(0,8)+'<div class="stamp">OVERLONG = PRESS ≥ 8 CLK↑ @ 4 Hz (ราว 1.75–2.00 s) · 1xx → S5 ทุกวง · 8 × 8 = 64 คู่</div><h2>2.3 &nbsp; State minimization</h2><p>'+minText+'</p></div>'+
 '<div class="sheet"><div class="paperhead"><strong>State Table</strong><b>05</b></div>'+
 '<h2>Present State Q &nbsp; → &nbsp; Next State D</h2>'+matrix([0,1,2,3,4],true)+$('#tablePaper .caption').outerHTML+
 '<p>ไฟ N/C อ่านจาก Q ปัจจุบัน ส่วน D จะกลายเป็น Q ที่ขอบขึ้นถัดไปเมื่อ RST_N = 1<br>1xx คือ OVERLONG รวม 4 ค่าอินพุต ทุกช่องให้ D = 101 ซึ่งเป็นรหัสของ S5 (Trap)</p>'+
 '<h2>Boolean &nbsp; · &nbsp; จากช่องที่ไฮไลต์</h2><p>'+help+'</p>'+formulas+
 '<p class="briefproof">D0, D2 ใช้ X2 + ¬X2·B = (X2 + ¬X2)(X2 + B) = X2 + B<br>D1 ใช้ X2·0 + ¬X2·B1 = ¬X2·B1 จึงใช้ AND ที่ปลาย B1</p><div class="stamp">ตัวอย่าง S2 รับ 011 จึงได้ D = 110 ตอนนี้ไฟยังเป็น 00 หลังขอบขึ้นจึงเข้า S6 แล้วเปิดไฟ N<br>ถ้า S2 รับ 1xx ได้ D = 101 หลังขอบขึ้นเข้า S5 ไฟทั้งคู่ดับ</div></div>';

if(location.protocol==="file:") document.querySelector('.actions a[href="../#tab-overview"]').href="https://teeravat2549-eng.github.io/morse-decoder-lagus3-v2/#tab-overview";
