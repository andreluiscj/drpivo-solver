// Método Simplex tabular com Big M.
// A tabela guarda a linha Z na posição 0, as restrições logo abaixo e o RHS na última coluna.
// O problema usa o formato: { tipo: 'Maximizar' | 'Minimizar', coeficientes: [...], restricoes: [{ coef: [...], operator: '<=' | '>=' | '=', rhs }] }

var M_GRANDE = 1000000; // Penalidade das variáveis artificiais
var EPS = 1e-9;

// remove ruído de ponto flutuante
function limpar(valor) {
    return Math.abs(valor) < EPS ? 0 : valor;
}

function arredondar(valor) {
    const r = Math.round(valor * 1e9) / 1e9;
    return r === 0 ? 0 : r;
}

function copiarTabela(tabela) {
    return tabela.map(linha => linha.slice());
}

function criarTabelaInicial(problema, semObjetivo) {
    const n = problema.coeficientes.length;
    const sinal = problema.tipo === 'Maximizar' ? 1 : -1; // Minimizar vira maximizar -Z
    const inverso = { '<=': '>=', '>=': '<=', '=': '=' };

    // restrição com RHS negativo é multiplicada por -1 e o sinal inverte
    const restricoes = problema.restricoes.map(r => {
        if (r.rhs >= 0) {
            return { coef: r.coef.slice(), operator: r.operator, rhs: r.rhs };
        }
        return { coef: r.coef.map(c => -c), operator: inverso[r.operator], rhs: -r.rhs };
    });

    // colunas x, folgas (f) e artificiais (a)
    const nomes = [];
    const tipos = [];
    for (let j = 0; j < n; j++) {
        nomes.push(`x${j + 1}`);
        tipos.push('decisao');
    }
    const colunaFolga = [];
    restricoes.forEach((r, i) => {
        if (r.operator !== '=') {
            colunaFolga[i] = nomes.length;
            nomes.push(`f${i + 1}`);
            tipos.push('folga');
        }
    });
    const colunaArtificial = [];
    let contadorArtificial = 0;
    restricoes.forEach((r, i) => {
        if (r.operator !== '<=') {
            contadorArtificial++;
            colunaArtificial[i] = nomes.length;
            nomes.push(`a${contadorArtificial}`);
            tipos.push('artificial');
        }
    });

    const numColunas = nomes.length;
    const linhaZ = Array(numColunas + 1).fill(0);
    problema.coeficientes.forEach((c, j) => {
        linhaZ[j] = semObjetivo ? 0 : -sinal * c;
    });

    const tabela = [linhaZ];
    const base = [];
    restricoes.forEach((r, i) => {
        const linha = Array(numColunas + 1).fill(0);
        r.coef.forEach((c, j) => { linha[j] = c; });
        if (r.operator === '<=') {
            linha[colunaFolga[i]] = 1;
            base.push(colunaFolga[i]);
        } else {
            if (r.operator === '>=') {
                linha[colunaFolga[i]] = -1;
            }
            linha[colunaArtificial[i]] = 1;
            base.push(colunaArtificial[i]);
        }
        linha[numColunas] = r.rhs;
        tabela.push(linha);
    });

    // penalidade M, coeficiente M nas artificiais e depois zera subtraindo a linha da restrição
    base.forEach(coluna => {
        if (tipos[coluna] === 'artificial') {
            linhaZ[coluna] = M_GRANDE;
        }
    });
    base.forEach((coluna, i) => {
        if (tipos[coluna] === 'artificial') {
            for (let j = 0; j <= numColunas; j++) {
                linhaZ[j] = limpar(linhaZ[j] - M_GRANDE * tabela[i + 1][j]);
            }
        }
    });

    return { tabela, base, nomes, tipos, sinal, n };
}

// coluna que entra, coeficiente mais negativo da linha Z (Bland: a primeira negativa)
function escolherColunaPivo(tabela, tipos, bland) {
    const linhaZ = tabela[0];
    let colunaPivo = -1;
    let menor = -1e-6;
    for (let j = 0; j < tipos.length; j++) {
        if (tipos[j] === 'artificial') continue;
        if (linhaZ[j] < menor) {
            if (bland) return j;
            menor = linhaZ[j];
            colunaPivo = j;
        }
    }
    return colunaPivo;
}

// linha que sai, menor razão RHS / valor da coluna pivô (só valores positivos)
function escolherLinhaPivo(tabela, colunaPivo) {
    let linhaPivo = -1;
    let menorRazao = Infinity;
    const razoes = [];
    for (let i = 1; i < tabela.length; i++) {
        const valor = tabela[i][colunaPivo];
        const rhs = tabela[i][tabela[i].length - 1];
        if (valor > EPS) {
            const razao = rhs / valor;
            razoes.push(razao);
            if (razao < menorRazao - 1e-12) {
                menorRazao = razao;
                linhaPivo = i;
            }
        } else {
            razoes.push(null);
        }
    }
    return { linha: linhaPivo, razoes };
}

