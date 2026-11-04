/* ============================================================
   Dr. Pivô — motor do Método Simplex (forma tabular, Big M)
   Suporta: Max/Min, restrições <=, >=, =, lado direito negativo,
   soluções múltiplas, inviabilidade, ilimitação, dual tabular,
   solução inteira (Branch and Bound) e por arredondamento.
   ============================================================ */
const EPS = 1e-9;

function clean(v) { return Math.abs(v) < 1e-10 ? 0 : v; }
// remove ruído de ponto flutuante (11,4999999999998 -> 11,5) sem alterar valores reais
function snapNum(v) { const r = Math.round(v * 1e9) / 1e9; return Math.abs(v - r) < 1e-9 * Math.max(1, Math.abs(v)) ? clean(r) : clean(v); }

/* ---------- Montagem do quadro inicial ---------- */
function buildTableau(p) {
  const n = p.c.length, m = p.A.length;
  const A = p.A.map(r => r.slice()), b = p.b.slice(), ops = p.ops.slice();
  const flipped = [];
  for (let i = 0; i < m; i++) {
    if (b[i] < -EPS) { // multiplica por -1 para deixar b >= 0
      A[i] = A[i].map(v => -v); b[i] = -b[i];
      ops[i] = ops[i] === '<=' ? '>=' : ops[i] === '>=' ? '<=' : '=';
      flipped.push(i);
    }
  }
  const varNames = p.varNames || p.c.map((_, j) => 'x' + (j + 1));
  const cols = varNames.map(nm => ({ name: nm, kind: 'x' }));
  const slackCol = [], artCol = [];
  for (let i = 0; i < m; i++) {
    if (ops[i] === '<=') { slackCol[i] = cols.length; cols.push({ name: 's' + (i + 1), kind: 's', row: i }); }
    else if (ops[i] === '>=') { slackCol[i] = cols.length; cols.push({ name: 'e' + (i + 1), kind: 'e', row: i }); }
  }
  for (let i = 0; i < m; i++) {
    if (ops[i] !== '<=') { artCol[i] = cols.length; cols.push({ name: 'a' + (i + 1), kind: 'a', row: i }); }
  }
  const N = cols.length, T = [], basis = [];
  for (let i = 0; i < m; i++) {
    const row = new Array(N).fill(0);
    for (let j = 0; j < n; j++) row[j] = A[i][j];
    if (ops[i] === '<=') { row[slackCol[i]] = 1; basis[i] = slackCol[i]; }
    else if (ops[i] === '>=') { row[slackCol[i]] = -1; row[artCol[i]] = 1; basis[i] = artCol[i]; }
    else { row[artCol[i]] = 1; basis[i] = artCol[i]; }
    T.push({ a: row, b: b[i] });
  }
  // Internamente sempre maximiza: Min Z  <=>  Max (-Z)
  const sgn = p.type === 'min' ? -1 : 1;
  const zc = new Array(N).fill(0), zm = new Array(N).fill(0);
  for (let j = 0; j < n; j++) zc[j] = clean(-sgn * p.c[j]);
  for (let j = 0; j < N; j++) if (cols[j].kind === 'a') zm[j] = 1;
  let rc = 0, rm = 0;
  for (let i = 0; i < m; i++) if (cols[basis[i]].kind === 'a') {
    for (let j = 0; j < N; j++) zm[j] = clean(zm[j] - T[i].a[j]);
    rm = clean(rm - T[i].b);
  }
  return { n, m, N, cols, T, basis, zc, zm, rc, rm, sgn, flipped, ops, hasArt: artCol.some(v => v !== undefined) };
}

function snap(tb, extra) {
  return Object.assign({
    T: tb.T.map(r => ({ a: r.a.slice(), b: r.b })),
    basis: tb.basis.slice(), zc: tb.zc.slice(), zm: tb.zm.slice(), rc: tb.rc, rm: tb.rm,
    enter: null, leave: null, ratios: null
  }, extra || {});
}

function cloneTb(tb) {
  return Object.assign({}, tb, {
    T: tb.T.map(r => ({ a: r.a.slice(), b: r.b })),
    basis: tb.basis.slice(), zc: tb.zc.slice(), zm: tb.zm.slice()
  });
}

