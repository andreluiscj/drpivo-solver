// Marca a página como "com JavaScript" e aplica o tema salvo antes da primeira pintura.
document.documentElement.classList.add('js');

try {
    const salvo = localStorage.getItem('tema');
    if (salvo === 'dark' || salvo === 'light') {
        document.documentElement.dataset.theme = salvo;
    }
} catch (erro) {
    // armazenamento bloqueado, segue o tema do sistema
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('alternar-tema').addEventListener('click', () => {
        const raiz = document.documentElement;
        const escuroAgora = raiz.dataset.theme
            ? raiz.dataset.theme === 'dark'
            : window.matchMedia('(prefers-color-scheme: dark)').matches;
        const proximo = escuroAgora ? 'light' : 'dark';
        raiz.dataset.theme = proximo;
        try {
            localStorage.setItem('tema', proximo);
        } catch (erro) {
            // sem persistência
        }
        document.dispatchEvent(new Event('tema-alterado'));
    });
});
