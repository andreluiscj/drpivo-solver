// Página inicial: prévia do gráfico e do quadro do Wyndor, exemplos do menu e números do texto.
// Tudo vem do cálculo, na hora. Depende de utilidades.js, exemplos.js, simplex.js, dual.js, inteira.js e grafico.js.

(function () {
    const f = formatarNumero;
    const dados = dadosDoExemplo;

    const NUMEROS = {
        'exemplos': () => String(EXEMPLOS.length),
        'wyndor.quadros': () => String(dados('wyndor').s.iteracoes.length),
        'wyndor.vertices': () => String(calcularGeometria(dados('wyndor').p).viaveis.length),
        'wyndor.x': () => pontoTexto(dados('wyndor').s.x),
        'wyndor.dualz': () => f(resolverDual(dados('wyndor').p).z),
        'wyndor.preco2': () => f(resolverDual(dados('wyndor').p).precos[1]),
        'inteira.cont': () => pontoTexto(dados('inteira').s.x),
        'inteira.int': () => pontoTexto(resolverBranchAndBound(dados('inteira').p).melhor.x)
    };

    // quadro inicial do Wyndor
    function montarQuadro() {
        const alvo = document.getElementById('previa-quadro');
        if (!alvo) return;
        const { s } = dados('wyndor');
        alvo.innerHTML = `<p class="legenda-quadro">Wyndor, ${s.iteracoes[0].titulo.toLowerCase()}</p>${htmlQuadro(s.iteracoes[0], s.nomes)}`;
    }

    // o gráfico anima uma vez, quando entra na tela
    function montarGrafico() {
        const alvo = document.getElementById('previa-grafico');
        if (!alvo) return;
        const { p, s } = dados('wyndor');
        const inteira = resolverBranchAndBound(p).melhor;
        const desenhar = animar => desenharGrafico(alvo, p, s, inteira, { animar, legenda: false, altura: 380, estatico: true });
        aoEntrarNaTela(alvo, 0.3, desenhar);
    }

    // ---------- Modelos prontos
    function montarIndice() {
        const lista = document.getElementById('lista-indice');
        if (!lista) return;
        EXEMPLOS.forEach(e => {
            const item = document.createElement('li');
            const link = document.createElement('a');
            link.className = 'indice-item';
            link.href = `calculadora.html#${encodeURIComponent(e.id)}`;
            const nome = document.createElement('span');
            nome.className = 'indice-nome';
            nome.textContent = e.nome;
            const chips = document.createElement('span');
            chips.className = 'indice-chips';
            [e.tipo === 'Maximizar' ? 'Maximização' : 'Minimização', `${e.c.length} variáveis`, `${e.A.length} restrições`].forEach(texto => {
                const chip = document.createElement('span');
                chip.textContent = texto;
                chips.appendChild(chip);
            });
            link.append(nome, chips);
            item.appendChild(link);
            lista.appendChild(item);
        });
    }

    // blocos que aparecem ao rolar
    function revelar() {
        const itens = document.querySelectorAll('.revelar');
        if (!('IntersectionObserver' in window)) {
            itens.forEach(i => i.classList.add('visivel'));
            return;
        }
        const observador = new IntersectionObserver(entradas => {
            entradas.forEach(entrada => {
                if (entrada.isIntersecting) {
                    entrada.target.classList.add('visivel');
                    observador.unobserve(entrada.target);
                }
            });
        }, { threshold: 0.15 });
        itens.forEach(i => observador.observe(i));
    }

    document.addEventListener('DOMContentLoaded', () => {
        preencherNumeros(NUMEROS);
        montarQuadro();
        montarGrafico();
        montarIndice();
        revelar();
    });
})();
