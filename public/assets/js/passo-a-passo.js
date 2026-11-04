// Navegação quadro a quadro. Sem JavaScript, todos os quadros ficam visíveis.
(() => {
  document.querySelectorAll('[data-passo]').forEach((lista) => {
    const quadros = Array.from(lista.querySelectorAll('.quadro'));
    if (quadros.length < 2) {
      return;
    }
    let atual = null;

    const barra = document.createElement('div');
    barra.className = 'barra-passo';
    barra.setAttribute('role', 'group');
    barra.setAttribute('aria-label', 'Navegação pelos quadros');
    barra.innerHTML =
      '<button type="button" class="botao secundario pequeno" data-acao="alternar">Passo a passo</button>' +
      '<button type="button" class="botao secundario pequeno" data-acao="anterior">Anterior</button>' +
      '<button type="button" class="botao pequeno" data-acao="proximo">Próximo</button>' +
      '<span class="contador" aria-live="polite"></span>';
    lista.before(barra);

    const alternar = barra.querySelector('[data-acao="alternar"]');
    const anterior = barra.querySelector('[data-acao="anterior"]');
    const proximo = barra.querySelector('[data-acao="proximo"]');
    const contador = barra.querySelector('.contador');

    function atualizar() {
      const passoAPasso = atual !== null;
      quadros.forEach((quadro, indice) => {
        quadro.hidden = passoAPasso && indice !== atual;
      });
      anterior.hidden = proximo.hidden = !passoAPasso;
      anterior.disabled = atual === 0;
      proximo.disabled = atual === quadros.length - 1;
      alternar.textContent = passoAPasso ? 'Mostrar todos' : 'Passo a passo';
      contador.textContent = passoAPasso
        ? 'Quadro ' + atual + ' de ' + (quadros.length - 1)
        : quadros.length + ' quadros';
    }

    alternar.addEventListener('click', () => {
      atual = atual === null ? 0 : null;
      atualizar();
    });
    anterior.addEventListener('click', () => {
      atual = Math.max(0, atual - 1);
      atualizar();
    });
    proximo.addEventListener('click', () => {
      atual = Math.min(quadros.length - 1, atual + 1);
      atualizar();
    });
    atualizar();
  });
})();
