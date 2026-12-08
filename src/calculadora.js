// Tela da calculadora: formulário, menu de modelos, abas e quadros.
// Depende de utilidades.js, exemplos.js, simplex.js, dual.js, inteira.js e grafico.js.

const MAX_VARIAVEIS = 6;
const MAX_RESTRICOES = 8;

let modeloAtual = { tipo: 'Maximizar', c: ['0', '0'], A: [['0', '0']], ops: ['<='], b: ['0'] };
let exemploAtual = null;
let resultado = null; // Tudo que foi calculado para o problema atual
let abaAtual = 'resumo';
// quadro mostrado no passo a passo
let passoAtual = 0;
// O gráfico só é desenhado (e animado) na primeira vez que a aba abre
let graficoPronto = false;
let controleGrafico = null;
// modelo vindo de um arquivo JSON (só aparece como texto)
let nomeImportado = null;

// ---------- Utilidades

// aceita 2,7  2.7  -1/3
function lerNumero(texto) {
    if (typeof texto !== 'string') return null;
    texto = texto.replace('−', '-').replace(/\s/g, '').replace(',', '.');
    if (texto === '') return null;
    if (texto.includes('/')) {
        const partes = texto.split('/');
        const a = Number(partes[0]);
        const b = Number(partes[1]);
        if (partes.length !== 2 || partes[0] === '' || partes[1] === '' || !isFinite(a) || !isFinite(b) || b === 0) return null;
        const quociente = a / b;
        return isFinite(quociente) ? quociente : null;
    }
    const valor = Number(texto);
    return isNaN(valor) || !isFinite(valor) ? null : valor;
}

function textoNumero(valor) {
    return String(valor).replace('.', ',');
}

// ---------- Menu de modelos e endereço (#id)

const MODELO_VAZIO = () => ({ tipo: 'Maximizar', c: ['0', '0'], A: [['0', '0'], ['0', '0']], ops: ['<=', '<='], b: ['0', '0'] });

// o id vem do endereço
function exemploPorId(id) {
    return EXEMPLOS.find(e => e.id === id) || null;
}

function idDoEndereco() {
    try {
        return decodeURIComponent(location.hash.slice(1));
    } catch (erro) {
        return '';
    }
}

function aplicarEndereco(primeiraVez) {
    const id = idDoEndereco();
    if (id === 'novo') {
        novoModelo();
        return;
    }
    const exemplo = exemploPorId(id);
    if (exemplo) {
        carregarExemplo(exemplo);
    } else if (primeiraVez) {
        carregarExemplo(exemploPorId('wyndor') || EXEMPLOS[0]);
    }
}

function montarMenu() {
    const lista = document.getElementById('lista-modelos');
    lista.innerHTML = '';
    const adicionar = (id, nome) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = `#${id}`;
        link.textContent = nome;
        link.dataset.id = id;
        link.addEventListener('click', evento => {
            if (idDoEndereco() === id) {
                evento.preventDefault();
                aplicarEndereco(false);
            }
        });
        item.appendChild(link);
        lista.appendChild(item);
    };
    EXEMPLOS.forEach(exemplo => adicionar(exemplo.id, exemplo.nome));
    adicionar('novo', 'Novo modelo');
}

function marcarMenu() {
    document.querySelectorAll('#lista-modelos a').forEach(link => {
        const ativo = link.dataset.id === (exemploAtual ? exemploAtual.id : 'novo');
        if (ativo) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    });
}

function novoModelo() {
    exemploAtual = null;
    nomeImportado = null;
    modeloAtual = MODELO_VAZIO();
    resultado = null;
    montarFormulario();
    atualizarCabecalho();
    mostrarResultados(false);
}

function carregarExemplo(exemplo) {
    exemploAtual = exemplo;
    nomeImportado = null;
    modeloAtual = {
        tipo: exemplo.tipo,
        c: exemplo.c.map(textoNumero),
        A: exemplo.A.map(linha => linha.map(textoNumero)),
        ops: exemplo.ops.slice(),
        b: exemplo.b.map(textoNumero)
    };
    montarFormulario();
    resolver(['quadros', 'grafico', 'inteira'].includes(exemplo.aba) ? exemplo.aba : 'resumo', false);
}

function atualizarCabecalho() {
    document.getElementById('modelo-titulo').textContent = exemploAtual ? exemploAtual.nome : (nomeImportado || 'Novo modelo');
    const n = modeloAtual.c.length;
    const m = modeloAtual.A.length;
    document.getElementById('modelo-chips').innerHTML =
        `<span class="chip">${modeloAtual.tipo === 'Maximizar' ? 'Maximização' : 'Minimização'}</span>` +
        `<span class="chip">${n} variáveis</span><span class="chip">${m} restrições</span>`;
    const observar = document.getElementById('modelo-observar');
    observar.hidden = !(exemploAtual && exemploAtual.observar);
    observar.innerHTML = exemploAtual && exemploAtual.observar ? `<b>O que observar:</b> ${exemploAtual.observar}` : '';
    marcarMenu();
}

// ---------- Formulário

function opcoes(inicio, fim, escolhido) {
    let html = '';
    for (let v = inicio; v <= fim; v++) {
        html += `<option ${v === escolhido ? 'selected' : ''}>${v}</option>`;
    }
    return html;
}

