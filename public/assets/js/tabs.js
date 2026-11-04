// Troca de abas sem recarregar. Sem JavaScript, todos os painéis aparecem em sequência.
(() => {
  const abas = Array.from(document.querySelectorAll('[role="tab"]'));
  const paineis = Array.from(document.querySelectorAll('[role="tabpanel"]'));
  if (abas.length === 0) {
    return;
  }

  const campo = document.getElementById('campo-aba');

  function selecionar(id, mover) {
    abas.forEach((aba) => {
      const ativa = aba.dataset.aba === id;
      aba.setAttribute('aria-selected', String(ativa));
      aba.tabIndex = ativa ? 0 : -1;
      if (ativa && mover) {
        aba.focus();
      }
    });
    paineis.forEach((painel) => {
      painel.hidden = painel.dataset.painel !== id;
    });
    if (campo) {
      campo.value = id;
    }
  }

  abas.forEach((aba, indice) => {
    aba.addEventListener('click', (evento) => {
      evento.preventDefault();
      selecionar(aba.dataset.aba, false);
      history.replaceState(null, '', '#aba-' + aba.dataset.aba);
    });
    aba.addEventListener('keydown', (evento) => {
      const passos = { ArrowRight: 1, ArrowLeft: -1 };
      let destino = null;
      if (evento.key in passos) {
        destino = (indice + passos[evento.key] + abas.length) % abas.length;
      } else if (evento.key === 'Home') {
        destino = 0;
      } else if (evento.key === 'End') {
        destino = abas.length - 1;
      }
      if (destino !== null) {
        evento.preventDefault();
        selecionar(abas[destino].dataset.aba, true);
      }
    });
  });

  const doHash = location.hash.replace('#aba-', '');
  const inicial = abas.find((aba) => aba.dataset.aba === doHash) || abas.find((aba) => aba.getAttribute('aria-selected') === 'true') || abas[0];
  selecionar(inicial.dataset.aba, false);
})();
