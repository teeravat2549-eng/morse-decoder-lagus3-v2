// node tools/qd-test.cjs [path to the extracted verification directory]
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
global.window=global;
const M=require("../model.js");require("../lab-core.js");require("./qd-layout.cjs");
const ref=['05105555','12505555','25365555','34505555','45575555','55505555','65165555','75175555'];
for(let q=0;q<8;q++)for(let x=0;x<8;x++){
 const target=Number(ref[q][x]);
 for(const v of [M.next(q,x),Lab.decoder(q,x),Lab.next[q][x]])assert.equal(v,target);
 assert.equal(M.leds(q),q===6?'10':q===7?'01':'00')
}
for(let q=0;q<8;q++)for(let n=0;n<=256;n++){
 let s=M.initial(q);
 for(let t=1;t<=n;t++){s=M.tick(s,1);assert.equal(s.press,Math.min(t,8));assert.equal(s.q,t<=8?q:5)}
 s=M.tick(s,0);assert.equal(s.x,n>=8?4:n>=4?2:n?1:0);assert.equal(s.q,M.next(q,s.x));
 if(n>=8){for(let k=1;k<8;k++){s=M.tick(s,0);assert.equal(s.q,5)}assert.equal(M.tick(s,0).q,0)}
}
for(const l of Lab.alphabet){let s=Lab.run(l).at(-1).after;assert.equal(s.q,l==='C'?7:l==='N'?6:0)}
const az=Lab.run('AZ').filter(f=>f.end).map(f=>f.after.q);
assert.deepEqual(az,[...Lab.alphabet].map(l=>l==='C'?7:l==='N'?6:0));
assert.equal(Lab.run('tap').at(-1).after.q,6);
assert.equal(Lab.run('reset').at(-1).after.q,0);
console.log("PASS QD browser engines, 64 inputs, 2056 length/state trials, A-Z, tap, reset");
if(process.argv[2]){
 const read=f=>fs.readFileSync(path.join(process.argv[2],f),"utf8").trim().split(/\r?\n/);
 const stim=read('regression.mem'),out=read('observed.txt');
 assert.equal(stim.length,16567);assert.equal(out.length,stim.length);
 let s=Lab.sample(0,0,0,0,0,0),l=M.initial();
 for(let i=0;i<stim.length;i++){
   const [rst,key]=[...stim[i]].map(Number),pre=Lab.sample(s.q,s.prev,s.press,s.pause,key,rst);
   l=M.tick(l,key,rst);assert.deepEqual([l.q,l.x],[rst?pre.d:0,pre.x]);
   s=Lab.step(pre);
   assert.equal([Lab.bits(pre.x)+pre.pulse,Lab.bits(s.q),''+s.n+s.c,''+(s.x>>2)].join(' '),out[i].trim(),'edge '+(i+1));
 }
 console.log("PASS browser clock engines compared to ModelSim across "+stim.length+" edges including RST");
}