function montarFormulario() {
    const n = modeloAtual.c.length;
    const m = modeloAtual.A.length;
    let html = `
    <div class="linha-campos">
      <fieldset class="segmento">
        <legend>Objetivo</legend>
        <label><input type="radio" name="tipo" value="Maximizar" ${modeloAtual.tipo === 'Maximizar' ? 'checked' : ''}><span>Max</span></label>
        <label><input type="radio" name="tipo" value="Minimizar" ${modeloAtual.tipo === 'Minimizar' ? 'checked' : ''}><span>Min</span></label>
      </fieldset>
      <label class="campo">Variáveis <select id="campo-n">${opcoes(2, MAX_VARIAVEIS, n)}</select></label>
      <label class="campo">Restrições <select id="campo-m">${opcoes(1, MAX_RESTRICOES, m)}</select></label>
    </div>
    <fieldset class="expressao">
      <legend>${modeloAtual.tipo === 'Maximizar' ? 'Maximizar' : 'Minimizar'} Z</legend>
      <div class="termos">`;
    for (let j = 0; j < n; j++) {
        html += `<label class="termo"><span class="termo-nome">${j > 0 ? '+ ' : ''}${sub('x' + (j + 1))}</span>
          <input type="text" inputmode="decimal" autocomplete="off" data-campo="c" data-j="${j}" value="${modeloAtual.c[j]}" aria-label="Coeficiente de x${j + 1} em Z"></label>`;
    }
    html += '</div></fieldset>';
    for (let i = 0; i < m; i++) {
        html += `<fieldset class="expressao"><legend>Restrição ${i + 1}</legend><div class="termos">`;
        for (let j = 0; j < n; j++) {
            html += `<label class="termo"><span class="termo-nome">${j > 0 ? '+ ' : ''}${sub('x' + (j + 1))}</span>
              <input type="text" inputmode="decimal" autocomplete="off" data-campo="A" data-i="${i}" data-j="${j}" value="${modeloAtual.A[i][j]}" aria-label="Restrição ${i + 1}, x${j + 1}"></label>`;
        }
        html += `<span class="termo termo-fim">
              <select data-campo="op" data-i="${i}" aria-label="Sinal da restrição ${i + 1}">
                ${Object.keys(SIMBOLOS).map(op => `<option value="${op}" ${modeloAtual.ops[i] === op ? 'selected' : ''}>${SIMBOLOS[op]}</option>`).join('')}
              </select>
              <input type="text" inputmode="decimal" autocomplete="off" data-campo="b" data-i="${i}" value="${modeloAtual.b[i]}" aria-label="Lado direito da restrição ${i + 1}">
            </span></div></fieldset>`;
    }
    html += `<p class="nota mono">${Array.from({ length: n }, (_, j) => sub('x' + (j + 1))).join(', ')} ≥ 0</p>
    <p class="aviso erro" id="erro-formulario" role="alert" hidden></p>
    <div class="acoes"><button type="submit" class="botao primario">Resolver</button></div>`;
    document.getElementById('modelo').innerHTML = html;
}

// guarda o que foi digitado em modeloAtual
function copiarFormulario() {
    const form = document.getElementById('modelo');
    modeloAtual.tipo = form.querySelector('input[name="tipo"]:checked').value;
    form.querySelectorAll('input[data-campo="c"]').forEach(campo => { modeloAtual.c[campo.dataset.j] = campo.value; });
    form.querySelectorAll('input[data-campo="A"]').forEach(campo => { modeloAtual.A[campo.dataset.i][campo.dataset.j] = campo.value; });
    form.querySelectorAll('input[data-campo="b"]').forEach(campo => { modeloAtual.b[campo.dataset.i] = campo.value; });
    form.querySelectorAll('select[data-campo="op"]').forEach(campo => { modeloAtual.ops[campo.dataset.i] = campo.value; });
}

// redimensiona o formulário
function redimensionar() {
    copiarFormulario();
    const entre = (valor, menor, maior) => Math.min(maior, Math.max(menor, Math.round(Number(valor)) || menor));
    const n = entre(document.getElementById('campo-n').value, 2, MAX_VARIAVEIS);
    const m = entre(document.getElementById('campo-m').value, 1, MAX_RESTRICOES);
    modeloAtual.c = Array.from({ length: n }, (_, j) => modeloAtual.c[j] || '0');
    modeloAtual.A = Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_, j) => (modeloAtual.A[i] && modeloAtual.A[i][j]) || '0'));
    modeloAtual.ops = Array.from({ length: m }, (_, i) => modeloAtual.ops[i] || '<=');
    modeloAtual.b = Array.from({ length: m }, (_, i) => modeloAtual.b[i] || '0');
    montarFormulario();
    atualizarCabecalho();
}

