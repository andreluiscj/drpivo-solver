// Teste rápido de regressão (só precisa de Node): node testes/rapido.js
// Problemas com resposta conhecida (livros e cálculo manual) + casos que geraram correções na v1.2.
const S = require('../solver.js');

const casos = [
  { nome: 'Radioterapia (Hillier e Lieberman)', p: { type: 'min', c: [0.4, 0.5], A: [[0.3, 0.1], [0.5, 0.5], [0.6, 0.4]], ops: ['<=', '=', '>='], b: [2.7, 6, 6] }, status: 'optimal', z: 5.25, x: [7.5, 4.5], zInt: 5.3, xInt: [7, 5] },
  { nome: 'Wyndor Glass (Hillier e Lieberman)', p: { type: 'max', c: [3, 5], A: [[1, 0], [0, 2], [3, 2]], ops: ['<=', '<=', '<='], b: [4, 12, 18] }, status: 'optimal', z: 36, x: [2, 6] },
  { nome: 'Reddy Mikks (Taha)', p: { type: 'max', c: [5, 4], A: [[6, 4], [1, 2], [-1, 1], [0, 1]], ops: ['<=', '<=', '<=', '<='], b: [24, 6, 1, 2] }, status: 'optimal', z: 21, x: [3, 1.5] },
  { nome: 'Big M com = e >= (Taha)', p: { type: 'min', c: [4, 1], A: [[3, 1], [4, 3], [1, 2]], ops: ['=', '>=', '<='], b: [3, 6, 4] }, status: 'optimal', z: 3.4, x: [0.4, 1.8] },
  { nome: 'TOYCO, 3 variáveis (Taha)', p: { type: 'max', c: [3, 2, 5], A: [[1, 2, 1], [3, 0, 2], [1, 4, 0]], ops: ['<=', '<=', '<='], b: [430, 460, 420] }, status: 'optimal', z: 1350, x: [0, 100, 230] },
  { nome: 'Dieta (só >=)', p: { type: 'min', c: [2, 3], A: [[1, 2], [3, 1]], ops: ['>=', '>='], b: [8, 9] }, status: 'optimal', z: 13, x: [2, 3] },
  { nome: 'Soluções múltiplas', p: { type: 'max', c: [2, 4], A: [[1, 2], [1, 1]], ops: ['<=', '<='], b: [5, 4] }, status: 'optimal', z: 10, multiplas: true },
  { nome: 'Inteira diferente do arredondamento (Taha)', p: { type: 'max', c: [5, 8], A: [[1, 1], [5, 9]], ops: ['<=', '<='], b: [6, 45] }, status: 'optimal', z: 41.25, x: [2.25, 3.75], zInt: 40, xInt: [0, 5] },
  { nome: 'Problema inviável', p: { type: 'max', c: [1, 1], A: [[1, 1], [1, 1]], ops: ['<=', '>='], b: [2, 5] }, status: 'infeasible' },
  { nome: 'Problema ilimitado', p: { type: 'max', c: [1, 1], A: [[1, -1]], ops: ['<='], b: [2] }, status: 'unbounded' },
  // casos que motivaram as correções da v1.2
  { nome: 'v1.2: inviável que saía como ilimitado (fase 1)', p: { type: 'max', c: [3, 2], A: [[0, 3], [7, 4]], ops: ['=', '>='], b: [-2, 0] }, status: 'infeasible' },
  { nome: 'v1.2: ilimitado de verdade (HiGHS errava)', p: { type: 'max', c: [2, 4, 9], A: [[4, 4, -2], [-2, 3, 1]], ops: ['<=', '<='], b: [23, 14] }, status: 'unbounded' },
  { nome: 'v1.2: sem solução inteira (teste do MDC)', p: { type: 'max', c: [5, -3], A: [[7, 6], [6, -2]], ops: ['>=', '='], b: [22, 21] }, status: 'optimal', z: 17.5, semInteira: true },
  { nome: 'v1.2: B&B que estourava 400 nós', p: { type: 'min', c: [-4, -2, -3, 3], A: [[9, 3, -2, -1], [7, 9, 7, -3], [0, -1, 4, 7]], ops: ['=', '=', '>='], b: [23, 24, 21] }, status: 'optimal', zInt: 72 }
];

const perto = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
let ok = 0;
for (const k of casos) {
  const t0 = Date.now();
  const r = S.simplex(k.p);
  const erros = [];
  if (r.status !== k.status) erros.push(`situação ${r.status} (esperado ${k.status})`);
  if (k.z !== undefined && !perto(r.z, k.z)) erros.push(`Z* = ${r.z} (esperado ${k.z})`);
  if (k.x && !k.x.every((v, i) => perto(r.x[i], v))) erros.push(`x = (${r.x}) (esperado (${k.x}))`);
  if (k.multiplas && !r.alternatives.length) erros.push('não detectou soluções múltiplas');
  if (r.status === 'optimal') {
    const dual = S.simplex(S.buildDual(k.p).dual);
    if (!perto(dual.z, r.z)) erros.push(`dual W* = ${dual.z} diferente de Z*`);
    const bb = S.branchAndBound(k.p);
    if (k.zInt !== undefined && !(bb.best && perto(bb.best.z, k.zInt))) erros.push(`inteira ${bb.best ? bb.best.z : 'nenhuma'} (esperado ${k.zInt})`);
    if (k.xInt && !(bb.best && k.xInt.every((v, i) => bb.best.x[i] === v))) erros.push('x inteiro diferente');
    if (k.semInteira && bb.best) erros.push('achou inteira onde não existe');
  }
  const ms = Date.now() - t0;
  if (erros.length) console.log(`FALHOU  ${k.nome}: ${erros.join('; ')}`);
  else { ok++; console.log(`ok      ${k.nome} (${ms} ms)`); }
}
console.log(`\n${ok} de ${casos.length} casos corretos`);
process.exit(ok === casos.length ? 0 : 1);
