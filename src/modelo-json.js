// Modelo em arquivo JSON: gerar o arquivo do modelo atual e ler, com validação rígida, um arquivo escolhido pelo usuário.
// Só os campos validados são usados; qualquer outra chave é ignorada, e nada do arquivo vira HTML.

const MODELO_JSON = {
    formato: 'dr-pivo',
    versao: 1,
    tamanhoMaximo: 100 * 1024, // bytes
    maxVariaveis: 6,
    maxRestricoes: 8,
    maxNome: 80,
    // o mesmo limite do formulário
    maxValor: 1e9
};

// texto JSON do modelo {formato, versao, nome, problema: {tipo, coeficientes, restricoes}}
function modeloParaJSON(problema, nome) {
    return JSON.stringify({
        formato: MODELO_JSON.formato,
        versao: MODELO_JSON.versao,
        nome: String(nome || 'Modelo').slice(0, MODELO_JSON.maxNome),
        problema: {
            tipo: problema.tipo,
            coeficientes: problema.coeficientes.slice(),
            restricoes: problema.restricoes.map(r => ({ coef: r.coef.slice(), operator: r.operator, rhs: r.rhs }))
        }
    }, null, 2);
}

function numeroValido(v) {
    return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= MODELO_JSON.maxValor;
}

// ---------- Valida o texto de um arquivo 
// devolve {ok: true, problema, nome} ou {ok: false, erro}
function lerModeloJSON(texto) {
    const falha = erro => ({ ok: false, erro });
    if (typeof texto !== 'string') return falha('Não deu para ler o arquivo.');
    if (texto.length > MODELO_JSON.tamanhoMaximo) return falha('O arquivo passa de 100 KB. Um modelo do Dr. Pivô é bem menor que isso.');
    let dados;
    try {
        dados = JSON.parse(texto);
    } catch (erro) {
        return falha('O arquivo não é um JSON válido. Baixe um modelo pelo botão "Baixar modelo (JSON)" e use como exemplo.');
    }
    if (dados === null || typeof dados !== 'object' || Array.isArray(dados)) return falha('O arquivo precisa ser um objeto JSON com os campos "formato", "versao" e "problema".');
    if (dados.formato !== MODELO_JSON.formato) return falha('Este arquivo não é um modelo do Dr. Pivô: o campo "formato" deveria ser "dr-pivo".');
    if (dados.versao !== MODELO_JSON.versao) return falha('Este arquivo é de uma versão que não conhecemos. O campo "versao" deveria ser 1.');

    const p = dados.problema;
    if (p === null || typeof p !== 'object' || Array.isArray(p)) return falha('Falta o campo "problema" com o tipo, os coeficientes e as restrições.');
    if (p.tipo !== 'Maximizar' && p.tipo !== 'Minimizar') return falha('O campo "tipo" precisa ser "Maximizar" ou "Minimizar".');

    if (!Array.isArray(p.coeficientes) || p.coeficientes.length < 2 || p.coeficientes.length > MODELO_JSON.maxVariaveis) {
        return falha(`O campo "coeficientes" precisa ter de 2 a ${MODELO_JSON.maxVariaveis} números, um por variável.`);
    }
    if (!p.coeficientes.every(numeroValido)) return falha('Os "coeficientes" precisam ser números finitos, de no máximo 1.000.000.000 em valor absoluto.');
    const n = p.coeficientes.length;

    if (!Array.isArray(p.restricoes) || p.restricoes.length < 1 || p.restricoes.length > MODELO_JSON.maxRestricoes) {
        return falha(`O campo "restricoes" precisa ter de 1 a ${MODELO_JSON.maxRestricoes} restrições.`);
    }
    const restricoes = [];
    for (let i = 0; i < p.restricoes.length; i++) {
        const r = p.restricoes[i];
        const onde = `Restrição ${i + 1}`;
        if (r === null || typeof r !== 'object' || Array.isArray(r)) return falha(`${onde}: precisa ser um objeto com "coef", "operator" e "rhs".`);
        if (!Array.isArray(r.coef) || r.coef.length !== n) return falha(`${onde}: "coef" precisa ter ${n} números, o mesmo tanto dos coeficientes da função objetivo.`);
        if (!r.coef.every(numeroValido)) return falha(`${onde}: os números de "coef" precisam ser finitos, de no máximo 1.000.000.000 em valor absoluto.`);
        if (r.operator !== '<=' && r.operator !== '>=' && r.operator !== '=') return falha(`${onde}: "operator" precisa ser "<=", ">=" ou "=".`);
        if (!numeroValido(r.rhs)) return falha(`${onde}: "rhs" precisa ser um número finito, de no máximo 1.000.000.000 em valor absoluto.`);
        restricoes.push({ coef: r.coef.slice(), operator: r.operator, rhs: r.rhs });
    }

    // o nome só vai para a tela como texto, e curto
    let nome = typeof dados.nome === 'string' ? dados.nome.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MODELO_JSON.maxNome) : '';
    if (!nome) nome = 'Modelo importado';
    return { ok: true, nome, problema: { tipo: p.tipo, coeficientes: p.coeficientes.slice(), restricoes } };
}