// ---------- Converte o formulário no problema 
// devolve null se houver número inválido
function lerProblema() {
    const form = document.getElementById('modelo');
    const ruins = [];
    const ler = campo => {
        const valor = lerNumero(campo.value);
        const ruim = valor === null || Math.abs(valor) > 1e9;
        campo.classList.toggle('invalido', ruim);
        if (ruim) {
            campo.setAttribute('aria-invalid', 'true');
            ruins.push(campo);
        } else {
            campo.removeAttribute('aria-invalid');
        }
        return ruim ? 0 : valor;
    };
    copiarFormulario();
    const n = modeloAtual.c.length;
    const m = modeloAtual.A.length;
    const coeficientes = Array.from({ length: n }, (_, j) => ler(form.querySelector(`[data-campo="c"][data-j="${j}"]`)));
    const restricoes = Array.from({ length: m }, (_, i) => ({
        coef: Array.from({ length: n }, (_, j) => ler(form.querySelector(`[data-campo="A"][data-i="${i}"][data-j="${j}"]`))),
        operator: modeloAtual.ops[i],
        rhs: ler(form.querySelector(`[data-campo="b"][data-i="${i}"]`))
    }));
    const aviso = document.getElementById('erro-formulario');
    aviso.hidden = ruins.length === 0;
    if (ruins.length) {
        const onde = ruins.slice(0, 3).map(campo => campo.getAttribute('aria-label')).join('; ');
        const resto = ruins.length > 3 ? ` e mais ${ruins.length - 3}` : '';
        escreverAviso(aviso, 'erro', 'Número inválido.',
            `Não deu para ler ${ruins.length === 1 ? 'um campo' : ruins.length + ' campos'}: ${onde}${resto}. ` +
            'Escreva como 2,7 ou 1/3, sem letras e com no máximo 1.000.000.000. Divisão por zero não vale.');
        ruins[0].focus();
    } else {
        aviso.textContent = '';
    }
    return ruins.length ? null : { tipo: modeloAtual.tipo, coeficientes, restricoes };
}

// ---------- Cálculo

function resolver(aba, mover) {
    const problema = lerProblema();
    if (!problema) return;
    const primal = resolverSimplex(problema);
    let inteira = null;
    let arredondamento = null;
    if (primal.status === 'otimo') {
        inteira = resolverBranchAndBound(problema);
        arredondamento = arredondarSolucao(problema, primal.x);
    }
    const dual = resolverDual(problema);
    resultado = { problema, primal, inteira, arredondamento, dual };
    passoAtual = 0;
    atualizarCabecalho();
    mostrarResultados(true);
    desenharAbas();
    selecionarAba(aba || abaAtual, mover !== false);
}

// mostra os resultados (ou o estado vazio) e recolhe ou abre o editor
function mostrarResultados(visivel) {
    document.getElementById('resultados').hidden = !visivel;
    document.getElementById('vazio').hidden = visivel;
    document.getElementById('exportar-excel').disabled = !visivel;
    abrirEditor(!visivel);
    if (visivel) {
        document.getElementById('modelo-texto').textContent = textoModelo(resultado.problema);
    }
}

function abrirEditor(aberto) {
    document.getElementById('modelo').hidden = !aberto;
    document.getElementById('editor-topo').hidden = !aberto;
    document.getElementById('modelo-resumido').hidden = aberto || !resultado;
    document.getElementById('editor').classList.toggle('editor-fechado', !aberto);
}

// aviso com rótulo em negrito no começo
function escreverAviso(elemento, tipo, rotulo, texto) {
    elemento.className = `aviso ${tipo}`;
    elemento.textContent = '';
    if (rotulo) {
        const forte = document.createElement('strong');
        forte.textContent = `${rotulo} `;
        elemento.appendChild(forte);
    }
    elemento.appendChild(document.createTextNode(texto));
}

// ---------- Abas

function selecionarAba(id, mover) {
    const veioDeOutra = abaAtual !== id;
    if (abaAtual === 'grafico' && id !== 'grafico' && controleGrafico) controleGrafico.pular();
    abaAtual = id;
    document.querySelectorAll('[role="tab"]').forEach(aba => {
        const ativa = aba.dataset.aba === id;
        aba.setAttribute('aria-selected', String(ativa));
        aba.tabIndex = ativa ? 0 : -1;
        if (ativa && mover) aba.focus();
    });
    document.querySelectorAll('[role="tabpanel"]').forEach(painel => {
        painel.hidden = painel.dataset.painel !== id;
    });
    if (id === 'grafico') mostrarGrafico(veioDeOutra);
}

function aoTeclarNasAbas(evento) {
    const abas = Array.from(document.querySelectorAll('[role="tab"]'));
    const indice = abas.indexOf(document.activeElement);
    if (indice < 0) return;
    let novo = -1;
    if (evento.key === 'ArrowRight') novo = (indice + 1) % abas.length;
    else if (evento.key === 'ArrowLeft') novo = (indice - 1 + abas.length) % abas.length;
    else if (evento.key === 'Home') novo = 0;
    else if (evento.key === 'End') novo = abas.length - 1;
    if (novo < 0) return;
    evento.preventDefault();
    selecionarAba(abas[novo].dataset.aba, true);
}

function selo(status) {
    const [texto, classe] = STATUS[status] || [status, 'selo-aviso'];
    return `<span class="selo ${classe}">${texto}</span>`;
}

function listaX(x) {
    return x.map((v, j) => `${sub('x' + (j + 1))} = ${formatarNumero(v)}`).join('<br>');
}

