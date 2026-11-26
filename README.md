# Dr. Pivô - Solver de Programação Linear

## Descrição

O Dr. Pivô é uma ferramenta web para resolver problemas de programação linear pelo Simplex tabular com Big M, mostrando cada quadro passo a passo. Também resolve o dual, encontra a solução inteira por Branch and Bound e por arredondamento e desenha o gráfico da região viável quando o problema tem duas variáveis.

## Funcionalidades

- **Solução numérica**
  - Simplex tabular com Big M, para restrições do tipo menor ou igual, maior ou igual e igual
  - Passo a passo com a coluna que entra, a linha que sai, o pivô e uma frase explicando cada troca
  - Detecção de problema inviável, ilimitado e de soluções ótimas múltiplas
  - Problema dual, resolvido pelo Simplex dual, com os preços-sombra
  - Solução inteira por Branch and Bound e por arredondamento
  - De 2 a 6 variáveis e de 1 a 8 restrições
- **Visualização gráfica**
  - Gráfico animado da região viável para problemas com 2 variáveis, com retas, vértices, curva de nível e ótimo
  - Zoom com a roda do mouse e arrastar para mover
  - Download do gráfico como imagem PNG
- **Interface**
  - Três páginas: início, calculadora e como calculamos, esta com explicações e exemplos calculados na hora
  - 7 modelos prontos para abrir com um clique
  - Importar e baixar o modelo em JSON e exportar o modelo com a solução e os quadros para Excel
  - Tema claro e escuro

## Tecnologias Utilizadas

- JavaScript, sem módulos e sem build
- HTML5
- CSS3
- Plotly.js, incluído em `lib/`
- Funciona offline, direto do arquivo, sem servidor

## Estrutura do Projeto

```
dr-pivo/
├── index.html              página inicial
├── calculadora.html        calculadora
├── como-calculamos.html    explicação das etapas
├── assets/                 ícone e marca do site
│   ├── favicon.png
│   ├── marca.svg
│   └── marca-escuro.svg
├── css/
│   ├── estilo.css          visual comum às páginas
│   ├── inicio.css          página inicial
│   ├── calculadora.css     calculadora
│   └── como-calculamos.css página de explicação
├── fonts/
│   └── montserrat-latin-var.woff2
├── lib/
│   └── plotly.min.js       biblioteca do gráfico
├── src/
│   ├── utilidades.js       funções usadas por várias páginas
│   ├── layout.js           cabeçalho e rodapé
│   ├── tema.js             tema claro e escuro
│   ├── simplex.js          Simplex tabular com Big M
│   ├── dual.js             problema dual e Simplex dual
│   ├── inteira.js          Branch and Bound e arredondamento
│   ├── exemplos.js         os 7 modelos prontos
│   ├── grafico.js          região viável e gráfico animado
│   ├── modelo-json.js      importar e baixar o modelo em JSON
│   ├── excel.js            exportação para Excel
│   ├── calculadora.js      formulário, abas e quadros
│   ├── inicio.js           página inicial
│   └── como-calculamos.js  tabelas da página de explicação
├── examples/               modelos de exemplo em JSON
```

## Como Usar

1. Clone o repositório com `git clone https://github.com/andreluiscj/dr-pivo.git`.
2. Abra o arquivo `index.html` no navegador.
3. Escolha um modelo pronto ou, em Novo modelo, informe o número de variáveis e de restrições.
4. Preencha os coeficientes e escolha maximizar ou minimizar.
5. Clique em Resolver e acompanhe os quadros, a solução e o gráfico.

## Autores

- André Luis Caldeira Jorge dos Santos
- Leonardo Rodrigues Andrade Freitas