function pivot(tb, r, k) {
  const pr = tb.T[r], pv = pr.a[k];
  pr.a = pr.a.map(v => clean(v / pv)); pr.b = clean(pr.b / pv);
  for (let i = 0; i < tb.m; i++) {
    if (i === r) continue;
    const f = tb.T[i].a[k];
    if (f !== 0) {
      for (let j = 0; j < tb.N; j++) tb.T[i].a[j] = clean(tb.T[i].a[j] - f * pr.a[j]);
      tb.T[i].b = clean(tb.T[i].b - f * pr.b);
    }
  }
  let f = tb.zc[k];
  for (let j = 0; j < tb.N; j++) tb.zc[j] = clean(tb.zc[j] - f * pr.a[j]);
  tb.rc = clean(tb.rc - f * pr.b);
  f = tb.zm[k];
  for (let j = 0; j < tb.N; j++) tb.zm[j] = clean(tb.zm[j] - f * pr.a[j]);
  tb.rm = clean(tb.rm - f * pr.b);
  tb.basis[r] = k;
}

// valor do tipo (c + m·M): comparação lexicográfica (M domina)
function isNeg(m, c) { return m < -EPS || (Math.abs(m) <= EPS && c < -EPS); }
function isZero(m, c) { return Math.abs(m) <= EPS && Math.abs(c) <= 1e-8; }
function lessMC(m1, c1, m2, c2) { return (m1 < m2 - EPS) || (Math.abs(m1 - m2) <= EPS && c1 < c2 - EPS); }

function ratioTest(tb, k) {
  let r = -1, minR = Infinity;
  const ratios = tb.T.map(() => null);
  for (let i = 0; i < tb.m; i++) {
    const a = tb.T[i].a[k];
    if (a > EPS) {
      const q = tb.T[i].b / a; ratios[i] = q;
      if (q < minR - 1e-12 || (Math.abs(q - minR) <= 1e-12 && tb.basis[i] < tb.basis[r])) { minR = q; r = i; }
    }
  }
  return { r, ratios };
}

function readX(tb) {
  const x = new Array(tb.n).fill(0);
  for (let i = 0; i < tb.m; i++) if (tb.basis[i] < tb.n) x[tb.basis[i]] = tb.T[i].b;
  return x.map(snapNum);
}

/* ---------- Método Simplex tabular ---------- */
function simplex(p, opts) {
  const lite = !!(opts && opts.lite);       // lite: sem guardar quadros (usado nos nós do Branch and Bound)
  const tb = buildTableau(p);
  const iters = lite ? [] : [snap(tb)];
  let status = 'optimal', count = 0, bland = false;
  for (;;) {
    let k = -1, bm = 0, bc = 0;
    for (let j = 0; j < tb.N; j++) {
      if (tb.cols[j].kind === 'a' || tb.basis.includes(j)) continue;
      if (isNeg(tb.zm[j], tb.zc[j])) {
        if (bland) { k = j; break; }
        if (k < 0 || lessMC(tb.zm[j], tb.zc[j], bm, bc)) { k = j; bm = tb.zm[j]; bc = tb.zc[j]; }
      }
    }
    if (k < 0) break;
    const { r, ratios } = ratioTest(tb, k);
    const last = lite ? {} : iters[iters.length - 1];
    last.enter = k; last.ratios = ratios;
    if (r < 0) { status = 'unbounded'; break; }
    last.leave = r;
    pivot(tb, r, k); count++;
    if (!lite) iters.push(snap(tb));
    if (count > 60) bland = true;           // anti-ciclagem (regra de Bland)
    if (count > 500) { status = 'maxiter'; break; }
  }
  if (status === 'optimal') {
    const artPos = tb.basis.some((j, i) => tb.cols[j].kind === 'a' && tb.T[i].b > 1e-7);
    if (artPos) status = 'infeasible';
  }
  // No Big M, o teste da razão pode falhar com uma artificial ainda positiva na base.
  // Nesse caso a "ilimitação" só vale se o problema for viável: confirma com a fase 1
  // (mesmo Simplex com objetivo zero, que só minimiza a soma das artificiais).
  let phase1 = false;
  if (status === 'unbounded' && !p._phase1 && tb.basis.some((j, i) => tb.cols[j].kind === 'a' && tb.T[i].b > 1e-7)) {
    const f1 = simplex(Object.assign({}, p, { c: p.c.map(() => 0), _phase1: true }), { lite: true });
    if (f1.status === 'infeasible') { status = 'infeasible'; phase1 = true; }
  }
  const x = readX(tb);
  const z = snapNum(tb.sgn * tb.rc);
  const res = { status, iters, x, z, tb, alternatives: [], rayMultiple: false, phase1 };
  if (status === 'optimal' && !lite) findAlternatives(res);
  return res;
}