// mensagem de estado no alto dos resultados
function mensagemDeStatus(primal) {
    const mensagens = {
        inviavel: ['erro', 'Modelo sem solução.', 'Alguma restrição contradiz as outras, e por isso a variável artificial não saiu da base. ' +
            'Confira os sinais e os lados direitos, por exemplo x₁ ≥ 10 junto com x₁ ≤ 4, e clique em Editar modelo.'],
        ilimitado: ['erro', 'Z cresce sem limite.', 'Falta uma restrição que segure alguma variável. ' +
            'Confira se não esqueceu uma restrição do tipo ≤ e clique em Editar modelo.'],
        limite: ['atencao', 'Limite de iterações.', 'O Simplex parou depois de 200 iterações sem terminar. Os quadros mostram até onde ele chegou. ' +
            'Tente números menores ou menos restrições.']
    };
    return mensagens[primal.status] || null;
}

function desenharAbas() {
    const aviso = document.getElementById('aviso-status');
    const mensagem = mensagemDeStatus(resultado.primal);
    aviso.hidden = !mensagem;
    if (mensagem) escreverAviso(aviso, ...mensagem);
    desenharResumo();
    desenharQuadros();
    desenharInteira();
    desenharDual();
    prepararPainelGrafico();
}

function desenharResumo() {
    const { problema, primal, inteira, arredondamento, dual } = resultado;
    let html = `<h2>Resumo</h2><pre class="matematica">${textoModelo(problema)}</pre><dl class="resumo">`;
    html += `<div><dt>Simplex (contínuo)</dt><dd>${selo(primal.status)}`;
    if (primal.status === 'otimo') {
        html += `<span class="valor">Z = ${formatarNumero(primal.z)}</span><span class="mono">${listaX(primal.x)}</span>`;
        html += `<span class="nota">${primal.pivos} iteração(ões).</span>`;
    } else if (primal.status === 'inviavel') {
        html += '<span class="nota">As restrições se contradizem: a variável artificial continua na base.</span>';
    } else if (primal.status === 'ilimitado') {
        html += '<span class="nota">Nenhuma linha passa no teste da razão: Z cresce sem limite.</span>';
    } else {
        html += '<span class="nota">Parou no limite de 200 iterações.</span>';
    }
    html += '</dd></div>';

    if (primal.status === 'otimo' && primal.alternativas.length > 0) {
        html += '<div><dt>Soluções ótimas múltiplas</dt><dd><span class="selo selo-aviso">Há outros vértices ótimos</span>';
        primal.alternativas.forEach(a => { html += `<span class="mono">(${a.x.map(formatarNumero).join('; ')}), Z = ${formatarNumero(a.z)}</span>`; });
        html += '</dd></div>';
    }
    if (primal.status === 'otimo' && primal.raio) {
        html += '<div><dt>Soluções ótimas múltiplas</dt><dd><span class="nota">Existe uma semirreta de soluções ótimas (região ilimitada).</span></dd></div>';
    }

    if (inteira) {
        html += '<div><dt>Branch and Bound (inteiro)</dt><dd>';
        if (inteira.melhor) {
            html += `${inteira.truncado ? '<span class="selo selo-aviso">Busca incompleta</span>' : '<span class="selo selo-ok">Ótimo inteiro</span>'}`;
            html += `<span class="valor">Z = ${formatarNumero(inteira.melhor.z)}</span><span class="mono">${listaX(inteira.melhor.x)}</span>`;
        } else {
            html += `<span class="selo selo-erro">${inteira.truncado ? 'Sem solução inteira no limite da busca' : 'Sem solução inteira'}</span>`;
        }
        html += `<span class="nota">${inteira.nos.length} nó(s) na árvore.</span></dd></div>`;
        html += '<div><dt>Arredondamento</dt><dd>';
        const proximo = arredondamento.maisProximo;
        html += `<span class="mono">Mais próximo: (${proximo.x.join('; ')}) ${proximo.viavel ? 'viável' : 'inviável'}</span>`;
        html += arredondamento.melhor
            ? `<span class="mono">Melhor combinação viável: (${arredondamento.melhor.x.join('; ')}), Z = ${formatarNumero(arredondamento.melhor.z)}</span>`
            : '<span class="nota">Nenhuma combinação de piso e teto é viável.</span>';
        html += '</dd></div>';
    }

    html += `<div><dt>Dual</dt><dd>${selo(dual.status)}`;
    if (dual.status === 'otimo') {
        html += `<span class="valor">Z = ${formatarNumero(dual.z)}</span>`;
        html += `<span class="mono">Preços-sombra: ${dual.precos.map(formatarNumero).join('; ')}</span>`;
    }
    html += '</dd></div></dl>';
    document.getElementById('aba-resumo').innerHTML = html;
}

// ---------- Quadros do simplex

// mesma ideia para o quadro i do dual
function fraseDual(i, dual) {
    const quadros = dual.iteracoes;
    const q = quadros[i];
    if (dual.metodo === 'simplex') return fraseSimplex(q, i, { nomes: dual.nomes, status: dual.status, z: dual.z });
    const ultima = q.tabela[0].length - 1;
    if (i === quadros.length - 1) {
        if (dual.status === 'otimo') return `Nenhum RHS negativo, então o quadro do dual é ótimo. W = ${formatarNumero(dual.z)}.`;
        if (dual.status === 'inviavel') return 'Há RHS negativo, mas nenhum coeficiente negativo naquela linha para entrar. O dual é inviável.';
        return 'O Simplex dual parou no limite de iterações.';
    }
    const seguinte = quadros[i + 1];
    const k = q.base.findIndex((coluna, linha) => coluna !== seguinte.base[linha]);
    if (k < 0) return 'Quadro do dual.';
    const abertura = i === 0 ? 'Quadro do dual com RHS negativo e linha Z sem negativos. ' : '';
    return `${abertura}Sai ${sub(dual.nomes[q.base[k]])} porque tem o RHS mais negativo, ${formatarNumero(q.tabela[k + 1][ultima])}. ` +
        `Entra ${sub(dual.nomes[seguinte.base[k]])} porque tem a menor razão |Z / a| entre os coeficientes negativos da linha.`;
}