function realizarIteracao(tabela, linhaPivo, colunaPivo) {
    const numColunas = tabela[0].length;
    const pivo = tabela[linhaPivo][colunaPivo];

    // normaliza a linha pivô
    for (let j = 0; j < numColunas; j++) {
        tabela[linhaPivo][j] = limpar(tabela[linhaPivo][j] / pivo);
    }
    // zera a coluna pivô nas outras linhas
    for (let i = 0; i < tabela.length; i++) {
        if (i !== linhaPivo) {
            const fator = tabela[i][colunaPivo];
            if (fator !== 0) {
                for (let j = 0; j < numColunas; j++) {
                    tabela[i][j] = limpar(tabela[i][j] - fator * tabela[linhaPivo][j]);
                }
            }
        }
    }
}

function temArtificialPositiva(tabela, base, tipos) {
    return base.some((coluna, i) => tipos[coluna] === 'artificial' && tabela[i + 1][tabela[0].length - 1] > 1e-7);
}

// valores das variáveis de decisão a partir da base
function lerSolucao(tabela, base, n) {
    const x = Array(n).fill(0);
    base.forEach((coluna, i) => {
        if (coluna < n) {
            x[coluna] = arredondar(tabela[i + 1][tabela[0].length - 1]);
        }
    });
    return x;
}

function valorObjetivo(problema, x) {
    return arredondar(problema.coeficientes.reduce((soma, c, j) => soma + c * x[j], 0));
}

function fotografar(titulo, tabela, base, linhaPivo, colunaPivo, razoes) {
    return { titulo, tabela: copiarTabela(tabela), base: base.slice(), linhaPivo, colunaPivo, razoes: razoes || null };
}

// variável com zero na linha Z do quadro ótimo pode entrar sem mudar Z, leva a outro vértice ótimo
function buscarAlternativas(tabela, base, tipos, problema, xOtimo) {
    const n = problema.coeficientes.length;
    const alternativas = [];
    let raio = false;
    const vistos = [xOtimo];

    for (let j = 0; j < tipos.length; j++) {
        if (tipos[j] === 'artificial' || base.includes(j) || Math.abs(tabela[0][j]) > 1e-6) continue;

        const copia = copiarTabela(tabela);
        const copiaBase = base.slice();
        const teste = escolherLinhaPivo(copia, j);
        if (teste.linha < 0) {
            raio = true;
            continue;
        }
        realizarIteracao(copia, teste.linha, j);
        copiaBase[teste.linha - 1] = j;
        const x = lerSolucao(copia, copiaBase, n);
        const repetido = vistos.some(v => v.every((valor, k) => Math.abs(valor - x[k]) < 1e-7));
        if (!repetido) {
            vistos.push(x);
            alternativas.push({ x, z: valorObjetivo(problema, x), entra: j });
        }
    }
    return { alternativas, raio };
}

// ---------- opcoes.leve, não guarda os quadros (usado no Branch and Bound)
// ---------- opcoes.semObjetivo, só tenta zerar as artificiais (decide entre inviável e ilimitado)
function resolverSimplex(problema, opcoes) {
    opcoes = opcoes || {};
    const estado = criarTabelaInicial(problema, opcoes.semObjetivo);
    const { tabela, base, nomes, tipos, n } = estado;
    const iteracoes = [];
    let status = 'otimo';
    let pivos = 0;

    while (true) {
        const colunaPivo = escolherColunaPivo(tabela, tipos, pivos > 50);
        if (colunaPivo < 0) {
            if (!opcoes.leve) iteracoes.push(fotografar(`Iteração ${pivos}`, tabela, base, -1, -1));
            break;
        }
        const teste = escolherLinhaPivo(tabela, colunaPivo);
        if (!opcoes.leve) iteracoes.push(fotografar(`Iteração ${pivos}`, tabela, base, teste.linha, colunaPivo, teste.razoes));
        if (teste.linha < 0) {
            status = 'ilimitado';
            break;
        }
        realizarIteracao(tabela, teste.linha, colunaPivo);
        base[teste.linha - 1] = colunaPivo;
        pivos++;
        if (pivos > 200) {
            status = 'limite';
            break;
        }
    }

    const artificialNaBase = temArtificialPositiva(tabela, base, tipos);
    if (status === 'otimo' && artificialNaBase) {
        status = 'inviavel';
    }
    // com artificial positiva a coluna sem razão pode ser inviabilidade e não ilimitação
    if (status === 'ilimitado' && artificialNaBase && !opcoes.semObjetivo) {
        if (resolverSimplex(problema, { leve: true, semObjetivo: true }).status === 'inviavel') {
            status = 'inviavel';
        }
    }

    const x = lerSolucao(tabela, base, n);
    const z = valorObjetivo(problema, x);
    let alternativas = [];
    let raio = false;
    if (status === 'otimo' && !opcoes.leve) {
        ({ alternativas, raio } = buscarAlternativas(tabela, base, tipos, problema, x));
    }

    return { status, iteracoes, nomes, tipos, x, z, alternativas, raio, pivos };
}
