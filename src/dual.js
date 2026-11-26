// Problema dual e Simplex dual.
// Depende de simplex.js (resolverSimplex, realizarIteracao, fotografar...).

// Monta o dual
function montarDual(problema) {
    const maximizar = problema.tipo === 'Maximizar';
    const canonico = maximizar ? '<=' : '>=';
    const linhas = []; // ---------- cada linha vira uma variável dual

    problema.restricoes.forEach((r, i) => {
        const id = i + 1;
        const negada = r.coef.map(c => -c);
        if (r.operator === canonico) {
            linhas.push({ nome: `y${id}`, coef: r.coef.slice(), rhs: r.rhs, restricao: i, sinal: 1 });
        } else if (r.operator === '=') {
            // Igualdade vira duas desigualdades: y' e y''
            linhas.push({ nome: `y${id}'`, coef: r.coef.slice(), rhs: r.rhs, restricao: i, sinal: 1 });
            linhas.push({ nome: `y${id}''`, coef: negada, rhs: -r.rhs, restricao: i, sinal: -1 });
        } else {
            linhas.push({ nome: `y${id}`, coef: negada, rhs: -r.rhs, restricao: i, sinal: -1 });
        }
    });

    const dual = {
        tipo: maximizar ? 'Minimizar' : 'Maximizar',
        coeficientes: linhas.map(l => l.rhs),
        restricoes: problema.coeficientes.map((c, j) => ({
            coef: linhas.map(l => l.coef[j]),
            operator: maximizar ? '>=' : '<=',
            rhs: c
        }))
    };
    return { problema: dual, linhas };
}

// cada restrição original vem a partir dos valores de y
function calcularPrecosSombra(problema, linhas, y) {
    const precos = Array(problema.restricoes.length).fill(0);
    linhas.forEach((l, k) => { precos[l.restricao] += l.sinal * y[k]; });
    return precos.map(arredondar);
}

// forma usada pelo dual simplex
function criarTabelaDual(dual, nomesY) {
    const sinal = dual.tipo === 'Maximizar' ? 1 : -1;
    const k = nomesY.length;
    const m = dual.restricoes.length;
    const nomes = nomesY.concat(dual.restricoes.map((_, i) => `s${i + 1}`));
    const linhaZ = Array(k + m + 1).fill(0);
    dual.coeficientes.forEach((c, j) => { linhaZ[j] = -sinal * c; });
    const tabela = [linhaZ];
    const base = [];
    dual.restricoes.forEach((r, i) => {
        const troca = r.operator === '>=' ? -1 : 1;
        const linha = Array(k + m + 1).fill(0);
        r.coef.forEach((c, j) => { linha[j] = troca * c; });
        linha[k + i] = 1;
        linha[k + m] = troca * r.rhs;
        tabela.push(linha);
        base.push(k + i);
    });
    return { tabela, base, nomes, k, m };
}

// uma iteração, sai a linha de RHS mais negativo e entra a coluna de menor |Z / a| entre os a < 0
function passoDual(tabela, base) {
    const ultima = tabela[0].length - 1;
    let linhaPivo = -1;
    let menorRhs = -1e-9;
    for (let i = 1; i < tabela.length; i++) {
        if (tabela[i][ultima] < menorRhs) {
            menorRhs = tabela[i][ultima];
            linhaPivo = i;
        }
    }
    if (linhaPivo < 0) return 'otimo';

    let colunaPivo = -1;
    let melhorRazao = Infinity;
    for (let j = 0; j < ultima; j++) {
        const aij = tabela[linhaPivo][j];
        if (aij < -EPS) {
            const razao = Math.abs(tabela[0][j] / aij);
            if (razao < melhorRazao - 1e-12) {
                melhorRazao = razao;
                colunaPivo = j;
            }
        }
    }
    if (colunaPivo < 0) return 'inviavel';

    realizarIteracao(tabela, linhaPivo, colunaPivo);
    base[linhaPivo - 1] = colunaPivo;
    return 'continua';
}

// ---------- Resolve o dual
function resolverDual(problema) {
    const { problema: dual, linhas } = montarDual(problema);
    const nomesY = linhas.map(l => l.nome);
    const forma = criarTabelaDual(dual, nomesY);
    const dualViavel = forma.tabela[0].every((v, j) => j >= forma.k + forma.m || v >= -1e-9);
    const precisaDualSimplex = forma.tabela.slice(1).some(l => l[l.length - 1] < -1e-9);

    if (!(dualViavel && precisaDualSimplex)) {
        const r = resolverSimplex(dual);
        const nomes = r.nomes.map((nome, j) => (j < nomesY.length ? nomesY[j] : nome));
        const iteracoes = r.iteracoes.map(q => ({ ...q }));
        const y = r.status === 'otimo' ? r.x : null;
        return {
            metodo: 'simplex', dual, linhas, nomes, status: r.status, iteracoes, y,
            z: r.status === 'otimo' ? r.z : null,
            x: null,
            precos: y ? calcularPrecosSombra(problema, linhas, y) : null
        };
    }

    const { tabela, base, nomes, k, m } = forma;
    const iteracoes = [fotografar('Forma dual', tabela, base, -1, -1)];
    let status = 'otimo';
    for (let i = 0; i < 200; i++) {
        const resultado = passoDual(tabela, base);
        if (resultado === 'otimo') break;
        if (resultado === 'inviavel') {
            status = 'inviavel';
            break;
        }
        iteracoes.push(fotografar(`Iteração ${i + 1}`, tabela, base, -1, -1));
        if (i === 199) status = 'limite';
    }

    if (status !== 'otimo') {
        return { metodo: 'dual-simplex', dual, linhas, nomes, status, iteracoes, y: null, z: null, x: null, precos: null };
    }

    const y = lerSolucao(tabela, base, k);
    // os custos reduzidos das folgas do dual são os valores das variáveis do primal
    const x = [];
    for (let j = 0; j < m; j++) {
        x.push(arredondar(tabela[0][k + j]));
    }
    return {
        metodo: 'dual-simplex', dual, linhas, nomes, status, iteracoes, y,
        z: valorObjetivo(dual, y),
        x,
        precos: calcularPrecosSombra(problema, linhas, y)
    };
}
