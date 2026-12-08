// Exportar para Excel: gera um arquivo .xlsx de verdade (OOXML dentro de um zip sem compressão), só com JavaScript,
// sem biblioteca e sem rede. Depende de utilidades.js (formatarNumero, sub, fraseSimplex, baixarBlob, STATUS).
// O conteúdo de cada planilha fica em conteudoPlanilhas(), logo abaixo: é a única função para mexer no modelo da planilha.
// Uma célula é um número, um texto, ou { texto: '...', negrito: true } para cabeçalhos.

// ---------- MODELO DA PLANILHA
// [nome, problema, primal, inteira, arredondamento, dual]
function conteudoPlanilhas(estado) {
    const { problema, primal, inteira, dual } = estado;
    const n = problema.coeficientes.length;
    const nomesX = Array.from({ length: n }, (_, j) => `x${j + 1}`);
    const cab = texto => ({ texto, negrito: true });
    const semTags = texto => texto.replace(/<[^>]+>/g, '');

    const modelo = [
        [cab('Dr. Pivô, modelo')],
        ['Nome', estado.nome || 'Modelo'],
        ['Tipo', problema.tipo],
        ['Variáveis', n],
        ['Restrições', problema.restricoes.length],
        [],
        [cab('Função objetivo'), ...nomesX.map(cab)],
        ['Coeficientes', ...problema.coeficientes],
        [],
        [cab('Restrição'), ...nomesX.map(cab), cab('Sinal'), cab('Lado direito')],
        ...problema.restricoes.map((r, i) => [`R${i + 1}`, ...r.coef, SIMBOLOS[r.operator], r.rhs])
    ];

    const solucao = [
        [cab('Simplex')],
        ['Situação', (STATUS[primal.status] || [primal.status])[0]]
    ];
    if (primal.status === 'otimo') {
        solucao.push(['Z', primal.z]);
        primal.x.forEach((v, j) => solucao.push([nomesX[j], v]));
        primal.alternativas.forEach((a, k) => solucao.push([`Outro vértice ótimo ${k + 1}`, ...a.x, `Z = ${a.z}`]));
    }
    if (inteira) {
        solucao.push([], [cab('Solução inteira (Branch and Bound)')]);
        if (inteira.melhor) {
            solucao.push(['Situação', inteira.truncado ? 'Busca incompleta' : 'Ótimo inteiro'], ['Z', inteira.melhor.z]);
            inteira.melhor.x.forEach((v, j) => solucao.push([nomesX[j], v]));
        } else {
            solucao.push(['Situação', 'Sem solução inteira']);
        }
        solucao.push(['Nós na árvore', inteira.nos.length]);
    }
    solucao.push([], [cab('Dual')], ['Situação', (STATUS[dual.status] || [dual.status])[0]]);
    if (dual.status === 'otimo') {
        solucao.push(['W', dual.z]);
        dual.linhas.forEach((l, k) => solucao.push([l.nome, dual.y[k]]));
        solucao.push([cab('Preços-sombra'), cab('Valor')]);
        dual.precos.forEach((p, i) => solucao.push([`R${i + 1}`, p]));
    }

    const passos = [[cab('Simplex tabular com Big M'), `M = ${M_GRANDE}`], []];
    const info = { nomes: primal.nomes, status: primal.status, z: primal.z };
    primal.iteracoes.forEach((q, i) => {
        passos.push([cab(q.titulo)]);
        passos.push([cab('Base'), ...primal.nomes.map(cab), cab('LD'), ...(q.razoes ? [cab('Razão')] : [])]);
        q.tabela.forEach((linha, k) => {
            // na linha Z, o que envolve M vai como texto; o resto continua número
            const celulas = k > 0 ? linha : linha.map((v, j) => {
                const texto = textoLinhaZ(q, primal.nomes, j);
                return texto.includes('M') ? texto : v;
            });
            passos.push([k === 0 ? 'Z' : primal.nomes[q.base[k - 1]], ...celulas, ...(q.razoes ? [k === 0 || q.razoes[k - 1] === null ? '' : q.razoes[k - 1]] : [])]);
        });
        passos.push(['O que aconteceu', semTags(fraseSimplex(q, i, info))], []);
    });

    return [
        { nome: 'Modelo', linhas: modelo },
        { nome: 'Solução', linhas: solucao },
        { nome: 'Passo a passo', linhas: passos }
    ];
}

// ---------- montagem do arquivo

const XML_CABECALHO = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

