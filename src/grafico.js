// Solução gráfica (só com 2 variáveis): interseções, região viável, ponto ótimo e curvas de nível.
// Depende de utilidades.js (formatarNumero) e da biblioteca Plotly.

// ---------- interseção entre duas retas
function encontrarIntersecao(r1, r2) {
    const det = r1.a * r2.b - r2.a * r1.b;
    if (Math.abs(det) < 0.0001) return null;
    return {
        x: (r1.k * r2.b - r2.k * r1.b) / det,
        y: (r1.a * r2.k - r2.a * r1.k) / det
    };
}

// ---------- confere se o ponto respeita todas as restrições
function verificarRestricoes(ponto, restricoes) {
    const tolerancia = 0.001;
    return restricoes.every(({ a, b, k, operator }) => {
        const resultado = a * ponto.x + b * ponto.y;
        if (operator === '>=') return resultado >= k - tolerancia;
        if (operator === '<=') return resultado <= k + tolerancia;
        return Math.abs(resultado - k) < tolerancia;
    });
}

// ---------- ordena os pontos em volta do centro para formar o polígono
function ordenarPontos(pontos) {
    const cx = pontos.reduce((soma, p) => soma + p.x, 0) / pontos.length;
    const cy = pontos.reduce((soma, p) => soma + p.y, 0) / pontos.length;
    return pontos.slice().sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx));
}

function semRepetidos(pontos) {
    const vistos = new Set();
    return pontos.filter(p => {
        const chave = `${p.x.toFixed(6)};${p.y.toFixed(6)}`;
        if (vistos.has(chave)) return false;
        vistos.add(chave);
        return true;
    });
}

function calcularGeometria(problema) {
    const restricoes = problema.restricoes.map(r => ({ a: r.coef[0], b: r.coef[1], k: r.rhs, operator: r.operator }));
    // x >= 0 e y >= 0
    const limites = restricoes.concat([
        { a: 1, b: 0, k: 0, operator: '>=' },
        { a: 0, b: 1, k: 0, operator: '>=' }
    ]);

    const todas = [];
    for (let i = 0; i < limites.length - 1; i++) {
        for (let j = i + 1; j < limites.length; j++) {
            const ponto = encontrarIntersecao(limites[i], limites[j]);
            if (ponto && isFinite(ponto.x) && isFinite(ponto.y)) todas.push(ponto);
        }
    }
    const intersecoes = semRepetidos(todas.filter(p => p.x >= -0.001 && p.y >= -0.001));
    const viaveis = semRepetidos(intersecoes.filter(p => verificarRestricoes(p, limites)));
    const poligono = viaveis.length > 2 ? ordenarPontos(viaveis) : viaveis;

    const xs = intersecoes.map(p => p.x);
    const ys = intersecoes.map(p => p.y);
    const maxX = (xs.length ? Math.max(...xs) : 10) * 1.15 || 10;
    const maxY = (ys.length ? Math.max(...ys) : 10) * 1.15 || 10;

    return { restricoes, intersecoes, viaveis, poligono, maxX, maxY };
}

function corDoTema(nome, reserva) {
    return getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || reserva || '#888888';
}

// ---------- Animação

// as retas finais vão bem além da janela, para o zoom não mostrar a ponta
const GRANDE = 1e4;

const limitar = v => Math.min(1, Math.max(0, v));
const progresso = (t, inicio, duracao) => (duracao <= 0 ? (t >= inicio ? 1 : 0) : limitar((t - inicio) / duracao));
const suave = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
// chega a 1, passando um pouco do tamanho final
const crescer = x => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const arred = v => Math.round(v * 1000) / 1000;

// mesma cor com transparência, para o fundo dos rótulos
function comAlfa(cor, alfa) {
    const rgb = rgbDe(cor);
    return rgb ? `rgba(${rgb.join(',')},${alfa})` : cor;
}

// cor em [r, g, b], ou null se não for hexadecimal nem rgb()
function rgbDe(cor) {
    const texto = cor.trim();
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(texto);
    if (hex) {
        const h = hex[1].length === 3 ? hex[1].replace(/./g, d => d + d) : hex[1];
        return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    const rgb = /^rgba?\(([^)]+)\)$/i.exec(texto);
    if (rgb) return rgb[1].split(',').slice(0, 3).map(v => Math.round(parseFloat(v)));
    return null;
}

