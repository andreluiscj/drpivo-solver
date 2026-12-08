// ---------- Utilidades
// Funções usadas por mais de uma página: números, quadros do Simplex, modelos prontos e arquivos.
// Carregue antes de layout.js e dos scripts das páginas.

const SIMBOLOS = { '<=': '≤', '>=': '≥', '=': '=' };

// troca só a exibição; os cálculos continuam em decimal
let mostrarFracao = false;

// fração por frações contínuas, com denominador até 10.000; null se não houver uma exata
function comoFracao(valor) {
    const alvo = Math.abs(valor);
    let [n0, n1, d0, d1, resto] = [0, 1, 1, 0, alvo];
    for (let i = 0; i < 20; i++) {
        const a = Math.floor(resto);
        [n0, n1] = [n1, a * n1 + n0];
        [d0, d1] = [d1, a * d1 + d0];
        if (d1 > 10000) return null;
        if (Math.abs(alvo - n1 / d1) <= 1e-9 * Math.max(1, alvo)) {
            return d1 === 1 ? null : `${valor < 0 ? '-' : ''}${n1.toLocaleString('pt-BR')}/${d1}`;
        }
        resto = 1 / (resto - a);
    }
    return null;
}

// número no formato brasileiro
function formatarNumero(valor) {
    if (valor === null || valor === undefined) return '-';
    const fracao = mostrarFracao && comoFracao(Number(valor));
    if (fracao) return fracao;
    const arredondado = Math.round(Number(valor) * 1e4) / 1e4;
    // sem -0
    return (arredondado === 0 ? 0 : arredondado).toLocaleString('pt-BR', { maximumFractionDigits: 4 });
}

// x12 vira x<sub>12</sub> só recebe nomes de variável gerados pelo cálculo
function sub(nome) {
    return nome.replace(/^([a-z])(\d+)/i, '$1<sub>$2</sub>');
}

// ---------- Baixa um arquivo gerado na própria página
// i nome é sempre um dos nomes fixos do site
function baixarBlob(blob, nome) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = String(nome).replace(/[^A-Za-z0-9._-]/g, '-');
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---------- Modelos prontos e textos usados por mais de uma página

// rótulo e classe do selo de cada situação do Simplex
const STATUS = {
    otimo: ['Solução ótima', 'selo-ok'],
    inviavel: ['Problema inviável', 'selo-erro'],
    ilimitado: ['Problema ilimitado', 'selo-erro'],
    limite: ['Limite de iterações', 'selo-aviso']
};

// problema no formato do cálculo, a partir de um modelo de exemplos.js
function problemaDeExemplo(e) {
    return {
        tipo: e.tipo,
        coeficientes: e.c.slice(),
        restricoes: e.A.map((linha, i) => ({ coef: linha.slice(), operator: e.ops[i], rhs: e.b[i] }))
    };
}

// modelo pronto com o resultado do Simplex, calculado uma vez
const memoExemplos = {};
function dadosDoExemplo(id) {
    if (!memoExemplos[id]) {
        const e = EXEMPLOS.find(x => x.id === id);
        if (!e) throw new Error(`modelo ${id} não existe em exemplos.js`);
        const p = problemaDeExemplo(e);
        memoExemplos[id] = { e, p, s: resolverSimplex(p) };
    }
    return memoExemplos[id];
}

// ponto no texto, como (2; 6)
function pontoTexto(x) {
    return `(${x.map(formatarNumero).join('; ')})`;
}

// restrição acrescentada em um nó do Branch and Bound
function textoMudanca(mudanca) {
    return mudanca ? `x${mudanca.variavel + 1} ${SIMBOLOS[mudanca.operator]} ${mudanca.rhs}` : 'problema original';
}

// texto do problema dual: objetivo, restrições D1, D2... e as variáveis y
function textoDual(dual) {
    const nomes = dual.linhas.map(l => l.nome);
    const termos = coef => coef.map((c, j) => `${c < 0 ? '−' : '+'} ${Math.abs(c) === 1 ? '' : formatarNumero(Math.abs(c))}${nomes[j]}`).join(' ').replace(/^\+ /, '');
    const linhas = [`${dual.dual.tipo === 'Maximizar' ? 'Max' : 'Min'} W = ${termos(dual.dual.coeficientes)}`, 'sujeito a'];
    dual.dual.restricoes.forEach((r, i) => linhas.push(`  D${i + 1}: ${termos(r.coef)} ${SIMBOLOS[r.operator]} ${formatarNumero(r.rhs)}`));
    linhas.push(`  ${nomes.join(', ')} ≥ 0`);
    return linhas.join('\n');
}

// ---------- Utilidades das páginas

// preenche cada <span data-n="chave"> com o que a função de mesmo nome em numeros devolve
function preencherNumeros(numeros) {
    document.querySelectorAll('[data-n]').forEach(no => {
        const gerar = numeros[no.dataset.n];
        if (gerar) no.textContent = gerar();
    });
}

// chama desenhar(true) uma vez, quando o elemento entra na tela; sem IntersectionObserver, desenha na hora sem animar
function aoEntrarNaTela(elemento, limiar, desenhar) {
    if (!('IntersectionObserver' in window)) {
        desenhar(false);
        return;
    }
    const observador = new IntersectionObserver(entradas => {
        if (entradas.some(e => e.isIntersecting)) {
            observador.disconnect();
            desenhar(true);
        }
    }, { threshold: limiar });
    observador.observe(elemento);
}

// ---------- Texto e quadros do Simplex

