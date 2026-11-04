const S=require('../solver.js'); const fs=require('fs');
const IN=process.argv[2]||'probs.json', OUT=process.argv[3]||'res.json'; const probs=JSON.parse(fs.readFileSync(IN));
const out=probs.map((p,idx)=>{
  const t0=Date.now(); let r;
  try{ r=S.simplex(p);}catch(e){return {idx,err:String(e)};}
  const o={idx,status:r.status,x:r.x,z:r.z,iters:r.iters.length-1,alts:r.alternatives.map(a=>({x:a.x,z:a.z})),ray:r.rayMultiple};
  if(r.status==='optimal'){
    const bb=S.branchAndBound(p); o.bb=bb.best?{x:bb.best.x,z:bb.best.z}:null; o.bbTrunc=bb.truncated; o.bbTimeout=bb.timeout; o.gcd=!!bb.gcd; o.bbNodes=bb.nodes.length;
    const ro=S.rounding(p,r.x); o.round={nearest:ro.nearest,nf:ro.nearestFeasible,best:ro.best};
    const D=S.buildDual(p); const d=S.simplex(D.dual); o.dual={status:d.status,z:d.z};
    if(d.status==='optimal'){ o.price=p.A.map((_,i)=>{let v=0;D.rows.forEach((row,k)=>{if(row.src!==i)return;const y=d.x[k];v+=(row.how.startsWith('mantida')||row.how.includes('parte 1'))?y:-y;});return v;}); }
  } else { const D=S.buildDual(p); const d=S.simplex(D.dual); o.dual={status:d.status,z:d.z}; }
  o.ms=Date.now()-t0; return o;
});
fs.writeFileSync(OUT,JSON.stringify(out)); console.log('ok',out.length);
