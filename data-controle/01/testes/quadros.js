// Confere cada quadro intermediário: T_k = B^-1 · T_0 e linha Z_k = linhaZ_bruta − c_B · B^-1 · A (partes constante e M)
const S = require('../solver.js'); const fs = require('fs');
const P = JSON.parse(fs.readFileSync('probs.json')).concat(JSON.parse(fs.readFileSync('hard.json')));
function inv(B) {
  const n = B.length, M = B.map((r, i) => r.concat(Array.from({ length: n }, (_, j) => +(i === j))));
  for (let c = 0; c < n; c++) {
    let pr = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[pr][c])) pr = r;
    if (Math.abs(M[pr][c]) < 1e-12) return null;
    [M[c], M[pr]] = [M[pr], M[c]];
    const d = M[c][c]; M[c] = M[c].map(v => v / d);
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; M[r] = M[r].map((v, j) => v - f * M[c][j]); }
  }
  return M.map(r => r.slice(n));
}
let quadros = 0, ruins = 0, probs = 0; const exemplos = [];
for (let idx = 0; idx < P.length; idx++) {
  const p = P[idx]; const r = S.simplex(p); const tb = r.tb; probs++;
  const T0 = r.iters[0].T, m = tb.m, N = tb.N;
  const A0 = T0.map(t => t.a), b0 = T0.map(t => t.b);
  const rawC = new Array(N).fill(0), rawM = new Array(N).fill(0);
  for (let j = 0; j < tb.n; j++) rawC[j] = -tb.sgn * p.c[j];
  tb.cols.forEach((c, j) => { if (c.kind === 'a') rawM[j] = 1; });
  for (const it of r.iters) {
    quadros++;
    const B = A0.map((row) => it.basis.map(j => row[j]));
    const Bi = inv(B); let ok = !!Bi;
    if (ok) {
      const tol = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
      for (let i = 0; i < m && ok; i++) {
        for (let j = 0; j < N && ok; j++) { const v = Bi[i].reduce((s, x, k) => s + x * A0[k][j], 0); if (!tol(v, it.T[i].a[j])) ok = false; }
        const vb = Bi[i].reduce((s, x, k) => s + x * b0[k], 0); if (!tol(vb, it.T[i].b)) ok = false;
      }
      const cBc = it.basis.map(j => rawC[j]), cBm = it.basis.map(j => rawM[j]);
      for (let j = 0; j < N && ok; j++) {
        const col = it.T.map(t => t.a[j]);
        const zc = rawC[j] - cBc.reduce((s, c, i) => s + c * col[i], 0), zm = rawM[j] - cBm.reduce((s, c, i) => s + c * col[i], 0);
        if (!tol(zc, it.zc[j]) || !tol(zm, it.zm[j])) ok = false;
      }
      const rc = -cBc.reduce((s, c, i) => s + c * it.T[i].b, 0), rm = -cBm.reduce((s, c, i) => s + c * it.T[i].b, 0);
      if (!tol(rc, it.rc) || !tol(rm, it.rm)) ok = false;
    }
    if (!ok) { ruins++; if (exemplos.length < 5) exemplos.push(idx); }
  }
}
console.log({ problemas: probs, quadros, quadros_incorretos: ruins, exemplos });
