# Dr. Pivô

Sistema web que resolve problemas de programação linear pelo Método Simplex na forma tabular (Big M), com solução inteira por Branch and Bound e por arredondamento, gráfico da região viável, problema dual e detecção de soluções ótimas múltiplas.

Projeto final de Pesquisa Operacional (UNIMONTES, Prof. Lenir Jr.), de André Luis Caldeira Jorge dos Santos e Leonardo Rodrigues Andrade Freitas. Histórico completo em [HISTORICO_DO_PROJETO.md](HISTORICO_DO_PROJETO.md).

A versão 2.0 é em PHP 8.3 ou superior (cálculo e páginas) e HTML/CSS. O JavaScript só cuida de interações pequenas: trocar abas, navegar no passo a passo, ligar e desligar camadas do gráfico, zoom e atalhos. Todo o cálculo e o gráfico (SVG) são gerados no PHP. O sistema não usa banco de dados nem rede.

## Como rodar

Requisitos: PHP 8.3+ (com `mbstring`) e Composer. Instalação no Windows:

```powershell
winget install PHP.PHP.NTS.8.4
```

Na primeira vez, na pasta do projeto:

```powershell
composer install
```

Para abrir o sistema, dê dois cliques em `iniciar.bat` ou rode:

```powershell
php -S localhost:8000 -t public
```

e acesse http://localhost:8000.

## Scripts

| Comando | O que faz |
|---|---|
| `composer analyse` | PHPStan, nível 8 |
| `composer lint` | PHP-CS-Fixer (PSR-12), só verifica |

## Estrutura

```
public/              index.php (único ponto de entrada) e assets (CSS e JS)
src/Core/            motor matemático, sem HTTP nem HTML
  Model/             Problem, Tableau, SimplexResult, enums...
  BigM, TableauBuilder, Simplex, Alternatives, BranchAndBound, Rounding, Dual, Geometry
src/Http/            Router, Request, Response, controllers, CSRF
src/Input/           leitura e validação do formulário (vírgula decimal, frações)
src/View/            renderizador de templates, formatação de números, SvgChart
templates/           layout, editor e uma página por aba
examples/            os 7 problemas de exemplo em JSON
data-controle/      entregas das Datas Controle (02: testes em vídeo e imagens do sistema)
docs/entregas/       documentos das Datas Controle
```

## Exemplo de referência (radioterapia)

Min Z = 0,4x1 + 0,5x2, sujeito a 0,3x1 + 0,1x2 ≤ 2,7; 0,5x1 + 0,5x2 = 6; 0,6x1 + 0,4x2 ≥ 6; x1, x2 ≥ 0.

Resultado: x = (7,5; 4,5), Z* = 5,25. Inteira (7; 5), Z = 5,3. Arredondado (8; 5), inviável. Dual W* = 5,25. Caminho do Simplex: (0; 0), (9; 0), (8; 3), (7,5; 4,5).

`legacy/dr-pivo.html` (v1.2) abre com dois cliques e fica como versão de reserva.