function infoPrimal() {
    return { nomes: resultado.primal.nomes, status: resultado.primal.status, z: resultado.primal.z };
}

function desenharQuadros() {
    const { primal } = resultado;
    const total = primal.iteracoes.length;
    const info = infoPrimal();
    let html = '<h2>Passo a passo</h2>';
    html += `<div class="passos">
      <div class="passos-barra" role="group" aria-label="Navegar pelos quadros">
        <button type="button" class="botao secundario" data-passo="inicio">Ir ao início</button>
        <button type="button" class="botao secundario" data-passo="anterior">Anterior</button>
        <span class="contador" id="passo-contador"></span>
        <button type="button" class="botao secundario" data-passo="proximo">Próximo</button>
        <button type="button" class="botao secundario" data-passo="fim">Ir ao final</button>
        <ol class="passos-trilha" id="passo-trilha" aria-hidden="true">${primal.iteracoes.map(() => '<li></li>').join('')}</ol>
      </div>
      <p class="passo-frase" id="passo-frase" aria-live="polite"></p>
      <div id="passo-quadro"></div>
      <div id="passo-solucao"></div>
    </div>`;
    html += `<details class="todos"><summary>Ver todos os quadros (${total})</summary>`;
    primal.iteracoes.forEach((q, i) => {
        html += `<div class="quadro"><p class="legenda-quadro">${q.titulo}</p><p class="passo-frase">${fraseSimplex(q, i, info)}</p>${htmlQuadro(q, primal.nomes)}</div>`;
        if (i === total - 1) html += htmlSolucao('lista');
    });
    html += '</details>';
    document.getElementById('aba-quadros').innerHTML = html;
    // abre no quadro final, com a solução logo abaixo; "Ir ao início" e "Anterior" voltam pelos quadros
    mostrarPasso(total - 1);
}

// bloco da solução, logo abaixo do quadro final
function htmlSolucao(sufixo) {
    const { primal } = resultado;
    const titulos = { otimo: 'Solução (ótima)', inviavel: 'Solução (inviável)', ilimitado: 'Solução (ilimitada)', limite: 'Solução (limite de iterações)' };
    const classe = primal.status === 'otimo' ? '' : ` ${primal.status}`;
    let html = `<section class="solucao-final${classe}" aria-labelledby="solucao-titulo-${sufixo}"><h3 class="solucao-titulo" id="solucao-titulo-${sufixo}">${titulos[primal.status] || 'Solução'}</h3>`;
    if (primal.status === 'otimo') {
        const valores = primal.x.map((v, j) => `${sub('x' + (j + 1))} = ${formatarNumero(v)}`).join('; ');
        html += `<p class="solucao-valores">${valores}; <strong>Z =</strong> ${formatarNumero(primal.z)}</p>`;
        primal.alternativas.forEach(a => {
            html += `<p class="solucao-obs">Outro vértice ótimo, entrando ${sub(primal.nomes[a.entra])}: (${a.x.map(formatarNumero).join('; ')}), Z = ${formatarNumero(a.z)}.</p>`;
        });
    } else if (primal.status === 'inviavel') {
        html += '<p class="solucao-obs">O modelo não tem solução: as restrições se contradizem.</p>';
    } else if (primal.status === 'ilimitado') {
        html += '<p class="solucao-obs">Z cresce sem limite: o modelo não tem ótimo.</p>';
    } else {
        html += '<p class="solucao-obs">O Simplex parou antes de terminar, então o último quadro não é uma solução.</p>';
    }
    return html + '</section>';
}

function mostrarPasso(i) {
    const { primal } = resultado;
    const total = primal.iteracoes.length;
    passoAtual = Math.min(Math.max(i, 0), total - 1);
    const q = primal.iteracoes[passoAtual];
    document.getElementById('passo-contador').textContent = `${q.titulo}, quadro ${passoAtual + 1} de ${total}`;
    document.querySelectorAll('#passo-trilha li').forEach((ponto, k) => {
        ponto.classList.toggle('feito', k < passoAtual);
        if (k === passoAtual) ponto.setAttribute('aria-current', 'step');
        else ponto.removeAttribute('aria-current');
    });
    document.getElementById('passo-frase').innerHTML = fraseSimplex(q, passoAtual, infoPrimal());
    document.getElementById('passo-quadro').innerHTML = htmlQuadro(q, primal.nomes);
    document.getElementById('passo-solucao').innerHTML = passoAtual === total - 1 ? htmlSolucao('passo') : '';
    const painel = document.getElementById('aba-quadros');
    const desligar = (nome, desligado) => { painel.querySelector(`[data-passo="${nome}"]`).disabled = desligado; };
    desligar('inicio', passoAtual === 0);
    desligar('anterior', passoAtual === 0);
    desligar('proximo', passoAtual === total - 1);
    desligar('fim', passoAtual === total - 1);
}

