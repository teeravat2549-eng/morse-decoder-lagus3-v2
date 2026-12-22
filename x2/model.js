// Inputs sampled immediately before CLK↑. N and C belong to the registered Q.
const Morse = (() => {
  const normal = [
    [0,5,1,0], [1,2,5,0], [2,5,3,6], [3,4,5,0],
    [4,5,5,7], [5,5,5,0], [6,5,1,6], [7,5,1,7]
  ];
  const names = ['WAIT','DOT','DASH','END','OVERLONG'];
  const bits = n => n.toString(2).padStart(3,'0');
  const leds = q => q===6?'10':q===7?'01':'00';
  const next = (q,x) => x & 4 ? 5 : normal[q][x];
  const initial = (q=0) => ({q,press:0,gap:0});
  function tick({q,press,gap},down,rst=1) {
    // QD reflects the count before this rising edge, including the first release.
    if (!rst) q=0;
    const overlong = press===8;
    const x = overlong ? 4 : down ? 0 : press>=4 ? 2 : press ? 1 : gap>=8 ? 3 : 0;
    return {before:q,x,down,q:rst?next(q,x):0,
      press:down?Math.min(8,press+1):0,gap:down?0:Math.min(8,gap+1)};
  }
  function run(samples,q=0) {
    let state=initial(q);
    return samples.map(down => (state=tick(state,down)));
  }
  const examples = {
    '7': [7,-10], '8':[8,-10], N:[4,-2,2,-10], C:[4,-2,2,-2,4,-2,2,-10],
    K:[4,-2,2,-2,4,-10], extra:[4,-2,2,-2,4,-2,2,-2,2,-10],
    held:[16,-10], edge:[4,-2,2,-10,8,-10], clear:[4,-2,2,-10,10,-10,4,-2,2,-10]
  };
  function demo(key) {
    return run(examples[key].flatMap(n=>Array(Math.abs(n)).fill(n>0)));
  }
  return {next,leds,names,bits,initial,tick,run,demo};
})();
if(typeof module!=='undefined') module.exports=Morse;