/* ---------- Soluções ótimas múltiplas ---------- */
function findAlternatives(res) {
  const tb = res.tb;
  const seen = [res.x];
  const same = (u, v) => u.every((val, i) => Math.abs(val - v[i]) < 1e-7);
  for (let j = 0; j < tb.N; j++) {
    if (tb.cols[j].kind === 'a' || tb.basis.includes(j)) continue;
    if (!isZero(tb.zm[j], tb.zc[j])) continue;
    const t2 = cloneTb(tb);
    const { r, ratios } = ratioTest(t2, j);
    if (r < 0) { res.rayMultiple = true; continue; }
    const before = snap(t2, { enter: j, leave: r, ratios });
    pivot(t2, r, j);
    const x2 = readX(t2);
    if (seen.some(s => same(s, x2))) continue;
    seen.push(x2);
    res.alternatives.push({ x: x2, z: clean(t2.sgn * t2.rc), enterName: tb.cols[j].name, before, after: snap(t2) });
  }
}

/* ---------- Utilidades ---------- */
function isFeasible(p, x, tol = 1e-7) {
  if (x.some(v => v < -tol)) return false;
  for (let i = 0; i < p.A.length; i++) {
    const lhs = p.A[i].reduce((s, a, j) => s + a * x[j], 0);
    const t = tol * Math.max(1, Math.abs(p.b[i]));
    if (p.ops[i] === '<=' && lhs > p.b[i] + t) return false;
    if (p.ops[i] === '>=' && lhs < p.b[i] - t) return false;
    if (p.ops[i] === '=' && Math.abs(lhs - p.b[i]) > t) return false;
  }
  return true;
}
function objVal(p, x) { return clean(p.c.reduce((s, c, j) => s + c * x[j], 0)); }
function better(p, z1, z2) { return p.type === 'max' ? z1 > z2 + 1e-9 : z1 < z2 - 1e-9; }