function aoClicarNoPasso(evento) {
    const botao = evento.target.closest('[data-passo]');
    if (!botao || !resultado) return;
    const ultimo = resultado.primal.iteracoes.length - 1;
    const destino = { inicio: 0, anterior: passoAtual - 1, proximo: passoAtual + 1, fim: ultimo }[botao.dataset.passo];
    mostrarPasso(destino);
    // o botão pode ficar desligado no fim da fila
    if (botao.disabled) {
        const vizinho = document.querySelector('#aba-quadros [data-passo]:not(:disabled)');
        if (vizinho) vizinho.focus();
    }
}

// ---------- Gráfico

function mensagemDoGrafico(primal) {
    if (primal.status === 'inviavel') return ['Sem região viável.', 'Nenhum par (x₁; x₂) respeita todas as restrições ao mesmo tempo. Só as retas aparecem.'];
    if (primal.status === 'ilimitado') return ['Região sem fim.', 'A região viável não termina na direção em que Z melhora, então não existe ponto ótimo para marcar.'];
    if (primal.status === 'limite') return ['Limite de iterações.', 'O Simplex parou antes de terminar, então não há ótimo para marcar.'];
    if (primal.alternativas.length > 0) return ['Soluções múltiplas.', 'Todo o segmento destacado é ótimo.'];
    return null;
}

function prepararPainelGrafico() {
    graficoPronto = false;
    controleGrafico = null;
    const painel = document.getElementById('aba-grafico');
    if (resultado.problema.coeficientes.length !== 2) {
        painel.innerHTML = '<h2>Gráfico</h2><p class="vazio">O gráfico só existe para modelos com 2 variáveis. Este tem ' +
            `${resultado.problema.coeficientes.length}. Use as outras abas para ver o Simplex.</p>`;
        return;
    }
    const g = calcularGeometria(resultado.problema);
    const c = resultado.problema.coeficientes;
    let linhas = '';
    g.viaveis.forEach(p => {
        const otimo = resultado.primal.status === 'otimo' && Math.abs(p.x - resultado.primal.x[0]) < 1e-6 && Math.abs(p.y - resultado.primal.x[1]) < 1e-6;
        linhas += `<tr class="${otimo ? 'destaque' : ''}"><th scope="row">(${formatarNumero(p.x)}; ${formatarNumero(p.y)})</th><td>${formatarNumero(c[0] * p.x + c[1] * p.y)}</td></tr>`;
    });
    painel.innerHTML = `
      <div class="cabeca-painel">
        <h2>Região viável e ótimo</h2>
        <button type="button" class="botao secundario" id="baixar-imagem">Baixar imagem</button>
      </div>
      <p class="aviso info" id="grafico-aviso" hidden></p>
      <div id="grafico"></div>
      <details class="todos"><summary>Vértices viáveis em tabela</summary>
        ${g.viaveis.length
        ? `<div class="rolagem"><table class="tabela"><thead><tr><th scope="col">Vértice (x₁; x₂)</th><th scope="col">Z</th></tr></thead><tbody>${linhas}</tbody></table></div>`
        : '<p class="vazio">Nenhum vértice viável.</p>'}
      </details>`;
    const mensagem = mensagemDoGrafico(resultado.primal);
    const aviso = document.getElementById('grafico-aviso');
    aviso.hidden = !mensagem;
    if (mensagem) escreverAviso(aviso, resultado.primal.status === 'otimo' ? 'info' : 'atencao', mensagem[0], mensagem[1]);
}

// ---------- Animação do gráfico
function mostrarGrafico(veioDeOutra) {
    const elemento = document.getElementById('grafico');
    if (!elemento) return;
    // clicou na aba que já está aberta
    if (graficoPronto && !veioDeOutra) return;
    // a animação toca toda vez que a aba abre
    graficoPronto = true;
    controleGrafico = desenharGrafico(elemento, resultado.problema, resultado.primal, resultado.inteira && resultado.inteira.melhor);
}

// ---------- Arquivos: JSON do modelo, excel e imagem do gráfico

function avisoArquivos(tipo, rotulo, texto) {
    const aviso = document.getElementById('aviso-arquivos');
    aviso.hidden = false;
    escreverAviso(aviso, tipo, rotulo, texto);
}

function baixarModeloJSON() {
    const problema = resultado ? resultado.problema : lerProblema();
    if (!problema) return;
    const nome = exemploAtual ? exemploAtual.nome : (nomeImportado || 'Modelo');
    baixarBlob(new Blob([modeloParaJSON(problema, nome)], { type: 'application/json' }), 'dr-pivo-modelo.json');
    avisoArquivos('ok', 'Arquivo baixado.', 'O modelo foi salvo como dr-pivo-modelo.json.');
}

