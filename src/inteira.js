// Solução inteira: Branch and Bound e arredondamento.
// Depende de simplex.js (resolverSimplex, arredondar, valorObjetivo).

// Confere se o ponto x respeita todas as restrições e x >= 0
function ehViavel(problema, x) {
    if (x.some(v => v < -1e-7)) return false;
    return problema.restricoes.every(r => {
        const lado = r.coef.reduce((soma, c, j) => soma + c * x[j], 0);
        const folga = 1e-7 * Math.max(1, Math.abs(r.rhs));
        if (r.operator === '<=') return lado <= r.rhs + folga;
        if (r.operator === '>=') return lado >= r.rhs - folga;
        return Math.abs(lado - r.rhs) <= folga;
    });
}

function melhorQue(problema, a, b) {
    return problema.tipo === 'Maximizar' ? a > b + 1e-9 : a < b - 1e-9;
}

function maisFracionaria(x) {
    let escolhida = -1;
    let maior = 1e-6;
    x.forEach((v, j) => {
        const distancia = Math.abs(v - Math.round(v));
        if (distancia > maior) {
            maior = distancia;
            escolhida = j;
        }
    });
    return escolhida;
}

function mdc(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) {
        [a, b] = [b, a % b];
    }
    return a;
}

// igualdade com coeficientes inteiros, se o MDC não divide o RHS não existe solução inteira
function igualdadeSemSolucaoInteira(problema) {
    for (let i = 0; i < problema.restricoes.length; i++) {
        const r = problema.restricoes[i];
        if (r.operator !== '=') continue;
        if (![...r.coef, r.rhs].every(Number.isInteger)) continue;
        const g = r.coef.reduce((acc, c) => mdc(acc, c), 0);
        if (g === 0 ? r.rhs !== 0 : r.rhs % g !== 0) {
            return { restricao: i + 1, mdc: g, rhs: r.rhs };
        }
    }
    return null;
}

// branch and bound, expande sempre o nó aberto com o melhor Z relaxado
function resolverBranchAndBound(problema, limiteNos, limiteMs) {
    limiteNos = limiteNos || 3000;
    limiteMs = limiteMs || 2000;
    const n = problema.coeficientes.length;
    const nos = [];
    const corte = igualdadeSemSolucaoInteira(problema);
    if (corte) {
        return { melhor: null, nos, truncado: false, corte };
    }

    const inicio = Date.now();
    let abertos = [{ problema, pai: null, mudanca: null, profundidade: 0, limite: null }];
    let melhor = null;
    let truncado = false;

    while (abertos.length > 0) {
        if (nos.length >= limiteNos || Date.now() - inicio > limiteMs) {
            truncado = true;
            break;
        }

        // escolhe o nó aberto com melhor limite
        let indice = 0;
        abertos.forEach((no, i) => {
            if (no.limite === null || (abertos[indice].limite !== null && melhorQue(problema, no.limite, abertos[indice].limite))) {
                indice = i;
            }
        });
        const atual = abertos.splice(indice, 1)[0];
        const id = nos.length;
        const registrar = (resultado, r, ramo) => nos.push({
            id, pai: atual.pai, mudanca: atual.mudanca, profundidade: atual.profundidade,
            status: r ? r.status : null, x: r ? r.x : [], z: r ? r.z : atual.limite, resultado, ramo
        });

        if (melhor && atual.limite !== null && !melhorQue(problema, atual.limite, melhor.z)) {
            registrar('podado', null);
            continue;
        }

        const r = resolverSimplex(atual.problema, { leve: true });
        if (r.status === 'inviavel') {
            registrar('inviavel', r);
            continue;
        }
        if (r.status !== 'otimo') {
            registrar('ilimitado', r);
            continue;
        }
        if (melhor && !melhorQue(problema, r.z, melhor.z)) {
            registrar('podado', r);
            continue;
        }

        const j = maisFracionaria(r.x);
        if (j < 0) {
            const x = r.x.map(Math.round);
            melhor = { x, z: valorObjetivo(problema, x), no: id };
            registrar('inteiro', r);
            continue;
        }

        registrar('ramificado', r, j);
        const piso = Math.floor(r.x[j]);
        [['<=', piso], ['>=', piso + 1]].forEach(([operador, limite]) => {
            const coef = Array(n).fill(0);
            coef[j] = 1;
            abertos.push({
                problema: { ...atual.problema, restricoes: atual.problema.restricoes.concat({ coef, operator: operador, rhs: limite }) },
                pai: id,
                mudanca: { variavel: j, operator: operador, rhs: limite },
                profundidade: atual.profundidade + 1,
                limite: r.z
            });
        });
    }

    // se sobrou nó aberto que ainda poderia melhorar, a busca ficou incompleta
    if (!truncado && abertos.length > 0) {
        truncado = abertos.some(no => !melhor || no.limite === null || melhorQue(problema, no.limite, melhor.z));
    }
    return { melhor, nos, truncado, corte: null };
}

// arredondamento, o ponto mais próximo e todas as combinações de piso e teto
function arredondarSolucao(problema, x) {
    const n = x.length;
    const avaliar = ponto => ({ x: ponto, viavel: ehViavel(problema, ponto), z: valorObjetivo(problema, ponto) });
    const maisProximo = avaliar(x.map(v => Math.round(v)));
    const combinacoes = [];
    let melhor = null;

    for (let mascara = 0; mascara < (1 << n); mascara++) {
        const ponto = x.map((v, j) => ((mascara >> j) & 1 ? Math.ceil(v - 1e-9) : Math.floor(v + 1e-9)));
        if (combinacoes.some(c => c.x.every((v, j) => v === ponto[j]))) continue;
        const candidato = avaliar(ponto);
        combinacoes.push(candidato);
        if (candidato.viavel && (!melhor || melhorQue(problema, candidato.z, melhor.z))) {
            melhor = candidato;
        }
    }
    return { maisProximo, combinacoes, melhor };
}