/* ---------- Solução inteira: Branch and Bound ---------- */
// Busca pelo melhor limitante: sempre expande o nó aberto com o melhor Z do PL relaxado.
// Cada nó é resolvido pelo mesmo Simplex (versão leve, sem guardar os quadros).
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; }
// Teste do MDC: numa igualdade com coeficientes inteiros, se o MDC não divide o LD, não há solução inteira.
function gcdInfeasible(p) {
  for (let i = 0; i < p.A.length; i++) {
    if (p.ops[i] !== '=') continue;
    const a = p.A[i], b = p.b[i];
    if (!a.every(Number.isInteger) || !Number.isInteger(b)) continue;
    const g = a.reduce((s, v) => gcd(s, v), 0);
    if (g === 0 ? b !== 0 : b % g !== 0) return { row: i, g };
  }
  return null;
}
function branchAndBound(p, maxNodes = 3000, maxMs = 2000) {
  const nodes = [];
  let best = null, id = 0;
  const g = gcdInfeasible(p);
  if (g) return { best: null, nodes: [{ id: 0, parent: null, label: 'Teste do MDC', depth: 0, status: 'infeasible', x: [], z: 0, kind: 'cut',
    result: `R${g.row + 1} é uma igualdade com coeficientes inteiros cujo MDC (${g.g}) não divide o lado direito (${p.b[g.row]}): não existe solução inteira` }], truncated: false, gcd: g };
  const t0 = Date.now();
  const names = p.varNames || p.c.map((_, j) => 'x' + (j + 1));
  const open = [{ p, parent: null, label: 'PL relaxado (original)', depth: 0, bound: null }];
  const pick = () => {
    let k = 0;
    for (let i = 1; i < open.length; i++) {
      const a = open[i], b = open[k];
      if (b.bound === null) break;
      if (a.bound === null || better(p, a.bound, b.bound) || (Math.abs(a.bound - b.bound) <= 1e-9 && a.depth > b.depth)) k = i;
    }
    return open.splice(k, 1)[0];
  };
  let timeout = false;
  while (open.length && nodes.length < maxNodes) {
    if (Date.now() - t0 > maxMs) { timeout = true; break; }
    const nd = pick();
    if (best && nd.bound !== null && !better(p, nd.bound, best.z)) {   // poda sem resolver
      nodes.push({ id: id++, parent: nd.parent, label: nd.label, depth: nd.depth, status: 'pruned', x: [], z: nd.bound, result: 'Podado por limite', kind: 'cut' });
      continue;
    }
    const res = simplex(nd.p, { lite: true });
    const rec = { id: id++, parent: nd.parent, label: nd.label, depth: nd.depth, status: res.status, x: res.x, z: res.z, result: '', kind: '' };
    nodes.push(rec);
    if (res.status === 'infeasible') { rec.result = 'Inviável — podado'; rec.kind = 'cut'; continue; }
    if (res.status !== 'optimal') { rec.result = 'Ilimitado — não é possível ramificar'; rec.kind = 'cut'; continue; }
    if (best && !better(p, res.z, best.z)) { rec.result = 'Podado por limite'; rec.kind = 'cut'; continue; }
    let j = -1, frac = 0;
    res.x.forEach((v, i) => {
      const f = Math.abs(v - Math.round(v));
      if (f > 1e-6 && f > frac) { frac = f; j = i; }
    });
    if (j < 0) {
      rec.result = 'Solução inteira — nova melhor'; rec.kind = 'int';
      best = { x: res.x.map(v => Math.round(v)), z: res.z, node: rec.id };
      continue;
    }
    const fl = Math.floor(res.x[j]);
    rec.result = `Ramifica em ${names[j]} = ${fmtNum(res.x[j])}`; rec.kind = 'branch';
    const mk = (op, rhs) => {
      // limite de variável: se já existe xj <= k (ou xj >= k) criado pelo B&B, só aperta o valor
      const q = Object.assign({}, nd.p, { A: nd.p.A.slice(), ops: nd.p.ops.slice(), b: nd.p.b.slice(), _bnd: Object.assign({}, nd.p._bnd) });
      const key = j + op;
      if (q._bnd[key] !== undefined) { q.b[q._bnd[key]] = rhs; return q; }
      const row = new Array(p.c.length).fill(0); row[j] = 1;
      q._bnd[key] = q.A.length; q.A.push(row); q.ops.push(op); q.b.push(rhs);
      return q;
    };
    open.push({ p: mk('<=', fl), parent: rec.id, label: `${names[j]} ≤ ${fl}`, depth: nd.depth + 1, bound: res.z });
    open.push({ p: mk('>=', fl + 1), parent: rec.id, label: `${names[j]} ≥ ${fl + 1}`, depth: nd.depth + 1, bound: res.z });
  }
  if (best) { best.z = snapNum(objVal(p, best.x)); nodes[best.node].kind = 'best'; }
  return { best, nodes, timeout, truncated: open.length > 0 && !(best && open.every(o => o.bound !== null && !better(p, o.bound, best.z))) };
}

/* ---------- Solução inteira por arredondamento ---------- */
function rounding(p, x) {
  const nearest = x.map(v => Math.round(v + 1e-12));
  const out = { nearest, nearestFeasible: isFeasible(p, nearest), nearestZ: objVal(p, nearest), combos: [], best: null };
  const n = x.length;
  if (n <= 10) {
    for (let mask = 0; mask < (1 << n); mask++) {
      const r = x.map((v, j) => (mask >> j) & 1 ? Math.ceil(v - 1e-9) : Math.floor(v + 1e-9));
      if (out.combos.some(c => c.x.every((v, i) => v === r[i]))) continue;
      const f = isFeasible(p, r), z = objVal(p, r);
      out.combos.push({ x: r, feasible: f, z });
      if (f && (!out.best || better(p, z, out.best.z))) out.best = { x: r, z };
    }
  }
  return out;
}

