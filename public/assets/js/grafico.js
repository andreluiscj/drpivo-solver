// Camadas liga/desliga e zoom do gráfico SVG gerado pelo PHP.
(() => {
  const area = document.querySelector('[data-grafico]');
  const svg = area && area.querySelector('svg');
  if (!svg) {
    return;
  }

  const camadasPorControle = {
    inteiros: ['inteiros', 'inteiros-otimo'],
  };

  document.querySelectorAll('[data-camada-controle]').forEach((controle) => {
    controle.addEventListener('change', () => {
      const nomes = camadasPorControle[controle.dataset.camadaControle] || [controle.dataset.camadaControle];
      nomes.forEach((nome) => {
        svg.querySelectorAll('[data-camada="' + nome + '"]').forEach((grupo) => {
          grupo.style.display = controle.checked ? '' : 'none';
        });
      });
    });
  });

  const largura = Number(svg.dataset.largura);
  const altura = Number(svg.dataset.altura);
  let fator = 1;
  let centro = [largura / 2, altura / 2];

  function aplicar() {
    const w = largura / fator;
    const h = altura / fator;
    const x = Math.min(Math.max(centro[0] - w / 2, 0), largura - w);
    const y = Math.min(Math.max(centro[1] - h / 2, 0), altura - h);
    svg.setAttribute('viewBox', [x, y, w, h].join(' '));
  }

  document.querySelectorAll('[data-zoom]').forEach((botao) => {
    botao.addEventListener('click', () => {
      const acao = botao.dataset.zoom;
      if (acao === 'mais') {
        fator = Math.min(fator * 1.5, 8);
      } else if (acao === 'menos') {
        fator = Math.max(fator / 1.5, 1);
      } else {
        fator = 1;
        centro = [largura / 2, altura / 2];
      }
      aplicar();
    });
  });

  // Arrastar move a área visível quando há zoom.
  let origem = null;
  svg.addEventListener('pointerdown', (evento) => {
    if (fator > 1) {
      origem = { x: evento.clientX, y: evento.clientY, centro: centro.slice() };
      svg.setPointerCapture(evento.pointerId);
    }
  });
  svg.addEventListener('pointermove', (evento) => {
    if (!origem) {
      return;
    }
    const caixa = svg.getBoundingClientRect();
    const escala = (largura / fator) / caixa.width;
    centro = [origem.centro[0] - (evento.clientX - origem.x) * escala, origem.centro[1] - (evento.clientY - origem.y) * escala];
    aplicar();
  });
  svg.addEventListener('pointerup', () => {
    origem = null;
  });
})();