// texto seguro dentro de XML
function escaparXml(texto) {
    return String(texto)
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function letraColuna(indice) {
    let letras = '';
    for (let i = indice + 1; i > 0; i = Math.floor((i - 1) / 26)) letras = String.fromCharCode(65 + ((i - 1) % 26)) + letras;
    return letras;
}

// [0 normal, 1 negrito com fundo, 2 texto protegido]
function xmlEstilos() {
    return XML_CABECALHO +
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
        '<fill><patternFill patternType="solid"><fgColor rgb="FFE6EEF0"/><bgColor indexed="64"/></patternFill></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
        '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
        '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" quotePrefix="1"/></cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}

function xmlCelula(valor, linha, coluna) {
    if (valor === '' || valor === null || valor === undefined) return '';
    const ref = `${letraColuna(coluna)}${linha}`;
    if (typeof valor === 'number') {
        return Number.isFinite(valor) ? `<c r="${ref}"><v>${valor}</v></c>` : `<c r="${ref}" t="inlineStr" s="2"><is><t>${escaparXml(valor)}</t></is></c>`;
    }
    const negrito = typeof valor === 'object' && valor.negrito;
    const texto = typeof valor === 'object' ? valor.texto : valor;
    const perigoso = /^[=+\-@\t\r]/.test(String(texto));
    const estilo = negrito ? 1 : (perigoso ? 2 : 0);
    return `<c r="${ref}" t="inlineStr" s="${estilo}"><is><t xml:space="preserve">${escaparXml(texto)}</t></is></c>`;
}

function xmlPlanilha(linhas) {
    const largura = linhas.reduce((m, l) => Math.max(m, l.length), 1);
    let xml = XML_CABECALHO + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>' +
        `<col min="1" max="1" width="24" customWidth="1"/><col min="2" max="${Math.max(largura, 2)}" width="14" customWidth="1"/></cols><sheetData>`;
    linhas.forEach((celulas, i) => {
        const dentro = celulas.map((v, j) => xmlCelula(v, i + 1, j)).join('');
        xml += dentro ? `<row r="${i + 1}">${dentro}</row>` : `<row r="${i + 1}"/>`;
    });
    return xml + '</sheetData></worksheet>';
}

const TABELA_CRC = (() => {
    const tabela = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        tabela[n] = c >>> 0;
    }
    return tabela;
})();

function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = TABELA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

// arquivos = [{ nome, dados: Uint8Array }]
function montarZip(arquivos) {
    const codificador = new TextEncoder();
    const agora = new Date();
    const hora = (agora.getHours() << 11) | (agora.getMinutes() << 5) | (agora.getSeconds() >> 1);
    const data = ((agora.getFullYear() - 1980) << 9) | ((agora.getMonth() + 1) << 5) | agora.getDate();
    const itens = arquivos.map(a => ({ nome: codificador.encode(a.nome), dados: a.dados, crc: crc32(a.dados) }));
    const tamanhoLocais = itens.reduce((s, i) => s + 30 + i.nome.length + i.dados.length, 0);
    const tamanhoCentral = itens.reduce((s, i) => s + 46 + i.nome.length, 0);
    const saida = new Uint8Array(tamanhoLocais + tamanhoCentral + 22);
    const v = new DataView(saida.buffer);
    let p = 0;
    const deslocamentos = [];
    itens.forEach(i => {
        deslocamentos.push(p);
        v.setUint32(p, 0x04034b50, true); v.setUint16(p + 4, 20, true); v.setUint16(p + 6, 0x0800, true); v.setUint16(p + 8, 0, true);
        v.setUint16(p + 10, hora, true); v.setUint16(p + 12, data, true); v.setUint32(p + 14, i.crc, true);
        v.setUint32(p + 18, i.dados.length, true); v.setUint32(p + 22, i.dados.length, true);
        v.setUint16(p + 26, i.nome.length, true); v.setUint16(p + 28, 0, true);
        saida.set(i.nome, p + 30); saida.set(i.dados, p + 30 + i.nome.length);
        p += 30 + i.nome.length + i.dados.length;
    });
    const inicioCentral = p;
    itens.forEach((i, k) => {
        v.setUint32(p, 0x02014b50, true); v.setUint16(p + 4, 20, true); v.setUint16(p + 6, 20, true); v.setUint16(p + 8, 0x0800, true);
        v.setUint16(p + 10, 0, true); v.setUint16(p + 12, hora, true); v.setUint16(p + 14, data, true); v.setUint32(p + 16, i.crc, true);
        v.setUint32(p + 20, i.dados.length, true); v.setUint32(p + 24, i.dados.length, true);
        v.setUint16(p + 28, i.nome.length, true); v.setUint16(p + 30, 0, true); v.setUint16(p + 32, 0, true);
        v.setUint16(p + 34, 0, true); v.setUint16(p + 36, 0, true); v.setUint32(p + 38, 0, true); v.setUint32(p + 42, deslocamentos[k], true);
        saida.set(i.nome, p + 46);
        p += 46 + i.nome.length;
    });
    v.setUint32(p, 0x06054b50, true); v.setUint16(p + 4, 0, true); v.setUint16(p + 6, 0, true);
    v.setUint16(p + 8, itens.length, true); v.setUint16(p + 10, itens.length, true);
    v.setUint32(p + 12, p - inicioCentral, true); v.setUint32(p + 16, inicioCentral, true); v.setUint16(p + 20, 0, true);
    return saida;
}

// bytes do .xlsx para o estado de resultados da calculadora
function gerarXlsx(estado) {
    const planilhas = conteudoPlanilhas(estado);
    const codificador = new TextEncoder();
    const arquivo = (nome, texto) => ({ nome, dados: codificador.encode(texto) });
    const tipos = XML_CABECALHO + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        planilhas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>';
    const relacoes = XML_CABECALHO + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    const livro = XML_CABECALHO + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        planilhas.map((p, i) => `<sheet name="${escaparXml(p.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>';
    const relacoesLivro = XML_CABECALHO + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        planilhas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
        `<Relationship Id="rId${planilhas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    return montarZip([
        arquivo('[Content_Types].xml', tipos),
        arquivo('_rels/.rels', relacoes),
        arquivo('xl/workbook.xml', livro),
        arquivo('xl/_rels/workbook.xml.rels', relacoesLivro),
        arquivo('xl/styles.xml', xmlEstilos()),
        ...planilhas.map((p, i) => arquivo(`xl/worksheets/sheet${i + 1}.xml`, xmlPlanilha(p.linhas)))
    ]);
}

function exportarExcel(estado) {
    const bytes = gerarXlsx(estado);
    baixarBlob(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'dr-pivo-modelo.xlsx');
}