function termosTexto(coef) {
    return coef.map((c, j) => (c === 0 ? '' : `${c < 0 ? '−' : '+'} ${Math.abs(c) === 1 ? '' : formatarNumero(Math.abs(c))}x${j + 1}`))
        .filter(Boolean).join(' ').replace(/^\+ /, '') || '0';
}

function textoModelo(problema) {
    let texto = `${problema.tipo === 'Maximizar' ? 'Max' : 'Min'} Z = ${termosTexto(problema.coeficientes)}\nsujeito a\n`;
    problema.restricoes.forEach((r, i) => {
        texto += `  R${i + 1}: ${termosTexto(r.coef)} ${SIMBOLOS[r.operator]} ${formatarNumero(r.rhs)}\n`;
    });
    texto += `  ${problema.coeficientes.map((_, j) => 'x' + (j + 1)).join(', ')} ≥ 0`;
    return texto;
}

// valor da linha Z escrito como kM + c, por exemplo "M − 1,1"
function textoLinhaZ(q, nomes, j) {
    // k sai da base: cada artificial básica pesa −M, e a coluna de uma artificial soma M
    const k = q.base.reduce((soma, coluna, i) => (ehArtificial(nomes[coluna]) ? soma - q.tabela[i + 1][j] : soma),
        j < nomes.length && ehArtificial(nomes[j]) ? 1 : 0);
    const valor = q.tabela[0][j];
    if (Math.abs(k) < 1e-4) return formatarNumero(valor);
    const modulo = formatarNumero(Math.abs(k));
    const termoM = `${k < 0 ? '−' : ''}${modulo === '1' ? '' : (modulo.includes('/') ? `(${modulo})` : modulo)}M`;
    const resto = formatarNumero(valor - k * M_GRANDE);
    if (resto === '0') return termoM;
    return `${termoM} ${resto.startsWith('-') ? '−' : '+'} ${resto.replace('-', '')}`;
}

// quadro do Simplex com pivô, variável que entra e que sai destacados
function htmlQuadro(q, nomes) {
    const entra = q.colunaPivo;
    const sai = q.linhaPivo;
    const temRazoes = q.razoes !== null;
    let html = '<div class="rolagem"><table class="quadro-tabela"><thead><tr><th scope="col">Base</th>';
    nomes.forEach((nome, j) => { html += `<th scope="col" class="${j === entra ? 'entra' : ''}">${sub(nome)}</th>`; });
    html += `<th scope="col">LD</th>${temRazoes ? '<th scope="col">Razão</th>' : ''}</tr></thead><tbody>`;
    q.tabela.forEach((linha, i) => {
        html += `<tr class="${i === 0 ? 'linha-z' : (i === sai ? 'sai' : '')}"><th scope="row">${i === 0 ? 'Z' : sub(nomes[q.base[i - 1]])}</th>`;
        linha.forEach((valor, j) => {
            const pivo = i === sai && j === entra;
            const classe = pivo ? 'pivo' : (j === entra ? 'entra' : '');
            html += `<td class="${classe}">${i === 0 ? textoLinhaZ(q, nomes, j) : formatarNumero(valor)}</td>`;
        });
        if (temRazoes) html += `<td>${i === 0 || q.razoes[i - 1] === null ? '-' : formatarNumero(q.razoes[i - 1])}</td>`;
        html += '</tr>';
    });
    return html + '</tbody></table></div>';
}

const ehArtificial = nome => /^a\d+$/.test(nome);

// ---------- Frases dizendo o que aconteceu neste quadro do Simplex
// info: {nomes, status, z} i é o número da iteração.
function fraseSimplex(q, i, info) {
    const nomes = info.nomes;
    const ultima = q.tabela[0].length - 1;
    const artificialNaBase = () => {
        const linha = q.base.findIndex((coluna, k) => ehArtificial(nomes[coluna]) && q.tabela[k + 1][ultima] > 1e-7);
        return linha < 0 ? null : { nome: nomes[q.base[linha]], valor: q.tabela[linha + 1][ultima] };
    };

    if (q.colunaPivo < 0) {
        if (info.status === 'otimo') {
            return `Nenhum coeficiente negativo na linha Z, então este quadro é ótimo. Z = ${formatarNumero(info.z)}.`;
        }
        const artificial = artificialNaBase();
        if (info.status === 'inviavel' && artificial) {
            return `Nenhum coeficiente negativo na linha Z, mas ${sub(artificial.nome)} continua na base com valor ${formatarNumero(artificial.valor)}. Por isso o problema é inviável.`;
        }
        return 'Quadro final.';
    }

    const entra = `${sub(nomes[q.colunaPivo])}`;
    const coeficiente = textoLinhaZ(q, nomes, q.colunaPivo);
    const motivoEntra = i > 50
        ? `é o primeiro coeficiente negativo da linha Z (${coeficiente}), regra de Bland para evitar ciclos`
        : `tem o coeficiente mais negativo na linha Z (${coeficiente})`;
    if (q.linhaPivo < 0) {
        const fim = info.status === 'ilimitado'
            ? ' Z cresce sem limite.'
            : (info.status === 'inviavel' ? ' Como uma artificial continua na base, o problema é inviável.' : '');
        return `Entra ${entra} porque ${motivoEntra}, mas nenhuma linha tem número positivo nessa coluna e nada pode sair.${fim}`;
    }
    const sai = sub(nomes[q.base[q.linhaPivo - 1]]);
    return `Entra ${entra} porque ${motivoEntra}. Sai ${sai} porque tem a menor razão, ${formatarNumero(q.razoes[q.linhaPivo - 1])}.`;
}
