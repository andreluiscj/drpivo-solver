// Cabeçalho e rodapé iguais nas três páginas.
// Cada página tem <body data-pagina="inicio|calculadora|como"> e as divs #cabecalho e #rodape.

(function () {
    const PAGINAS = [
        { id: 'inicio', texto: 'Início', href: 'index.html' },
        { id: 'calculadora', texto: 'Calculadora', href: 'calculadora.html' },
        { id: 'como', texto: 'Como calculamos', href: 'como-calculamos.html' }
    ];

    function montarCabecalho(alvo, atual) {
        const links = PAGINAS.map(p =>
            `<li><a href="${p.href}"${p.id === atual ? ' aria-current="page"' : ''}>${p.texto}</a></li>`).join('');
        alvo.innerHTML = `
<a class="pular" href="#principal">Ir para o conteúdo</a>
<header class="topo topo-fixo">
  <div class="topo-interno">
    <a class="marca" href="index.html">
      <img class="marca-simbolo logo-claro" src="assets/marca.svg" alt="" width="41" height="34">
      <img class="marca-simbolo logo-escuro" src="assets/marca-escuro.svg" alt="" width="41" height="34">
      <span class="marca-nome">Dr. Pivô</span>
    </a>
    <button type="button" class="botao secundario botao-menu" aria-expanded="false" aria-controls="nav-principal">Menu</button>
    <nav id="nav-principal" class="nav-principal" aria-label="Páginas do site"><ul>${links}</ul></nav>
    <button type="button" class="botao-tema" id="alternar-tema" aria-label="Alternar entre tema claro e escuro"></button>
  </div>
</header>`;

        const topo = alvo.querySelector('.topo');
        const botao = alvo.querySelector('.botao-menu');
        const definir = aberto => {
            topo.dataset.aberto = String(aberto);
            botao.setAttribute('aria-expanded', String(aberto));
        };
        botao.addEventListener('click', () => definir(botao.getAttribute('aria-expanded') !== 'true'));
        alvo.querySelectorAll('.nav-principal a').forEach(a => a.addEventListener('click', () => definir(false)));
        document.addEventListener('keydown', evento => {
            if (evento.key === 'Escape' && botao.getAttribute('aria-expanded') === 'true') {
                definir(false);
                botao.focus();
            }
        });

        // o atalho não mexe no endereço, a calculadora usa o #id para escolher o modelo.
        alvo.querySelector('.pular').addEventListener('click', evento => {
            const principal = document.getElementById('principal');
            if (!principal) return;
            evento.preventDefault();
            principal.setAttribute('tabindex', '-1');
            principal.focus();
        });

        alvo.replaceWith(...Array.from(alvo.childNodes));
    }

    function montarRodape(alvo) {
        const links = PAGINAS.map(p => `<li><a href="${p.href}">${p.texto}</a></li>`).join('');
        alvo.innerHTML = `
<footer class="rodape">
  <div class="rodape-interno">
    <p class="rodape-marca">
      <img class="marca-simbolo logo-claro" src="assets/marca.svg" alt="" width="41" height="34">
      <img class="marca-simbolo logo-escuro" src="assets/marca-escuro.svg" alt="" width="41" height="34">
      <span>Dr. Pivô</span>
    </p>
    <ul class="rodape-links">${links}</ul>
    <p class="rodape-nota">Copyright © 2026 - André Santos &amp; Leonardo Rodrigues</p>
  </div>
</footer>`;
        alvo.replaceWith(...Array.from(alvo.childNodes));
    }

    function montar() {
        const atual = document.body.dataset.pagina;
        const cabecalho = document.getElementById('cabecalho');
        const rodape = document.getElementById('rodape');
        if (cabecalho) montarCabecalho(cabecalho, atual);
        if (rodape) montarRodape(rodape);
    }

    if (document.readyState === 'loading' && !document.getElementById('rodape')) {
        document.addEventListener('DOMContentLoaded', montar);
    } else {
        montar();
    }
})();
