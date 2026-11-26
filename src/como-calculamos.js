// Página "Como calculamos": todo número e toda tabela vêm das funções de cálculo, na hora.
// Mude um valor em exemplos.js e esta página muda junto.
// Depende de utilidades.js, exemplos.js, simplex.js, dual.js, inteira.js e grafico.js.

(function () {
    const f = formatarNumero;

    // ---------- Dados

    const DEGENERADO = {
        // modelo que não vem de exemplos.js
        tipo: 'Maximizar', coeficientes: [1, 1],
        restricoes: [
            { coef: [1, 0], operator: '<=', rhs: 2 },
            { coef: [0, 1], operator: '<=', rhs: 2 },
            { coef: [1, 1], operator: '<=', rhs: 4 }
        ]
    };

    const dados = dadosDoExemplo;

    let degenerado = null;
    function dadosDegenerado() {
        if (!degenerado) degenerado = { e: null, p: DEGENERADO, s: resolverSimplex(DEGENERADO) };
        return degenerado;
    }

    // números no meio do texto: <span data-n="chave"></span>

    const NUMEROS = {
        'M': () => f(M_GRANDE),
        'exemplos': () => String(EXEMPLOS.length),
        'wyndor.c1': () => f(dados('wyndor').p.coeficientes[0]),
        'wyndor.c2': () => f(dados('wyndor').p.coeficientes[1]),
        'wyndor.b1': () => f(dados('wyndor').p.restricoes[0].rhs),
        'wyndor.b2': () => f(dados('wyndor').p.restricoes[1].rhs),
        'wyndor.b3': () => f(dados('wyndor').p.restricoes[2].rhs),
        'wyndor.z': () => f(dados('wyndor').s.z),
        'wyndor.x1': () => f(dados('wyndor').s.x[0]),
        'wyndor.x2': () => f(dados('wyndor').s.x[1]),
        'wyndor.pivos': () => String(dados('wyndor').s.pivos),
        'wyndor.quadros': () => String(dados('wyndor').s.iteracoes.length),
        'wyndor.vertices': () => String(calcularGeometria(dados('wyndor').p).viaveis.length),
        'wyndor.dualz': () => f(resolverDual(dados('wyndor').p).z),
        'wyndor.preco2': () => f(resolverDual(dados('wyndor').p).precos[1]),
        'dieta.z': () => f(dados('dieta').s.z),
        'dieta.x1': () => f(dados('dieta').s.x[0]),
        'dieta.x2': () => f(dados('dieta').s.x[1]),
        'dieta.quadros': () => String(dados('dieta').s.iteracoes.length),
        'multiplas.z': () => f(dados('multiplas').s.z),
        'multiplas.x': () => pontoTexto(dados('multiplas').s.x),
        'multiplas.alt': () => pontoTexto(dados('multiplas').s.alternativas[0].x),
        'inviavel.quadros': () => String(dados('inviavel').s.iteracoes.length),
        'degenerado.z': () => f(dadosDegenerado().s.z),
        'inteira.cont': () => pontoTexto(dados('inteira').s.x),
        'inteira.contz': () => f(dados('inteira').s.z),
        'inteira.int': () => pontoTexto(resolverBranchAndBound(dados('inteira').p).melhor.x),
        'inteira.intz': () => f(resolverBranchAndBound(dados('inteira').p).melhor.z),
        'inteira.nos': () => String(resolverBranchAndBound(dados('inteira').p).nos.length),
        'inteira.arred': () => pontoTexto(arredondarSolucao(dados('inteira').p, dados('inteira').s.x).maisProximo.x),
        'inteira.arredz': () => f(arredondarSolucao(dados('inteira').p, dados('inteira').s.x).maisProximo.z),
        'negativo.z1': () => f(dados('dieta').s.z),
        'negativo.z2': () => f(resolverSimplex(negarRestricao(dados('dieta').p, 0)).z)
    };

    // ---------- Pedaços de HTML

    function figura(corpo, legenda) {
        return `<figure>${corpo}<figcaption>${legenda}</figcaption></figure>`;
    }

    function formula(linhas) {
        return `<div class="formula">${linhas.join('\n')}</div>`;
    }

    // linha do quadro inicial, como "x1 + f1"
    function equacao(linha, nomes) {
        const termos = [];
        nomes.forEach((nome, j) => {
            const c = linha[j];
            if (c === 0) return;
            const modulo = Math.abs(c) === 1 ? '' : f(Math.abs(c));
            termos.push(`${termos.length === 0 ? (c < 0 ? '−' : '') : (c < 0 ? ' − ' : ' + ')}${modulo}${sub(nome)}`);
        });
        return `${termos.join('') || '0'} = ${f(linha[linha.length - 1])}`;
    }

    // restrições já na forma padrão
    function formaPadrao(id) {
        const { s } = dados(id);
        const q = s.iteracoes[0];
        return formula(q.tabela.slice(1).map(linha => equacao(linha, s.nomes)));
    }

    function negarRestricao(p, i) {
        const inverso = { '<=': '>=', '>=': '<=', '=': '=' };
        const copia = JSON.parse(JSON.stringify(p));
        const r = copia.restricoes[i];
        r.coef = r.coef.map(c => -c);
        r.rhs = -r.rhs;
        r.operator = inverso[r.operator];
        return copia;
    }

    function tabelaSimples(cabecalho, linhas, classeLinha) {
        let html = '<div class="rolagem"><table class="tabela"><thead><tr>' +
            cabecalho.map(c => `<th scope="col">${c}</th>`).join('') + '</tr></thead><tbody>';
        linhas.forEach(l => {
            html += `<tr class="${classeLinha ? classeLinha(l) : ''}"><th scope="row">${l.celulas[0]}</th>` +
                l.celulas.slice(1).map(c => `<td>${c}</td>`).join('') + '</tr>';
        });
        return html + '</tbody></table></div>';
    }

    // ---------- Blocos vivos: <div data-vivo="nome"></div>

    const BLOCOS = {
        'modelo-wyndor': () => {
            const { p } = dados('wyndor');
            return figura(formula([textoModelo(p).replace(/&/g, '&amp;').replace(/</g, '&lt;')]), 'O modelo Wyndor como o programa guarda.');
        },

        'padrao-wyndor': () => figura(formaPadrao('wyndor'),
            'Wyndor na forma padrão. Cada folga f completa uma restrição até virar igualdade.'),

        'padrao-dieta': () => {
            const { p } = dados('dieta');
            return figura(formula([textoModelo(p).replace(/&/g, '&amp;').replace(/</g, '&lt;')]), 'Modelo da dieta, com restrições ≥.') +
                figura(formaPadrao('dieta'), 'Forma padrão da dieta. Cada f é uma sobra, que sai subtraindo, e cada a é uma artificial.');
        },

        'negativo': () => {
            const { p, s } = dados('dieta');
            const negado = negarRestricao(p, 0);
            const r = resolverSimplex(negado);
            const original = textoModelo(p).split('\n')[2];
            const virado = textoModelo(negado).split('\n')[2];
            return figura(formula([`${original}   (como está no modelo)`, `${virado}   (escrita com o sinal trocado)`]),
                `As duas escritas dão a mesma resposta: Z = ${f(s.z)} no original e Z = ${f(r.z)} com a restrição escrita ao contrário. ` +
                'O programa multiplica a linha por −1 e inverte o sinal antes de montar o quadro.');
        },

        'passos-wyndor': () => '<div class="passos" id="passos-wyndor"></div>',

        'bigm-dieta': () => {
            const { s } = dados('dieta');
            const q = s.iteracoes[0];
            return figura(htmlQuadro(q, s.nomes), 'Primeiro quadro da dieta. Repare nos números enormes da linha Z: é o M entrando nas contas.');
        },

        'caso-inviavel': () => {
            const { s } = dados('inviavel');
            const ultimo = s.iteracoes[s.iteracoes.length - 1];
            return figura(htmlQuadro(ultimo, s.nomes),
                `Último quadro do modelo inviável. ${fraseSimplex(ultimo, s.iteracoes.length - 1, { nomes: s.nomes, status: s.status, z: s.z })}`);
        },

        'caso-ilimitado': () => {
            const { s } = dados('ilimitado');
            const ultimo = s.iteracoes[s.iteracoes.length - 1];
            return figura(htmlQuadro(ultimo, s.nomes),
                `Último quadro do modelo ilimitado. ${fraseSimplex(ultimo, s.iteracoes.length - 1, { nomes: s.nomes, status: s.status, z: s.z })}`);
        },

        'caso-multiplas': () => {
            const { s } = dados('multiplas');
            const ultimo = s.iteracoes[s.iteracoes.length - 1];
            return figura(htmlQuadro(ultimo, s.nomes), 'Quadro ótimo do modelo com soluções múltiplas. Procure o zero na linha Z, embaixo de uma variável fora da base.');
        },

        'caso-degenerado': () => {
            const { s } = dadosDegenerado();
            const ultimo = s.iteracoes[s.iteracoes.length - 1];
            const zero = ultimo.base.findIndex((coluna, k) => ultimo.tabela[k + 1][ultimo.tabela[0].length - 1] === 0);
            const nome = zero >= 0 ? sub(s.nomes[ultimo.base[zero]]) : 'uma variável';
            return figura(htmlQuadro(ultimo, s.nomes), `Quadro ótimo do modelo degenerado. A variável ${nome} está na base valendo zero.`);
        },

        'dual-wyndor': () => {
            const { p } = dados('wyndor');
            const d = resolverDual(p);
            return figura(formula([textoDual(d)]), `Dual do Wyndor. Cada restrição do original virou uma variável y, e o dual dá W = ${f(d.z)}, o mesmo Z do original.`);
        },

        'precos-wyndor': () => {
            const { p, s } = dados('wyndor');
            const d = resolverDual(p);
            const linhas = p.restricoes.map((r, i) => {
                const mais = JSON.parse(JSON.stringify(p));
                mais.restricoes[i].rhs += 1;
                const novo = resolverSimplex(mais);
                return { celulas: [`R${i + 1}`, f(d.precos[i]), f(novo.z), f(novo.z - s.z)] };
            });
            return figura(tabelaSimples(['Restrição', 'Preço-sombra (dual)', 'Z resolvendo de novo com +1', 'Diferença para Z'], linhas),
                `Conferência: somamos 1 ao lado direito de cada restrição, resolvemos o Wyndor outra vez e comparamos com o preço-sombra. Z de partida: ${f(s.z)}.`);
        },

        'dual-metodos': () => {
            const linhas = EXEMPLOS.map(e => {
                const d = resolverDual(problemaDeExemplo(e));
                const status = { otimo: 'ótimo', inviavel: 'inviável', ilimitado: 'ilimitado', limite: 'limite de iterações' }[d.status] || d.status;
                return { celulas: [e.nome, d.metodo === 'dual-simplex' ? 'Simplex dual' : 'Simplex comum', status] };
            });
            return figura(tabelaSimples(['Modelo', 'Método usado no dual', 'Resultado'], linhas),
                'Qual método o programa escolheu para o dual de cada modelo pronto.');
        },

        'inteira-arvore': () => {
            const { p } = dados('inteira');
            const bb = resolverBranchAndBound(p);
            const rotulo = { inteiro: 'inteiro', inviavel: 'inviável', ilimitado: 'ilimitado', podado: 'podado', ramificado: 'ramificado' };
            const linhas = bb.nos.map(no => ({
                id: no.id,
                celulas: [`${no.id}${no.pai !== null ? ` (de ${no.pai})` : ''}`, textoMudanca(no.mudanca), rotulo[no.resultado],
                    no.status === 'otimo' ? f(no.z) : '-', no.status === 'otimo' ? pontoTexto(no.x) : '-']
            }));
            return figura(tabelaSimples(['Nó', 'Restrição acrescentada', 'Resultado', 'Z', 'Solução do nó'], linhas,
                l => (bb.melhor && bb.melhor.no === l.id ? 'destaque' : '')),
                `Árvore do modelo inteira. Linha destacada: o nó que deu o melhor ponto inteiro, ${pontoTexto(bb.melhor.x)}.`);
        },

        'inteira-arredondamento': () => {
            const { p, s } = dados('inteira');
            const a = arredondarSolucao(p, s.x);
            const linhas = a.combinacoes.map(c => ({ celulas: [pontoTexto(c.x), c.viavel ? 'sim' : 'não', f(c.z)], x: c.x }));
            return figura(tabelaSimples(['Ponto', 'Viável', 'Z'], linhas,
                l => (a.melhor && l.x.every((v, j) => v === a.melhor.x[j]) ? 'destaque' : '')),
                `Todas as combinações de piso e teto do ótimo contínuo ${pontoTexto(s.x)}.`);
        },

        'vertices-wyndor': () => {
            const { p, s } = dados('wyndor');
            const g = calcularGeometria(p);
            const c = p.coeficientes;
            const linhas = g.viaveis.map(v => ({ celulas: [pontoTexto([v.x, v.y]), f(c[0] * v.x + c[1] * v.y)], v }));
            return figura(tabelaSimples(['Vértice viável', 'Z'], linhas,
                l => (Math.abs(l.v.x - s.x[0]) < 1e-6 && Math.abs(l.v.y - s.x[1]) < 1e-6 ? 'destaque' : '')),
                'Z em cada vértice do Wyndor. O maior é o ótimo.');
        },

        'grafico-wyndor': () => '<figure class="grafico-leitura"><div id="grafico-wyndor"></div>' +
            '<figcaption>Região viável do Wyndor, montada com os mesmos cálculos da calculadora. Arraste para mover e use a roda do mouse para o zoom.</figcaption></figure>'
    };

    // ---------- Passo a passo do Wyndor

    function montarPassos() {
        const alvo = document.getElementById('passos-wyndor');
        if (!alvo) return;
        const { s } = dados('wyndor');
        const info = { nomes: s.nomes, status: s.status, z: s.z };
        const total = s.iteracoes.length;
        let atual = 0;
        alvo.innerHTML = `
          <div class="passos-barra" role="group" aria-label="Quadros do Wyndor">
            <button type="button" class="botao secundario" data-passo="anterior">Quadro anterior</button>
            <span class="contador" id="contador-wyndor"></span>
            <button type="button" class="botao secundario" data-passo="proximo">Próximo quadro</button>
          </div>
          <p class="passo-frase" id="frase-wyndor" aria-live="polite"></p>
          <div id="quadro-wyndor"></div>`;
        const mostrar = i => {
            atual = Math.min(Math.max(i, 0), total - 1);
            const q = s.iteracoes[atual];
            alvo.querySelector('#contador-wyndor').textContent = `${q.titulo}, quadro ${atual + 1} de ${total}`;
            alvo.querySelector('#frase-wyndor').innerHTML = fraseSimplex(q, atual, info);
            alvo.querySelector('#quadro-wyndor').innerHTML = htmlQuadro(q, s.nomes);
            alvo.querySelector('[data-passo="anterior"]').disabled = atual === 0;
            alvo.querySelector('[data-passo="proximo"]').disabled = atual === total - 1;
        };
        alvo.addEventListener('click', evento => {
            const botao = evento.target.closest('[data-passo]');
            if (!botao) return;
            mostrar(atual + (botao.dataset.passo === 'proximo' ? 1 : -1));
            if (botao.disabled) alvo.querySelector('[data-passo]:not(:disabled)').focus();
        });
        mostrar(0);
    }

    // ---------- Gráfico: anima uma vez, quando aparece na tela

    function montarGrafico() {
        const el = document.getElementById('grafico-wyndor');
        if (!el) return;
        const { p, s } = dados('wyndor');
        const inteira = resolverBranchAndBound(p).melhor;
        const desenhar = animar => desenharGrafico(el, p, s, inteira, { animar, altura: 460 });
        aoEntrarNaTela(el, 0.4, desenhar);
    }

    // ---------- Sumário que acompanha a rolagem

    function montarSumario() {
        const secoes = Array.from(document.querySelectorAll('.texto-leitura h2[id]'));
        const links = new Map();
        document.querySelectorAll('.sumario a').forEach(a => links.set(a.getAttribute('href').slice(1), a));
        const marcar = id => links.forEach((a, chave) => {
            if (chave === id) a.setAttribute('aria-current', 'true');
            else a.removeAttribute('aria-current');
        });
        if (!('IntersectionObserver' in window) || !secoes.length) return;
        const visiveis = new Set();
        const observador = new IntersectionObserver(entradas => {
            entradas.forEach(e => (e.isIntersecting ? visiveis.add(e.target.id) : visiveis.delete(e.target.id)));
            const primeira = secoes.find(h => visiveis.has(h.id));
            if (primeira) marcar(primeira.id);
        }, { rootMargin: '-10% 0px -75% 0px' });
        secoes.forEach(h => observador.observe(h));
        marcar(secoes[0].id);
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('[data-vivo]').forEach(no => {
            const gerar = BLOCOS[no.dataset.vivo];
            if (gerar) no.innerHTML = gerar();
        });
        preencherNumeros(NUMEROS);
        montarPassos();
        montarGrafico();
        montarSumario();
    });
})();
