// One input alphabet and one register convention for both documents.
window.Lab = (() => {
  const next = [[0,5,1,0],[1,2,5,0],[2,5,3,6],[3,4,5,0],[4,5,5,7],[5,5,5,0],[6,5,1,6],[7,5,1,7]];
  const bits = (n,k=3) => n.toString(2).padStart(k,'0');
  const names = ['WAIT','DOT','DASH','END','OVERLONG'];
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const codes='.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --..'.split(' ');
  for(const row of next)row.push(5,5,5,5);
  function sample(q,prev,press,pause,key,rst=1){
    if(!rst) q=0;
    if(key) pause=0; // asynchronous clear on PAUSE_COUNT
    if(!key&&!prev) press=0;
    const pulse=+(prev&&!key&&press<8), x=press===8?4:pause>=8?3:pulse?(press>=4?2:1):0;
    return {q,prev,press,pause,key,rst,pulse,x,d:next[q][x],n:+(q===6),c:+(q===7)};
  }
  // Inputs change between edges. Both snapshots refer to the same rising edge.
  function step(b){
    return sample(b.rst?b.d:0,b.key,b.key?Math.min(8,b.press+1):0,b.key?0:Math.min(8,b.pause+1),b.key,b.rst);
  }
  function run(test){
    const frames=[];
    let s=sample(0,0,0,0,0);
    function tick(key,letter,rst=1,tap=false){
      const before=sample(s.q,s.prev,s.press,tap?0:s.pause,key,rst);
      s=step(before);
      frames.push({before,after:s,letter,tap});
    }
    for(const letter of test==='AZ'?alphabet:['tap','reset','hold','eight','seven'].includes(test)?'N':test){
      const code=letter==='+'?'-.-..':codes[alphabet.indexOf(letter)];
      [...code].forEach((symbol,i)=>{
        for(let j=0;j<(symbol==='-'?4:2);j++)tick(1,letter);
        for(let j=0;j<(i===code.length-1?10:2);j++)tick(0,letter);
      });
      frames.at(-1).end=true;
    }
    if(['hold','eight','seven'].includes(test)){
      const n={hold:16,eight:8,seven:7}[test];
      for(let i=0;i<n;i++)tick(1,'PRESS');
      for(let i=0;i<10;i++)tick(0,'PAUSE');
    }
    if(test==='tap')tick(0,'N',1,true);
    if(test==='reset'){
      for(let i=0;i<9;i++)tick(1,'PRESS');
      tick(1,'RST',0);tick(1,'X2');tick(0,'RST',0);tick(0,'WAIT');
    }
    return frames;
  }
  // Decoder and gate implementation, independent of the transition lookup.
  function decoder(q,x,fault=0){
    const k=x&3, x2=x>>2;
    const i=(...qs)=>+qs.includes(q);
    const a=[q&1,i(0,2,4,5,6,7),+(fault!==2),i(4,7)];
    const b=[i(2,3,6,7),i(fault===1?2:1),i(2),i(2,4,6,7)];
    const c=[+(q>=4),+(q!==1),i(1,3,4,5),i(2,4,6,7)];
    return ((c[k]|x2)<<2)|((b[k] & (1-x2))<<1)|(a[k]|x2);
  }
  return {next,names,bits,run,sample,step,decoder,alphabet,codes};
})();