// tom entre duas cores, de 0 a 1
function misturar(cor1, cor2, f) {
    const a = rgbDe(cor1);
    const b = rgbDe(cor2);
    if (!a || !b) return cor1;
    return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * f)).join(',')})`;
}

const letraVertice = k => String.fromCharCode(65 + (k % 26));

// trecho da reta da esquerda para a direita
function recortarReta(a, b, k, maxX, maxY) {
    const folga = 1e-9;
    const candidatos = [];
    if (Math.abs(b) > 1e-9) {
        candidatos.push({ x: 0, y: k / b });
        candidatos.push({ x: maxX, y: (k - a * maxX) / b });
    }
    if (Math.abs(a) > 1e-9) {
        candidatos.push({ x: k / a, y: 0 });
        candidatos.push({ x: (k - b * maxY) / a, y: maxY });
    }
    const dentro = candidatos
        .filter(p => p.x >= -folga && p.x <= maxX + folga && p.y >= -folga && p.y <= maxY + folga)
        .sort((p, q) => p.x - q.x || p.y - q.y);
    if (dentro.length < 2) return null;
    const ini = dentro[0];
    const fim = dentro[dentro.length - 1];
    if (Math.abs(ini.x - fim.x) < 1e-9 && Math.abs(ini.y - fim.y) < 1e-9) return null;
    return [ini, fim];
}

// reta inteira para o estado final
function retaLonga(a, b, k) {
    if (Math.abs(b) < 0.0001) {
        const x = k / a;
        return { x: [x, x], y: [-GRANDE, GRANDE] };
    }
    const x = [-GRANDE, GRANDE];
    return { x, y: x.map(v => (k - a * v) / b) };
}

const textoRotuloReta = (ctx, r, i) => (ctx.estreito && ctx.g.restricoes.length >= 3 ? `R${i + 1}` : equacaoRestricao(r));

function equacaoRestricao(r) {
    const partes = [];
    [[r.a, 'x₁'], [r.b, 'x₂']].forEach(([c, nome]) => {
        if (Math.abs(c) < 1e-9) return;
        const modulo = Math.abs(c) === 1 ? '' : formatarNumero(Math.abs(c));
        partes.push(`${partes.length ? (c < 0 ? ' − ' : ' + ') : (c < 0 ? '−' : '')}${modulo}${nome}`);
    });
    return `${partes.join('') || '0'} ${r.operator.replace('<=', '≤').replace('>=', '≥')} ${formatarNumero(r.k)}`;
}

const pontoTextoGrafico = (x, y) => pontoTexto([x, y]);

function montarAgenda(ctx) {
    const { g, inteira } = ctx;
    const ag = {};
    const m = g.restricoes.length;
    const fatia = Math.min(370, 750 / Math.max(m, 1));
    // eixos e grade vazios
    let t = 250;
    ag.linhas = g.restricoes.map((_, i) => ({ inicio: t + i * fatia, duracao: fatia * 0.68 }));
    t += m * fatia;
    ag.regiao = { inicio: t, duracao: 350 };
    t += 350;
    const v = g.viaveis.length;
    const passo = Math.min(120, 350 / Math.max(v, 1));
    ag.vertices = { inicio: t, passo, duracao: 150 };
    t += Math.max(v - 1, 0) * passo + 150;
    if (ctx.otimo) {
        ag.nivel = { inicio: t, duracao: 600 };
        t += 600;
        ag.estrela = { inicio: t, duracao: 240 };
        t += 240;
    }
    if (ctx.otimo && inteira) {
        ag.otimoInteiro = { inicio: t, duracao: 200 };
        t += 200;
    }
    ag.legenda = t;
    ag.total = t;
    return ag;
}

// devolve o mesmo objeto enquanto o estado não muda
function memo(ctx, chave, estado, criar) {
    const guardado = ctx.memo[chave];
    if (guardado && guardado.estado === estado) return guardado.obj;
    const obj = criar();
    ctx.memo[chave] = { estado, obj };
    return obj;
}

// todas as séries do gráfico no instante t (ms)
function montarSeries(ctx, t) {
    const { g, c, resultado, inteira, cor, ag, vertices } = ctx;
    const series = [];
    // no desenho final as equações e letras viram anotações com fundo
    const final = t >= ag.total;

    // Região viável: preenchimento suave; contorno contínuo nos lados reais e pontilhado nos lados abertos (borda da janela).
    // Com uma igualdade a região é um segmento: aparece grosso, na cor do acento.
    if (ctx.regiao) {
        const p = arred(progresso(t, ag.regiao.inicio, ag.regiao.duracao));
        const R = ctx.regiao;
        if (R.tipo === 'poligono') {
            const conjunto = memo(ctx, 'regiao', p, () => {
                const solido = { x: [], y: [] };
                const aberto = { x: [], y: [] };
                R.pontos.forEach((a, i) => {
                    const b = R.pontos[(i + 1) % R.pontos.length];
                    const alvo = R.abertas[i] ? aberto : solido;
                    alvo.x.push(a.x, b.x, null);
                    alvo.y.push(a.y, b.y, null);
                });
                const comum = { type: 'scatter', mode: 'lines', opacity: p, visible: p > 0, hoverinfo: 'skip' };
                return [
                    { type: 'scatter', mode: 'lines', x: [null], y: [null], fill: 'toself', fillcolor: misturar(cor.degradeClaro, cor.degradeEscuro, 0.5), line: { width: 0 }, name: 'Região viável', hoverinfo: 'skip' },
                    { ...comum, x: solido.x, y: solido.y, line: { color: cor.acento, width: 1.2 }, showlegend: false },
                    { ...comum, x: aberto.x, y: aberto.y, line: { color: cor.acento, width: 1.2, dash: 'dot' }, showlegend: false }
                ];
            });
            series.push(...conjunto);
        } else {
            series.push(memo(ctx, 'regiao', p, () => ({
                type: 'scatter', mode: 'lines', x: R.pontos.map(q => q.x), y: R.pontos.map(q => q.y),
                line: { color: cor.acento, width: 5 }, opacity: p, visible: p > 0, name: 'Região viável (segmento)', hoverinfo: 'skip'
            })));
        }
    }

    // retas das restrições, crescendo de ponta a ponta
    g.restricoes.forEach((r, i) => {
        const p = arred(suave(progresso(t, ag.linhas[i].inicio, ag.linhas[i].duracao)));
        series.push(memo(ctx, `reta${i}`, p, () => {
            let x = [];
            let y = [];
            if (p >= 1) {
                ({ x, y } = retaLonga(r.a, r.b, r.k));
            } else if (p > 0) {
                const trecho = recortarReta(r.a, r.b, r.k, ctx.vista.maxX, ctx.vista.maxY);
                if (trecho) {
                    x = [trecho[0].x, trecho[0].x + (trecho[1].x - trecho[0].x) * p];
                    y = [trecho[0].y, trecho[0].y + (trecho[1].y - trecho[0].y) * p];
                }
            }
            return {
                type: 'scatter', mode: 'lines', x, y, line: { color: cor.retas[i % cor.retas.length], width: 1.6 },
                name: `R${i + 1}: ${equacaoRestricao(r)}`, hoverinfo: 'skip'
            };
        }));
    });

    // equação escrita ao lado de cada reta, na cor dela
    const prontas = g.restricoes.map((_, i) => progresso(t, ag.linhas[i].inicio, ag.linhas[i].duracao) >= 1);
    series.push(memo(ctx, 'rotulos', `${prontas.join()}|${final}`, () => {
        const rot = { x: [], y: [], text: [], cor: [], pos: [] };
        g.restricoes.forEach((r, i) => {
            const lugar = ctx.lugares.eq[i];
            // sem lugar livre: a legenda leva a equação e a cor
            if (final || !prontas[i] || !lugar) return;
            rot.x.push(lugar.x);
            rot.y.push(lugar.y);
            rot.text.push(textoRotuloReta(ctx, r, i));
            rot.cor.push(cor.retas[i % cor.retas.length]);
            rot.pos.push(lugar.pos);
        });
        return {
            type: 'scatter', mode: 'text', x: rot.x, y: rot.y, text: rot.text, textposition: rot.pos,
            textfont: { color: rot.cor, size: ctx.estreito ? 10 : 12 }, showlegend: false, hoverinfo: 'skip', cliponaxis: false
        };
    }));

    if (ctx.otimo) {
        // curva de nível varrendo até o ótimo, com o valor de Z seguindo a linha
        const p = arred(suave(progresso(t, ag.nivel.inicio, ag.nivel.duracao)));
        const comecou = t >= ag.nivel.inicio;
        const conjunto = memo(ctx, 'nivel', `${p}|${comecou}|${final}`, () => {
            const z = ctx.zInicio + (ctx.zOtimo - ctx.zInicio) * p;
            let x = [];
            let y = [];
            let rotulo = { x: [], y: [], text: [] };
            if (p >= 1) ({ x, y } = retaLonga(c[0], c[1], ctx.zOtimo));
            if (comecou) {
                const trecho = recortarReta(c[0], c[1], z, ctx.vista.maxX, ctx.vista.maxY);
                if (trecho) {
                    if (p < 1) {
                        x = [trecho[0].x, trecho[1].x];
                        y = [trecho[0].y, trecho[1].y];
                    }
                    if (ctx.lugares.z && !final) {
                        rotulo = {
                            x: [trecho[0].x + (trecho[1].x - trecho[0].x) * ctx.lugares.z.f],
                            y: [trecho[0].y + (trecho[1].y - trecho[0].y) * ctx.lugares.z.f],
                            text: [`Z = ${formatarNumero(z)}`]
                        };
                    }
                }
            }
            return [
                {
                    type: 'scatter', mode: 'lines', x, y, line: { color: cor.nivel, width: 1.4, dash: 'dash' },
                    name: `Curva de nível Z = ${formatarNumero(ctx.zOtimo)}`, hoverinfo: 'skip'
                },
                {
                    type: 'scatter', mode: 'text', x: rotulo.x, y: rotulo.y, text: rotulo.text, textposition: ctx.lugares.z ? ctx.lugares.z.pos : 'bottom left',
                    textfont: { color: cor.texto, size: 12 }, showlegend: false, hoverinfo: 'skip', cliponaxis: false
                }
            ];
        });
        series.push(conjunto[0], conjunto[1]);
    }

    // ---------- Vértices viáveis 
    // as letras e coordenadas são anotações com fundo (ver montarLayout): aqui ficam só os marcadores
    const tamanhos = tamanhosVertices(ctx, t);
    series.push(memo(ctx, 'vertices', tamanhos.join(), () => ({
        type: 'scatter', mode: 'markers', x: vertices.map(p => p.x), y: vertices.map(p => p.y),
        marker: { color: cor.marcaVertice, line: { color: cor.contorno, width: 1.4 }, size: tamanhos },
        customdata: vertices.map((p, k) => [`${letraVertice(k)} ${pontoTextoGrafico(p.x, p.y)}`, formatarNumero(c[0] * p.x + c[1] * p.y)]),
        hovertemplate: '%{customdata[0]}<br>Z = %{customdata[1]}<extra>Vértice viável</extra>', name: 'Vértices viáveis'
    })));

    const otimoPronto = ctx.otimo && t >= ag.estrela.inicio + ag.estrela.duracao;
    series.push(memo(ctx, 'letras', final ? 'final' : `${tamanhos.map(s => s >= ctx.tam.vertice * 0.9).join()}|${otimoPronto}`, () => {
        const mostrar = vertices.map((_, k) => !final && tamanhos[k] >= ctx.tam.vertice * 0.9);
        const itens = vertices.map((p, k) => ({ p, k })).filter(({ k }) => mostrar[k]);
        return {
            type: 'scatter', mode: 'text', x: itens.map(({ p }) => p.x), y: itens.map(({ p }) => p.y),
            text: itens.map(({ k }) => textoVertice(ctx, k, otimoPronto)),
            textposition: itens.map(({ p }) => { const d = direcaoVertice(ctx, p); return `${d.dy > 0 ? 'top' : 'bottom'} ${d.dx > 0 ? 'right' : (d.dx < 0 ? 'left' : 'center')}`; }),
            textfont: { color: cor.texto, size: 11 }, showlegend: false, hoverinfo: 'skip', cliponaxis: false
        };
    }));

    // segmento ótimo quando há soluções múltiplas
    if (ctx.otimo && resultado.alternativas.length > 0) {
        const p = arred(progresso(t, ag.estrela.inicio, ag.estrela.duracao));
        series.push(memo(ctx, 'segmento', p, () => {
            const pontos = [resultado.x].concat(resultado.alternativas.map(a => a.x));
            return {
                type: 'scatter', mode: 'lines', x: pontos.map(q => q[0]), y: pontos.map(q => q[1]),
                line: { color: cor.otimo, width: 5 }, opacity: 0.6 * p, name: 'Soluções ótimas múltiplas', hoverinfo: 'skip'
            };
        }));
    }

    if (ctx.otimo) {
        const p = arred(progresso(t, ag.estrela.inicio, ag.estrela.duracao));
        const tamanho = arred(crescer(p));
        const vazio = 'rgba(0,0,0,0)';
        // ótimo contínuo
        series.push(memo(ctx, 'halo', tamanho, () => ({
            type: 'scatter', mode: 'markers', x: [resultado.x[0]], y: [resultado.x[1]],
            marker: { color: vazio, size: ctx.tam.otimo * 2.2 * tamanho, line: { color: cor.marcaOtimo, width: 2 } }, visible: tamanho > 0, showlegend: false, hoverinfo: 'skip'
        })));
        // ótimo inteiro
        if (inteira) {
            const pi = arred(crescer(progresso(t, ag.otimoInteiro.inicio, ag.otimoInteiro.duracao)));
            const igual = Math.abs(inteira.x[0] - resultado.x[0]) < 1e-6 && Math.abs(inteira.x[1] - resultado.x[1]) < 1e-6;
            series.push(memo(ctx, 'anelInteiro', pi, () => ({
                type: 'scatter', mode: 'markers', x: [inteira.x[0]], y: [inteira.x[1]],
                marker: { color: vazio, size: (igual ? ctx.tam.anelInteiro : ctx.tam.anelInteiro * 1.4) * pi, line: { color: cor.marcaInteiro, width: 2 } }, visible: pi > 0, showlegend: false, hoverinfo: 'skip'
            })));
            series.push(memo(ctx, 'inteiroOtimo', pi, () => ({
                type: 'scatter', mode: 'markers', x: [inteira.x[0]], y: [inteira.x[1]],
                marker: { color: cor.marcaInteiro, size: ctx.tam.inteiroOtimo * pi, line: { color: cor.contorno, width: 1.2 } }, visible: pi > 0,
                name: `Ótimo inteiro ${pontoTextoGrafico(inteira.x[0], inteira.x[1])}, Z = ${formatarNumero(inteira.z)}`
            })));
        }
        series.push(memo(ctx, 'estrela', tamanho, () => ({
            type: 'scatter', mode: 'markers+text', x: [resultado.x[0]], y: [resultado.x[1]],
            marker: { color: cor.marcaOtimo, size: ctx.tam.otimo * tamanho, line: { color: cor.contorno, width: 2 } }, visible: tamanho > 0,
            text: [p >= 1 && ctx.indiceOtimo < 0 ? 'Ótimo' : ''], textposition: 'top right', textfont: { color: cor.marcaOtimo, size: 12 }, cliponaxis: false,
            name: `Ótimo contínuo ${pontoTextoGrafico(resultado.x[0], resultado.x[1])}, Z = ${formatarNumero(resultado.z)}`
        })));
    }
    return series;
}

// tamanho de cada marcador de vértice
function tamanhosVertices(ctx, t) {
    const { ag, vertices } = ctx;
    return vertices.map((_, k) => arred(ctx.tam.vertice * crescer(progresso(t, ag.vertices.inicio + k * ag.vertices.passo, ag.vertices.duracao))));
}

function direcaoVertice(ctx, p) {
    let dx = Math.abs(p.x - ctx.centro.x) < 0.04 * ctx.vista.maxX ? 0 : Math.sign(p.x - ctx.centro.x);
    let dy = Math.abs(p.y - ctx.centro.y) < 0.04 * ctx.vista.maxY ? 1 : Math.sign(p.y - ctx.centro.y);
    if (p.x < 0.06 * ctx.vista.maxX) dx = 1;
    if (p.y < 0.06 * ctx.vista.maxY) dy = 1;
    return { dx, dy };
}

function textoVertice(ctx, k, comOtimo) {
    const p = ctx.vertices[k];
    let texto = ctx.estreito ? letraVertice(k) : `${letraVertice(k)} ${pontoTextoGrafico(p.x, p.y)}`;
    if (comOtimo && k === ctx.indiceOtimo) texto += ` · <b>Ótimo</b>`;
    return texto;
}

// ---------- Janela atual do gráfico
// vira o rótulo para o lado que cabe e esconde o que ficou fora da janela
function ajustarNaJanela(janela, x, y, dx, dy, largura, altura, folga) {
    if (!janela) return { ok: true, dx, dy };
    if (x < janela.x0 || x > janela.x1 || y < janela.y0 || y > janela.y1) return { ok: false, dx, dy };
    const px = ((x - janela.x0) / (janela.x1 - janela.x0)) * janela.pw;
    const py = ((y - janela.y0) / (janela.y1 - janela.y0)) * janela.ph;
    if (dx > 0 && px + folga + largura > janela.pw) dx = -1;
    else if (dx < 0 && px - folga - largura < 0) dx = 1;
    else if (dx === 0 && (px - largura / 2 < 0 || px + largura / 2 > janela.pw)) dx = px - largura / 2 < 0 ? 1 : -1;
    if (dy > 0 && py + folga + altura > janela.ph) dy = -1;
    else if (dy < 0 && py - folga - altura < 0) dy = 1;
    return { ok: true, dx, dy };
}

const tamanhoTexto = (texto, fonte) => ({ w: texto.replace(/<[^>]+>/g, '').length * fonte * 0.62 + 12, h: fonte * 1.7 + 8 });

// setas dos eixos presas nas bordas da área do gráfico
function anotacoesSetas(ctx) {
    const base = { axref: 'pixel', ayref: 'pixel', showarrow: true, arrowhead: 2, arrowsize: 1.5, arrowwidth: 1.4, arrowcolor: ctx.cor.eixo, text: '', standoff: 0 };
    return [
        { ...base, xref: 'paper', yref: 'y', x: 1, y: 0, ax: -12, ay: 0 },
        { ...base, xref: 'x', yref: 'paper', x: 0, y: 1, ax: 0, ay: 12 }
    ];
}

// letra de cada vértice
function anotacoesVertices(ctx, mostrados, otimoPronto, janela) {
    const fundo = comAlfa(ctx.cor.painel, 0.85);
    const lista = [];
    ctx.vertices.forEach((p, k) => {
        if (!mostrados[k]) return;
        const texto = textoVertice(ctx, k, otimoPronto);
        const tam = tamanhoTexto(texto, 11);
        const ajuste = ajustarNaJanela(janela, p.x, p.y, direcaoVertice(ctx, p).dx, direcaoVertice(ctx, p).dy, tam.w, tam.h, 9);
        if (!ajuste.ok) return;
        const { dx, dy } = ajuste;
        lista.push({
            xref: 'x', yref: 'y', x: p.x, y: p.y, showarrow: false, text: texto,
            xanchor: dx > 0 ? 'left' : (dx < 0 ? 'right' : 'center'), yanchor: dy > 0 ? 'bottom' : 'top',
            xshift: dx * 9, yshift: dy * 9,
            font: { size: 11, color: ctx.cor.texto }, bgcolor: fundo, borderpad: 2
        });
    });
    return lista;
}

function passoGrade(intervalo) {
    const alvo = intervalo / 6;
    if (!(alvo > 0) || !isFinite(alvo)) return 1;
    const potencia = Math.pow(10, Math.floor(Math.log10(alvo)));
    const n = alvo / potencia;
    return (n <= 1 ? 1 : (n <= 2 ? 2 : (n <= 5 ? 5 : 10))) * potencia;
}

// ---------- Região viável dentro da janela
// com igualdade a região não tem área (NULL)
function recortarRegiao(restricoes, maxX, maxY, minX = 0, minY = 0) {
    let poli = [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }];
    for (const h of restricoes) {
        if (h.operator === '=') return null;
        const valor = p => h.a * p.x + h.b * p.y - h.k;
        const dentro = v => (h.operator === '<=' ? v <= 1e-9 : v >= -1e-9);
        const saida = [];
        for (let i = 0; i < poli.length; i++) {
            const p = poli[i];
            const q = poli[(i + 1) % poli.length];
            const vp = valor(p);
            const vq = valor(q);
            if (dentro(vp)) saida.push(p);
            if (dentro(vp) !== dentro(vq)) {
                const s = vp / (vp - vq);
                saida.push({ x: p.x + (q.x - p.x) * s, y: p.y + (q.y - p.y) * s });
            }
        }
        poli = saida;
        if (poli.length < 3) return null;
    }
    let area = 0;
    poli.forEach((p, i) => { const q = poli[(i + 1) % poli.length]; area += p.x * q.y - q.x * p.y; });
    if (Math.abs(area) < 1e-9) return null;
    const abertas = poli.map((p, i) => {
        const q = poli[(i + 1) % poli.length];
        return (Math.abs(p.x - maxX) < 1e-9 && Math.abs(q.x - maxX) < 1e-9) || (Math.abs(p.y - maxY) < 1e-9 && Math.abs(q.y - maxY) < 1e-9);
    });
    return { pontos: poli, abertas };
}

// ---------- Gradiente da região
// pinta a região viável num canvas, do tom claro (Z menor) ao escuro (Z maior), para uma janela do gráfico
const IMAGEM_VAZIA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
function gradienteDaRegiao(ctx, janela, larguraPx, alturaPx) {
    const canvas = document.createElement('canvas');
    const pincel = canvas && canvas.getContext && canvas.getContext('2d');
    if (!pincel) return null;
    const recorte = recortarRegiao(ctx.g.restricoes, janela.x1, janela.y1, Math.max(janela.x0, 0), Math.max(janela.y0, 0));
    if (!recorte) return { fonte: IMAGEM_VAZIA, janela };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(64, Math.min(1600, Math.round(larguraPx * dpr)));
    const H = Math.max(64, Math.min(1200, Math.round(alturaPx * dpr)));
    canvas.width = W;
    canvas.height = H;
    const px = x => ((x - janela.x0) / (janela.x1 - janela.x0)) * W;
    const py = y => ((janela.y1 - y) / (janela.y1 - janela.y0)) * H;
    const c = ctx.c;
    const zs = recorte.pontos.map(p => c[0] * p.x + c[1] * p.y);
    const zmin = Math.min(...zs);
    const zmax = Math.max(...zs);
    // quanto Z muda por pixel, para a direita e para baixo
    const gx = (c[0] * (janela.x1 - janela.x0)) / W;
    const gy = (-c[1] * (janela.y1 - janela.y0)) / H;
    const gg = gx * gx + gy * gy;
    const menor = recorte.pontos[zs.indexOf(zmin)];
    if (gg < 1e-18 || zmax - zmin < 1e-9) {
        pincel.fillStyle = misturar(ctx.cor.degradeClaro, ctx.cor.degradeEscuro, 0.5);
    } else {
        // a reta do gradiente vai do ponto de menor Z na direção em que Z cresce, até o Z máximo
        const x0 = px(menor.x);
        const y0 = py(menor.y);
        const k = (zmax - zmin) / gg;
        const grad = pincel.createLinearGradient(x0, y0, x0 + gx * k, y0 + gy * k);
        grad.addColorStop(0, ctx.cor.degradeClaro);
        grad.addColorStop(1, ctx.cor.degradeEscuro);
        pincel.fillStyle = grad;
    }
    pincel.beginPath();
    recorte.pontos.forEach((p, i) => (i === 0 ? pincel.moveTo(px(p.x), py(p.y)) : pincel.lineTo(px(p.x), py(p.y))));
    pincel.closePath();
    pincel.fill();
    return { fonte: canvas.toDataURL('image/png'), janela };
}

function segmentoCruzaCaixa(a, b, c) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const p = [-dx, dx, -dy, dy];
    const q = [a.x - c.x0, c.x1 - a.x, a.y - c.y0, c.y1 - a.y];
    let t0 = 0;
    let t1 = 1;
    for (let i = 0; i < 4; i++) {
        if (p[i] === 0) {
            if (q[i] < 0) return false;
        } else {
            const r = q[i] / p[i];
            if (p[i] < 0) {
                if (r > t1) return false;
                if (r > t0) t0 = r;
            } else {
                if (r < t0) return false;
                if (r < t1) t1 = r;
            }
        }
    }
    return true;
}

// ---------- Depois de zoom ou arrasto 
// anotações viram para o lado que cabe ou somem se saíram da janela.
function ouvirZoom(elemento) {
    if (elemento.__ouveZoom || typeof elemento.on !== 'function') return;
    elemento.__ouveZoom = true;
    let agendado = false;
    const atualizar = () => {
        agendado = false;
        const lay = elemento._fullLayout;
        const atual = elemento.__grafico;
        if (!lay || !lay.xaxis || !lay.yaxis || !atual || atual.controle.animando) return;
        const novo = {};
        [['xaxis', lay.xaxis], ['yaxis', lay.yaxis]].forEach(([nome, eixo]) => {
            const passo = passoGrade(eixo.range[1] - eixo.range[0]);
            if (Math.abs((eixo.dtick || 0) - passo) > passo * 1e-6) {
                novo[`${nome}.dtick`] = passo;
                novo[`${nome}.minor.dtick`] = passo / 2;
            }
        });
        const ctx = atual.ctx;
        if (ctx && lay._size) {
            const janela = { x0: lay.xaxis.range[0], x1: lay.xaxis.range[1], y0: lay.yaxis.range[0], y1: lay.yaxis.range[1], pw: lay._size.w, ph: lay._size.h };
            novo.annotations = anotacoesSetas(ctx).concat(anotacoesVertices(ctx, ctx.vertices.map(() => true), true, janela), anotacoesRotulos(ctx, janela));
        }
        if (ctx && ctx.imagem && lay._size) {
            const j = { x0: lay.xaxis.range[0], x1: lay.xaxis.range[1], y0: lay.yaxis.range[0], y1: lay.yaxis.range[1] };
            const nova = gradienteDaRegiao(ctx, j, lay._size.w, lay._size.h);
            if (nova) {
                novo['images[0].source'] = nova.fonte;
                novo['images[0].x'] = j.x0;
                novo['images[0].y'] = j.y1;
                novo['images[0].sizex'] = j.x1 - j.x0;
                novo['images[0].sizey'] = j.y1 - j.y0;
            }
        }
        if (Object.keys(novo).length) Plotly.relayout(elemento, novo);
    };
    elemento.on('plotly_relayout', evento => {
        if (!evento || !Object.keys(evento).some(k => /^[xy]axis\.(range|autorange)/.test(k))) return;
        if (!agendado) {
            agendado = true;
            requestAnimationFrame(atualizar);
        }
    });
}

// equações das retas e rótulo de Z
function anotacoesRotulos(ctx, janela) {
    const fundo = comAlfa(ctx.cor.painel, 0.85);
    const lista = [];
    const colocar = (x, y, texto, tamanho, cor, pos) => {
        const tam = tamanhoTexto(texto, tamanho);
        const ajuste = ajustarNaJanela(janela, x, y, pos.includes('right') ? 1 : -1, pos.includes('top') ? 1 : -1, tam.w, tam.h, 6);
        if (!ajuste.ok) return;
        lista.push({
            xref: 'x', yref: 'y', x, y, showarrow: false, text: texto,
            xanchor: ajuste.dx > 0 ? 'left' : 'right', xshift: ajuste.dx * 6,
            yanchor: ajuste.dy > 0 ? 'bottom' : 'top', yshift: ajuste.dy * 4,
            font: { size: tamanho, color: cor }, bgcolor: fundo, borderpad: 2
        });
    };
    ctx.g.restricoes.forEach((r, i) => {
        const lugar = ctx.lugares.eq[i];
        if (lugar) colocar(lugar.x, lugar.y, textoRotuloReta(ctx, r, i), ctx.estreito ? 10 : 12, ctx.cor.retas[i % ctx.cor.retas.length], lugar.pos);
    });
    if (ctx.otimo && ctx.lugares.z) {
        const trecho = recortarReta(ctx.c[0], ctx.c[1], ctx.zOtimo, ctx.vista.maxX, ctx.vista.maxY);
        if (trecho) {
            const f = ctx.lugares.z.f;
            colocar(trecho[0].x + (trecho[1].x - trecho[0].x) * f, trecho[0].y + (trecho[1].y - trecho[0].y) * f,
                `Z = ${formatarNumero(ctx.zOtimo)}`, 12, ctx.cor.texto, ctx.lugares.z.pos);
        }
    }
    return lista;
}

// ---------- Escolhe onde ficam as equações das retas e o rótulo de Z
// nada já colocado (marcadores, letras dos vértices, outros rótulos)
function colocarRotulos(ctx, larguraPx) {
    const { g, vista, vertices, cor } = ctx;
    const xmin = -0.06 * vista.maxX;
    const ymin = -0.06 * vista.maxY;
    const pw = Math.max(larguraPx - 72, 120);
    const ph = Math.max(ctx.altura - 16 - (ctx.estreito || ctx.opcoes.legenda === false ? 44 : 60), 120);
    const px = x => ((x - xmin) / (vista.maxX - xmin)) * pw;
    // para cima
    const py = y => ((y - ymin) / (vista.maxY - ymin)) * ph;
    const largura = (texto, tamanho) => texto.length * tamanho * 0.64 + 14;
    const altura = tamanho => tamanho * 1.7 + 8;
    const ocupadas = [];
    const bate = c => ocupadas.some(o => c.x0 < o.x1 && c.x1 > o.x0 && c.y0 < o.y1 && c.y1 > o.y0);
    const cabe = c => c.x0 >= 0 && c.x1 <= pw && c.y0 >= 0 && c.y1 <= ph;
    const ao_redor = (x, y, r) => ({ x0: px(x) - r, x1: px(x) + r, y0: py(y) - r, y1: py(y) + r });
    // caixa de um texto ancorado em (x, y) pela posição do plotly
    const caixa = (x, y, w, h, pos) => {
        const direita = pos.includes('right');
        const cima = pos.includes('top');
        const cx = px(x) + (direita ? 6 : -6);
        const cy = py(y) + (cima ? 4 : -4);
        return { x0: direita ? cx : cx - w, x1: direita ? cx + w : cx, y0: cima ? cy : cy - h, y1: cima ? cy + h : cy };
    };

    vertices.forEach(p => ocupadas.push(ao_redor(p.x, p.y, 9)));
    if (ctx.otimo) ocupadas.push(ao_redor(ctx.resultado.x[0], ctx.resultado.x[1], 14));
    if (ctx.inteira) ocupadas.push(ao_redor(ctx.inteira.x[0], ctx.inteira.x[1], 14));
    const cruza = (c, a, b) => segmentoCruzaCaixa({ x: px(a.x), y: py(a.y) }, { x: px(b.x), y: py(b.y) }, { x0: c.x0 + 1, x1: c.x1 - 1, y0: c.y0 + 1, y1: c.y1 - 1 });
    vertices.forEach((p, k) => {
        const { dx, dy } = direcaoVertice(ctx, p);
        const w = largura(textoVertice(ctx, k, true), 11);
        const h = altura(11);
        const cx = px(p.x) + dx * 9;
        const cy = py(p.y) + dy * 9;
        ocupadas.push({
            x0: dx > 0 ? cx : (dx < 0 ? cx - w : cx - w / 2), x1: dx > 0 ? cx + w : (dx < 0 ? cx : cx + w / 2),
            y0: dy > 0 ? cy : cy - h, y1: dy > 0 ? cy + h : cy
        });
    });

    const posicoes = ['top right', 'bottom left', 'top left', 'bottom right'];
    const tamanho = ctx.estreito ? 10 : 12;
    const lugares = { eq: [], z: null };
    g.restricoes.forEach((r, i) => {
        lugares.eq[i] = null;
        const trecho = recortarReta(r.a, r.b, r.k, vista.maxX, vista.maxY);
        if (!trecho) return;
        const w = largura(textoRotuloReta(ctx, r, i), tamanho);
        const h = altura(tamanho);
        for (const f of [0.25, 0.4, 0.55, 0.7, 0.85]) {
            const x = trecho[0].x + (trecho[1].x - trecho[0].x) * f;
            const y = trecho[0].y + (trecho[1].y - trecho[0].y) * f;
            for (const pos of posicoes) {
                const c = caixa(x, y, w, h, pos);
                if (cabe(c) && !bate(c) && !cruza(c, trecho[0], trecho[1])) {
                    ocupadas.push(c);
                    lugares.eq[i] = { x, y, pos };
                    return;
                }
            }
        }
    });

    // rótulo de Z
    const trechoZ = ctx.otimo && !ctx.estreito ? recortarReta(ctx.c[0], ctx.c[1], ctx.zOtimo, vista.maxX, vista.maxY) : null;
    if (trechoZ) {
        const w = largura(`Z = ${formatarNumero(ctx.zOtimo)}`, 12);
        const h = altura(12);
        const retasVisiveis = g.restricoes.map(r => recortarReta(r.a, r.b, r.k, vista.maxX, vista.maxY)).filter(Boolean);
        for (const estrito of [true, false]) {
            for (const f of [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1]) {
                const x = trechoZ[0].x + (trechoZ[1].x - trechoZ[0].x) * f;
                const y = trechoZ[0].y + (trechoZ[1].y - trechoZ[0].y) * f;
                const pos = posicoes.find(p => {
                    const c = caixa(x, y, w, h, p);
                    return cabe(c) && !bate(c) && !cruza(c, trechoZ[0], trechoZ[1]) && (!estrito || !retasVisiveis.some(tr => cruza(c, tr[0], tr[1])));
                });
                if (pos) {
                    lugares.z = { f, pos };
                    break;
                }
            }
            if (lugares.z) break;
        }
    }
    return lugares;
}

// lista de legenda em HTML
function legendaEmHtml(ctx, elemento, visivel) {
    let lista = elemento.nextElementSibling;
    if (!lista || !lista.classList.contains('legenda-grafico')) {
        if (!ctx.estreito || ctx.opcoes.legenda === false) return;
        lista = document.createElement('ul');
        elemento.after(lista);
    }
    if (!ctx.estreito || ctx.opcoes.legenda === false) {
        lista.remove();
        return;
    }
    lista.className = 'legenda legenda-grafico';
    lista.hidden = !visivel;
    lista.textContent = '';
    montarSeries(ctx, Infinity).forEach(s => {
        if (!s.name || s.showlegend === false) return;
        const restricao = /^R(\d+):/.exec(s.name);
        const classe = restricao ? `restricao-${((Number(restricao[1]) - 1) % 8) + 1}`
            // Classes da legenda definidas em estilo.css: marcadores em círculo, região, segmento e curva de nível em traço
            : (s.name.startsWith('Vértices viáveis') ? 'ponto-vertice'
                : (s.name.startsWith('Ótimo contínuo') ? 'ponto-otimo'
                    : (s.name.startsWith('Ótimo inteiro') ? 'ponto-inteiro-otimo'
                        : (s.name.startsWith('Soluções ótimas múltiplas') ? 'otimo'
                            : (s.name.startsWith('Região viável (segmento)') ? 'segmento'
                                : (s.name.startsWith('Região viável') ? 'regiao'
                                    : (s.name.startsWith('Curva de nível') ? 'nivel' : '')))))));
        const item = document.createElement('li');
        const amostra = document.createElement('span');
        amostra.className = `amostra ${classe}`.trim();
        item.append(amostra, document.createTextNode(s.name));
        lista.appendChild(item);
    });
}

function montarLayout(ctx, t) {
    const { g, cor, opcoes } = ctx;
    const final = t >= ctx.ag.total;
    // no celular a legenda é uma lista em HTML
    const legenda = opcoes.legenda !== false && !ctx.estreito && t >= ctx.ag.legenda;
    const mostrados = tamanhosVertices(ctx, t).map(s => s >= ctx.tam.vertice * 0.9);
    const otimoPronto = ctx.otimo && t >= ctx.ag.estrela.inicio + ctx.ag.estrela.duracao;
    const opacidadeRegiao = final ? 1 : arred(progresso(t, ctx.ag.regiao.inicio, ctx.ag.regiao.duracao));
    return memo(ctx, 'layout', `${final}|${legenda}|${final ? mostrados.join() + otimoPronto : ''}|${ctx.imagem ? opacidadeRegiao : ''}`, () => {
        const margemX = 0.06 * ctx.vista.maxX;
        const margemY = 0.06 * ctx.vista.maxY;
        const eixo = (titulo, intervalo) => ({
            title: { text: titulo, standoff: 6 },
            tickmode: 'linear', tick0: 0, dtick: passoGrade(intervalo),
            showgrid: true, gridcolor: cor.borda, gridwidth: 1,
            minor: { showgrid: true, gridcolor: cor.grade, gridwidth: 0.5, tick0: 0, dtick: passoGrade(intervalo) / 2, ticks: '' },
            zeroline: true, zerolinecolor: cor.eixo, zerolinewidth: 1.6,
            showline: false, ticks: '', tickfont: { size: 11, color: cor.suave }, automargin: true
        });
        const x = eixo('x₁', ctx.vista.maxX + margemX);
        const y = eixo('x₂', ctx.vista.maxY + margemY);
        x.range = [-margemX, ctx.vista.maxX];
        y.range = [-margemY, ctx.vista.maxY];
        return {
            paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: cor.painel,
            font: { color: cor.texto, family: cor.fonte, size: 12 },
            xaxis: x, yaxis: y,
            annotations: anotacoesSetas(ctx).concat(final ? anotacoesVertices(ctx, mostrados, otimoPronto).concat(anotacoesRotulos(ctx)) : []),
            images: ctx.imagem ? [{
                source: ctx.imagem.fonte, xref: 'x', yref: 'y', x: ctx.imagem.janela.x0, y: ctx.imagem.janela.y1,
                sizex: ctx.imagem.janela.x1 - ctx.imagem.janela.x0, sizey: ctx.imagem.janela.y1 - ctx.imagem.janela.y0,
                xanchor: 'left', yanchor: 'top', sizing: 'stretch', layer: 'below', opacity: opacidadeRegiao
            }] : [],
            showlegend: legenda,
            legend: { orientation: 'h', y: -0.18, font: { size: 11 } },
            margin: { l: 50, r: 22, t: 16, b: opcoes.legenda === false || ctx.estreito ? 44 : 60 },
            height: ctx.altura,
            dragmode: 'pan', clickmode: 'none',
            hovermode: final ? 'closest' : false,
            uirevision: ctx.revisao
        };
    });
}

function descreverGrafico(problema, resultado, inteira, g) {
    let texto = `Gráfico com ${problema.restricoes.length} restrições e ${g.viaveis.length} vértices viáveis.`;
    if (resultado.status === 'otimo') {
        texto += ` Ótimo em (${resultado.x.map(formatarNumero).join('; ')}), Z = ${formatarNumero(resultado.z)}.`;
        if (inteira) texto += ` Melhor ponto inteiro: (${inteira.x.join('; ')}), Z = ${formatarNumero(inteira.z)}.`;
    } else if (resultado.status === 'inviavel') {
        texto += ' Sem região viável.';
    } else if (resultado.status === 'ilimitado') {
        texto += ' Região ilimitada, sem ótimo.';
    }
    return texto;
}

const GRAFICOS = { registro: new Set(), contador: 0 };

document.addEventListener('keydown', evento => {
    if (evento.key !== 'Escape') return;
    GRAFICOS.registro.forEach(elemento => {
        const atual = elemento.__grafico;
        if (atual && !atual.opcoes.estatico && atual.controle.animando) atual.controle.pular();
    });
});

function redesenharSemAnimar() {
    GRAFICOS.registro.forEach(elemento => {
        const atual = elemento.__grafico;
        if (!atual || !elemento.isConnected) {
            GRAFICOS.registro.delete(elemento);
            return;
        }
        if (elemento.clientWidth === 0) return;
        desenharGrafico(elemento, atual.problema, atual.resultado, atual.inteira, { ...atual.opcoes, animar: false });
    });
}
document.addEventListener('tema-alterado', redesenharSemAnimar);
if (window.matchMedia) {
    const escuro = window.matchMedia('(prefers-color-scheme: dark)');
    if (escuro.addEventListener) escuro.addEventListener('change', redesenharSemAnimar);
}

// Desenha com Plotly e anima a construção. resultado vem de resolverSimplex; inteira é o ponto inteiro ótimo (ou null).
// opcoes: animar (padrão: sim), estatico (imagem: sem interação),
// altura, legenda (padrão: sim), aoTerminar.
// Devolve { pular, animando }.
function desenharGrafico(elemento, problema, resultado, inteira, opcoes) {
    opcoes = opcoes || {};
    const anterior = elemento.__grafico;
    if (anterior) anterior.controle.parar();

    const g = calcularGeometria(problema);
    const c = problema.coeficientes;
    const otimo = resultado.status === 'otimo';
    const retas = ['--r1', '--r2', '--r3', '--r4', '--r5', '--r6', '--r7', '--r8'].map(n => corDoTema(n));
    const largura = elemento.clientWidth || 600;

    // vértices na ordem em que o polígono os percorre
    let vertices = g.poligono.slice();
    if (vertices.length > 2) {
        let inicio = 0;
        vertices.forEach((p, k) => { if (p.x + p.y < vertices[inicio].x + vertices[inicio].y) inicio = k; });
        vertices = vertices.slice(inicio).concat(vertices.slice(0, inicio));
    }

    const ctx = {
        g, c, resultado, inteira: otimo ? inteira : null, otimo, opcoes, vertices, memo: {}, estreito: largura < 520,
        revisao: `g${++GRAFICOS.contador}`,
        altura: opcoes.altura || (largura < 520 ? 380 : 560),
        cor: {
            texto: corDoTema('--texto'), suave: corDoTema('--suave'), grade: corDoTema('--grade'), borda: corDoTema('--grade-maior', corDoTema('--borda')), eixo: corDoTema('--eixo', corDoTema('--texto')),
            acento: corDoTema('--acento'), otimo: corDoTema('--otimo'),
            regiao: corDoTema('--regiao'), anel: corDoTema('--grafico-fundo', corDoTema('--painel', '#ffffff')), painel: corDoTema('--grafico-fundo', corDoTema('--painel', '#ffffff')),
            nivel: corDoTema('--suave'), fonte: corDoTema('--fonte', 'sans-serif'), retas,
            degradeClaro: corDoTema('--degrade-claro', corDoTema('--regiao')), degradeEscuro: corDoTema('--degrade-escuro', corDoTema('--acento')),
            marcaVertice: corDoTema('--marca-vertice', corDoTema('--acento')), marcaOtimo: corDoTema('--marca-otimo', corDoTema('--otimo')),
            marcaInteiro: corDoTema('--marca-inteiro', corDoTema('--inteiro')), contorno: corDoTema('--marca-contorno', corDoTema('--grafico-fundo', corDoTema('--painel', '#ffffff')))
        }
    };
    if (otimo) {
        ctx.zOtimo = c[0] * resultado.x[0] + c[1] * resultado.x[1];
        const zs = g.viaveis.map(p => c[0] * p.x + c[1] * p.y);
        const maior = zs.length ? Math.max(...zs) : ctx.zOtimo;
        const menor = zs.length ? Math.min(...zs) : ctx.zOtimo;
        const folga = 0.15 * ((maior - menor) || Math.abs(ctx.zOtimo) || 1);
        ctx.zInicio = problema.tipo === 'Maximizar' ? menor - folga : maior + folga;
    }
    const medida = (nome, reserva) => { const v = parseFloat(corDoTema(nome, '')); return v > 0 ? v : reserva; };
    ctx.tam = {
        vertice: medida('--marca-tam-vertice', 7), otimo: medida('--marca-tam-otimo', 12),
        inteiroOtimo: medida('--marca-tam-inteiro-otimo', 8), anelInteiro: medida('--marca-anel-inteiro-otimo', 16)
    };
    ctx.ag = montarAgenda(ctx);

    // ---------- Enquadramento
    // as retas saem do quadro
    const xs = g.viaveis.map(p => p.x);
    const ys = g.viaveis.map(p => p.y);
    if (otimo) {
        xs.push(resultado.x[0]);
        ys.push(resultado.x[1]);
    }
    let vx = xs.length ? Math.max(...xs) * 1.35 : 0;
    let vy = ys.length ? Math.max(...ys) * 1.35 : 0;
    if (vx <= 1e-9 && vy <= 1e-9) {
        vx = g.maxX;
        vy = g.maxY;
    } else {
        if (vx <= 1e-9) vx = vy;
        if (vy <= 1e-9) vy = vx;
    }
    ctx.vista = { maxX: vx, maxY: vy };
    // região a desenhar, polígono cortado pela janela
    const cortada = recortarRegiao(g.restricoes, ctx.vista.maxX, ctx.vista.maxY);
    ctx.regiao = null;
    if (cortada) ctx.regiao = { tipo: 'poligono', pontos: cortada.pontos, abertas: cortada.abertas };
    else if (g.poligono.length > 2) ctx.regiao = { tipo: 'poligono', pontos: g.poligono, abertas: g.poligono.map(() => false) };
    else if (g.poligono.length === 2) ctx.regiao = { tipo: 'segmento', pontos: g.poligono };

    // gradiente da região, desenhado uma vez; só a opacidade muda na animação
    ctx.imagem = ctx.regiao && ctx.regiao.tipo === 'poligono'
        ? gradienteDaRegiao(ctx, { x0: -0.06 * ctx.vista.maxX, x1: ctx.vista.maxX, y0: -0.06 * ctx.vista.maxY, y1: ctx.vista.maxY },
            Math.max(largura - 72, 120), Math.max(ctx.altura - 16 - (ctx.estreito || opcoes.legenda === false ? 44 : 60), 120))
        : null;

    ctx.centro = {
        x: vertices.length ? vertices.reduce((s, p) => s + p.x, 0) / vertices.length : 0,
        y: vertices.length ? vertices.reduce((s, p) => s + p.y, 0) / vertices.length : 0
    };
    ctx.indiceOtimo = otimo ? vertices.findIndex(p => Math.abs(p.x - resultado.x[0]) < 1e-6 && Math.abs(p.y - resultado.x[1]) < 1e-6) : -1;
    ctx.lugares = colocarRotulos(ctx, largura);

    const controle = { animando: false, cancelado: false, quadro: 0, fila: Promise.resolve(), ocupado: false };
    // mouse dá zoom e o duplo clique volta ao início
    const config = opcoes.estatico
        ? { responsive: true, staticPlot: true, displayModeBar: false, displaylogo: false }
        : {
            responsive: true, displaylogo: false, scrollZoom: true, doubleClick: 'reset',
            modeBarButtonsToRemove: ['zoom2d', 'select2d', 'lasso2d', 'autoScale2d', 'toImage']
        };

    const desenhar = t => {
        controle.fila = controle.fila.then(() => {
            if (controle.cancelado) return null;
            return Plotly.react(elemento, montarSeries(ctx, t), montarLayout(ctx, t), config);
        }).catch(() => null);
        return controle.fila;
    };

    const aoClicar = () => { if (controle.animando) controle.pular(); };

    const terminar = () => {
        controle.animando = false;
        cancelAnimationFrame(controle.quadro);
        elemento.removeEventListener('click', aoClicar);
        legendaEmHtml(ctx, elemento, true);
        desenhar(Infinity).then(() => {
            if (!opcoes.estatico) ouvirZoom(elemento);
            if (!controle.cancelado && typeof opcoes.aoTerminar === 'function') opcoes.aoTerminar();
        });
    };

    controle.parar = () => {
        controle.animando = false;
        controle.cancelado = true;
        cancelAnimationFrame(controle.quadro);
        elemento.removeEventListener('click', aoClicar);
    };
    controle.pular = () => { if (controle.animando) terminar(); };

    const iniciar = () => {
        if (opcoes.animar === false) {
            controle.animando = true;
            terminar();
            return;
        }
        controle.animando = true;
        // pular com clique: só nos gráficos interativos
        if (!opcoes.estatico) elemento.addEventListener('click', aoClicar);
        let zero = null;
        desenhar(0);
        const passo = agora => {
            if (!controle.animando) return;
            if (zero === null) zero = agora;
            const t = agora - zero;
            if (t >= ctx.ag.total) {
                terminar();
                return;
            }
            if (!controle.ocupado) {
                controle.ocupado = true;
                desenhar(t).then(() => { controle.ocupado = false; });
            }
            controle.quadro = requestAnimationFrame(passo);
        };
        controle.quadro = requestAnimationFrame(passo);
    };

    elemento.setAttribute('role', 'img');
    elemento.setAttribute('aria-label', descreverGrafico(problema, resultado, inteira, g));
    legendaEmHtml(ctx, elemento, false);
    elemento.__grafico = { controle, problema, resultado, inteira, opcoes, ctx };
    GRAFICOS.registro.add(elemento);
    iniciar();

    const atual = () => elemento.__grafico.controle;
    return {
        pular: () => atual().pular(),
        get animando() { return atual().animando; }
    };
}

// baixa o gráfico como PNG
function baixarImagemGrafico(elemento, nomeArquivo) {
    const atual = elemento.__grafico;
    if (atual && atual.controle.animando) atual.controle.pular();
    const fundo = corDoTema('--grafico-fundo', corDoTema('--painel', '#ffffff'));
    const largura = elemento.clientWidth || 800;
    const altura = elemento.clientHeight || 560;
    const voltar = () => Plotly.relayout(elemento, { paper_bgcolor: 'rgba(0,0,0,0)' });
    return Promise.resolve(atual ? atual.controle.fila : null)
        .then(() => Plotly.relayout(elemento, { paper_bgcolor: fundo }))
        .then(() => Plotly.toImage(elemento, { format: 'png', width: largura, height: altura, scale: 2 }))
        .then(url => {
            voltar();
            const [cabecalho, dados] = url.split(',');
            const bytes = Uint8Array.from(atob(dados), c => c.charCodeAt(0));
            baixarBlob(new Blob([bytes], { type: /data:([^;]+)/.exec(cabecalho)[1] }), nomeArquivo || 'dr-pivo-grafico.png');
        })
        .catch(erro => {
            voltar();
            throw erro;
        });
}
