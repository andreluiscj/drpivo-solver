# Testes do Dr. Pivô

Todos os comandos abaixo são rodados **de dentro da pasta `testes`** (no VS Code: terminal → `cd testes`).
Os testes usam o motor em `../src/solver.js`; a interface testada é `../dist/dr-pivo.html` (rode `npm run build` antes).

## Teste rápido (só Node)

```bash
node rapido.js
```

14 problemas com resposta conhecida (Hillier e Lieberman, Taha, cálculo manual) e os casos que motivaram as correções da v1.2. Leva menos de 1 segundo. **Rode sempre que mudar o `solver.js`.**

## Simulação completa (Node + Python com numpy e scipy)

```bash
python gen.py                          # gera 6000 problemas aleatórios -> probs.json
python hard.py                         # gera 16 casos difíceis -> hard.json
node run.js                            # resolve com o Dr. Pivô -> res.json (cerca de 1,5 min)
node run.js hard.json hard_res.json
python check.py                        # compara com o HiGHS (SciPy) e checagens independentes
python check.py hard.json hard_res.json
node quadros.js                        # confere cada quadro: T_k = B^-1 · T_0
```

O `check.py` compara: situação (ótimo, inviável, ilimitado), Z*, viabilidade de x, soluções múltiplas,
dual (W* = Z* e preços-sombra), solução inteira (contra o MILP do HiGHS) e arredondamento.

> Atenção: o HiGHS às vezes rotula como "inviável" um problema que é ilimitado. Em caso de divergência
> de situação, confira com `linprog` usando `c = 0` (viabilidade) e com limites nas variáveis (veja o histórico, v1.2).

## Teste da interface (Python + Playwright)

```bash
pip install playwright
python -m playwright install chromium
python ui.py
```

Digita modelos no formulário (vírgula decimal, frações, LD negativo, entrada inválida) e confere o texto exibido.

## Resultado de referência (v1.2, 26/10/2026)

| Verificação | Resultado |
|---|---|
| Situação e Z* (6.016 problemas) | 6.016 corretos |
| Quadros intermediários (17.169) | todos corretos |
| Solução inteira, arredondamento, dual, preços-sombra | todos corretos |
| Soluções múltiplas (206 casos) | todas detectadas, nenhum falso positivo |
| Gráfico: melhor vértice = ótimo (1.640 problemas) | todos corretos |