function importarModelo(arquivo) {
    if (!arquivo) return;
    if (arquivo.size > MODELO_JSON.tamanhoMaximo) {
        avisoArquivos('erro', 'Arquivo não importado.', 'O arquivo passa de 100 KB. Um modelo do Dr. Pivô é bem menor que isso. O modelo atual continua na tela.');
        return;
    }
    const leitor = new FileReader();
    leitor.onerror = () => avisoArquivos('erro', 'Arquivo não importado.', 'Não deu para ler o arquivo. O modelo atual continua na tela.');
    leitor.onload = () => {
        const lido = lerModeloJSON(String(leitor.result));
        if (!lido.ok) {
            avisoArquivos('erro', 'Arquivo não importado.', `${lido.erro} O modelo atual continua na tela.`);
            return;
        }
        exemploAtual = null;
        nomeImportado = lido.nome;
        modeloAtual = {
            tipo: lido.problema.tipo,
            c: lido.problema.coeficientes.map(textoNumero),
            A: lido.problema.restricoes.map(r => r.coef.map(textoNumero)),
            ops: lido.problema.restricoes.map(r => r.operator),
            b: lido.problema.restricoes.map(r => textoNumero(r.rhs))
        };
        try {
            // o endereço deixa de apontar para um modelo pronto
            history.replaceState(null, '', '#novo');
        } catch (erro) {
            // alguns navegadores não deixam mexer no endereço de um arquivo local
        }
        montarFormulario();
        resolver('resumo', false);
        avisoArquivos('ok', 'Modelo importado.', 'O modelo foi lido e já está resolvido.');
    };
    leitor.readAsText(arquivo);
}

function exportarExcelAtual() {
    if (!resultado) {
        avisoArquivos('atencao', 'Nada para exportar.', 'Resolva um modelo primeiro. O Excel leva o modelo, a solução e o passo a passo.');
        return;
    }
    exportarExcel({ nome: exemploAtual ? exemploAtual.nome : (nomeImportado || 'Modelo'), ...resultado });
    avisoArquivos('ok', 'Arquivo baixado.', 'A planilha foi salva como dr-pivo-modelo.xlsx.');
}

// ---------- Solução inteira e dual

const RESULTADO_NO = {
    inteiro: ['no-melhor', 'solução inteira'],
    inviavel: ['no-poda', 'inviável'],
    ilimitado: ['no-poda', 'ilimitado'],
    podado: ['no-poda', 'podado pelo limite'],
    ramificado: ['no-ramo', 'ramificado']
};

function desenharInteira() {
    const { inteira, arredondamento } = resultado;
    let html = '<h2>Solução inteira</h2>';
    if (!inteira) {
        document.getElementById('aba-inteira').innerHTML = `${html}<p class="vazio">A solução inteira só é calculada quando o Simplex acha um ótimo. Aqui o Simplex terminou como ${STATUS[resultado.primal.status][0].toLowerCase()}.</p>`;
        return;
    }
    html += '<h3>Branch and Bound</h3>';
    if (inteira.corte) {
        html += `<p class="aviso atencao"><strong>Sem solução inteira.</strong> Na restrição ${inteira.corte.restricao} (igualdade), o MDC dos coeficientes (${inteira.corte.mdc}) não divide o lado direito (${formatarNumero(inteira.corte.rhs)}).</p>`;
    } else {
        html += inteira.melhor
            ? `<p>${inteira.truncado ? '<span class="selo selo-aviso">Busca incompleta</span>' : '<span class="selo selo-ok">Ótimo inteiro</span>'} <span class="mono">Z = ${formatarNumero(inteira.melhor.z)}, ${inteira.melhor.x.map((v, j) => 'x' + (j + 1) + ' = ' + v).join(', ')}</span></p>`
            : '<p><span class="selo selo-erro">Sem solução inteira</span></p>';
        if (!inteira.melhor) {
            html += `<p class="aviso atencao"><strong>Nenhum ponto inteiro.</strong> Nenhum ponto com coordenadas inteiras respeita todas as restrições${inteira.truncado ? ', pelo menos dentro do limite da busca' : ''}. Se isso não era esperado, confira os lados direitos das igualdades.</p>`;
        }
        if (inteira.truncado) html += '<p class="nota">A busca parou no limite de 3.000 nós ou de 2 segundos.</p>';
        html += '<ul class="arvore">';
        inteira.nos.forEach(no => {
            const [classe, rotulo] = RESULTADO_NO[no.resultado];
            const melhor = inteira.melhor && inteira.melhor.no === no.id ? ' no-melhor' : '';
            html += `<li class="no ${classe}${melhor}" style="margin-left:${no.profundidade * 1.2}rem"><span class="no-id">Nó ${no.id}${no.pai !== null ? ` (de ${no.pai})` : ''}</span> ` +
                `${textoMudanca(no.mudanca)}: ${rotulo}` +
                (no.x.length && no.status === 'otimo' ? `, Z = ${formatarNumero(no.z)}, (${no.x.map(formatarNumero).join('; ')})` : '') +
                (no.resultado === 'ramificado' ? `, ramifica em x${no.ramo + 1}` : '') + '</li>';
        });
        html += '</ul>';
    }

    html += '<h3>Arredondamento</h3>';
    html += '<div class="rolagem"><table class="tabela"><thead><tr><th scope="col">Ponto</th><th scope="col">Viável</th><th scope="col">Z</th></tr></thead><tbody>';
    arredondamento.combinacoes.forEach(c => {
        const melhor = arredondamento.melhor && c.x.every((v, j) => v === arredondamento.melhor.x[j]);
        html += `<tr class="${melhor ? 'destaque' : ''}"><th scope="row">(${c.x.join('; ')})</th><td>${c.viavel ? 'sim' : 'não'}</td><td>${formatarNumero(c.z)}</td></tr>`;
    });
    html += '</tbody></table></div>';
    html += '<p class="nota">Linha destacada: melhor combinação viável de piso e teto.</p>';
    document.getElementById('aba-inteira').innerHTML = html;
}

