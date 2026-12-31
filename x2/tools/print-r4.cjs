// Rebuild the optional R4 A4 bench sheet. Run from x2/ with Playwright and Chrome.
// The positions include the two 6 mm insertion legs, before bend calibration.
const fs=require('node:fs'),{chromium}=require('playwright'),assert=require('node:assert/strict');
process.chdir(require('node:path').resolve(__dirname,'..'));
global.window=global;
require('../eight-paths.js');
const evidence=JSON.parse(fs.readFileSync('wire-verification.json','utf8')).wires;
const jobs=evidence.filter(w=>window.X2_R4_RECHECK.includes(w.id))
 .sort((a,b)=>a.step-b.step)
 .map(w=>({...w,a:w.A,b:w.B,profile_x_y_z_mm:window.SIX_PATHS[Number(w.id.slice(1))-1]}));
assert.deepEqual(jobs.map(w=>w.id),['W250','W253','W235','W230','W224']);
const p=n=>Number(n).toFixed(2);
const prefix='https://teeravat2549-eng.github.io/morse-decoder-lagus3-v2/x2/eight.html?rev=x2-r4a-1231#';
const notes={W250:'วางแนวต่ำก่อนขึ้นที่คอลัมน์ 33',W253:'ข้าม W250 ใกล้คอลัมน์ 17',W235:'ทาบช่วงยาว 25.40 มม. ก่อนวาง W230',W230:'ยกข้าม W235 แล้วกลับเข้าแนว b',W224:'ทาบแนวขนาน W250 และ W241'};
function job(w){
 const record=w;
 const {id,net,step,a,b,cut_mm:n,bends,profile_x_y_z_mm:pts}=w;
 const breaks=[];
 let d=6;
 for(let i=1;i<pts.length;i++){
   d+=Math.hypot(...pts[i].map((v,j)=>v-pts[i-1][j]));
   if(i<pts.length-1)breaks.push(Number(p(d)));
 }
 assert.equal(p(d+6),p(n));assert.equal(breaks.length,bends);assert.ok(Number.isInteger(step));
 const markers=breaks.map(k=>'<path d="M '+k+' 1 V 8" stroke="#105482" stroke-width=".28"/>').join('');
 const lines='<path d="M 0 4.5 H '+n+'" stroke="#64748b" stroke-width=".32"/>';
 function cap(x){return '<path d="M '+x+' .5 V 8.5" stroke="#a03b16" stroke-width=".50"/>'}
 function address(x){return x.replace('.', ' ขา ')}
 const path='<svg xmlns="http://www.w3.org/2000/svg" width="222mm" height="9mm" viewBox="-3 0 222 9">'+lines+markers+cap(0)+cap(n)+'<g font-family="Arial" font-size="2.8" font-weight="bold" fill="#973511"><text x="-1" y="5.6" text-anchor="end">A</text><text x="'+(n+1.2)+'" y="5.6">B</text></g></svg>';
 return '<article><aside><div>ลำดับ '+step+' &nbsp; · &nbsp; '+net+'</div><a href="'+prefix+id+'">'+id+'</a><strong>'+p(n)+' <small>มม.</small></strong></aside><main><header><span><b>'+a+'</b> <small>('+address(record.A_devices[0])+')</small>　→　<b>'+b+'</b> <small>('+address(record.B_devices[0])+')</small></span><span class="note">'+notes[id]+'</span></header>'+path+'<div class="marks"><span>ดัด '+bends+' มุม</span>　'+breaks.map(p).join(' ')+'</div></main><div class="tick"></div></article>';
}
const total=jobs.reduce((s,x)=>s+x.cut_mm,0);
assert.equal(p(total),'733.48');assert.equal(jobs.reduce((sum,w)=>sum+w.bends,0),43);
const content='<!doctype html><html lang="th"><head><meta charset=utf-8><title>R4 · แผ่นทาบสาย 22 AWG</title><style>'+
'@page{size:A4 landscape;margin:0}'+
'*{box-sizing:border-box}'+
'body{font:10pt/1.36 "Leelawadee UI",Tahoma,sans-serif;margin:0;color:#152e48;-webkit-print-color-adjust:exact;print-color-adjust:exact;padding:8mm 10mm;width:297mm}'+
'h1,h2,p{margin:0}'+
'a{text-decoration:none;color:#055d5b}'+
'h1{font-size:20pt;line-height:1.18;letter-spacing:-.4pt}'+
'h1 small{font-size:10pt;font-weight:600;letter-spacing:.1pt}'+
'header,section,footer{display:flex;align-items:center;justify-content:space-between}'+
'section{height:20mm;border-bottom:.6mm solid #136f6b}'+
'section p{font-size:9.8pt;margin-top:1.7mm}'+
'section div:last-child{text-align:center;color:#065b59;font-size:9.1pt;font-weight:600}'+
'section svg{display:block;margin:auto}'+
'small{color:#566778;font-size:9.1pt}'+
'article{display:flex;align-items:center;gap:4mm;height:30mm;border-bottom:.2mm solid #9eb8bf}'+
'aside{width:32mm;padding-left:2mm;border-left:1mm solid #12807c}'+
'aside div{font-size:8.9pt;color:#41586f}'+
'aside a{display:block;font:700 16pt/1.17 Arial}'+
'aside strong{font:700 13pt/1.2 Arial}'+
'main{width:222mm}'+
'main svg{margin:1mm 0 1mm;display:block}'+
'.marks{font:10.2pt/1.25 Consolas,monospace;word-spacing:0;white-space:nowrap}'+
'.marks span{font:600 8.8pt "Leelawadee UI";color:#105482}'+
'.note{font-size:9.4pt;color:#045e59}'+
'.tick{width:4.8mm;height:4.8mm;margin-left:auto;border:.35mm solid #688291;border-radius:.8mm}'+
'article header{font-size:10.8pt;margin-left:3mm}'+
'footer{height:22mm;font-size:9.2pt;gap:9mm;align-items:flex-start;padding-top:3mm}'+
'footer p{width:50%;line-height:1.48}'+
'footer b{color:#055d5b}'+
'</style></head><body><section><div><h1>R4　ใบตัดและจุดดัด 5 เส้น　<small>LAGUS3　/　X2　·　แผน A　·　22 AWG</small></h1><p>ทาบสายตรงจากปลาย A ถึง B　ขีดสีเข้มกลางเส้นคือจุดดัด วัดสะสมจาก A เป็นมิลลิเมตร　รวม '+p(total)+' มม.</p></div><div><svg width="52mm" height="6mm" viewBox="-1 0 52 6"><path d="M 0 1 V 5 M 0 3 H 50.0117 M 50.0117 1 V 5" stroke="#095f5f" stroke-width=".34" fill="none"/></svg>ตรวจสเกล 50 มม.　·　พิมพ์ A4 แนวนอน 100%</div></section>'+
jobs.map(job).join('')+'<footer><p><b>ก่อนทาบ</b> วัดเส้น 50 มม. ถ้าขนาดคลาดให้ใช้ตัวเลขกำกับ เผื่อขาเสียบด้านละ 6 มม. แล้ว ยังไม่ชดเชยรัศมีดัด ลองดัดตัวอย่างก่อนตัดชุดจริง คลิกเลข W เพื่อดูทิศทางและระดับสาย</p><p><b>ก่อนเสียบ</b> ถอดไฟทุกแหล่ง ทำรายการที่คั่นอยู่ตามลำดับเต็มด้วย ถ้าต่อไว้แล้ว ยก W171 และ W269 ออกเท่าที่จำเป็น ใส่ชิ้นเดิมคืนลำดับ 218 และ 266 ตามลำดับ　<a href="'+prefix+'bend-checks">เปิดคู่มือ ↗</a></p></footer></body></html>';
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const page=await browser.newPage();await page.setContent(content);await page.emulateMedia({media:'print'});
 const fit=await page.evaluate(async()=>{await document.fonts.ready;return [...document.querySelectorAll('article,main,.marks,section,aside,footer')].filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1).map(e=>[e.tagName,e.className,e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight])});
 assert.deepEqual(fit,[]);
 await page.pdf({path:'R4-5-wires.pdf',printBackground:true,preferCSSPageSize:true,tagged:true});console.log('5 wires, 43 bend marks, nominal total mm',p(total))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