/* ---------- Problema dual ---------- */
function buildDual(p) {
  const rows = [];
  const wantLE = p.type === 'max';  // Max -> forma canônica com <=; Min -> com >=
  p.A.forEach((a, i) => {
    const op = p.ops[i], id = i + 1;
    const keep = wantLE ? '<=' : '>=';
    if (op === keep) rows.push({ a: a.slice(), b: p.b[i], name: 'y' + id, src: i, how: 'mantida' });
    else if (op === '=') {
      rows.push({ a: a.slice(), b: p.b[i], name: 'y' + id + "'", src: i, how: 'igualdade dividida (parte 1)' });
      rows.push({ a: a.map(v => clean(-v)), b: clean(-p.b[i]), name: 'y' + id + "''", src: i, how: 'igualdade dividida (parte 2, ×(−1))' });
    } else rows.push({ a: a.map(v => clean(-v)), b: clean(-p.b[i]), name: 'y' + id, src: i, how: 'multiplicada por (−1)' });
  });
  const n = p.c.length;
  const dual = {
    type: wantLE ? 'min' : 'max',
    c: rows.map(r => r.b),
    A: Array.from({ length: n }, (_, j) => rows.map(r => r.a[j])),
    ops: new Array(n).fill(wantLE ? '>=' : '<='),
    b: p.c.slice(),
    varNames: rows.map(r => r.name)
  };
  return { dual, rows, canonOp: wantLE ? '<=' : '>=' };
}

/* ---------- Geometria 2D (região viável) ---------- */
function intersect(l1, l2) {
  const det = l1[0] * l2[1] - l1[1] * l2[0];
  if (Math.abs(det) < 1e-12) return null;
  return [(l1[2] * l2[1] - l1[1] * l2[2]) / det, (l1[0] * l2[2] - l1[2] * l2[0]) / det];
}
function hull(pts) {
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (P.length < 3) return P;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-12) lo.pop(); lo.push(q); }
  for (const q of P.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 1e-12) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function dedupe(pts) {
  const out = [];
  pts.forEach(q => { if (!out.some(o => Math.abs(o[0] - q[0]) < 1e-7 && Math.abs(o[1] - q[1]) < 1e-7)) out.push(q); });
  return out;
}
function region2D(p, X, Y) {
  const lines = p.A.map((a, i) => [a[0], a[1], p.b[i]]);
  const axes = [[1, 0, 0], [0, 1, 0]];
  const all = lines.concat(axes);
  const vertsTrue = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const q = intersect(all[i], all[j]);
    if (q && isFeasible(p, q)) vertsTrue.push(q.map(clean));
  }
  const box = all.concat([[1, 0, X], [0, 1, Y]]);
  const inBox = q => q[0] <= X + 1e-9 && q[1] <= Y + 1e-9;
  const pts = [];
  for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
    const q = intersect(box[i], box[j]);
    if (q && inBox(q) && isFeasible(p, q)) pts.push(q);
  }
  const poly = hull(dedupe(pts));
  const unbounded = poly.some(q => Math.abs(q[0] - X) < 1e-7 || Math.abs(q[1] - Y) < 1e-7);
  return { poly, vertices: dedupe(vertsTrue), unbounded };
}

/* ---------- Formatação ---------- */
function toFrac(v, maxDen = 1000) {
  if (!isFinite(v)) return String(v);
  const s = v < 0 ? -1 : 1; const x = Math.abs(v);
  if (Math.abs(x - Math.round(x)) < 1e-9) return String(s * Math.round(x));
  let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = x;
  for (let it = 0; it < 30; it++) {
    const a = Math.floor(b);
    [h1, h0] = [a * h1 + h0, h1]; [k1, k0] = [a * k1 + k0, k1];
    if (k1 > maxDen) return null;
    if (Math.abs(x - h1 / k1) < 1e-9) return (s < 0 ? '-' : '') + h1 + '/' + k1;
    b = 1 / (b - a);
  }
  return null;
}
function fmtNum(v, useFrac) {
  v = clean(v);
  if (useFrac) { const f = toFrac(v); if (f) return f.replace('-', '−'); }
  const r = Math.round(v * 10000) / 10000;
  return String(Object.is(r, -0) ? 0 : r).replace('-', '−');
}

if (typeof module !== 'undefined') module.exports = { simplex, branchAndBound, rounding, buildDual, region2D, isFeasible, objVal, fmtNum, toFrac };
