// Modelos prontos que aparecem no menu lateral
var EXEMPLOS = [
  {
    "id": "radioterapia",
    "nome": "Radioterapia",
    "nota": "x1 e x2 são as doses (kilorad) dos feixes 1 e 2. Z é a radiação média absorvida pela anatomia saudável. R1: áreas críticas (≤ 2,7). R2: dose exata no tumor (= 6). R3: centro do tumor (≥ 6).",
    "observar": "A igualdade R2 reduz a região viável a um segmento de reta. No gráfico, compare o ótimo contínuo (7,5; 4,5) com o ótimo inteiro (7; 5).",
    "aba": "grafico",
    "tipo": "Minimizar",
    "c": [
      0.4,
      0.5
    ],
    "A": [
      [
        0.3,
        0.1
      ],
      [
        0.5,
        0.5
      ],
      [
        0.6,
        0.4
      ]
    ],
    "ops": [
      "<=",
      "=",
      ">="
    ],
    "b": [
      2.7,
      6,
      6
    ]
  },
  {
    "id": "wyndor",
    "nome": "Wyndor",
    "nota": "Lucro de dois produtos limitado pela capacidade de três fábricas.",
    "observar": "O Simplex termina em 2 iterações. Acompanhe, em cada quadro, a variável que entra, a que sai e o pivô.",
    "aba": "quadros",
    "tipo": "Maximizar",
    "c": [
      3,
      5
    ],
    "A": [
      [
        1,
        0
      ],
      [
        0,
        2
      ],
      [
        3,
        2
      ]
    ],
    "ops": [
      "<=",
      "<=",
      "<="
    ],
    "b": [
      4,
      12,
      18
    ]
  },
  {
    "id": "multiplas",
    "nome": "Soluções ótimas múltiplas",
    "nota": "A função objetivo é paralela à restrição R1: todo o segmento entre dois vértices é ótimo.",
    "observar": "A curva de nível é paralela a R1, então todo o segmento entre dois vértices é ótimo. Veja os vértices empatados no gráfico.",
    "aba": "grafico",
    "tipo": "Maximizar",
    "c": [
      2,
      4
    ],
    "A": [
      [
        1,
        2
      ],
      [
        1,
        1
      ]
    ],
    "ops": [
      "<=",
      "<="
    ],
    "b": [
      5,
      4
    ]
  },
  {
    "id": "inteira",
    "nome": "Inteira diferente do arredondamento",
    "nota": "O ótimo contínuo arredondado cai fora da região viável; o Branch and Bound encontra o ótimo inteiro.",
    "observar": "O ótimo contínuo é (2,25; 3,75), mas o ótimo inteiro é (0; 5), longe do arredondamento. Siga a árvore do Branch and Bound.",
    "aba": "inteira",
    "tipo": "Maximizar",
    "c": [
      5,
      8
    ],
    "A": [
      [
        1,
        1
      ],
      [
        5,
        9
      ]
    ],
    "ops": [
      "<=",
      "<="
    ],
    "b": [
      6,
      45
    ]
  },
  {
    "id": "dieta",
    "nome": "Dieta (Min, só ≥)",
    "nota": "Minimiza o custo atendendo a dois requisitos mínimos de nutrientes. A região viável é ilimitada.",
    "observar": "Minimização com restrições ≥: a região viável é ilimitada, mas o mínimo existe. Veja o dual na última aba.",
    "aba": "grafico",
    "tipo": "Minimizar",
    "c": [
      2,
      3
    ],
    "A": [
      [
        1,
        2
      ],
      [
        3,
        1
      ]
    ],
    "ops": [
      ">=",
      ">="
    ],
    "b": [
      8,
      9
    ]
  },
  {
    "id": "inviavel",
    "nome": "Problema inviável",
    "nota": "As restrições se contradizem: a variável artificial não sai da base.",
    "observar": "A variável artificial continua na base no último quadro. É o sinal de que o modelo é inviável.",
    "aba": "quadros",
    "tipo": "Maximizar",
    "c": [
      1,
      1
    ],
    "A": [
      [
        1,
        1
      ],
      [
        1,
        1
      ]
    ],
    "ops": [
      "<=",
      ">="
    ],
    "b": [
      2,
      5
    ]
  },
  {
    "id": "ilimitado",
    "nome": "Problema ilimitado",
    "nota": "Nenhuma razão positiva no teste da razão mínima: Z cresce sem limite.",
    "observar": "No teste da razão mínima nenhuma linha é elegível, então Z cresce sem limite.",
    "aba": "quadros",
    "tipo": "Maximizar",
    "c": [
      1,
      1
    ],
    "A": [
      [
        1,
        -1
      ]
    ],
    "ops": [
      "<="
    ],
    "b": [
      2
    ]
  }
];
