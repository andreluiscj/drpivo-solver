// Melhorias do formulário: reenvio automático, Ctrl+Enter e cópia do relatório.
(() => {
  const formulario = document.getElementById('modelo');
  if (!formulario) {
    return;
  }
  const resolver = document.getElementById('botao-resolver');
  const redimensionar = document.getElementById('botao-redimensionar');

  document.querySelectorAll('[data-redimensionar]').forEach((campo) => {
    campo.addEventListener('change', () => formulario.requestSubmit(redimensionar));
  });
  document.querySelectorAll('[data-reenviar]').forEach((campo) => {
    campo.addEventListener('change', () => formulario.requestSubmit(resolver));
  });
  document.querySelectorAll('[data-enviar-ao-mudar]').forEach((campo) => {
    campo.addEventListener('change', () => campo.form.submit());
  });

  document.addEventListener('keydown', (evento) => {
    if (evento.ctrlKey && evento.key === 'Enter') {
      evento.preventDefault();
      formulario.requestSubmit(resolver);
    }
  });

  const copiar = document.getElementById('copiar-relatorio');
  const relatorio = document.getElementById('relatorio');
  if (copiar && relatorio) {
    copiar.addEventListener('click', async () => {
      const rotulo = copiar.textContent;
      try {
        await navigator.clipboard.writeText(relatorio.textContent);
        copiar.textContent = 'Relatório copiado';
      } catch (erro) {
        relatorio.closest('details').open = true;
        copiar.textContent = 'Selecione o texto abaixo';
      }
      setTimeout(() => {
        copiar.textContent = rotulo;
      }, 2000);
    });
  }
})();
