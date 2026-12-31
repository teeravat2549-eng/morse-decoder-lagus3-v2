// Project every physical socket through the actual SVG board transform.
// Test the SVG fallback and the WebGL overlay using the same camera orientation.
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
 for (const offline of [true,false]){
  const p=await browser.newPage({viewport:{width:1340,height:850},reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  if(offline)await p.route('**/three.min.js',r=>r.abort());
  await p.goto(pathToFileURL(process.cwd()+(process.argv.includes('--eight')?'/eight.html':'/breadboard.html')).href);
  await p.click('[data-studio=wire]');
  console.log('WebGL available',await p.evaluate(()=>!!window.THREE));
  const report=await p.evaluate(async(offline)=>{
    const $=s=>document.querySelector(s), frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const select=$('[data-el=wire]'),stats=[];
    for(const mode of ['top','orbit']){
      $('[data-mode='+mode+']').click();
      await frame();await frame();
      if(mode==='orbit'&&offline!==!!document.querySelector('.sx-stage canvas'))console.log('renderer',mode);
      let ends=0,vertices=0;
      for(const [i,w] of SIX_MODEL.wires.entries()){
        select.value=w.id;select.dispatchEvent(new Event('change'));await frame();
        const path=$('[data-w="'+w.id+'"]'),line=path.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);
        if(line.length!==2*SIX_PATHS[i].length)throw Error(w.id+' bend count');
        const detail=$('#wire-inspector').textContent;
        if(!detail.includes(w.fromLabel)||!detail.includes(w.toLabel))throw Error('label '+w.id);
        // Inverse of board basis constructed only from the projections of three known points.
        const matrix=[...document.querySelectorAll('[data-drawing] use')].map(u=>u.transform.baseVal.getItem(0).matrix);
        if(matrix.length){
          for(const [n,pos] of SIX_PATHS[i].entries()){
            const origins=SIX_MODEL.boards,origin=origins[0];
            const m=matrix.find(m=>Math.abs(m.e-Math.min(...matrix.map(x=>x.e)))<.1&&mode==='top')||matrix[0];
            const leftTop=matrix.reduce((a,b)=>a.f<b.f?a:b);
            const base=mode==='orbit'?leftTop:matrix.find(a=>Math.abs(a.e-m.e)<.1&&Math.abs(a.f-leftTop.f)<.1);
            const [x,y,z]=pos;
            const j=2*n;
            const expectedX=base.e+base.a*(x-origin.x)+base.c*(z-origin.z);
            const expectedY=base.f+base.b*(x-origin.x)+base.d*(z-origin.z)-y*Math.hypot(base.a,base.c)*(mode==='top'?0:Math.cos(1.18));
            if(Math.hypot(expectedX-line[j],expectedY-line[j+1])>.03)throw Error(w.id+' '+mode+' projection '+n+' '+[expectedX,expectedY,line[j],line[j+1]]);
          }
        }
        for(const j of [0,line.length-2]) {
          const [x,y]=line.slice(j,j+2);
          if(!Number.isFinite(x+y)||![...document.querySelectorAll('[data-drawing] circle')].some(c=>Math.hypot(c.cx.baseVal.value-x,c.cy.baseVal.value-y)<.03))throw Error(w.id+' endpoint marker');
          ends++;
        }
        vertices+=line.length/2;
      }
      stats.push({mode,ends,vertices});
    }
    return stats;
  },offline);
  console.log(report);assert.deepEqual(errors,[]);await p.close();
 }
 }finally{await browser.close()}
})();