function desenharDual() {
    const { dual } = resultado;
    let html = '<h2>Problema dual</h2>';
    const nomesY = dual.linhas.map(l => l.nome);
    html += `<pre class="matematica">${textoDual(dual)}</pre>`;
    html += `<p class="nota">${dual.metodo === 'dual-simplex'
        ? 'O quadro do dual começa com RHS negativo e Z já ótimo, então foi resolvido pelo Simplex dual: sai a linha de RHS mais negativo e entra a coluna de menor |Z / a|.'
        : 'O quadro do dual já tem RHS não negativo (ou Z não é dual viável), então foi resolvido pelo Simplex comum.'}</p>`;
    dual.iteracoes.forEach((q, i) => {
        html += `<div class="quadro"><p class="legenda-quadro">${q.titulo}</p><p class="passo-frase">${fraseDual(i, dual)}</p>${htmlQuadro(q, dual.nomes)}</div>`;
    });
    html += `<p>${selo(dual.status)}</p>`;
    if (dual.status === 'otimo') {
        html += `<p class="mono">W = ${formatarNumero(dual.z)}<br>${nomesY.map((nome, k) => `${nome} = ${formatarNumero(dual.y[k])}`).join('<br>')}</p>`;
        html += `<p class="mono">Preços-sombra das restrições: ${dual.precos.map((p, i) => `R${i + 1} = ${formatarNumero(p)}`).join('; ')}</p>`;
        if (dual.x) {
            html += `<p class="mono">Solução primal lida da linha Z do dual: ${dual.x.map((v, j) => `x${j + 1} = ${formatarNumero(v)}`).join('; ')}</p>`;
        }
    } else {
        html += '<p class="nota">Dual inviável ou ilimitado: o primal é, respectivamente, ilimitado ou inviável.</p>';
    }
    document.getElementById('aba-dual').innerHTML = html;
}

// ---------- Início

document.addEventListener('DOMContentLoaded', () => {
    montarMenu();
    if (window.matchMedia('(max-width: 900px)').matches) document.getElementById('grupo-modelos').open = false;
    const tabs = document.getElementById('abas');
    tabs.addEventListener('click', evento => {
        const aba = evento.target.closest('[role="tab"]');
        if (aba && resultado) selecionarAba(aba.dataset.aba, false);
    });
    tabs.addEventListener('keydown', aoTeclarNasAbas);

    const form = document.getElementById('modelo');
    form.addEventListener('submit', evento => {
        evento.preventDefault();
        resolver(null, true);
    });
    form.addEventListener('change', evento => {
        if (evento.target.id === 'campo-n' || evento.target.id === 'campo-m') redimensionar();
        if (evento.target.name === 'tipo') {
            copiarFormulario();
            montarFormulario();
        }
    });
    form.addEventListener('input', evento => {
        if (evento.target.classList.contains('invalido')) {
            evento.target.classList.remove('invalido');
            evento.target.removeAttribute('aria-invalid');
        }
    });
    form.addEventListener('keydown', evento => {
        if (evento.key === 'Enter' && evento.ctrlKey) {
            evento.preventDefault();
            resolver(null, true);
        }
    });

    document.getElementById('editar-modelo').addEventListener('click', () => {
        abrirEditor(true);
        const primeiro = form.querySelector('input[type="text"]');
        if (primeiro) primeiro.focus();
    });
    document.getElementById('aba-quadros').addEventListener('click', aoClicarNoPasso);

    document.getElementById('baixar-modelo').addEventListener('click', baixarModeloJSON);
    document.getElementById('importar-modelo').addEventListener('click', () => document.getElementById('arquivo-modelo').click());
    document.getElementById('arquivo-modelo').addEventListener('change', evento => {
        importarModelo(evento.target.files[0]);
        // permite escolher o mesmo arquivo de novo
        evento.target.value = '';
    });
    document.getElementById('exportar-excel').addEventListener('click', () => {
        // a planilha sai sempre em decimal
        const escolha = mostrarFracao;
        mostrarFracao = false;
        try { exportarExcelAtual(); } finally { mostrarFracao = escolha; }
    });
    document.getElementById('troca-fracao').addEventListener('change', evento => {
        mostrarFracao = evento.target.checked;
        if (!resultado) return;
        const passo = passoAtual;
        document.getElementById('modelo-texto').textContent = textoModelo(resultado.problema);
        desenharAbas();
        mostrarPasso(passo);
        selecionarAba(abaAtual, false);
    });
    document.getElementById('aba-grafico').addEventListener('click', evento => {
        if (!evento.target.closest('#baixar-imagem')) return;
        baixarImagemGrafico(document.getElementById('grafico')).catch(() => {
            const aviso = document.getElementById('grafico-aviso');
            aviso.hidden = false;
            escreverAviso(aviso, 'atencao', 'Imagem não gerada.', 'O navegador não conseguiu criar a imagem do gráfico. Tente de novo ou use a captura de tela.');
        });
    });
    window.addEventListener('hashchange', () => aplicarEndereco(false));
    aplicarEndereco(true);
});
